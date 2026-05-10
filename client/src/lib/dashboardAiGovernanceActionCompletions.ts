import type { DashboardAiGovernanceActionItem } from "./dashboardAiGovernance";
import { buildDashboardAiGovernanceActionDismissalSignature } from "./dashboardAiGovernanceActionDismissals";

export const AI_GOVERNANCE_ACTION_COMPLETIONS_KEY =
  "ai-governance-action-completions-v1";

export type DashboardAiGovernanceActionCompletion = {
  actionId: string;
  actionSignature: string;
  completedAt: string;
};

const MAX_ACTION_COMPLETIONS = 32;

function toTime(value: unknown) {
  if (typeof value !== "string" && !(value instanceof Date)) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function toDate(value: Date | string | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function normalizeCompletions(
  completions: unknown,
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
  } = {}
) {
  if (!Array.isArray(completions)) return [] as DashboardAiGovernanceActionCompletion[];

  const validSet = options.actions
    ? new Set(options.actions.map(item => item.id))
    : options.validIds
      ? new Set(options.validIds)
      : null;
  const signatureByActionId = options.actions
    ? new Map(
        options.actions.map(item => [
          item.id,
          buildDashboardAiGovernanceActionDismissalSignature(item),
        ])
      )
    : null;
  const seen = new Set<string>();
  const normalized: DashboardAiGovernanceActionCompletion[] = [];

  for (const item of completions) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const actionId =
      typeof candidate.actionId === "string" ? candidate.actionId.trim() : "";
    const actionSignature =
      typeof candidate.actionSignature === "string"
        ? candidate.actionSignature.trim()
        : "";
    const completedAt =
      typeof candidate.completedAt === "string"
        ? candidate.completedAt.trim()
        : "";

    if (!actionId || !actionSignature || seen.has(actionId)) continue;
    if (validSet && !validSet.has(actionId)) continue;
    if (
      signatureByActionId &&
      signatureByActionId.get(actionId) !== actionSignature
    ) {
      continue;
    }
    if (!toTime(completedAt)) continue;

    seen.add(actionId);
    normalized.push({
      actionId,
      actionSignature,
      completedAt: new Date(toTime(completedAt)).toISOString(),
    });

    if (normalized.length >= MAX_ACTION_COMPLETIONS) break;
  }

  return normalized;
}

export function parseDashboardAiGovernanceActionCompletions(
  raw: string | null | undefined,
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
  } = {}
) {
  if (!raw) return [] as DashboardAiGovernanceActionCompletion[];

  try {
    return normalizeCompletions(JSON.parse(raw), options);
  } catch {
    return [] as DashboardAiGovernanceActionCompletion[];
  }
}

export function serializeDashboardAiGovernanceActionCompletions(
  completions: readonly DashboardAiGovernanceActionCompletion[],
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
  } = {}
) {
  return JSON.stringify(normalizeCompletions([...completions], options));
}

export function completeDashboardAiGovernanceAction(
  current: readonly DashboardAiGovernanceActionCompletion[],
  actionId: string,
  options: {
    action?: DashboardAiGovernanceActionItem | null;
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedActionId = actionId.trim();
  const validIds = options.actions
    ? options.actions.map(item => item.id)
    : options.validIds;
  if (!normalizedActionId || (validIds && !validIds.includes(normalizedActionId))) {
    return normalizeCompletions([...current], options);
  }

  const action =
    options.action?.id === normalizedActionId
      ? options.action
      : options.actions?.find(item => item.id === normalizedActionId) ?? null;
  if (!action) return normalizeCompletions([...current], options);

  const completedAt = toDate(options.now).toISOString();
  const actionSignature =
    buildDashboardAiGovernanceActionDismissalSignature(action);
  const remaining = normalizeCompletions([...current], options).filter(
    item => item.actionId !== normalizedActionId
  );

  return normalizeCompletions(
    [
      {
        actionId: normalizedActionId,
        actionSignature,
        completedAt,
      },
      ...remaining,
    ],
    options
  );
}

export function restoreDashboardAiGovernanceActionCompletion(
  current: readonly DashboardAiGovernanceActionCompletion[],
  actionId: string,
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
  } = {}
) {
  const normalizedActionId = actionId.trim();
  if (!normalizedActionId) return normalizeCompletions([...current], options);

  return normalizeCompletions(
    [...current].filter(item => item.actionId !== normalizedActionId),
    options
  );
}

export function listCompletedDashboardAiGovernanceActions(
  actions: readonly DashboardAiGovernanceActionItem[],
  completions: readonly DashboardAiGovernanceActionCompletion[]
) {
  const completionByActionId = new Map(
    normalizeCompletions([...completions], {
      actions,
    }).map(item => [item.actionId, item])
  );

  return actions
    .map(action => {
      const completion = completionByActionId.get(action.id);
      return completion ? { action, completion } : null;
    })
    .filter(item => item !== null);
}

export function filterCompletedDashboardAiGovernanceActionQueue(
  actions: readonly DashboardAiGovernanceActionItem[],
  completions: readonly DashboardAiGovernanceActionCompletion[]
) {
  const completedActionIds = new Set(
    listCompletedDashboardAiGovernanceActions(actions, completions).map(
      item => item.action.id
    )
  );
  return actions.filter(action => !completedActionIds.has(action.id));
}
