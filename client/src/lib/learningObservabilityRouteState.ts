import { buildAiAssistantHref } from "./aiAssistantRoute";

export const LEARNING_OBSERVABILITY_LOCAL_STATE_KEY =
  "yurritime-learning-observability-v1";

export type LearningObservabilityRouteSeed = {
  key: string;
  view?: "evidence" | "drafts" | "governance" | "audit" | "agents" | "receipts";
  planStepId?: string;
  evidenceStatusFilter?:
    | "supported"
    | "missing-verification"
    | "missing-artifact"
    | "not-started";
  draftId?: string;
  governanceActionId?: string;
  auditEventId?: string;
  agentEnvelopeId?: string;
  receiptKey?: string;
  observabilitySearch?: string;
  draftStateFilter?: string;
  governanceStatusFilter?: string;
  auditEventFilter?: string;
  agentStatusFilter?: string;
  receiptActionFilter?: string;
};

export function hasMeaningfulLearningObservabilityRouteSeed(
  seed: LearningObservabilityRouteSeed | null | undefined
): seed is LearningObservabilityRouteSeed {
  if (!seed) return false;
  return Boolean(
    seed.planStepId ||
      seed.evidenceStatusFilter ||
      seed.draftId ||
      seed.governanceActionId ||
      seed.auditEventId ||
      seed.agentEnvelopeId ||
      seed.receiptKey ||
      seed.observabilitySearch ||
      seed.draftStateFilter ||
      seed.governanceStatusFilter ||
      seed.auditEventFilter ||
      seed.agentStatusFilter ||
      seed.receiptActionFilter ||
      (seed.view && seed.view !== "audit")
  );
}

export function buildLearningObservabilityStorageKey(scopeKey?: string | null) {
  return scopeKey
    ? `${LEARNING_OBSERVABILITY_LOCAL_STATE_KEY}:${scopeKey}`
    : LEARNING_OBSERVABILITY_LOCAL_STATE_KEY;
}

function toNonEmptyString(input: unknown) {
  return typeof input === "string" && input.trim().length > 0
    ? input.trim()
    : undefined;
}

function toEvidenceStatusFilter(input: unknown) {
  const value = toNonEmptyString(input);
  if (
    value === "supported" ||
    value === "missing-verification" ||
    value === "missing-artifact" ||
    value === "not-started"
  ) {
    return value;
  }
  return undefined;
}

export function parsePersistedLearningObservabilityRouteSeed(
  raw: unknown
): LearningObservabilityRouteSeed | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;

  return {
    key:
      toNonEmptyString(value.key) ??
      `persisted-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    view:
      (toNonEmptyString(value.view) ??
        toNonEmptyString(value.learningView)) as
        | "evidence"
        | "drafts"
        | "governance"
        | "audit"
        | "agents"
        | "receipts"
        | undefined,
    planStepId:
      toNonEmptyString(value.planStepId) ??
      toNonEmptyString(value.learningPlanStepId),
    evidenceStatusFilter:
      toEvidenceStatusFilter(value.evidenceStatusFilter) ??
      toEvidenceStatusFilter(value.learningEvidenceStatusFilter),
    draftId:
      toNonEmptyString(value.draftId) ?? toNonEmptyString(value.learningDraftId),
    governanceActionId:
      toNonEmptyString(value.governanceActionId) ??
      toNonEmptyString(value.learningGovernanceActionId),
    auditEventId:
      toNonEmptyString(value.auditEventId) ??
      toNonEmptyString(value.learningAuditEventId),
    agentEnvelopeId:
      toNonEmptyString(value.agentEnvelopeId) ??
      toNonEmptyString(value.learningAgentEnvelopeId),
    receiptKey:
      toNonEmptyString(value.receiptKey) ??
      toNonEmptyString(value.learningReceiptKey),
    observabilitySearch:
      toNonEmptyString(value.observabilitySearch) ??
      toNonEmptyString(value.learningObservabilitySearch),
    draftStateFilter:
      toNonEmptyString(value.draftStateFilter) ??
      toNonEmptyString(value.learningDraftStateFilter),
    governanceStatusFilter:
      toNonEmptyString(value.governanceStatusFilter) ??
      toNonEmptyString(value.learningGovernanceStatusFilter),
    auditEventFilter:
      toNonEmptyString(value.auditEventFilter) ??
      toNonEmptyString(value.learningAuditEventFilter),
    agentStatusFilter:
      toNonEmptyString(value.agentStatusFilter) ??
      toNonEmptyString(value.learningAgentStatusFilter),
    receiptActionFilter:
      toNonEmptyString(value.receiptActionFilter) ??
      toNonEmptyString(value.learningReceiptActionFilter),
  };
}

export function readPersistedLearningObservabilityRouteSeed(
  scopeKey?: string | null
) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      buildLearningObservabilityStorageKey(scopeKey)
    );
    if (!raw) return null;
    const parsed = parsePersistedLearningObservabilityRouteSeed(JSON.parse(raw));
    return hasMeaningfulLearningObservabilityRouteSeed(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writePersistedLearningObservabilityRouteSeed(
  seed: LearningObservabilityRouteSeed,
  scopeKey?: string | null
) {
  if (typeof window === "undefined") return;
  try {
    const storageKey = buildLearningObservabilityStorageKey(scopeKey);
    if (!hasMeaningfulLearningObservabilityRouteSeed(seed)) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(seed)
    );
  } catch {
    // Ignore local persistence failures.
  }
}

export function clearPersistedLearningObservabilityRouteSeed(
  scopeKey?: string | null
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(buildLearningObservabilityStorageKey(scopeKey));
  } catch {
    // Ignore local persistence failures.
  }
}

export function buildLearningObservabilityHref(
  seed: LearningObservabilityRouteSeed
) {
  return buildAiAssistantHref({
    sectionId: "ai-learning-plan-center",
    learningView: seed.view ?? null,
    learningPlanStepId: seed.planStepId ?? null,
    learningEvidenceStatusFilter: seed.evidenceStatusFilter ?? null,
    learningDraftId: seed.draftId ?? null,
    learningGovernanceActionId: seed.governanceActionId ?? null,
    learningAuditEventId: seed.auditEventId ?? null,
    learningAgentEnvelopeId: seed.agentEnvelopeId ?? null,
    learningReceiptKey: seed.receiptKey ?? null,
    learningObservabilitySearch: seed.observabilitySearch ?? null,
    learningDraftStateFilter: seed.draftStateFilter ?? null,
    learningGovernanceStatusFilter: seed.governanceStatusFilter ?? null,
    learningAuditEventFilter: seed.auditEventFilter ?? null,
    learningAgentStatusFilter: seed.agentStatusFilter ?? null,
    learningReceiptActionFilter: seed.receiptActionFilter ?? null,
  });
}

export function formatLearningObservabilityRouteSeedLabel(
  seed: LearningObservabilityRouteSeed
) {
  const focusLabel =
    seed.planStepId
      ? `步骤证据 ${seed.planStepId}`
      : seed.auditEventId
      ? `审计 ${seed.auditEventId}`
      : seed.governanceActionId
        ? `治理动作 ${seed.governanceActionId}`
      : seed.agentEnvelopeId
        ? `Envelope ${seed.agentEnvelopeId}`
        : seed.receiptKey
          ? `回执 ${seed.receiptKey}`
          : seed.draftId
            ? `草稿 ${seed.draftId}`
            : "学习闭环观测";
  const viewLabel = seed.view ? ` · ${seed.view}` : "";

  const filterSegments = [
    seed.observabilitySearch ? `搜索 ${seed.observabilitySearch}` : null,
    seed.evidenceStatusFilter ? `证据 ${seed.evidenceStatusFilter}` : null,
    seed.draftStateFilter ? `草稿 ${seed.draftStateFilter}` : null,
    seed.governanceStatusFilter ? `治理 ${seed.governanceStatusFilter}` : null,
    seed.auditEventFilter ? `审计 ${seed.auditEventFilter}` : null,
    seed.agentStatusFilter ? `Agent ${seed.agentStatusFilter}` : null,
    seed.receiptActionFilter ? `回执 ${seed.receiptActionFilter}` : null,
  ].filter((segment): segment is string => Boolean(segment));
  const filterLabel =
    filterSegments.length > 0 ? ` · ${filterSegments.join(" · ")}` : "";
  return `${focusLabel}${viewLabel}${filterLabel}`;
}
