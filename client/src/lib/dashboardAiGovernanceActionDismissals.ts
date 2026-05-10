import type { DashboardAiGovernanceActionItem } from "./dashboardAiGovernance";

export const AI_GOVERNANCE_ACTION_DISMISSALS_KEY =
  "ai-governance-action-dismissals-v2";

export type DashboardAiGovernanceActionDismissal = {
  actionId: string;
  actionSignature: string;
  dismissedUntil: string;
  dismissedAt?: string;
};

export type DashboardAiGovernanceActionDismissalPreset =
  | "day"
  | "week"
  | "forever";

export const AI_GOVERNANCE_ACTION_DISMISSAL_PRESETS: {
  id: DashboardAiGovernanceActionDismissalPreset;
  label: string;
}[] = [
  { id: "day", label: "稍后 1 天" },
  { id: "week", label: "隐藏 7 天" },
  { id: "forever", label: "不再显示" },
];

const MAX_ACTION_DISMISSALS = 32;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const FOREVER_UNTIL = "9999-12-31T23:59:59.999Z";

export function buildDashboardAiGovernanceActionDismissalSignature(
  action: DashboardAiGovernanceActionItem
) {
  return JSON.stringify({
    severity: action.severity,
    title: action.title,
    body: action.body,
    href: action.href,
    track: action.track,
    mode: action.mode,
    effort: action.effort,
  });
}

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

function normalizeDismissals(
  dismissals: unknown,
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  if (!Array.isArray(dismissals)) return [] as DashboardAiGovernanceActionDismissal[];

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
  const nowTime = toDate(options.now).getTime();
  const seen = new Set<string>();
  const normalized: DashboardAiGovernanceActionDismissal[] = [];

  for (const item of dismissals) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const actionId =
      typeof candidate.actionId === "string" ? candidate.actionId.trim() : "";
    const actionSignature =
      typeof candidate.actionSignature === "string"
        ? candidate.actionSignature.trim()
        : "";
    const dismissedUntil =
      typeof candidate.dismissedUntil === "string"
        ? candidate.dismissedUntil.trim()
        : "";
    const dismissedAt =
      typeof candidate.dismissedAt === "string"
        ? candidate.dismissedAt.trim()
        : undefined;
    const dismissedUntilTime = toTime(dismissedUntil);

    if (!actionId || !actionSignature || seen.has(actionId)) continue;
    if (validSet && !validSet.has(actionId)) continue;
    if (
      signatureByActionId &&
      signatureByActionId.get(actionId) !== actionSignature
    ) {
      continue;
    }
    if (!dismissedUntilTime || dismissedUntilTime <= nowTime) continue;

    seen.add(actionId);
    normalized.push({
      actionId,
      actionSignature,
      dismissedUntil: new Date(dismissedUntilTime).toISOString(),
      ...(dismissedAt && toTime(dismissedAt)
        ? { dismissedAt: new Date(toTime(dismissedAt)).toISOString() }
        : {}),
    });

    if (normalized.length >= MAX_ACTION_DISMISSALS) break;
  }

  return normalized;
}

export function parseDashboardAiGovernanceActionDismissals(
  raw: string | null | undefined,
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  if (!raw) return [] as DashboardAiGovernanceActionDismissal[];

  try {
    return normalizeDismissals(JSON.parse(raw), options);
  } catch {
    return [] as DashboardAiGovernanceActionDismissal[];
  }
}

export function serializeDashboardAiGovernanceActionDismissals(
  dismissals: readonly DashboardAiGovernanceActionDismissal[],
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  return JSON.stringify(normalizeDismissals([...dismissals], options));
}

export function getDashboardAiGovernanceActionDismissedUntil(
  now: Date | string | null | undefined = new Date(),
  preset: DashboardAiGovernanceActionDismissalPreset = "day"
) {
  if (preset === "forever") return FOREVER_UNTIL;
  const duration = preset === "week" ? WEEK_MS : DAY_MS;
  return new Date(toDate(now).getTime() + duration).toISOString();
}

export function dismissDashboardAiGovernanceAction(
  current: readonly DashboardAiGovernanceActionDismissal[],
  actionId: string,
  options: {
    action?: DashboardAiGovernanceActionItem | null;
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
    now?: Date | string | null;
    dismissedUntil?: Date | string | null;
    preset?: DashboardAiGovernanceActionDismissalPreset;
  } = {}
) {
  const normalizedActionId = actionId.trim();
  const validIds = options.actions
    ? options.actions.map(item => item.id)
    : options.validIds;
  if (!normalizedActionId || (validIds && !validIds.includes(normalizedActionId))) {
    return normalizeDismissals([...current], options);
  }
  const action =
    options.action?.id === normalizedActionId
      ? options.action
      : options.actions?.find(item => item.id === normalizedActionId) ?? null;
  if (!action) return normalizeDismissals([...current], options);

  const dismissedUntil =
    options.dismissedUntil != null
      ? toDate(options.dismissedUntil).toISOString()
      : getDashboardAiGovernanceActionDismissedUntil(
          options.now,
          options.preset ?? "day"
        );
  const dismissedAt = toDate(options.now).toISOString();
  const actionSignature =
    buildDashboardAiGovernanceActionDismissalSignature(action);
  const remaining = normalizeDismissals([...current], options).filter(
    item => item.actionId !== normalizedActionId
  );

  return normalizeDismissals(
    [
      {
        actionId: normalizedActionId,
        actionSignature,
        dismissedUntil,
        dismissedAt,
      },
      ...remaining,
    ],
    options
  );
}

export function restoreDashboardAiGovernanceAction(
  current: readonly DashboardAiGovernanceActionDismissal[],
  actionId: string,
  options: {
    actions?: readonly DashboardAiGovernanceActionItem[];
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedActionId = actionId.trim();
  if (!normalizedActionId) return normalizeDismissals([...current], options);

  return normalizeDismissals(
    [...current].filter(item => item.actionId !== normalizedActionId),
    options
  );
}

export function listDismissedDashboardAiGovernanceActions(
  actions: readonly DashboardAiGovernanceActionItem[],
  dismissals: readonly DashboardAiGovernanceActionDismissal[],
  options: { now?: Date | string | null } = {}
) {
  const dismissalByActionId = new Map(
    normalizeDismissals([...dismissals], {
      actions,
      now: options.now,
    }).map(item => [item.actionId, item])
  );

  return actions
    .map(action => {
      const dismissal = dismissalByActionId.get(action.id);
      return dismissal ? { action, dismissal } : null;
    })
    .filter(item => item !== null);
}

export function filterDashboardAiGovernanceActionQueue(
  actions: readonly DashboardAiGovernanceActionItem[],
  dismissals: readonly DashboardAiGovernanceActionDismissal[],
  options: { now?: Date | string | null } = {}
) {
  const activeDismissals = new Set(
    listDismissedDashboardAiGovernanceActions(actions, dismissals, options).map(
      item => item.action.id
    )
  );
  return actions.filter(action => !activeDismissals.has(action.id));
}
