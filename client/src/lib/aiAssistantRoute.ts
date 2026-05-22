import {
  type AiProviderRouteScope,
  type AiProviderType,
  type AiRunFeature,
  type AiRunStatus,
  aiProviderTypeSchema,
  aiRunFeatureSchema,
  aiRunStatusSchema,
} from "@shared/ai";
import type { AutomationStarterKind } from "./aiAutomationRecipes";
import { AI_PROVIDER_ROUTE_SCOPE_OPTIONS } from "./aiProviderRouting";
import {
  AI_RUN_SCOPE_FILTER_VALUES,
  type AiRunScopeFilter,
} from "./aiRunFilters";

const AI_ASSISTANT_SECTION_IDS = [
  "ai-approval-inbox",
  "ai-natural-language-draft",
  "ai-automation-panel",
  "ai-automation-operations",
  "ai-automation-rules",
  "ai-automation-evaluations",
  "ai-automation-jobs",
  "ai-review-planning",
  "ai-memory-file",
  "ai-alerts-workflow",
  "ai-learning-plan-center",
  "ai-pending-preview",
  "ai-provider-config",
  "ai-run-log",
  "ai-workspace-assets",
] as const;

const REVIEW_PERIODS = ["week", "month"] as const;
const PLAN_HORIZONS = ["day", "week"] as const;
const WORKFLOW_PERIODS = ["week", "month"] as const;
const WORKFLOW_HORIZONS = ["day", "week"] as const;
const AUTOMATION_SOURCE_KINDS = ["project"] as const;
const AUTOMATION_SOURCE_RULE_KINDS = ["planning", "workflow"] as const;
const AUTOMATION_EVALUATION_SCOPES = [
  "all",
  "skipped",
  "enqueued",
  "project",
] as const;
const AUTOMATION_JOB_STATUS_SCOPES = [
  "all",
  "pending",
  "running",
  "completed",
  "failed",
] as const;
const AUTOMATION_JOB_SOURCE_SCOPES = ["all", "project", "other"] as const;
const AUTOMATION_RULE_VIEWS = ["health", "list", "failures"] as const;
const AUTOMATION_STARTERS = [
  "alerts",
  "review",
  "planning",
  "workflow",
] as const;
const AI_ASSISTANT_ROUTE_ACTIONS = [
  "inbox-preview",
  "file-record-preview",
  "file-query",
  "file-workflow",
  "review",
  "planning",
  "memory-query",
  "alerts",
  "file-analysis",
  "workflow",
] as const;
const LEARNING_VIEWS = [
  "evidence",
  "drafts",
  "governance",
  "audit",
  "agents",
  "receipts",
] as const;
const LEARNING_EVIDENCE_STATUS_FILTERS = [
  "all",
  "supported",
  "missing-verification",
  "missing-artifact",
  "not-started",
] as const;

export type AiAssistantSectionId = (typeof AI_ASSISTANT_SECTION_IDS)[number];
export type AiAssistantRouteAction =
  (typeof AI_ASSISTANT_ROUTE_ACTIONS)[number];

export type AiAssistantRouteIntent = {
  runId: string | null;
  fileId: string | null;
  sectionId: AiAssistantSectionId | null;
  runLogSearch: string;
  runLogProviderType: AiProviderType | null;
  runLogFeature: AiRunFeature | null;
  runLogStatus: AiRunStatus | null;
  runLogRouteScope: AiProviderRouteScope | null;
  runLogScope: AiRunScopeFilter | null;
  draftText: string;
  reviewPeriod: "week" | "month" | null;
  reviewFocus: string;
  planHorizon: "day" | "week" | null;
  planGoal: string;
  memoryQuestion: string;
  filePrompt: string;
  fileQuestion: string;
  workflowPeriod: "week" | "month" | null;
  workflowHorizon: "day" | "week" | null;
  workflowObjective: string;
  learningView:
    | "evidence"
    | "drafts"
    | "governance"
    | "audit"
    | "agents"
    | "receipts"
    | null;
  learningPlanStepId: string | null;
  learningEvidenceStatusFilter:
    | "all"
    | "supported"
    | "missing-verification"
    | "missing-artifact"
    | "not-started"
    | null;
  learningDraftId: string | null;
  learningGovernanceActionId: string | null;
  learningAuditEventId: string | null;
  learningAgentEnvelopeId: string | null;
  learningReceiptKey: string | null;
  learningObservabilitySearch: string;
  learningDraftStateFilter: string;
  learningGovernanceStatusFilter: string;
  learningAuditEventFilter: string;
  learningAgentStatusFilter: string;
  learningReceiptActionFilter: string;
  automationLabel: string;
  automationStarter: AutomationStarterKind | null;
  automationSourceKind: "project" | null;
  automationSourceRecordId: number | null;
  automationSourceRuleKind: "planning" | "workflow" | null;
  automationRuleView: "health" | "list" | "failures" | null;
  automationRuleId: string | null;
  automationJobId: string | null;
  automationEvaluationId: string | null;
  automationEvaluationScope: "all" | "skipped" | "enqueued" | "project" | null;
  automationJobStatus:
    | "all"
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | null;
  automationJobSource: "all" | "project" | "other" | null;
  automationSearch: string;
  action: AiAssistantRouteAction | null;
  autoRun: boolean;
  consumed: boolean;
};

export type AiAssistantHrefInput = Partial<{
  runId: string | null;
  fileId: string | number | null;
  sectionId: AiAssistantSectionId | null;
  runLogSearch: string | null;
  runLogProviderType: AiProviderType | "all" | null;
  runLogFeature: AiRunFeature | "all" | null;
  runLogStatus: AiRunStatus | "all" | null;
  runLogRouteScope: AiProviderRouteScope | "all" | null;
  runLogScope: AiRunScopeFilter | null;
  draftText: string | null;
  reviewPeriod: "week" | "month" | null;
  reviewFocus: string | null;
  planHorizon: "day" | "week" | null;
  planGoal: string | null;
  memoryQuestion: string | null;
  filePrompt: string | null;
  fileQuestion: string | null;
  workflowPeriod: "week" | "month" | null;
  workflowHorizon: "day" | "week" | null;
  workflowObjective: string | null;
  learningView:
    | "evidence"
    | "drafts"
    | "governance"
    | "audit"
    | "agents"
    | "receipts"
    | null;
  learningPlanStepId: string | null;
  learningEvidenceStatusFilter:
    | "all"
    | "supported"
    | "missing-verification"
    | "missing-artifact"
    | "not-started"
    | null;
  learningDraftId: string | null;
  learningGovernanceActionId: string | null;
  learningAuditEventId: string | null;
  learningAgentEnvelopeId: string | null;
  learningReceiptKey: string | null;
  learningObservabilitySearch: string | null;
  learningDraftStateFilter: string | null;
  learningGovernanceStatusFilter: string | null;
  learningAuditEventFilter: string | null;
  learningAgentStatusFilter: string | null;
  learningReceiptActionFilter: string | null;
  automationLabel: string | null;
  automationStarter: AutomationStarterKind | null;
  automationSourceKind: "project" | null;
  automationSourceRecordId: number | null;
  automationSourceRuleKind: "planning" | "workflow" | null;
  automationRuleView: "health" | "list" | "failures" | null;
  automationRuleId: string | null;
  automationJobId: string | null;
  automationEvaluationId: string | null;
  automationEvaluationScope: "all" | "skipped" | "enqueued" | "project" | null;
  automationJobStatus:
    | "all"
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | null;
  automationJobSource: "all" | "project" | "other" | null;
  automationSearch: string | null;
  action: AiAssistantRouteAction | null;
  autoRun: boolean | null;
}>;

const RUN_LOG_ROUTE_SCOPE_SET = new Set<string>(
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS.map(option => option.scope)
);

function parseEnumParam<T extends readonly string[]>(
  params: URLSearchParams,
  key: string,
  values: T
): T[number] | null {
  const value = params.get(key)?.trim();
  if (!value) return null;
  return (values as readonly string[]).includes(value)
    ? (value as T[number])
    : null;
}

function parseTextParam(params: URLSearchParams, key: string) {
  return params.get(key)?.trim() ?? "";
}

function parseFileId(value: string | null) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? String(parsed) : null;
}

function parseBooleanFlag(params: URLSearchParams, key: string) {
  const value = params.get(key)?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

function parsePositiveIntParam(params: URLSearchParams, key: string) {
  const value = params.get(key)?.trim();
  if (!value || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function appendStringParam(
  params: URLSearchParams,
  key: string,
  value: string | null | undefined
) {
  const trimmed = value?.trim();
  if (trimmed) {
    params.set(key, trimmed);
  }
}

function appendFileIdParam(
  params: URLSearchParams,
  key: string,
  value: string | number | null | undefined
) {
  if (value == null) return;
  const normalized = String(value).trim();
  if (/^\d+$/.test(normalized)) {
    const parsed = Number(normalized);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      params.set(key, String(parsed));
    }
  }
}

function appendPositiveIntParam(
  params: URLSearchParams,
  key: string,
  value: number | null | undefined
) {
  if (!Number.isInteger(value) || (value ?? 0) <= 0) return;
  params.set(key, String(value));
}

function appendRunLogFilterParam(
  params: URLSearchParams,
  key: string,
  value: string | null | undefined
) {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "all") return;
  params.set(key, trimmed);
}

function parseRunLogRouteScopeParam(params: URLSearchParams) {
  const value = params.get("runLogRouteScope")?.trim();
  if (!value || !RUN_LOG_ROUTE_SCOPE_SET.has(value)) return null;
  return value as AiProviderRouteScope;
}

function appendRunLogRouteScopeParam(
  params: URLSearchParams,
  key: string,
  value: AiProviderRouteScope | "all" | null | undefined
) {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "all" || !RUN_LOG_ROUTE_SCOPE_SET.has(trimmed)) {
    return;
  }

  params.set(key, trimmed as AiProviderRouteScope);
}

function inferProjectAutomationRuleKind(
  starter: AutomationStarterKind | null | undefined
) {
  if (starter === "planning") return "planning";
  if (starter === "workflow") return "workflow";
  return null;
}

export function parseAiAssistantRoute(search: string): AiAssistantRouteIntent {
  const normalizedSearch = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(normalizedSearch);

  const runId = params.get("runId")?.trim() || null;
  const fileId = parseFileId(params.get("fileId"));
  const sectionId = parseEnumParam(params, "section", AI_ASSISTANT_SECTION_IDS);
  const runLogSearch = parseTextParam(params, "runLogSearch");
  const runLogProviderType = parseEnumParam(
    params,
    "runLogProviderType",
    aiProviderTypeSchema.options
  );
  const runLogFeature = parseEnumParam(
    params,
    "runLogFeature",
    aiRunFeatureSchema.options
  );
  const runLogStatus = parseEnumParam(
    params,
    "runLogStatus",
    aiRunStatusSchema.options
  );
  const runLogRouteScope = parseRunLogRouteScopeParam(params);
  const runLogScope = parseEnumParam(
    params,
    "runLogScope",
    AI_RUN_SCOPE_FILTER_VALUES
  );
  const draftText = parseTextParam(params, "draftText");
  const reviewPeriod = parseEnumParam(params, "reviewPeriod", REVIEW_PERIODS);
  const reviewFocus = parseTextParam(params, "reviewFocus");
  const planHorizon = parseEnumParam(params, "planHorizon", PLAN_HORIZONS);
  const planGoal = parseTextParam(params, "planGoal");
  const memoryQuestion = parseTextParam(params, "memoryQuestion");
  const filePrompt = parseTextParam(params, "filePrompt");
  const fileQuestion = parseTextParam(params, "fileQuestion");
  const workflowPeriod = parseEnumParam(
    params,
    "workflowPeriod",
    WORKFLOW_PERIODS
  );
  const workflowHorizon = parseEnumParam(
    params,
    "workflowHorizon",
    WORKFLOW_HORIZONS
  );
  const workflowObjective = parseTextParam(params, "workflowObjective");
  const learningView = parseEnumParam(params, "learningView", LEARNING_VIEWS);
  const learningPlanStepId =
    params.get("learningPlanStepId")?.trim() || null;
  const learningEvidenceStatusFilter = parseEnumParam(
    params,
    "learningEvidenceStatusFilter",
    LEARNING_EVIDENCE_STATUS_FILTERS
  );
  const learningDraftId = params.get("learningDraftId")?.trim() || null;
  const learningGovernanceActionId =
    params.get("learningGovernanceActionId")?.trim() || null;
  const learningAuditEventId =
    params.get("learningAuditEventId")?.trim() || null;
  const learningAgentEnvelopeId =
    params.get("learningAgentEnvelopeId")?.trim() || null;
  const learningReceiptKey = params.get("learningReceiptKey")?.trim() || null;
  const learningObservabilitySearch = parseTextParam(
    params,
    "learningObservabilitySearch"
  );
  const learningDraftStateFilter = parseTextParam(
    params,
    "learningDraftStateFilter"
  );
  const learningGovernanceStatusFilter = parseTextParam(
    params,
    "learningGovernanceStatusFilter"
  );
  const learningAuditEventFilter = parseTextParam(
    params,
    "learningAuditEventFilter"
  );
  const learningAgentStatusFilter = parseTextParam(
    params,
    "learningAgentStatusFilter"
  );
  const learningReceiptActionFilter = parseTextParam(
    params,
    "learningReceiptActionFilter"
  );
  const automationLabel = parseTextParam(params, "automationLabel");
  const automationStarter = parseEnumParam(
    params,
    "automationStarter",
    AUTOMATION_STARTERS
  );
  const automationSourceKind = parseEnumParam(
    params,
    "automationSourceKind",
    AUTOMATION_SOURCE_KINDS
  );
  const automationSourceRecordId = parsePositiveIntParam(
    params,
    "automationSourceRecordId"
  );
  const automationSourceRuleKind = parseEnumParam(
    params,
    "automationSourceRuleKind",
    AUTOMATION_SOURCE_RULE_KINDS
  );
  const automationRuleView = parseEnumParam(
    params,
    "automationRuleView",
    AUTOMATION_RULE_VIEWS
  );
  const automationRuleId = params.get("automationRuleId")?.trim() || null;
  const automationJobId = params.get("automationJobId")?.trim() || null;
  const automationEvaluationId =
    params.get("automationEvaluationId")?.trim() || null;
  const automationEvaluationScope = parseEnumParam(
    params,
    "automationEvaluationScope",
    AUTOMATION_EVALUATION_SCOPES
  );
  const automationJobStatus = parseEnumParam(
    params,
    "automationJobStatus",
    AUTOMATION_JOB_STATUS_SCOPES
  );
  const automationJobSource = parseEnumParam(
    params,
    "automationJobSource",
    AUTOMATION_JOB_SOURCE_SCOPES
  );
  const automationSearch = parseTextParam(params, "automationSearch");
  const action = parseEnumParam(params, "action", AI_ASSISTANT_ROUTE_ACTIONS);
  const autoRun = parseBooleanFlag(params, "autoRun");

  return {
    runId,
    fileId,
    sectionId,
    runLogSearch,
    runLogProviderType,
    runLogFeature,
    runLogStatus,
    runLogRouteScope,
    runLogScope,
    draftText,
    reviewPeriod,
    reviewFocus,
    planHorizon,
    planGoal,
    memoryQuestion,
    filePrompt,
    fileQuestion,
    workflowPeriod,
    workflowHorizon,
    workflowObjective,
    learningView,
    learningPlanStepId,
    learningEvidenceStatusFilter,
    learningDraftId,
    learningGovernanceActionId,
    learningAuditEventId,
    learningAgentEnvelopeId,
    learningReceiptKey,
    learningObservabilitySearch,
    learningDraftStateFilter,
    learningGovernanceStatusFilter,
    learningAuditEventFilter,
    learningAgentStatusFilter,
    learningReceiptActionFilter,
    automationLabel,
    automationStarter,
    automationSourceKind,
    automationSourceRecordId,
    automationSourceRuleKind,
    automationRuleView,
    automationRuleId,
    automationJobId,
    automationEvaluationId,
    automationEvaluationScope,
    automationJobStatus,
    automationJobSource,
    automationSearch,
    action,
    autoRun,
    consumed: Boolean(
        runId ||
        fileId ||
        sectionId ||
        runLogSearch ||
        runLogProviderType ||
        runLogFeature ||
        runLogStatus ||
        runLogRouteScope ||
        runLogScope ||
        draftText ||
        reviewPeriod ||
        reviewFocus ||
        planHorizon ||
        planGoal ||
        memoryQuestion ||
        filePrompt ||
        fileQuestion ||
        workflowPeriod ||
        workflowHorizon ||
        workflowObjective ||
        learningView ||
        learningPlanStepId ||
        learningEvidenceStatusFilter ||
        learningDraftId ||
        learningGovernanceActionId ||
        learningAuditEventId ||
        learningAgentEnvelopeId ||
        learningReceiptKey ||
        learningObservabilitySearch ||
        learningDraftStateFilter ||
        learningGovernanceStatusFilter ||
        learningAuditEventFilter ||
        learningAgentStatusFilter ||
        learningReceiptActionFilter ||
        automationLabel ||
        automationStarter ||
        automationSourceKind ||
        automationSourceRecordId ||
        automationSourceRuleKind ||
        automationRuleView ||
        automationRuleId ||
        automationJobId ||
        automationEvaluationId ||
        automationEvaluationScope ||
        automationJobStatus ||
        automationJobSource ||
        automationSearch ||
        action ||
        autoRun
    ),
  };
}

export function getAiAssistantRouteActionSection(
  action: AiAssistantRouteAction
): AiAssistantSectionId {
  switch (action) {
    case "inbox-preview":
      return "ai-natural-language-draft";
    case "review":
    case "planning":
      return "ai-review-planning";
    case "memory-query":
    case "file-analysis":
    case "file-record-preview":
    case "file-query":
    case "file-workflow":
      return "ai-memory-file";
    case "alerts":
    case "workflow":
      return "ai-alerts-workflow";
  }
}

export function buildAiAssistantHref(input: AiAssistantHrefInput = {}) {
  const params = new URLSearchParams();
  const sectionId =
    input.sectionId ??
    (input.action ? getAiAssistantRouteActionSection(input.action) : null);
  const inferredProjectAutomationRuleKind = inferProjectAutomationRuleKind(
    input.automationStarter
  );
  const hasAutomationStarter = input.automationStarter != null;
  const canAttachProjectAutomationSource =
    input.automationSourceKind === "project" &&
    (!hasAutomationStarter ||
      (inferredProjectAutomationRuleKind != null &&
        (input.automationSourceRuleKind == null ||
          input.automationSourceRuleKind ===
            inferredProjectAutomationRuleKind)));

  appendStringParam(params, "runId", input.runId);
  appendFileIdParam(params, "fileId", input.fileId);
  appendStringParam(params, "runLogSearch", input.runLogSearch);
  appendRunLogFilterParam(params, "runLogProviderType", input.runLogProviderType);
  appendRunLogFilterParam(params, "runLogFeature", input.runLogFeature);
  appendRunLogFilterParam(params, "runLogStatus", input.runLogStatus);
  appendRunLogRouteScopeParam(
    params,
    "runLogRouteScope",
    input.runLogRouteScope
  );
  appendRunLogFilterParam(params, "runLogScope", input.runLogScope);
  appendStringParam(params, "draftText", input.draftText);

  if (
    sectionId &&
    (AI_ASSISTANT_SECTION_IDS as readonly string[]).includes(sectionId)
  ) {
    params.set("section", sectionId);
  }

  if (input.reviewPeriod) params.set("reviewPeriod", input.reviewPeriod);
  appendStringParam(params, "reviewFocus", input.reviewFocus);

  if (input.planHorizon) params.set("planHorizon", input.planHorizon);
  appendStringParam(params, "planGoal", input.planGoal);
  appendStringParam(params, "memoryQuestion", input.memoryQuestion);
  appendStringParam(params, "filePrompt", input.filePrompt);
  appendStringParam(params, "fileQuestion", input.fileQuestion);

  if (input.workflowPeriod) params.set("workflowPeriod", input.workflowPeriod);
  if (input.workflowHorizon) {
    params.set("workflowHorizon", input.workflowHorizon);
  }
  appendStringParam(params, "workflowObjective", input.workflowObjective);
  if (input.learningView) params.set("learningView", input.learningView);
  appendStringParam(params, "learningPlanStepId", input.learningPlanStepId);
  if (
    input.learningEvidenceStatusFilter &&
    input.learningEvidenceStatusFilter !== "all"
  ) {
    params.set(
      "learningEvidenceStatusFilter",
      input.learningEvidenceStatusFilter
    );
  }
  appendStringParam(params, "learningDraftId", input.learningDraftId);
  appendStringParam(
    params,
    "learningGovernanceActionId",
    input.learningGovernanceActionId
  );
  appendStringParam(params, "learningAuditEventId", input.learningAuditEventId);
  appendStringParam(
    params,
    "learningAgentEnvelopeId",
    input.learningAgentEnvelopeId
  );
  appendStringParam(params, "learningReceiptKey", input.learningReceiptKey);
  appendStringParam(
    params,
    "learningObservabilitySearch",
    input.learningObservabilitySearch
  );
  appendStringParam(
    params,
    "learningDraftStateFilter",
    input.learningDraftStateFilter
  );
  appendStringParam(
    params,
    "learningGovernanceStatusFilter",
    input.learningGovernanceStatusFilter
  );
  appendStringParam(
    params,
    "learningAuditEventFilter",
    input.learningAuditEventFilter
  );
  appendStringParam(
    params,
    "learningAgentStatusFilter",
    input.learningAgentStatusFilter
  );
  appendStringParam(
    params,
    "learningReceiptActionFilter",
    input.learningReceiptActionFilter
  );
  appendStringParam(params, "automationLabel", input.automationLabel);

  if (input.automationStarter) {
    params.set("automationStarter", input.automationStarter);
  }
  if (canAttachProjectAutomationSource && input.automationSourceKind) {
    params.set("automationSourceKind", input.automationSourceKind);
  }
  if (canAttachProjectAutomationSource) {
    appendPositiveIntParam(
      params,
      "automationSourceRecordId",
      input.automationSourceRecordId
    );
  }
  if (canAttachProjectAutomationSource && input.automationSourceRuleKind) {
    params.set("automationSourceRuleKind", input.automationSourceRuleKind);
  }
  if (input.automationRuleView) {
    params.set("automationRuleView", input.automationRuleView);
  }
  appendStringParam(params, "automationRuleId", input.automationRuleId);
  appendStringParam(params, "automationJobId", input.automationJobId);
  appendStringParam(
    params,
    "automationEvaluationId",
    input.automationEvaluationId
  );
  if (input.automationEvaluationScope) {
    params.set("automationEvaluationScope", input.automationEvaluationScope);
  }
  if (input.automationJobStatus) {
    params.set("automationJobStatus", input.automationJobStatus);
  }
  if (input.automationJobSource) {
    params.set("automationJobSource", input.automationJobSource);
  }
  appendStringParam(params, "automationSearch", input.automationSearch);
  if (input.action) {
    params.set("action", input.action);
  }
  if (input.action && input.autoRun === true) {
    params.set("autoRun", "1");
  }

  const query = params.toString();
  return query ? `/ai?${query}` : "/ai";
}
