import type { AiRunRecord, LearningCenterState } from "@shared/ai";
import type { AiRunLogPresetState } from "./aiRunLogPresets";
import { summarizeAiApprovalRisks } from "./aiApprovalRisk";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  buildAiProviderRoutingDiagnostics,
  buildAiProviderRoutingPatchSuggestions,
  type AiProviderRoutingDiagnostic,
  type AiProviderRoutingPatchSuggestion,
} from "./aiProviderRoutingDiagnostics";
import { buildAiRunLogHref } from "./aiRunLogRoute";
import { formatFeatureLabel, formatRunStatus } from "./aiDisplay";
import type { AiPlanEvidenceGapQueue } from "./aiPlanEvidenceGaps";
import type {
  AiProviderRoutingPreferences,
  AiProviderRoutingProfile,
} from "./aiProviderRouting";
import { buildAiRunLogInsights } from "./aiRunInsights";
import type { AiWorkspaceAssets } from "./aiWorkspace";
import {
  buildAiWorkspaceInventory,
  buildAiWorkspaceInventoryReviewHref,
} from "./aiWorkspaceInventory";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";
import { buildCustomRecordsHref } from "./recordsRoute";
import { buildDashboardAiGovernanceActionSearchHref } from "./dashboardAiGovernanceActionSearch";

export type DashboardAiGovernanceLevel =
  | "empty"
  | "critical"
  | "watch"
  | "stable";

export type DashboardAiGovernanceRecommendationSeverity =
  | "critical"
  | "warning"
  | "info"
  | "success";

export type DashboardAiGovernanceRecommendation = {
  id: string;
  severity: DashboardAiGovernanceRecommendationSeverity;
  title: string;
  body: string;
  href: string;
};

export type DashboardAiGovernanceActionTrack =
  | "approval"
  | "run"
  | "routing"
  | "evidence"
  | "asset";

export type DashboardAiGovernanceActionMode =
  | "manual-review"
  | "guided-ai"
  | "direct-fix";

export type DashboardAiGovernanceActionEffort = "quick" | "standard" | "deep";

export type DashboardAiGovernanceActionItem = {
  id: string;
  severity: DashboardAiGovernanceRecommendationSeverity;
  title: string;
  body: string;
  href: string;
  track: DashboardAiGovernanceActionTrack;
  mode: DashboardAiGovernanceActionMode;
  effort: DashboardAiGovernanceActionEffort;
  dismissible: boolean;
};

export type DashboardAiGovernanceActionQueueSummary = {
  total: number;
  criticalCount: number;
  warningCount: number;
  manualReviewCount: number;
  directFixCount: number;
  guidedAiCount: number;
  quickCount: number;
  standardCount: number;
  deepCount: number;
};

export type DashboardAiGovernanceIssueSeverity =
  | "critical"
  | "warning"
  | "info";

export type DashboardAiGovernanceIssue = {
  id: string;
  severity: DashboardAiGovernanceIssueSeverity;
  title: string;
  body: string;
  href: string;
  source: "approval" | "run" | "evidence" | "asset" | "memory" | "provider";
};

export function formatDashboardAiGovernanceIssueSource(
  source: DashboardAiGovernanceIssue["source"]
) {
  switch (source) {
    case "approval":
      return "审批";
    case "run":
      return "运行";
    case "evidence":
      return "证据";
    case "asset":
      return "资产";
    case "memory":
      return "记忆";
    case "provider":
      return "接口";
  }
}

export function formatDashboardAiGovernanceActionTrack(
  track: DashboardAiGovernanceActionTrack
) {
  switch (track) {
    case "approval":
      return "审批";
    case "run":
      return "运行";
    case "routing":
      return "路由";
    case "evidence":
      return "证据";
    case "asset":
      return "资产";
  }
}

export function formatDashboardAiGovernanceActionMode(
  mode: DashboardAiGovernanceActionMode
) {
  switch (mode) {
    case "manual-review":
      return "人工确认";
    case "guided-ai":
      return "AI 协助";
    case "direct-fix":
      return "直接处理";
  }
}

export function formatDashboardAiGovernanceActionEffort(
  effort: DashboardAiGovernanceActionEffort
) {
  switch (effort) {
    case "quick":
      return "5 分钟";
    case "standard":
      return "15 分钟";
    case "deep":
      return "30 分钟以上";
  }
}

export function buildDashboardAiGovernanceActionQueueSummary(
  actions: readonly DashboardAiGovernanceActionItem[]
): DashboardAiGovernanceActionQueueSummary {
  return actions.reduce<DashboardAiGovernanceActionQueueSummary>(
    (summary, action) => ({
      total: summary.total + 1,
      criticalCount:
        summary.criticalCount + (action.severity === "critical" ? 1 : 0),
      warningCount:
        summary.warningCount + (action.severity === "warning" ? 1 : 0),
      manualReviewCount:
        summary.manualReviewCount + (action.mode === "manual-review" ? 1 : 0),
      directFixCount:
        summary.directFixCount + (action.mode === "direct-fix" ? 1 : 0),
      guidedAiCount:
        summary.guidedAiCount + (action.mode === "guided-ai" ? 1 : 0),
      quickCount: summary.quickCount + (action.effort === "quick" ? 1 : 0),
      standardCount:
        summary.standardCount + (action.effort === "standard" ? 1 : 0),
      deepCount: summary.deepCount + (action.effort === "deep" ? 1 : 0),
    }),
    {
      total: 0,
      criticalCount: 0,
      warningCount: 0,
      manualReviewCount: 0,
      directFixCount: 0,
      guidedAiCount: 0,
      quickCount: 0,
      standardCount: 0,
      deepCount: 0,
    }
  );
}

function formatDashboardAiGovernanceActionQueueSummary(
  summary: DashboardAiGovernanceActionQueueSummary
) {
  return `共 ${summary.total} 项；高优先 ${summary.criticalCount}；需关注 ${summary.warningCount}；人工确认 ${summary.manualReviewCount}；直接处理 ${summary.directFixCount}；AI 协助 ${summary.guidedAiCount}；5 分钟 ${summary.quickCount}；15 分钟 ${summary.standardCount}；30 分钟以上 ${summary.deepCount}`;
}

export function formatDashboardAiGovernanceProviderHealthLevel(
  level: DashboardAiGovernanceProviderHealthLevel
) {
  switch (level) {
    case "critical":
      return "不稳定";
    case "watch":
      return "需观察";
    case "stable":
      return "稳定";
  }
}

export type DashboardAiGovernancePlanEvidenceDebt = Pick<
  AiPlanEvidenceGapQueue,
  | "total"
  | "highRiskTotal"
  | "staleTotal"
  | "overdueTotal"
  | "debtScore"
  | "debtLevel"
  | "debtLabel"
  | "aiTriageHref"
  | "dailyWorklistHref"
  | "sprintHref"
  | "quickWinHref"
  | "confirmationQuestionsHref"
> & {
  nextItem?: Pick<
    NonNullable<AiPlanEvidenceGapQueue["nextItem"]>,
    | "title"
    | "rankReason"
    | "fillHref"
    | "nextActionLabel"
    | "effortLabel"
    | "confirmationLabel"
    | "supportBadges"
  > | null;
};

export type DashboardAiGovernanceSnapshotRecord = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  value: number | null;
  unit?: string | null;
  tags: readonly string[];
  notes?: string | null;
};

export type DashboardAiGovernanceSnapshot = {
  id: number;
  title: string;
  date: string;
  score: number;
  level: DashboardAiGovernanceLevel | null;
  href: string;
  timestamp: number;
};

export type DashboardAiGovernanceSnapshotTrend = {
  total: number;
  latest: DashboardAiGovernanceSnapshot | null;
  previous: DashboardAiGovernanceSnapshot | null;
  averageScore: number;
  bestScore: number;
  worstScore: number;
  scoreDelta: number | null;
  direction: "up" | "down" | "flat" | "unknown";
  snapshots: DashboardAiGovernanceSnapshot[];
};

export type DashboardAiGovernanceProviderHealthLevel =
  | "critical"
  | "watch"
  | "stable";

export type DashboardAiGovernanceProviderHealth = {
  key: string;
  label: string;
  providerType: AiRunRecord["provider"]["providerType"];
  model: string;
  totalCount: number;
  successCount: number;
  failedCount: number;
  previewReadyCount: number;
  warningCount: number;
  successRate: number;
  healthLevel: DashboardAiGovernanceProviderHealthLevel;
  latestError: string | null;
  latestUpdatedAt: string | null;
};

export type DashboardAiGovernanceProviderHealthBaselineItem = {
  key: string;
  label: string;
  model: string;
  currentLevel: DashboardAiGovernanceProviderHealthLevel;
  baselineLevel: DashboardAiGovernanceProviderHealthLevel | null;
  successRateDelta: number | null;
  failedCountDelta: number | null;
  warningCountDelta: number | null;
  previewReadyCountDelta: number | null;
  direction: "up" | "down" | "flat" | "new";
};

export type DashboardAiGovernanceProviderHealthBaseline = {
  baselineRecord: {
    id: number;
    title: string;
    date: string;
    href: string;
  } | null;
  totalReports: number;
  changedCount: number;
  regressionCount: number;
  improvementCount: number;
  items: DashboardAiGovernanceProviderHealthBaselineItem[];
};

export type DashboardAiGovernanceWorkspaceAssetRepairPack = {
  duplicateGroups: Array<{
    kind: string;
    label: string;
    title: string;
    count: number;
  }>;
  staleMemoryCards: Array<{
    id: string;
    title: string;
    summary: string;
    updatedAt: string;
    lastReviewedAt: string | null;
  }>;
  untaggedMemoryCards: Array<{
    id: string;
    title: string;
    summary: string;
  }>;
  recommendations: string[];
  inventoryReviewHref: string;
};

export type DashboardAiGovernanceLearningObservabilitySummary = {
  draftCount: number;
  auditEventCount: number;
  receiptCount: number;
  failedAgentEnvelopeCount: number;
  pendingGovernanceActionCount: number;
  latestDraft: {
    id: string;
    title: string;
    state: string;
    summary: string;
    href: string;
    updatedAt: string;
  } | null;
  latestAuditEvent: {
    id: string;
    type: string;
    summary: string;
    href: string;
    createdAt: string;
  } | null;
  latestReceipt: {
    key: string;
    action: string;
    resourceType: string;
    resourceId: string;
    href: string;
    createdAt: string;
  } | null;
  firstPendingGovernanceAction: {
    id: string;
    type: string;
    status: string;
    title: string;
    summary: string;
    requiresApproval: boolean;
    href: string;
    updatedAt: string;
  } | null;
  firstFailedAgentEnvelope: {
    id: string;
    agentId: string;
    role: string;
    action: string;
    errorMessage: string | null;
    href: string;
    completedAt: string;
  } | null;
};

export type DashboardAiGovernanceSummary = {
  generatedAt: string;
  score: number;
  level: DashboardAiGovernanceLevel;
  levelLabel: string;
  headline: string;
  runTotal: number;
  failedRuns: number;
  completedRuns: number;
  pendingApprovals: number;
  staleApprovals: number;
  highRiskApprovals: number;
  mediumRiskApprovals: number;
  workspaceAssetTotal: number;
  duplicateAssetGroups: number;
  staleMemoryCards: number;
  untaggedMemoryCards: number;
  planEvidenceDebt: DashboardAiGovernancePlanEvidenceDebt | null;
  planEvidenceDebtScore: number;
  snapshotTrend: DashboardAiGovernanceSnapshotTrend;
  providerHealth: DashboardAiGovernanceProviderHealth[];
  providerHealthBaseline: DashboardAiGovernanceProviderHealthBaseline | null;
  workspaceAssetRepairPack: DashboardAiGovernanceWorkspaceAssetRepairPack;
  learningObservability: DashboardAiGovernanceLearningObservabilitySummary;
  providerRoutingAssignedCount: number;
  providerRoutingTotalCount: number;
  providerRoutingChecklist: Array<{
    id: string;
    title: string;
    body: string;
    href: string;
  }>;
  providerRoutingDiagnostics: AiProviderRoutingDiagnostic[];
  providerRoutingPatchSuggestions: AiProviderRoutingPatchSuggestion[];
  actionQueue: DashboardAiGovernanceActionItem[];
  issueQueue: DashboardAiGovernanceIssue[];
  criticalIssueCount: number;
  recommendations: DashboardAiGovernanceRecommendation[];
};

export type DashboardAiGovernanceExportActionState = {
  visibleActions?: readonly DashboardAiGovernanceActionItem[];
  dismissedActions?: readonly DashboardAiGovernanceActionItem[];
  completedActions?: readonly DashboardAiGovernanceActionItem[];
};

export function buildDashboardAiProviderHealthRunLogPresetDraft(
  provider: Pick<
    DashboardAiGovernanceProviderHealth,
    "label" | "providerType" | "latestError"
  >
) {
  return {
    label: `Provider 失败 · ${provider.label}`,
    sourceType: "provider-health" as const,
    sourceLabel: provider.label,
    state: {
      searchText: provider.latestError ?? provider.label,
      feature: provider.latestError?.includes("规划") ? "planning" : "all",
      status: "failed",
      providerType: provider.providerType,
      routeScope: "all",
      scope: "all",
    } satisfies AiRunLogPresetState,
  };
}

type DashboardAiGovernanceInput = {
  runs: readonly AiRunRecord[];
  workspaceAssets: AiWorkspaceAssets;
  learningCenterState?: Pick<
    LearningCenterState,
    | "latestDraftId"
    | "drafts"
    | "risks"
    | "memoryAssets"
    | "automationRecommendations"
    | "governanceActions"
    | "agentEnvelopes"
    | "auditLog"
    | "receipts"
  > | null;
  providerRoutingPreferences?: Partial<AiProviderRoutingPreferences> | null;
  providerRoutingProfiles?: Array<
    AiProviderRoutingProfile & {
      providerLabel?: string;
      model?: string;
    }
  > | null;
  planEvidenceGapQueue?: DashboardAiGovernancePlanEvidenceDebt | null;
  governanceSnapshotRecords?: readonly DashboardAiGovernanceSnapshotRecord[];
  generatedAt?: Date | string | null;
  now?: Date | string | null;
  stalePreviewMs?: number | null;
  staleMemoryMs?: number | null;
};

const RUN_LOG_HREF = buildAiRunLogHref();
const APPROVAL_INBOX_HREF = buildAiAssistantHref({
  sectionId: "ai-approval-inbox",
});
const WORKSPACE_ASSETS_HREF = buildAiAssistantHref({
  sectionId: "ai-workspace-assets",
});
const AI_CONFIG_HREF = buildAiAssistantHref({
  sectionId: "ai-provider-config",
});

function buildLearningCenterHref(input: Partial<{
  learningView: "drafts" | "governance" | "audit" | "agents" | "receipts";
  learningDraftId: string | null;
  learningGovernanceActionId: string | null;
  learningAuditEventId: string | null;
  learningAgentEnvelopeId: string | null;
  learningReceiptKey: string | null;
}> = {}) {
  return buildAiAssistantHref({
    sectionId: "ai-learning-plan-center",
    learningView: input.learningView ?? null,
    learningDraftId: input.learningDraftId ?? null,
    learningGovernanceActionId: input.learningGovernanceActionId ?? null,
    learningAuditEventId: input.learningAuditEventId ?? null,
    learningAgentEnvelopeId: input.learningAgentEnvelopeId ?? null,
    learningReceiptKey: input.learningReceiptKey ?? null,
  });
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvLine(values: readonly unknown[]) {
  return values.map(csvEscape).join(",");
}

function formatGeneratedAt(value: Date | string | null | undefined) {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date().toISOString()
    : date.toISOString();
}

function formatGeneratedDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date().toISOString().slice(0, 10)
    : date.toISOString().slice(0, 10);
}

function toDate(value: Date | string | null | undefined) {
  if (value instanceof Date) return value;
  if (!value) return new Date();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function sortByMostRecent<T>(
  items: readonly T[],
  getPrimaryTime: (item: T) => string | Date | null | undefined,
  getSecondaryTime?: (item: T) => string | Date | null | undefined
) {
  return [...items].sort(
    (left, right) =>
      toTime(getPrimaryTime(right)) - toTime(getPrimaryTime(left)) ||
      (getSecondaryTime
        ? toTime(getSecondaryTime(right)) - toTime(getSecondaryTime(left))
        : 0)
  );
}

function parseSnapshotScore(record: DashboardAiGovernanceSnapshotRecord) {
  if (typeof record.value === "number" && Number.isFinite(record.value)) {
    return clampScore(record.value);
  }
  const scoreText = record.notes?.match(/治理评分[：:\s]+(\d{1,3})/);
  if (!scoreText) return null;
  const score = Number(scoreText[1]);
  return Number.isFinite(score) ? clampScore(score) : null;
}

function parseSnapshotLevel(
  record: DashboardAiGovernanceSnapshotRecord
): DashboardAiGovernanceLevel | null {
  const levels: DashboardAiGovernanceLevel[] = [
    "critical",
    "watch",
    "stable",
    "empty",
  ];
  const tagSet = new Set(record.tags.map(tag => tag.trim().toLowerCase()));
  return levels.find(level => tagSet.has(level)) ?? null;
}

function getGovernanceLevel(
  score: number,
  hasAnyGovernanceData: boolean
): DashboardAiGovernanceLevel {
  if (!hasAnyGovernanceData) return "empty";
  if (score < 50) return "critical";
  if (score < 75) return "watch";
  return "stable";
}

export function listDashboardAiGovernanceSnapshots(
  records: readonly DashboardAiGovernanceSnapshotRecord[],
  limit = 8
) {
  return records
    .filter(record => record.recordType === "ai-governance-snapshot")
    .map(record => {
      const score = parseSnapshotScore(record);
      if (score == null) return null;
      const timestamp = toTime(record.createdAt) || toTime(record.date);
      return {
        id: record.id,
        title: record.title,
        date: record.date,
        score,
        level: parseSnapshotLevel(record),
        href: buildCustomRecordsHref({ recordId: record.id }),
        timestamp,
      } satisfies DashboardAiGovernanceSnapshot;
    })
    .filter(
      (snapshot): snapshot is DashboardAiGovernanceSnapshot => snapshot != null
    )
    .sort(
      (left, right) =>
        right.timestamp - left.timestamp ||
        right.id - left.id ||
        right.date.localeCompare(left.date)
    )
    .slice(0, limit);
}

export function buildDashboardAiGovernanceSnapshotTrend(
  records: readonly DashboardAiGovernanceSnapshotRecord[]
): DashboardAiGovernanceSnapshotTrend {
  const snapshots = listDashboardAiGovernanceSnapshots(records);
  const scores = snapshots.map(snapshot => snapshot.score);
  const latest = snapshots[0] ?? null;
  const previous = snapshots[1] ?? null;
  const scoreDelta = latest && previous ? latest.score - previous.score : null;
  const direction =
    scoreDelta == null
      ? "unknown"
      : scoreDelta > 0
        ? "up"
        : scoreDelta < 0
          ? "down"
          : "flat";

  return {
    total: snapshots.length,
    latest,
    previous,
    averageScore:
      scores.length > 0
        ? Math.round(
            scores.reduce((sum, score) => sum + score, 0) / scores.length
          )
        : 0,
    bestScore: scores.length > 0 ? Math.max(...scores) : 0,
    worstScore: scores.length > 0 ? Math.min(...scores) : 0,
    scoreDelta,
    direction,
    snapshots,
  };
}

function getProviderHealthLevel(input: {
  totalCount: number;
  failedCount: number;
  warningCount: number;
  successRate: number;
}): DashboardAiGovernanceProviderHealthLevel {
  if (input.failedCount >= 2 || input.successRate < 0.5) return "critical";
  if (
    input.failedCount > 0 ||
    input.warningCount > 0 ||
    input.successRate < 0.8
  ) {
    return "watch";
  }
  return "stable";
}

type ProviderHealthAccumulator = {
  key: string;
  label: string;
  providerType: AiRunRecord["provider"]["providerType"];
  model: string;
  totalCount: number;
  successCount: number;
  failedCount: number;
  previewReadyCount: number;
  warningCount: number;
  latestError: string | null;
  latestUpdatedAt: string | null;
  latestUpdatedTime: number;
};

type ParsedProviderHealthBaselineRow = {
  key: string;
  label: string;
  model: string;
  healthLevel: DashboardAiGovernanceProviderHealthLevel;
  successRate: number;
  failedCount: number;
  warningCount: number;
  previewReadyCount: number;
};

export function buildDashboardAiGovernanceProviderHealth(
  runs: readonly AiRunRecord[],
  limit = 6
) {
  const map = new Map<string, ProviderHealthAccumulator>();

  for (const run of runs) {
    const label = run.provider.providerLabel || "Unknown";
    const model = run.provider.model || "unknown-model";
    const key = `${run.provider.providerType}::${label}::${model}`;
    const current = map.get(key) ?? {
      key,
      label,
      providerType: run.provider.providerType,
      model,
      totalCount: 0,
      successCount: 0,
      failedCount: 0,
      previewReadyCount: 0,
      warningCount: 0,
      latestError: null,
      latestUpdatedAt: null,
      latestUpdatedTime: 0,
    };
    const updatedTime = toTime(run.updatedAt);

    current.totalCount += 1;
    if (
      run.status === "completed" ||
      run.status === "applied" ||
      run.status === "tested"
    ) {
      current.successCount += 1;
    }
    if (run.status === "failed") {
      current.failedCount += 1;
    }
    if (run.status === "preview_ready") {
      current.previewReadyCount += 1;
    }
    if (run.warnings.length > 0 || run.error) {
      current.warningCount += 1;
    }
    if (
      (run.error || run.warnings[0]) &&
      updatedTime >= current.latestUpdatedTime
    ) {
      current.latestError = run.error || run.warnings[0] || null;
      current.latestUpdatedAt = run.updatedAt;
      current.latestUpdatedTime = updatedTime;
    }
    map.set(key, current);
  }

  return Array.from(map.values())
    .map(provider => {
      const successRate =
        provider.totalCount > 0
          ? provider.successCount / provider.totalCount
          : 0;
      return {
        key: provider.key,
        label: provider.label,
        providerType: provider.providerType,
        model: provider.model,
        totalCount: provider.totalCount,
        successCount: provider.successCount,
        failedCount: provider.failedCount,
        previewReadyCount: provider.previewReadyCount,
        warningCount: provider.warningCount,
        successRate,
        healthLevel: getProviderHealthLevel({
          totalCount: provider.totalCount,
          failedCount: provider.failedCount,
          warningCount: provider.warningCount,
          successRate,
        }),
        latestError: provider.latestError,
        latestUpdatedAt: provider.latestUpdatedAt,
      } satisfies DashboardAiGovernanceProviderHealth;
    })
    .sort(
      (left, right) =>
        right.failedCount - left.failedCount ||
        right.warningCount - left.warningCount ||
        right.totalCount - left.totalCount ||
        left.label.localeCompare(right.label) ||
        left.model.localeCompare(right.model)
    )
    .slice(0, limit);
}

function parseProviderHealthLevelLabel(
  value: string
): DashboardAiGovernanceProviderHealthLevel | null {
  const normalized = value.trim();
  if (normalized === "不稳定") return "critical";
  if (normalized === "需观察") return "watch";
  if (normalized === "稳定") return "stable";
  return null;
}

function parseProviderHealthBaselineRows(
  record: DashboardAiGovernanceSnapshotRecord
) {
  const fieldValue = parseStructuredCustomRecordNotes(record.notes ?? "").meta
    ?.fieldValues.health_summary;
  const summaryText =
    typeof fieldValue === "string" && fieldValue.trim()
      ? fieldValue.trim()
      : record.notes?.trim() ?? "";
  if (!summaryText) return [] as ParsedProviderHealthBaselineRow[];

  return summaryText
    .split(/\n(?=\d+\.\s)/)
    .map(block => {
      const header = block.match(/^\d+\.\s+(.+?)\s+\/\s+(.+?)：(.+)$/m);
      const metrics = block.match(
        /总运行：(\d+)；成功率：(\d+)%；失败：(\d+)；警告：(\d+)；待审批：(\d+)/
      );
      const healthLevel = header
        ? parseProviderHealthLevelLabel(header[3] ?? "")
        : null;
      if (!header || !metrics || !healthLevel) return null;

      const label = header[1]?.trim() ?? "Unknown";
      const model = header[2]?.trim() ?? "unknown-model";
      return {
        key: `${label}::${model}`,
        label,
        model,
        healthLevel,
        successRate: Number(metrics[2] ?? 0) / 100,
        failedCount: Number(metrics[3] ?? 0),
        warningCount: Number(metrics[4] ?? 0),
        previewReadyCount: Number(metrics[5] ?? 0),
      } satisfies ParsedProviderHealthBaselineRow;
    })
    .filter(
      (row): row is ParsedProviderHealthBaselineRow => row != null
    );
}

export function buildDashboardAiGovernanceProviderHealthBaseline(input: {
  providerHealth: readonly DashboardAiGovernanceProviderHealth[];
  records: readonly DashboardAiGovernanceSnapshotRecord[];
}) {
  const baselineRecords = input.records
    .filter(record => record.recordType === "ai-provider-health-report")
    .sort(
      (left, right) =>
        toTime(right.createdAt) - toTime(left.createdAt) ||
        right.id - left.id ||
        right.date.localeCompare(left.date)
    );
  const baselineRecord = baselineRecords[0] ?? null;
  if (!baselineRecord || input.providerHealth.length === 0) {
    return null;
  }

  const baselineMap = new Map(
    parseProviderHealthBaselineRows(baselineRecord).map(row => [row.key, row])
  );
  const items = input.providerHealth.map(provider => {
    const baseline = baselineMap.get(`${provider.label}::${provider.model}`);
    const successRateDelta = baseline
      ? Math.round((provider.successRate - baseline.successRate) * 100)
      : null;
    const failedCountDelta = baseline
      ? provider.failedCount - baseline.failedCount
      : null;
    const warningCountDelta = baseline
      ? provider.warningCount - baseline.warningCount
      : null;
    const previewReadyCountDelta = baseline
      ? provider.previewReadyCount - baseline.previewReadyCount
      : null;
    const direction = !baseline
      ? "new"
      : provider.healthLevel === baseline.healthLevel &&
          successRateDelta === 0 &&
          failedCountDelta === 0 &&
          warningCountDelta === 0 &&
          previewReadyCountDelta === 0
        ? "flat"
        : provider.healthLevel === "critical" &&
            baseline.healthLevel !== "critical"
          ? "down"
          : provider.healthLevel === "stable" &&
              baseline.healthLevel !== "stable"
            ? "up"
            : successRateDelta != null && successRateDelta > 0
              ? "up"
              : successRateDelta != null && successRateDelta < 0
                ? "down"
                : "flat";

    return {
      key: provider.key,
      label: provider.label,
      model: provider.model,
      currentLevel: provider.healthLevel,
      baselineLevel: baseline?.healthLevel ?? null,
      successRateDelta,
      failedCountDelta,
      warningCountDelta,
      previewReadyCountDelta,
      direction,
    } satisfies DashboardAiGovernanceProviderHealthBaselineItem;
  });

  return {
    baselineRecord: {
      id: baselineRecord.id,
      title: baselineRecord.title,
      date: baselineRecord.date,
      href: buildCustomRecordsHref({ recordId: baselineRecord.id }),
    },
    totalReports: baselineRecords.length,
    changedCount: items.filter(item => item.direction !== "flat").length,
    regressionCount: items.filter(item => item.direction === "down").length,
    improvementCount: items.filter(item => item.direction === "up").length,
    items,
  } satisfies DashboardAiGovernanceProviderHealthBaseline;
}

export function formatDashboardAiGovernanceLevel(
  level: DashboardAiGovernanceLevel
) {
  switch (level) {
    case "critical":
      return "需要立即处理";
    case "watch":
      return "需要关注";
    case "stable":
      return "运行稳定";
    default:
      return "等待沉淀";
  }
}

function getGovernanceHeadline(level: DashboardAiGovernanceLevel) {
  switch (level) {
    case "critical":
      return "AI 工作台存在高优先级治理风险，建议先处理失败运行和高风险审批。";
    case "watch":
      return "AI 工作台整体可用，但存在积压、证据债务或资产整理任务。";
    case "stable":
      return "AI 工作台处于稳定状态，可以继续沉淀可复用资产和自动化经验。";
    default:
      return "还没有足够 AI 治理数据，先完成配置测试、审批流或资产沉淀。";
  }
}

function buildRecommendations(input: {
  failedRuns: number;
  pendingApprovals: number;
  staleApprovals: number;
  highRiskApprovals: number;
  mediumRiskApprovals: number;
  failedLearningAgentEnvelopes: number;
  latestLearningDraftId: string | null;
  latestLearningDraftTitle: string | null;
  latestLearningAuditEventId: string | null;
  latestLearningReceiptKey: string | null;
  providerRoutingAssignedCount: number;
  providerRoutingTotalCount: number;
  duplicateAssetGroups: number;
  staleMemoryCards: number;
  untaggedMemoryCards: number;
  planEvidenceDebt: DashboardAiGovernancePlanEvidenceDebt | null;
  hasAnyGovernanceData: boolean;
}) {
  const recommendations: DashboardAiGovernanceRecommendation[] = [];
  const planEvidenceHref =
    input.planEvidenceDebt?.aiTriageHref || buildAiAssistantHref();

  if (!input.hasAnyGovernanceData) {
    recommendations.push({
      id: "bootstrap-ai-governance",
      severity: "info",
      title: "先建立第一批 AI 治理数据",
      body: "建议先完成一次供应商测试、一次 Inbox 草稿审批，并保存至少一条提示词或记忆卡片。",
      href: buildAiAssistantHref(),
    });
    return recommendations;
  }

  if (input.highRiskApprovals > 0) {
    recommendations.push({
      id: "high-risk-approvals",
      severity: "critical",
      title: `先处理 ${input.highRiskApprovals} 个高风险审批`,
      body: "高风险草稿通常包含批量、覆盖、日程或目标写入，应该逐条确认后再应用。",
      href: APPROVAL_INBOX_HREF,
    });
  } else if (input.mediumRiskApprovals > 0) {
    recommendations.push({
      id: "medium-risk-approvals",
      severity: "warning",
      title: `复核 ${input.mediumRiskApprovals} 个中风险审批`,
      body: "中风险草稿建议按功能分组审批，避免长期堆积后失去上下文。",
      href: APPROVAL_INBOX_HREF,
    });
  }

  if (input.failedRuns > 0) {
    recommendations.push({
      id: "failed-runs",
      severity: "warning",
      title: `复盘 ${input.failedRuns} 次失败运行`,
      body: "优先检查 provider、模型、JSON 解析、文件读取和提示词约束是否稳定。",
      href: RUN_LOG_HREF,
    });
  }

  if (input.failedLearningAgentEnvelopes > 0) {
    recommendations.push({
      id: "failed-learning-agent-envelopes",
      severity: "warning",
      title: `复核 ${input.failedLearningAgentEnvelopes} 个失败 Agent Envelope`,
      body: "检查学习闭环中哪一步验证失败、哪个 Agent 输出不满足 schema。",
      href: buildLearningCenterHref({
        learningView: "agents",
      }),
    });
  }

  if (input.latestLearningDraftId) {
    recommendations.push({
      id: "latest-learning-draft",
      severity: "info",
      title: "查看最近学习计划草稿",
      body: input.latestLearningDraftTitle
        ? `直接打开最近草稿“${input.latestLearningDraftTitle}”，快速复核当前计划假设、步骤和治理动作。`
        : "直接打开最近草稿，快速复核当前计划假设、步骤和治理动作。",
      href: buildLearningCenterHref({
        learningView: "drafts",
        learningDraftId: input.latestLearningDraftId,
      }),
    });
  }

  if (input.latestLearningAuditEventId) {
    recommendations.push({
      id: "latest-learning-audit",
      severity: "info",
      title: "查看最近学习闭环审计轨迹",
      body: "直接打开最近一次学习闭环审计事件，快速理解状态迁移和治理动作来源。",
      href: buildLearningCenterHref({
        learningView: "audit",
        learningAuditEventId: input.latestLearningAuditEventId,
      }),
    });
  }

  if (input.latestLearningReceiptKey) {
    recommendations.push({
      id: "latest-learning-receipt",
      severity: "info",
      title: "检查最近幂等回执",
      body: "快速确认最近一次学习闭环写操作的资源类型、资源 id 和返回快照。",
      href: buildLearningCenterHref({
        learningView: "receipts",
        learningReceiptKey: input.latestLearningReceiptKey,
      }),
    });
  }

  if (
    input.providerRoutingAssignedCount > 0 &&
    input.providerRoutingAssignedCount < input.providerRoutingTotalCount
  ) {
    recommendations.push({
      id: "provider-routing-coverage",
      severity: "info",
      title: `补齐 AI 能力路由 ${input.providerRoutingAssignedCount}/${input.providerRoutingTotalCount}`,
      body: "把复盘、规划、记录提取等能力明确绑定到合适 Provider，能减少默认回退带来的波动。",
      href: buildAiAssistantHref({ sectionId: "ai-provider-config" }),
    });
  }

  if (input.staleApprovals > 0) {
    recommendations.push({
      id: "stale-approvals",
      severity: "warning",
      title: `清理 ${input.staleApprovals} 个长期未审批草稿`,
      body: "超过 24 小时的草稿更容易失去上下文，建议审批、转存为记录或放弃。",
      href: APPROVAL_INBOX_HREF,
    });
  }

  if (
    input.planEvidenceDebt &&
    (input.planEvidenceDebt.debtLevel === "critical" ||
      input.planEvidenceDebt.debtLevel === "high")
  ) {
    recommendations.push({
      id: "plan-evidence-debt",
      severity:
        input.planEvidenceDebt.debtLevel === "critical"
          ? "critical"
          : "warning",
      title: `处理 AI 计划证据债务：${input.planEvidenceDebt.debtLabel}`,
      body: `当前有 ${input.planEvidenceDebt.total} 条证据缺口，其中 ${input.planEvidenceDebt.highRiskTotal} 条高风险、${input.planEvidenceDebt.overdueTotal} 条超期。`,
      href: planEvidenceHref,
    });
  }

  if (input.duplicateAssetGroups > 0) {
    recommendations.push({
      id: "duplicate-assets",
      severity: "info",
      title: `合并 ${input.duplicateAssetGroups} 组重名资产`,
      body: "重复提示词、模板或配方会降低复用效率，建议保留最清晰版本并补充标签。",
      href: WORKSPACE_ASSETS_HREF,
    });
  }

  if (input.staleMemoryCards > 0) {
    recommendations.push({
      id: "stale-memory",
      severity: "info",
      title: `复查 ${input.staleMemoryCards} 张长期未复查记忆卡片`,
      body: "过期记忆会影响后续 AI 判断，建议确认仍有效、归档或更新结论。",
      href: WORKSPACE_ASSETS_HREF,
    });
  }

  if (input.untaggedMemoryCards > 0) {
    recommendations.push({
      id: "untagged-memory",
      severity: "info",
      title: `给 ${input.untaggedMemoryCards} 张记忆卡片补标签`,
      body: "标签能让记忆更容易被复用到复盘、规划和文件工作流。",
      href: WORKSPACE_ASSETS_HREF,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: "stable-ai-governance",
      severity: "success",
      title: "继续沉淀高价值 AI 资产",
      body: "当前没有明显治理风险，可以把成功运行沉淀为配方、提示词、模板或记忆卡片。",
      href: WORKSPACE_ASSETS_HREF,
    });
  }

  return recommendations.slice(0, 6);
}

function buildIssueQueue(input: {
  runInsights: ReturnType<typeof buildAiRunLogInsights>;
  approvalRisks: ReturnType<typeof summarizeAiApprovalRisks>;
  providerHealth: DashboardAiGovernanceProviderHealth[];
  duplicateAssetGroups: ReturnType<
    typeof buildAiWorkspaceInventory
  >["duplicateTitleGroups"];
  staleMemoryCards: ReturnType<
    typeof buildAiWorkspaceInventory
  >["staleMemoryCards"];
  planEvidenceDebt: DashboardAiGovernancePlanEvidenceDebt | null;
}) {
  const issues: DashboardAiGovernanceIssue[] = [];

  for (const provider of input.providerHealth
    .filter(item => item.healthLevel !== "stable")
    .slice(0, 2)) {
    issues.push({
      id: `provider-${provider.key}`,
      severity: provider.healthLevel === "critical" ? "critical" : "warning",
      title: `复盘接口：${provider.label} / ${provider.model}`,
      body: `成功率 ${Math.round(provider.successRate * 100)}%，失败 ${
        provider.failedCount
      }，警告 ${provider.warningCount}${
        provider.latestError ? `。最近问题：${provider.latestError}` : ""
      }`,
      href: RUN_LOG_HREF,
      source: "provider",
    });
  }

  for (const item of input.approvalRisks.highest.slice(0, 3)) {
    if (item.risk.level === "low") continue;
    issues.push({
      id: `approval-${item.run.id}`,
      severity: item.risk.level === "high" ? "critical" : "warning",
      title: `${item.risk.label}审批：${formatFeatureLabel(item.run.feature)}`,
      body: `${item.run.operations.length} 条操作，风险分 ${item.risk.score}。${
        item.risk.reasons[0]?.label ?? "需要人工确认"
      }`,
      href: buildAiAssistantHref({
        runId: item.run.id,
        sectionId: "ai-approval-inbox",
      }),
      source: "approval",
    });
  }

  for (const run of input.runInsights.topFailureRuns.slice(0, 3)) {
    if (run.status !== "failed" && !run.error) continue;
    issues.push({
      id: `run-${run.id}`,
      severity: "warning",
      title: `复盘运行：${formatFeatureLabel(run.feature)}`,
      body: `${formatRunStatus(run.status)} · ${
        run.error || run.warnings[0] || run.summary || "需要查看运行上下文"
      }`,
      href: buildAiRunLogHref({
        runId: run.id,
      }),
      source: "run",
    });
  }

  if (input.planEvidenceDebt?.nextItem) {
    issues.push({
      id: "evidence-next-gap",
      severity:
        input.planEvidenceDebt.debtLevel === "critical"
          ? "critical"
          : "warning",
      title: `补齐证据：${input.planEvidenceDebt.nextItem.title}`,
      body: input.planEvidenceDebt.nextItem.rankReason,
      href:
        input.planEvidenceDebt.nextItem.fillHref ||
        input.planEvidenceDebt.aiTriageHref ||
        buildCustomRecordsHref(),
      source: "evidence",
    });
  }

  for (const group of input.duplicateAssetGroups.slice(0, 2)) {
    issues.push({
      id: `asset-duplicate-${group.kind}-${group.title}`,
      severity: "info",
      title: `合并重名资产：${group.title}`,
      body: `${group.label} 中存在 ${group.count} 个同名条目，建议保留最清晰版本。`,
      href: WORKSPACE_ASSETS_HREF,
      source: "asset",
    });
  }

  for (const card of input.staleMemoryCards.slice(0, 2)) {
    issues.push({
      id: `memory-stale-${card.id}`,
      severity: "info",
      title: `复查记忆：${card.title}`,
      body: card.summary || "这张记忆长期未复查，可能影响后续 AI 判断。",
      href: WORKSPACE_ASSETS_HREF,
      source: "memory",
    });
  }

  return issues.slice(0, 8);
}

function buildActionQueue(input: {
  highRiskApprovals: number;
  mediumRiskApprovals: number;
  failedRuns: number;
  pendingLearningDraftApprovals: number;
  pendingLearningRiskReviews: number;
  pendingLearningMemoryReviews: number;
  pendingLearningAutomationReviews: number;
  firstLearningDraftApprovalAction: DashboardAiGovernanceInput["learningCenterState"] extends infer T
    ? T extends { governanceActions: infer A }
      ? A extends readonly (infer I)[]
        ? I | null
        : null
      : null
    : null;
  firstLearningRiskReviewAction: DashboardAiGovernanceInput["learningCenterState"] extends infer T
    ? T extends { governanceActions: infer A }
      ? A extends readonly (infer I)[]
        ? I | null
        : null
      : null
    : null;
  firstLearningMemoryReviewAction: DashboardAiGovernanceInput["learningCenterState"] extends infer T
    ? T extends { governanceActions: infer A }
      ? A extends readonly (infer I)[]
        ? I | null
        : null
      : null
    : null;
  firstLearningAutomationReviewAction: DashboardAiGovernanceInput["learningCenterState"] extends infer T
    ? T extends { governanceActions: infer A }
      ? A extends readonly (infer I)[]
        ? I | null
        : null
      : null
    : null;
  failedLearningAgentEnvelopeCount: number;
  firstFailedLearningAgentEnvelope: DashboardAiGovernanceInput["learningCenterState"] extends infer T
    ? T extends { agentEnvelopes: infer A }
      ? A extends readonly (infer I)[]
        ? I | null
        : null
      : null
    : null;
  providerRoutingPatchSuggestions: DashboardAiGovernanceSummary["providerRoutingPatchSuggestions"];
  planEvidenceDebt: DashboardAiGovernancePlanEvidenceDebt | null;
  workspaceAssetRepairPack: DashboardAiGovernanceWorkspaceAssetRepairPack;
}) {
  const actions: DashboardAiGovernanceActionItem[] = [];

  if (input.highRiskApprovals > 0) {
    actions.push({
      id: "action-approvals-high-risk",
      severity: "critical",
      title: `审批 ${input.highRiskApprovals} 个高风险草稿`,
      body: "逐条人工确认后再应用，避免覆盖计划、日程或记录。",
      href: APPROVAL_INBOX_HREF,
      track: "approval",
      mode: "manual-review",
      effort: "standard",
      dismissible: true,
    });
  } else if (input.mediumRiskApprovals > 0) {
    actions.push({
      id: "action-approvals-medium-risk",
      severity: "warning",
      title: `复核 ${input.mediumRiskApprovals} 个中风险草稿`,
      body: "按功能分组快速确认，避免草稿长期积压后失去上下文。",
      href: APPROVAL_INBOX_HREF,
      track: "approval",
      mode: "manual-review",
      effort: "quick",
      dismissible: true,
    });
  }

  if (input.failedRuns > 0) {
    actions.push({
      id: "action-failed-runs",
      severity: "warning",
      title: `复盘 ${input.failedRuns} 次失败运行`,
      body: "优先定位 provider、JSON 解析、文件上下文或提示词约束问题。",
      href: RUN_LOG_HREF,
      track: "run",
      mode: "manual-review",
      effort: "standard",
      dismissible: true,
    });
  }

  if (input.pendingLearningDraftApprovals > 0) {
    actions.push({
      id: "action-learning-draft-approvals",
      severity: input.pendingLearningDraftApprovals > 1 ? "critical" : "warning",
      title: `审批 ${input.pendingLearningDraftApprovals} 个学习计划草稿`,
      body: "确认目标、风险和记忆沉淀后，再允许计划进入执行阶段。",
      href: buildLearningCenterHref({
        learningView: "governance",
        learningDraftId: input.firstLearningDraftApprovalAction?.draftId ?? null,
        learningGovernanceActionId:
          input.firstLearningDraftApprovalAction?.id ?? null,
      }),
      track: "approval",
      mode: "manual-review",
      effort: "standard",
      dismissible: true,
    });
  }

  if (input.pendingLearningRiskReviews > 0) {
    actions.push({
      id: "action-learning-risk-reviews",
      severity: "critical",
      title: `复核 ${input.pendingLearningRiskReviews} 个学习风险治理动作`,
      body: "这些高风险项会直接影响计划执行，优先确认缓解措施是否充分。",
      href: buildLearningCenterHref({
        learningView: "governance",
        learningDraftId: input.firstLearningRiskReviewAction?.draftId ?? null,
        learningGovernanceActionId:
          input.firstLearningRiskReviewAction?.id ?? null,
      }),
      track: "approval",
      mode: "manual-review",
      effort: "standard",
      dismissible: true,
    });
  }

  if (input.pendingLearningMemoryReviews > 0) {
    actions.push({
      id: "action-learning-memory-reviews",
      severity: "info",
      title: `整理 ${input.pendingLearningMemoryReviews} 个记忆沉淀治理动作`,
      body: "优先确认哪些记忆资产应保留到下一轮计划，避免沉淀后无人复查。",
      href: buildLearningCenterHref({
        learningView: "governance",
        learningDraftId: input.firstLearningMemoryReviewAction?.draftId ?? null,
        learningGovernanceActionId:
          input.firstLearningMemoryReviewAction?.id ?? null,
      }),
      track: "asset",
      mode: "guided-ai",
      effort: "quick",
      dismissible: true,
    });
  }

  if (input.pendingLearningAutomationReviews > 0) {
    actions.push({
      id: "action-learning-automation-reviews",
      severity: "warning",
      title: `处理 ${input.pendingLearningAutomationReviews} 个学习自动化建议`,
      body: "批准后会写入 automation rules；如不适合当前节奏，可先忽略或撤销。",
      href: buildLearningCenterHref({
        learningView: "governance",
        learningDraftId:
          input.firstLearningAutomationReviewAction?.draftId ?? null,
        learningGovernanceActionId:
          input.firstLearningAutomationReviewAction?.id ?? null,
      }),
      track: "approval",
      mode: "direct-fix",
      effort: "quick",
      dismissible: true,
    });
  }

  if (input.failedLearningAgentEnvelopeCount > 0) {
    actions.push({
      id: "action-learning-agent-failures",
      severity: "warning",
      title: `检查 ${input.failedLearningAgentEnvelopeCount} 个失败 Agent Envelope`,
      body: "直接定位学习闭环里失败的 Agent 执行记录，复查输入、输出和校验问题。",
      href: buildLearningCenterHref({
        learningView: "agents",
        learningAgentEnvelopeId:
          input.firstFailedLearningAgentEnvelope?.id ?? null,
      }),
      track: "run",
      mode: "manual-review",
      effort: "quick",
      dismissible: true,
    });
  }

  if (input.providerRoutingPatchSuggestions.length > 0) {
    const reassignCount = input.providerRoutingPatchSuggestions.filter(
      item => item.mode === "reassign"
    ).length;
    actions.push({
      id: "action-routing-patch",
      severity: reassignCount > 0 ? "warning" : "info",
      title: `应用 ${input.providerRoutingPatchSuggestions.length} 个建议路由补丁`,
      body:
        reassignCount > 0
          ? `其中 ${reassignCount} 个属于失败率偏高能力域的重分配。`
          : "优先补齐未指定 Provider 的能力域路由覆盖。",
      href: AI_CONFIG_HREF,
      track: "routing",
      mode: "direct-fix",
      effort: "quick",
      dismissible: true,
    });
  }

  if (input.planEvidenceDebt?.nextItem) {
    actions.push({
      id: "action-plan-evidence-next",
      severity:
        input.planEvidenceDebt.debtLevel === "critical" ? "critical" : "warning",
      title: `补齐证据：${input.planEvidenceDebt.nextItem.title}`,
      body: `${input.planEvidenceDebt.nextItem.nextActionLabel} · ${input.planEvidenceDebt.nextItem.effortLabel} · ${input.planEvidenceDebt.nextItem.confirmationLabel}`,
      href:
        input.planEvidenceDebt.nextItem.fillHref ||
        input.planEvidenceDebt.aiTriageHref ||
        buildCustomRecordsHref(),
      track: "evidence",
      mode: "direct-fix",
      effort:
        input.planEvidenceDebt.nextItem.effortLabel.includes("5")
          ? "quick"
          : input.planEvidenceDebt.nextItem.effortLabel.includes("15")
            ? "standard"
            : "deep",
      dismissible: true,
    });
  }

  if (
    input.workspaceAssetRepairPack.duplicateGroups.length > 0 ||
    input.workspaceAssetRepairPack.staleMemoryCards.length > 0 ||
    input.workspaceAssetRepairPack.untaggedMemoryCards.length > 0
  ) {
    actions.push({
      id: "action-workspace-assets",
      severity: "info",
      title: "整理 AI 工作区资产",
      body: `重名 ${input.workspaceAssetRepairPack.duplicateGroups.length} 组，待复查记忆 ${input.workspaceAssetRepairPack.staleMemoryCards.length} 张，无标签记忆 ${input.workspaceAssetRepairPack.untaggedMemoryCards.length} 张。`,
      href: input.workspaceAssetRepairPack.inventoryReviewHref,
      track: "asset",
      mode: "guided-ai",
      effort: "standard",
      dismissible: true,
    });
  }

  const severityRank = {
    critical: 0,
    warning: 1,
    info: 2,
    success: 3,
  } as const;
  const effortRank = {
    quick: 0,
    standard: 1,
    deep: 2,
  } as const;

  return actions
    .sort(
      (left, right) =>
        severityRank[left.severity] - severityRank[right.severity] ||
        effortRank[left.effort] - effortRank[right.effort] ||
        left.title.localeCompare(right.title)
    )
    .slice(0, 6);
}

function summarizeLearningGovernanceState(
  state?: DashboardAiGovernanceInput["learningCenterState"]
) {
  const pendingActions = sortByMostRecent(
    state?.governanceActions.filter(action => action.status === "pending") ?? [],
    action => action.updatedAt,
    action => action.createdAt
  );
  const firstDraftApproval =
    pendingActions.find(action => action.type === "approve-draft") ?? null;
  const firstRiskReview =
    pendingActions.find(action => action.type === "review-risk") ?? null;
  const firstMemoryReview =
    pendingActions.find(action => action.type === "review-memory") ?? null;
  const firstAutomationReview =
    pendingActions.find(action => action.type === "review-automation") ?? null;
  return {
    pendingActions,
    pendingLearningDraftApprovals: pendingActions.filter(
      action => action.type === "approve-draft"
    ).length,
    pendingLearningRiskReviews: pendingActions.filter(
      action => action.type === "review-risk"
    ).length,
    pendingLearningMemoryReviews: pendingActions.filter(
      action => action.type === "review-memory"
    ).length,
    pendingLearningAutomationReviews: pendingActions.filter(
      action => action.type === "review-automation"
    ).length,
    firstDraftApproval,
    firstRiskReview,
    firstMemoryReview,
    firstAutomationReview,
  };
}

function summarizeLearningObservabilityState(
  state?: DashboardAiGovernanceInput["learningCenterState"]
) {
  const drafts = sortByMostRecent(
    state?.drafts ?? [],
    draft => draft.updatedAt,
    draft => draft.createdAt
  );
  const auditLog = sortByMostRecent(
    state?.auditLog ?? [],
    event => event.createdAt
  );
  const governanceActions = sortByMostRecent(
    state?.governanceActions ?? [],
    action => action.updatedAt,
    action => action.createdAt
  );
  const agentEnvelopes = sortByMostRecent(
    state?.agentEnvelopes ?? [],
    envelope => envelope.log.completedAt,
    envelope => envelope.createdAt
  );
  const receipts = sortByMostRecent(
    state?.receipts ?? [],
    receipt => receipt.createdAt
  );
  const latestDraft = state?.latestDraftId
    ? drafts.find(draft => draft.id === state.latestDraftId) ?? drafts[0] ?? null
    : drafts[0] ?? null;
  const pendingGovernanceActions = governanceActions.filter(
    action => action.status === "pending"
  );
  const failedAgentEnvelopes = agentEnvelopes.filter(
    envelope => envelope.status === "failed"
  );
  return {
    latestDraft,
    latestAuditEvent: auditLog[0] ?? null,
    latestReceipt: receipts[0] ?? null,
    draftCount: drafts.length,
    auditEventCount: auditLog.length,
    receiptCount: receipts.length,
    pendingGovernanceActionCount: pendingGovernanceActions.length,
    firstPendingGovernanceAction: pendingGovernanceActions[0] ?? null,
    failedAgentEnvelopeCount: failedAgentEnvelopes.length,
    firstFailedAgentEnvelope: failedAgentEnvelopes[0] ?? null,
  };
}

function buildLearningObservabilitySummary(
  state?: DashboardAiGovernanceInput["learningCenterState"]
): DashboardAiGovernanceLearningObservabilitySummary {
  const raw = summarizeLearningObservabilityState(state);
  return {
    draftCount: raw.draftCount,
    auditEventCount: raw.auditEventCount,
    receiptCount: raw.receiptCount,
    failedAgentEnvelopeCount: raw.failedAgentEnvelopeCount,
    pendingGovernanceActionCount: raw.pendingGovernanceActionCount,
    latestDraft: raw.latestDraft
      ? {
          id: raw.latestDraft.id,
          title: raw.latestDraft.title,
          state: raw.latestDraft.state,
          summary: raw.latestDraft.summary,
          href: buildLearningCenterHref({
            learningView: "drafts",
            learningDraftId: raw.latestDraft.id,
          }),
          updatedAt: raw.latestDraft.updatedAt,
        }
      : null,
    latestAuditEvent: raw.latestAuditEvent
      ? {
          id: raw.latestAuditEvent.id,
          type: raw.latestAuditEvent.type,
          summary: raw.latestAuditEvent.summary,
          href: buildLearningCenterHref({
            learningView: "audit",
            learningAuditEventId: raw.latestAuditEvent.id,
          }),
          createdAt: raw.latestAuditEvent.createdAt,
        }
      : null,
    latestReceipt: raw.latestReceipt
      ? {
          key: raw.latestReceipt.idempotencyKey,
          action: raw.latestReceipt.action,
          resourceType: raw.latestReceipt.resourceType,
          resourceId: raw.latestReceipt.resourceId,
          href: buildLearningCenterHref({
            learningView: "receipts",
            learningReceiptKey: raw.latestReceipt.idempotencyKey,
          }),
          createdAt: raw.latestReceipt.createdAt,
        }
      : null,
    firstPendingGovernanceAction: raw.firstPendingGovernanceAction
      ? {
          id: raw.firstPendingGovernanceAction.id,
          type: raw.firstPendingGovernanceAction.type,
          status: raw.firstPendingGovernanceAction.status,
          title: raw.firstPendingGovernanceAction.title,
          summary: raw.firstPendingGovernanceAction.summary,
          requiresApproval: raw.firstPendingGovernanceAction.requiresApproval,
          href: buildLearningCenterHref({
            learningView: "governance",
            learningDraftId: raw.firstPendingGovernanceAction.draftId,
            learningGovernanceActionId: raw.firstPendingGovernanceAction.id,
          }),
          updatedAt: raw.firstPendingGovernanceAction.updatedAt,
        }
      : null,
    firstFailedAgentEnvelope: raw.firstFailedAgentEnvelope
      ? {
          id: raw.firstFailedAgentEnvelope.id,
          agentId: raw.firstFailedAgentEnvelope.agent.id,
          role: raw.firstFailedAgentEnvelope.agent.role,
          action: raw.firstFailedAgentEnvelope.action,
          errorMessage: raw.firstFailedAgentEnvelope.error?.message ?? null,
          href: buildLearningCenterHref({
            learningView: "agents",
            learningAgentEnvelopeId: raw.firstFailedAgentEnvelope.id,
          }),
          completedAt: raw.firstFailedAgentEnvelope.log.completedAt,
        }
      : null,
  };
}

export function buildDashboardAiGovernanceSummary(
  input: DashboardAiGovernanceInput
): DashboardAiGovernanceSummary {
  const now = input.now ?? new Date();
  const learningGovernance = summarizeLearningGovernanceState(
    input.learningCenterState
  );
  const learningObservabilitySummary = buildLearningObservabilitySummary(
    input.learningCenterState
  );
  const learningObservability = summarizeLearningObservabilityState(
    input.learningCenterState
  );
  const runInsights = buildAiRunLogInsights(input.runs, {
    now,
    staleMs: input.stalePreviewMs ?? undefined,
  });
  const approvalRisks = summarizeAiApprovalRisks(input.runs, {
    now: toDate(now),
    staleMs: input.stalePreviewMs ?? undefined,
  });
  const workspaceInventory = buildAiWorkspaceInventory({
    assets: input.workspaceAssets,
    now,
    staleMemoryMs: input.staleMemoryMs ?? undefined,
  });
  const workspaceAssetRepairPack = {
    duplicateGroups: workspaceInventory.duplicateTitleGroups.slice(0, 4),
    staleMemoryCards: workspaceInventory.staleMemoryCards
      .slice(0, 4)
      .map(card => ({
        id: card.id,
        title: card.title,
        summary: card.summary,
        updatedAt: card.updatedAt,
        lastReviewedAt: card.lastReviewedAt,
      })),
    untaggedMemoryCards: workspaceInventory.untaggedMemoryCards
      .slice(0, 4)
      .map(card => ({
        id: card.id,
        title: card.title,
        summary: card.summary,
      })),
    recommendations: workspaceInventory.recommendations.slice(0, 3),
    inventoryReviewHref: buildAiWorkspaceInventoryReviewHref({
      assets: input.workspaceAssets,
      now,
    }),
  } satisfies DashboardAiGovernanceWorkspaceAssetRepairPack;
  const snapshotTrend = buildDashboardAiGovernanceSnapshotTrend(
    input.governanceSnapshotRecords ?? []
  );
  const providerHealth = buildDashboardAiGovernanceProviderHealth(input.runs);
  const providerRoutingDiagnostics = buildAiProviderRoutingDiagnostics({
    profiles: input.providerRoutingProfiles ?? [],
    routingPreferences: {
      configTest: null,
      preview: null,
      records: null,
      analysis: null,
      review: null,
      planning: null,
      memory: null,
      alerts: null,
      workflow: null,
      ...(input.providerRoutingPreferences ?? {}),
    },
    runs: [...input.runs].sort(
      (left, right) =>
        toTime(right.updatedAt) - toTime(left.updatedAt) ||
        toTime(right.createdAt) - toTime(left.createdAt) ||
        right.id.localeCompare(left.id)
    ),
  }).filter(item => item.isUnassigned || item.hasHighFailureRatio);
  const providerRoutingPatchSuggestions =
    buildAiProviderRoutingPatchSuggestions(providerRoutingDiagnostics);
  const providerHealthBaseline = buildDashboardAiGovernanceProviderHealthBaseline(
    {
      providerHealth,
      records: input.governanceSnapshotRecords ?? [],
    }
  );
  const providerRoutingAssignedCount = Object.values(
    input.providerRoutingPreferences ?? {}
  ).filter(Boolean).length;
  const providerRoutingTotalCount = 9;
  const providerRoutingChecklist = [
    providerRoutingAssignedCount < providerRoutingTotalCount
      ? {
          id: "routing-coverage",
          title: `补齐路由覆盖 ${providerRoutingAssignedCount}/${providerRoutingTotalCount}`,
          body: "优先给复盘、规划、记录提取等高频能力指定首选 Provider。",
          href: buildAiAssistantHref({ sectionId: "ai-provider-config" }),
        }
      : null,
    runInsights.failedCount > 0
      ? {
          id: "routing-failures",
          title: `复核 ${runInsights.failedCount} 次失败运行的路由归属`,
          body: "检查失败的能力是否应切换到更稳定或更擅长该任务的 Provider。",
          href: RUN_LOG_HREF,
        }
      : null,
    providerRoutingAssignedCount > 0
      ? {
          id: "routing-review",
          title: "检查已分配能力的最近执行体检",
          body: "确认最近失败偏高的能力没有持续指向不合适的 Provider。",
          href: buildAiAssistantHref({ sectionId: "ai-provider-config" }),
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));
  const planEvidenceDebt = input.planEvidenceGapQueue ?? null;
  const planEvidenceDebtScore = planEvidenceDebt?.debtScore ?? 0;

  const hasAnyGovernanceData =
    runInsights.totalCount > 0 ||
    workspaceInventory.total > 0 ||
    (planEvidenceDebt?.total ?? 0) > 0 ||
    learningGovernance.pendingActions.length > 0 ||
    learningObservability.draftCount > 0 ||
    learningObservability.auditEventCount > 0 ||
    learningObservability.receiptCount > 0 ||
    learningObservability.failedAgentEnvelopeCount > 0 ||
    learningObservability.pendingGovernanceActionCount > 0;

  const penalty =
    Math.min(30, runInsights.failedCount * 10) +
    Math.min(24, runInsights.stalePreviewCount * 8) +
    Math.min(30, approvalRisks.high * 15) +
    Math.min(18, approvalRisks.medium * 6) +
    Math.min(16, learningGovernance.pendingLearningDraftApprovals * 8) +
    Math.min(20, learningGovernance.pendingLearningRiskReviews * 10) +
    Math.min(8, learningGovernance.pendingLearningMemoryReviews * 4) +
    Math.min(12, learningGovernance.pendingLearningAutomationReviews * 6) +
    Math.min(15, workspaceInventory.duplicateTitleGroups.length * 5) +
    Math.min(15, workspaceInventory.staleMemoryCards.length * 5) +
    Math.min(9, workspaceInventory.untaggedMemoryCards.length * 3) +
    Math.min(35, Math.round(planEvidenceDebtScore * 0.35));
  const score = hasAnyGovernanceData ? clampScore(100 - penalty) : 0;
  const level = getGovernanceLevel(score, hasAnyGovernanceData);
  const recommendations = buildRecommendations({
    failedRuns: runInsights.failedCount,
    pendingApprovals: approvalRisks.total,
    staleApprovals: runInsights.stalePreviewCount,
    highRiskApprovals: approvalRisks.high,
    mediumRiskApprovals: approvalRisks.medium,
    failedLearningAgentEnvelopes:
      learningObservability.failedAgentEnvelopeCount,
    latestLearningDraftId: learningObservability.latestDraft?.id ?? null,
    latestLearningDraftTitle: learningObservability.latestDraft?.title ?? null,
    latestLearningAuditEventId:
      learningObservability.latestAuditEvent?.id ?? null,
    latestLearningReceiptKey:
      learningObservability.latestReceipt?.idempotencyKey ?? null,
    providerRoutingAssignedCount,
    providerRoutingTotalCount,
    duplicateAssetGroups: workspaceInventory.duplicateTitleGroups.length,
    staleMemoryCards: workspaceInventory.staleMemoryCards.length,
    untaggedMemoryCards: workspaceInventory.untaggedMemoryCards.length,
    planEvidenceDebt,
    hasAnyGovernanceData,
  });
  const issueQueue = [
    ...buildIssueQueue({
      runInsights,
      approvalRisks,
      providerHealth,
      duplicateAssetGroups: workspaceInventory.duplicateTitleGroups,
      staleMemoryCards: workspaceInventory.staleMemoryCards,
      planEvidenceDebt,
    }),
    ...(learningGovernance.pendingLearningDraftApprovals > 0
      ? [
          {
            id: "issue-learning-draft-approvals",
            severity:
              learningGovernance.pendingLearningDraftApprovals > 1
                ? ("warning" as const)
                : ("info" as const),
            title: `有 ${learningGovernance.pendingLearningDraftApprovals} 个学习计划草稿待审批`,
            body: "学习计划闭环已经生成草稿，但还未完成人工确认。",
            href: buildLearningCenterHref({
              learningView: "governance",
              learningDraftId: learningGovernance.firstDraftApproval?.draftId ?? null,
              learningGovernanceActionId:
                learningGovernance.firstDraftApproval?.id ?? null,
            }),
            source: "approval" as const,
          },
        ]
      : []),
    ...(learningGovernance.pendingLearningRiskReviews > 0
      ? [
          {
            id: "issue-learning-risk-reviews",
            severity: "critical" as const,
            title: `有 ${learningGovernance.pendingLearningRiskReviews} 个高风险治理动作待复核`,
            body: "这些风险动作若长期积压，会影响学习计划的安全执行。",
            href: buildLearningCenterHref({
              learningView: "governance",
              learningDraftId: learningGovernance.firstRiskReview?.draftId ?? null,
              learningGovernanceActionId:
                learningGovernance.firstRiskReview?.id ?? null,
            }),
            source: "approval" as const,
          },
        ]
      : []),
    ...(learningGovernance.pendingLearningMemoryReviews > 0
      ? [
          {
            id: "issue-learning-memory-reviews",
            severity: "info" as const,
            title: `有 ${learningGovernance.pendingLearningMemoryReviews} 个记忆沉淀动作待整理`,
            body: "建议把高价值记忆资产尽快确认，避免下一轮计划缺少可复用上下文。",
            href: buildLearningCenterHref({
              learningView: "governance",
              learningDraftId:
                learningGovernance.firstMemoryReview?.draftId ?? null,
              learningGovernanceActionId:
                learningGovernance.firstMemoryReview?.id ?? null,
            }),
            source: "memory" as const,
          },
        ]
      : []),
    ...(learningGovernance.pendingLearningAutomationReviews > 0
      ? [
          {
            id: "issue-learning-automation-reviews",
            severity: "warning" as const,
            title: `有 ${learningGovernance.pendingLearningAutomationReviews} 个学习自动化建议待处理`,
            body: "自动化建议若不及时处理，长期闭环节奏就不会真正生效。",
            href: buildLearningCenterHref({
              learningView: "governance",
              learningDraftId:
                learningGovernance.firstAutomationReview?.draftId ?? null,
              learningGovernanceActionId:
                learningGovernance.firstAutomationReview?.id ?? null,
            }),
            source: "approval" as const,
          },
        ]
      : []),
  ];
  const actionQueue = buildActionQueue({
    highRiskApprovals: approvalRisks.high,
    mediumRiskApprovals: approvalRisks.medium,
    failedRuns: runInsights.failedCount,
    pendingLearningDraftApprovals:
      learningGovernance.pendingLearningDraftApprovals,
    pendingLearningRiskReviews:
      learningGovernance.pendingLearningRiskReviews,
    pendingLearningMemoryReviews:
      learningGovernance.pendingLearningMemoryReviews,
    pendingLearningAutomationReviews:
      learningGovernance.pendingLearningAutomationReviews,
    firstLearningDraftApprovalAction: learningGovernance.firstDraftApproval,
    firstLearningRiskReviewAction: learningGovernance.firstRiskReview,
    firstLearningMemoryReviewAction: learningGovernance.firstMemoryReview,
    firstLearningAutomationReviewAction:
      learningGovernance.firstAutomationReview,
    failedLearningAgentEnvelopeCount:
      learningObservability.failedAgentEnvelopeCount,
    firstFailedLearningAgentEnvelope:
      learningObservability.firstFailedAgentEnvelope,
    providerRoutingPatchSuggestions,
    planEvidenceDebt,
    workspaceAssetRepairPack,
  });

  if (learningGovernance.pendingActions.length > 0) {
    recommendations.unshift({
      id: "learning-governance-pending",
      severity:
        learningGovernance.pendingLearningRiskReviews > 0 ? "critical" : "warning",
      title: `处理 ${learningGovernance.pendingActions.length} 项学习治理动作`,
      body: "到审批中心统一处理学习计划草稿、风险复核、记忆沉淀和自动化建议。",
      href: buildLearningCenterHref({
        learningView: "governance",
        learningDraftId:
          learningGovernance.firstDraftApproval?.draftId ??
          learningGovernance.firstRiskReview?.draftId ??
          learningGovernance.firstMemoryReview?.draftId ??
          learningGovernance.firstAutomationReview?.draftId ??
          null,
        learningGovernanceActionId:
          learningGovernance.firstRiskReview?.id ??
          learningGovernance.firstDraftApproval?.id ??
          learningGovernance.firstMemoryReview?.id ??
          learningGovernance.firstAutomationReview?.id ??
          null,
      }),
    });
  }

  return {
    generatedAt: formatGeneratedAt(input.generatedAt),
    score,
    level,
    levelLabel: formatDashboardAiGovernanceLevel(level),
    headline: getGovernanceHeadline(level),
    runTotal: runInsights.totalCount,
    failedRuns: runInsights.failedCount,
    completedRuns: runInsights.completedCount + runInsights.appliedCount,
    pendingApprovals: approvalRisks.total,
    staleApprovals: runInsights.stalePreviewCount,
    highRiskApprovals: approvalRisks.high,
    mediumRiskApprovals: approvalRisks.medium,
    workspaceAssetTotal: workspaceInventory.total,
    duplicateAssetGroups: workspaceInventory.duplicateTitleGroups.length,
    staleMemoryCards: workspaceInventory.staleMemoryCards.length,
    untaggedMemoryCards: workspaceInventory.untaggedMemoryCards.length,
    planEvidenceDebt,
    planEvidenceDebtScore,
    snapshotTrend,
    providerHealth,
    providerHealthBaseline,
    workspaceAssetRepairPack,
    learningObservability: learningObservabilitySummary,
    providerRoutingAssignedCount,
    providerRoutingTotalCount,
    providerRoutingChecklist,
    providerRoutingDiagnostics,
    providerRoutingPatchSuggestions,
    actionQueue,
    issueQueue,
    criticalIssueCount:
      runInsights.failedCount +
      approvalRisks.high +
      learningGovernance.pendingLearningRiskReviews +
      (planEvidenceDebt?.debtLevel === "critical" ? 1 : 0),
    recommendations,
  };
}

function getDashboardAiGovernanceExportActionState(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const visibleActions = actionState?.visibleActions ?? summary.actionQueue;
  const dismissedActions = actionState?.dismissedActions ?? [];
  const completedActions = actionState?.completedActions ?? [];
  return {
    visibleActions,
    dismissedActions,
    completedActions,
    visibleSummary: buildDashboardAiGovernanceActionQueueSummary(visibleActions),
  };
}

export function formatDashboardAiGovernanceMarkdown(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const {
    visibleActions,
    dismissedActions,
    completedActions,
    visibleSummary,
  } = getDashboardAiGovernanceExportActionState(summary, actionState);
  const lines = [
    "# YurriTime Dashboard AI 治理概览",
    "",
    `- 治理评分：${summary.score}/100（${summary.levelLabel}）`,
    `- 运行总数：${summary.runTotal}`,
    `- 成功写入/完成：${summary.completedRuns}`,
    `- 失败运行：${summary.failedRuns}`,
    `- 待审批草稿：${summary.pendingApprovals}`,
    `- 高风险审批：${summary.highRiskApprovals}`,
    `- 中风险审批：${summary.mediumRiskApprovals}`,
    `- 长期未审批：${summary.staleApprovals}`,
    `- 工作区资产：${summary.workspaceAssetTotal}`,
    `- 重名资产组：${summary.duplicateAssetGroups}`,
    `- 长期未复查记忆：${summary.staleMemoryCards}`,
    `- 无标签记忆：${summary.untaggedMemoryCards}`,
    `- 计划证据债务：${summary.planEvidenceDebtScore}`,
    `- 治理快照数：${summary.snapshotTrend.total}`,
    `- 最近快照：${summary.snapshotTrend.latest?.score ?? "无"}`,
    `- 快照均分：${summary.snapshotTrend.averageScore}`,
    `- 处置队列：${summary.issueQueue.length}`,
    `- 行动队列：${visibleActions.length}`,
    `- 行动队列摘要：${formatDashboardAiGovernanceActionQueueSummary(
      visibleSummary
    )}`,
    `- 已暂隐行动：${dismissedActions.length}`,
    `- 已处理行动：${completedActions.length}`,
    `- Provider 数：${summary.providerHealth.length}`,
    `- 学习审计事件：${summary.learningObservability.auditEventCount}`,
    `- 学习失败 Agent：${summary.learningObservability.failedAgentEnvelopeCount}`,
    `- 学习幂等回执：${summary.learningObservability.receiptCount}`,
    `- 资产修复包建议：${summary.workspaceAssetRepairPack.recommendations.length}`,
    `- 路由覆盖：${summary.providerRoutingAssignedCount}/${summary.providerRoutingTotalCount}`,
    `- 路由缺口/异常：${summary.providerRoutingDiagnostics.length}`,
    `- 建议路由补丁：${summary.providerRoutingPatchSuggestions.length}`,
    `- 生成时间：${summary.generatedAt}`,
    "",
    "## 判断",
    summary.headline,
    "",
    "## 优先建议",
    ...summary.recommendations.map(
      item => `- [${item.severity}] ${item.title}：${item.body}`
    ),
  ];

  if (summary.issueQueue.length > 0) {
    lines.push(
      "",
      "## 处置队列",
      ...summary.issueQueue.map(
        item => `- [${item.severity}] ${item.title}：${item.body}`
      )
    );
  }

  if (summary.providerHealth.length > 0) {
    lines.push(
      "",
      "## Provider 健康",
      ...summary.providerHealth.map(
        item =>
          `- [${formatDashboardAiGovernanceProviderHealthLevel(
            item.healthLevel
          )}] ${item.label} / ${item.model}：成功率 ${Math.round(
            item.successRate * 100
          )}%，失败 ${item.failedCount}，警告 ${item.warningCount}，待审批 ${
            item.previewReadyCount
          }${item.latestError ? `，最近问题：${item.latestError}` : ""}`
      )
    );
  }

  if (visibleActions.length > 0) {
    lines.push(
      "",
      "## 治理行动队列",
      `- 执行摘要：${formatDashboardAiGovernanceActionQueueSummary(
        visibleSummary
      )}`,
      ...visibleActions.map(
        item =>
          `- [${item.severity}] ${item.title} / ${formatDashboardAiGovernanceActionTrack(
            item.track
          )} / ${formatDashboardAiGovernanceActionMode(
            item.mode
          )} / ${formatDashboardAiGovernanceActionEffort(item.effort)}：${
            item.body
          }`
      )
    );
  }

  if (dismissedActions.length > 0) {
    lines.push(
      "",
      "## 已暂隐行动",
      ...dismissedActions.map(
        item =>
          `- [${item.severity}] ${item.title} / ${formatDashboardAiGovernanceActionTrack(
            item.track
          )} / ${formatDashboardAiGovernanceActionMode(
            item.mode
          )} / ${formatDashboardAiGovernanceActionEffort(item.effort)}`
      )
    );
  }

  if (completedActions.length > 0) {
    lines.push(
      "",
      "## 已处理行动",
      ...completedActions.map(
        item =>
          `- [${item.severity}] ${item.title} / ${formatDashboardAiGovernanceActionTrack(
            item.track
          )} / ${formatDashboardAiGovernanceActionMode(
            item.mode
          )} / ${formatDashboardAiGovernanceActionEffort(item.effort)}`
      )
    );
  }

  if (summary.providerHealthBaseline?.baselineRecord) {
    lines.push(
      "",
      "## Provider 基线对比",
      `- 最近基线：${summary.providerHealthBaseline.baselineRecord.title}`,
      `- 变化接口：${summary.providerHealthBaseline.changedCount}`,
      `- 回退接口：${summary.providerHealthBaseline.regressionCount}`,
      `- 改善接口：${summary.providerHealthBaseline.improvementCount}`,
      ...summary.providerHealthBaseline.items.map(
        item =>
          `- ${item.label} / ${item.model} / 方向 ${item.direction} / 成功率变化 ${
            item.successRateDelta == null ? "新接口" : `${item.successRateDelta}%`
          } / 失败变化 ${
            item.failedCountDelta == null ? "新接口" : item.failedCountDelta
          } / 警告变化 ${
            item.warningCountDelta == null ? "新接口" : item.warningCountDelta
          }`
      )
    );
  }

  if (
    summary.workspaceAssetRepairPack.duplicateGroups.length > 0 ||
    summary.workspaceAssetRepairPack.staleMemoryCards.length > 0 ||
    summary.workspaceAssetRepairPack.untaggedMemoryCards.length > 0
  ) {
    lines.push(
      "",
      "## AI 资产修复包",
      ...summary.workspaceAssetRepairPack.recommendations.map(
        item => `- 建议：${item}`
      ),
      ...summary.workspaceAssetRepairPack.duplicateGroups.map(
        item => `- 重名资产：${item.label} · ${item.title} × ${item.count}`
      ),
      ...summary.workspaceAssetRepairPack.staleMemoryCards.map(
        item => `- 待复查记忆：${item.title} · ${item.summary}`
      ),
      ...summary.workspaceAssetRepairPack.untaggedMemoryCards.map(
        item => `- 无标签记忆：${item.title} · ${item.summary}`
      )
    );
  }

  if (summary.providerRoutingDiagnostics.length > 0) {
    lines.push(
      "",
      "## Provider 路由诊断",
      ...summary.providerRoutingDiagnostics.map(
        item =>
          `- ${item.label}：当前路由 ${
            item.assignedProfileLabel ?? "跟随主用/回退链"
          }；最近运行 ${item.recentRunCount}；失败 ${item.recentFailedCount}${
            item.suggestionReason
              ? `；建议 ${item.suggestionReason}${
                  item.suggestedProfileLabel
                    ? `，可切换到 ${item.suggestedProfileLabel}`
                    : ""
                }`
              : ""
          }`
      )
    );
  }

  if (summary.providerRoutingPatchSuggestions.length > 0) {
    lines.push(
      "",
      "## Provider 路由建议补丁",
      ...summary.providerRoutingPatchSuggestions.map(
        item =>
          `- ${item.label}：${item.mode === "assign" ? "指定" : "改为"} ${
            item.nextProfileLabel
          }（当前 ${item.currentProfileLabel ?? "跟随主用/回退链"}；原因：${
            item.reason
          }）`
      )
    );
  }

  if (summary.planEvidenceDebt) {
    lines.push(
      "",
      "## AI 计划证据债务",
      `- 缺口总数：${summary.planEvidenceDebt.total}`,
      `- 高风险：${summary.planEvidenceDebt.highRiskTotal}`,
      `- 长期积压：${summary.planEvidenceDebt.staleTotal}`,
      `- 超期：${summary.planEvidenceDebt.overdueTotal}`,
      `- 等级：${summary.planEvidenceDebt.debtLabel}`
    );
    if (summary.planEvidenceDebt.nextItem) {
      lines.push(
        `- 下一条：${summary.planEvidenceDebt.nextItem.title}`,
        `- 排序原因：${summary.planEvidenceDebt.nextItem.rankReason}`,
        `- 下一步：${summary.planEvidenceDebt.nextItem.nextActionLabel}`,
        `- 预计处理：${summary.planEvidenceDebt.nextItem.effortLabel}`,
        `- 确认等级：${summary.planEvidenceDebt.nextItem.confirmationLabel}`,
        `- 缺口标签：${summary.planEvidenceDebt.nextItem.supportBadges.join(" / ")}`
      );
    }
  }

  if (
    summary.learningObservability.draftCount > 0 ||
    summary.learningObservability.auditEventCount > 0 ||
    summary.learningObservability.failedAgentEnvelopeCount > 0 ||
    summary.learningObservability.receiptCount > 0 ||
    summary.learningObservability.pendingGovernanceActionCount > 0
  ) {
    lines.push("", "## 学习闭环观测");
    lines.push(
      `- 学习草稿：${summary.learningObservability.draftCount}`,
      `- 审计事件：${summary.learningObservability.auditEventCount}`,
      `- 失败 Agent：${summary.learningObservability.failedAgentEnvelopeCount}`,
      `- 幂等回执：${summary.learningObservability.receiptCount}`,
      `- 待治理动作：${summary.learningObservability.pendingGovernanceActionCount}`
    );
    if (summary.learningObservability.latestDraft) {
      lines.push(
        `- 最近草稿：${summary.learningObservability.latestDraft.title} · ${summary.learningObservability.latestDraft.state}`
      );
    }
    if (summary.learningObservability.latestAuditEvent) {
      lines.push(
        `- 最近审计：${summary.learningObservability.latestAuditEvent.type} · ${summary.learningObservability.latestAuditEvent.summary}`
      );
    }
    if (summary.learningObservability.firstFailedAgentEnvelope) {
      lines.push(
        `- 失败 Agent：${summary.learningObservability.firstFailedAgentEnvelope.agentId} · ${summary.learningObservability.firstFailedAgentEnvelope.errorMessage ?? "需要复核"}`
      );
    }
    if (summary.learningObservability.latestReceipt) {
      lines.push(
        `- 最近回执：${summary.learningObservability.latestReceipt.action} · ${summary.learningObservability.latestReceipt.resourceType}/${summary.learningObservability.latestReceipt.resourceId}`
      );
    }
    if (summary.learningObservability.firstPendingGovernanceAction) {
      lines.push(
        `- 待治理动作：${summary.learningObservability.firstPendingGovernanceAction.title} · ${summary.learningObservability.firstPendingGovernanceAction.status}`
      );
    }
  }

  return lines.join("\n");
}

function formatDashboardAiGovernanceActionQueueLine(
  item: DashboardAiGovernanceActionItem,
  index: number
) {
  return `${index + 1}. [${item.severity}] ${item.title}（${formatDashboardAiGovernanceActionTrack(
    item.track
  )} / ${formatDashboardAiGovernanceActionMode(
    item.mode
  )} / ${formatDashboardAiGovernanceActionEffort(item.effort)}）- ${
    item.body
  } - 入口：${item.href}`;
}

export function formatDashboardAiGovernanceCsv(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const {
    visibleActions,
    dismissedActions,
    completedActions,
    visibleSummary,
  } = getDashboardAiGovernanceExportActionState(summary, actionState);
  return [
    csvLine(["metric", "value"]),
    csvLine(["score", summary.score]),
    csvLine(["level", summary.level]),
    csvLine(["levelLabel", summary.levelLabel]),
    csvLine(["runTotal", summary.runTotal]),
    csvLine(["completedRuns", summary.completedRuns]),
    csvLine(["failedRuns", summary.failedRuns]),
    csvLine(["pendingApprovals", summary.pendingApprovals]),
    csvLine(["highRiskApprovals", summary.highRiskApprovals]),
    csvLine(["mediumRiskApprovals", summary.mediumRiskApprovals]),
    csvLine(["staleApprovals", summary.staleApprovals]),
    csvLine(["workspaceAssetTotal", summary.workspaceAssetTotal]),
    csvLine(["duplicateAssetGroups", summary.duplicateAssetGroups]),
    csvLine(["staleMemoryCards", summary.staleMemoryCards]),
    csvLine(["untaggedMemoryCards", summary.untaggedMemoryCards]),
    csvLine([
      "workspaceAssetRepairInventoryReviewHref",
      summary.workspaceAssetRepairPack.inventoryReviewHref,
    ]),
    csvLine(["planEvidenceDebtScore", summary.planEvidenceDebtScore]),
    csvLine(["planEvidenceDebtTotal", summary.planEvidenceDebt?.total ?? ""]),
    csvLine([
      "planEvidenceDebtHighRiskTotal",
      summary.planEvidenceDebt?.highRiskTotal ?? "",
    ]),
    csvLine([
      "planEvidenceDebtStaleTotal",
      summary.planEvidenceDebt?.staleTotal ?? "",
    ]),
    csvLine([
      "planEvidenceDebtOverdueTotal",
      summary.planEvidenceDebt?.overdueTotal ?? "",
    ]),
    csvLine(["snapshotTotal", summary.snapshotTrend.total]),
    csvLine(["latestSnapshotScore", summary.snapshotTrend.latest?.score ?? ""]),
    csvLine(["snapshotAverageScore", summary.snapshotTrend.averageScore]),
    csvLine(["snapshotScoreDelta", summary.snapshotTrend.scoreDelta ?? ""]),
    csvLine(["issueQueueCount", summary.issueQueue.length]),
    csvLine(["actionQueueCount", visibleActions.length]),
    csvLine(["dismissedActionQueueCount", dismissedActions.length]),
    csvLine(["completedActionQueueCount", completedActions.length]),
    csvLine(["actionQueueCriticalCount", visibleSummary.criticalCount]),
    csvLine(["actionQueueWarningCount", visibleSummary.warningCount]),
    csvLine([
      "actionQueueManualReviewCount",
      visibleSummary.manualReviewCount,
    ]),
    csvLine(["actionQueueDirectFixCount", visibleSummary.directFixCount]),
    csvLine(["actionQueueGuidedAiCount", visibleSummary.guidedAiCount]),
    csvLine(["actionQueueQuickCount", visibleSummary.quickCount]),
    csvLine(["actionQueueStandardCount", visibleSummary.standardCount]),
    csvLine(["actionQueueDeepCount", visibleSummary.deepCount]),
    csvLine(["providerCount", summary.providerHealth.length]),
    csvLine([
      "learningAuditEventCount",
      summary.learningObservability.auditEventCount,
    ]),
    csvLine([
      "learningFailedAgentEnvelopeCount",
      summary.learningObservability.failedAgentEnvelopeCount,
    ]),
    csvLine([
      "learningReceiptCount",
      summary.learningObservability.receiptCount,
    ]),
    csvLine(["providerRoutingAssignedCount", summary.providerRoutingAssignedCount]),
    csvLine(["providerRoutingTotalCount", summary.providerRoutingTotalCount]),
    csvLine([
      "providerRoutingDiagnosticCount",
      summary.providerRoutingDiagnostics.length,
    ]),
    csvLine([
      "providerRoutingPatchSuggestionCount",
      summary.providerRoutingPatchSuggestions.length,
    ]),
    csvLine([
      "providerBaselineChangedCount",
      summary.providerHealthBaseline?.changedCount ?? "",
    ]),
    csvLine([
      "providerBaselineRegressionCount",
      summary.providerHealthBaseline?.regressionCount ?? "",
    ]),
    csvLine([
      "providerBaselineImprovementCount",
      summary.providerHealthBaseline?.improvementCount ?? "",
    ]),
    csvLine([
      "planEvidenceDebtQuickWinHref",
      summary.planEvidenceDebt?.quickWinHref ?? "",
    ]),
    csvLine([
      "planEvidenceDebtSprintHref",
      summary.planEvidenceDebt?.sprintHref ?? "",
    ]),
    csvLine([
      "planEvidenceDebtDailyWorklistHref",
      summary.planEvidenceDebt?.dailyWorklistHref ?? "",
    ]),
    csvLine(["criticalIssueCount", summary.criticalIssueCount]),
    ...summary.recommendations.map(item =>
      csvLine([`recommendation:${item.id}`, item.severity, item.title])
    ),
    ...(summary.learningObservability.latestAuditEvent
      ? [
          csvLine([
            "learningObservability:latestAuditEvent",
            summary.learningObservability.latestAuditEvent.type,
            summary.learningObservability.latestAuditEvent.summary,
            summary.learningObservability.latestAuditEvent.href,
          ]),
        ]
      : []),
    ...(summary.learningObservability.latestDraft
      ? [
          csvLine([
            "learningObservability:latestDraft",
            summary.learningObservability.latestDraft.title,
            summary.learningObservability.latestDraft.state,
            summary.learningObservability.latestDraft.href,
          ]),
        ]
      : []),
    ...(summary.learningObservability.firstFailedAgentEnvelope
      ? [
          csvLine([
            "learningObservability:firstFailedAgentEnvelope",
            summary.learningObservability.firstFailedAgentEnvelope.agentId,
            summary.learningObservability.firstFailedAgentEnvelope.errorMessage ??
              "",
            summary.learningObservability.firstFailedAgentEnvelope.href,
          ]),
        ]
      : []),
    ...(summary.learningObservability.latestReceipt
      ? [
          csvLine([
            "learningObservability:latestReceipt",
            summary.learningObservability.latestReceipt.action,
            `${summary.learningObservability.latestReceipt.resourceType}/${summary.learningObservability.latestReceipt.resourceId}`,
            summary.learningObservability.latestReceipt.href,
          ]),
        ]
      : []),
    ...(summary.learningObservability.firstPendingGovernanceAction
      ? [
          csvLine([
            "learningObservability:firstPendingGovernanceAction",
            summary.learningObservability.firstPendingGovernanceAction.title,
            summary.learningObservability.firstPendingGovernanceAction.status,
            summary.learningObservability.firstPendingGovernanceAction.href,
          ]),
        ]
      : []),
    ...summary.issueQueue.map(item =>
      csvLine([`issue:${item.id}`, item.severity, item.title])
    ),
    ...visibleActions.map(item =>
      csvLine([
        `action:${item.id}`,
        item.severity,
        item.track,
        item.mode,
        item.effort,
        item.title,
      ])
    ),
    ...dismissedActions.map(item =>
      csvLine([
        `dismissedAction:${item.id}`,
        item.severity,
        item.track,
        item.mode,
        item.effort,
        item.title,
      ])
    ),
    ...completedActions.map(item =>
      csvLine([
        `completedAction:${item.id}`,
        item.severity,
        item.track,
        item.mode,
        item.effort,
        item.title,
      ])
    ),
    ...summary.providerHealth.map(item =>
      csvLine([
        `provider:${item.key}`,
        item.healthLevel,
        item.label,
        item.model,
        item.totalCount,
        item.failedCount,
        item.warningCount,
        item.successRate,
      ])
    ),
    ...summary.providerRoutingDiagnostics.map(item =>
      csvLine([
        `providerRouting:${item.scope}`,
        item.label,
        item.assignedProfileLabel ?? "",
        item.recentRunCount,
        item.recentFailedCount,
        item.suggestionReason ?? "",
        item.suggestedProfileLabel ?? "",
      ])
    ),
    ...summary.providerRoutingPatchSuggestions.map(item =>
      csvLine([
        `providerRoutingPatch:${item.scope}`,
        item.label,
        item.mode,
        item.currentProfileLabel ?? "",
        item.nextProfileLabel,
        item.reason,
      ])
    ),
  ].join("\n");
}

export function formatDashboardAiGovernanceJson(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const { visibleActions, dismissedActions, completedActions } =
    getDashboardAiGovernanceExportActionState(summary, actionState);
  return JSON.stringify(
    {
      type: "yurritime-dashboard-ai-governance-summary",
      version: 1,
      exportedAt: new Date().toISOString(),
      summary,
      actionState: {
        visibleActions,
        dismissedActions,
        completedActions,
      },
    },
    null,
    2
  );
}

export function buildDashboardAiGovernanceReviewHref(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const {
    visibleActions,
    dismissedActions,
    completedActions,
    visibleSummary,
  } = getDashboardAiGovernanceExportActionState(summary, actionState);
  const draftText = [
    "请根据 YurriTime Dashboard AI 治理概览生成一份可执行治理清单，所有写入必须进入 Inbox 预览，不要直接改数据。",
    `治理评分：${summary.score}/100（${summary.levelLabel}）`,
    `运行总数：${summary.runTotal}；失败：${summary.failedRuns}；待审批：${summary.pendingApprovals}；高风险审批：${summary.highRiskApprovals}；长期未审批：${summary.staleApprovals}`,
    `工作区资产：${summary.workspaceAssetTotal}；重名资产组：${summary.duplicateAssetGroups}；长期未复查记忆：${summary.staleMemoryCards}；无标签记忆：${summary.untaggedMemoryCards}`,
    summary.snapshotTrend.latest
      ? `治理快照趋势：最近 ${summary.snapshotTrend.latest.score}，均分 ${summary.snapshotTrend.averageScore}，较上次 ${
          summary.snapshotTrend.scoreDelta == null
            ? "暂无"
            : summary.snapshotTrend.scoreDelta >= 0
              ? `+${summary.snapshotTrend.scoreDelta}`
              : summary.snapshotTrend.scoreDelta
        }`
      : "治理快照趋势：暂无历史快照",
    summary.planEvidenceDebt
      ? `计划证据债务：${summary.planEvidenceDebt.debtLabel}，缺口 ${summary.planEvidenceDebt.total}，高风险 ${summary.planEvidenceDebt.highRiskTotal}，超期 ${summary.planEvidenceDebt.overdueTotal}`
      : "计划证据债务：暂无",
    `治理行动执行摘要：${formatDashboardAiGovernanceActionQueueSummary(
      visibleSummary
    )}`,
    "当前优先建议：",
    summary.recommendations
      .map((item, index) => `${index + 1}. ${item.title} - ${item.body}`)
      .join("\n"),
    "当前治理行动队列：",
    visibleActions.length > 0
      ? visibleActions
          .map(formatDashboardAiGovernanceActionQueueLine)
          .join("\n")
      : "暂无可执行治理行动项。",
    "当前已暂隐行动：",
    dismissedActions.length > 0
      ? dismissedActions
          .map((item, index) => `${index + 1}. ${item.title} - 已暂时隐藏`)
          .join("\n")
      : "暂无已暂隐行动。",
    "当前已处理行动：",
    completedActions.length > 0
      ? completedActions
          .map((item, index) => `${index + 1}. ${item.title} - 已标记处理`)
          .join("\n")
      : "暂无已处理行动。",
    "当前处置队列：",
    summary.issueQueue.length > 0
      ? summary.issueQueue
          .map((item, index) => `${index + 1}. ${item.title} - ${item.body}`)
          .join("\n")
      : "暂无具体处置项。",
    "Provider 健康：",
    summary.providerHealth.length > 0
      ? summary.providerHealth
          .map(
            (item, index) =>
              `${index + 1}. ${item.label} / ${item.model} - ${formatDashboardAiGovernanceProviderHealthLevel(
                item.healthLevel
              )} - 成功率 ${Math.round(item.successRate * 100)}%，失败 ${
                item.failedCount
              }，警告 ${item.warningCount}${
                item.latestError ? `，最近问题：${item.latestError}` : ""
              }`
          )
          .join("\n")
      : "暂无 Provider 运行数据。",
    "学习闭环观测：",
    summary.learningObservability.latestDraft
      ? `最近草稿：${summary.learningObservability.latestDraft.title} - ${summary.learningObservability.latestDraft.state}`
      : "最近草稿：暂无。",
    summary.learningObservability.latestAuditEvent
      ? `最近审计：${summary.learningObservability.latestAuditEvent.type} - ${summary.learningObservability.latestAuditEvent.summary}`
      : "最近审计：暂无。",
    summary.learningObservability.firstFailedAgentEnvelope
      ? `失败 Agent：${summary.learningObservability.firstFailedAgentEnvelope.agentId} - ${summary.learningObservability.firstFailedAgentEnvelope.errorMessage ?? "需要复核"}`
      : "失败 Agent：暂无。",
    summary.learningObservability.latestReceipt
      ? `最近回执：${summary.learningObservability.latestReceipt.action} - ${summary.learningObservability.latestReceipt.resourceType}/${summary.learningObservability.latestReceipt.resourceId}`
      : "最近回执：暂无。",
    summary.learningObservability.firstPendingGovernanceAction
      ? `待治理动作：${summary.learningObservability.firstPendingGovernanceAction.title} - ${summary.learningObservability.firstPendingGovernanceAction.status}`
      : "待治理动作：暂无。",
    "Provider 基线对比：",
    summary.providerHealthBaseline?.baselineRecord
      ? [
          `最近基线：${summary.providerHealthBaseline.baselineRecord.title}`,
          summary.providerHealthBaseline.items
            .map(
              item =>
                `- ${item.label} / ${item.model} / 方向 ${item.direction} / 成功率变化 ${
                  item.successRateDelta == null
                    ? "新接口"
                    : `${item.successRateDelta}%`
                } / 失败变化 ${
                  item.failedCountDelta == null
                    ? "新接口"
                    : item.failedCountDelta
                } / 警告变化 ${
                  item.warningCountDelta == null
                    ? "新接口"
                    : item.warningCountDelta
                }`
            )
            .join("\n"),
        ].join("\n")
      : "暂无已保存的 Provider 健康基线。",
    "请输出：1）今天先处理哪 3 件治理行动；2）每件事的验收标准；3）需要保存为记忆、配方或自定义记录的内容；4）哪些操作必须人工审批。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}

export function buildDashboardAiGovernanceSnapshotRecordHref(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const date = formatGeneratedDate(summary.generatedAt);
  const {
    visibleActions,
    dismissedActions,
    completedActions,
    visibleSummary,
  } = getDashboardAiGovernanceExportActionState(summary, actionState);
  const notes = [
    `AI 治理评分：${summary.score}/100（${summary.levelLabel}）`,
    summary.headline,
    "",
    "关键指标：",
    `- 运行总数：${summary.runTotal}`,
    `- 失败运行：${summary.failedRuns}`,
    `- 待审批草稿：${summary.pendingApprovals}`,
    `- 高风险审批：${summary.highRiskApprovals}`,
    `- 长期未审批：${summary.staleApprovals}`,
    `- 工作区资产：${summary.workspaceAssetTotal}`,
    `- 重名资产组：${summary.duplicateAssetGroups}`,
    `- 长期未复查记忆：${summary.staleMemoryCards}`,
    `- 无标签记忆：${summary.untaggedMemoryCards}`,
    `- 计划证据债务：${summary.planEvidenceDebtScore}`,
    `- 可执行行动：${visibleActions.length}`,
    `- 已暂隐行动：${dismissedActions.length}`,
    `- 已处理行动：${completedActions.length}`,
    `- 行动队列摘要：${formatDashboardAiGovernanceActionQueueSummary(
      visibleSummary
    )}`,
    "",
    "检索入口：",
    `- 可执行行动记录：${buildDashboardAiGovernanceActionSearchHref("active")}`,
    `- 已暂隐行动记录：${buildDashboardAiGovernanceActionSearchHref("dismissed")}`,
    `- 已处理行动记录：${buildDashboardAiGovernanceActionSearchHref("completed")}`,
    "",
    "优先建议：",
    ...summary.recommendations.map(item => `- ${item.title}：${item.body}`),
  ].join("\n");

  return buildCustomRecordsHref({
    templateId: "starter_ai_governance_snapshot",
    createNew: true,
    type: "ai-governance-snapshot",
    title: `AI 治理快照 ${date}`,
    value: summary.score,
    unit: "score",
    tags: ["ai", "governance", summary.level],
    notes,
    templateValues: {
      snapshot_title: `AI 治理快照 ${date}`,
      governance_score: summary.score,
      governance_level: summary.level,
      risk_summary: summary.headline,
      issue_count: summary.issueQueue.length,
      action_count: visibleActions.length,
      dismissed_action_count: dismissedActions.length,
      completed_action_count: completedActions.length,
    },
  });
}

export function buildDashboardAiGovernanceActionPlanRecordHref(
  summary: DashboardAiGovernanceSummary,
  actionState?: DashboardAiGovernanceExportActionState
) {
  const date = formatGeneratedDate(summary.generatedAt);
  const {
    visibleActions,
    dismissedActions,
    completedActions,
    visibleSummary,
  } = getDashboardAiGovernanceExportActionState(summary, actionState);
  const issueLines =
    summary.issueQueue.length > 0
      ? summary.issueQueue.map(
          (item, index) =>
            `${index + 1}. [${item.severity}] ${item.title} - ${item.body} - 入口：${item.href}`
        )
      : ["当前没有具体处置项。"];
  const actionLines =
    visibleActions.length > 0
      ? visibleActions.map(formatDashboardAiGovernanceActionQueueLine)
      : issueLines;
  const dismissedActionLines =
    dismissedActions.length > 0
      ? dismissedActions.map(
          (item, index) => `${index + 1}. ${item.title} - 已暂时隐藏`
        )
      : ["当前没有暂隐行动。"];
  const completedActionLines =
    completedActions.length > 0
      ? completedActions.map(
          (item, index) => `${index + 1}. ${item.title} - 已标记处理`
        )
      : ["当前没有已处理行动。"];
  const actionItemCount =
    visibleActions.length > 0
      ? visibleActions.length
      : summary.issueQueue.length;
  const notes = [
    `AI 治理处置计划：${summary.score}/100（${summary.levelLabel}）`,
    summary.headline,
    "",
    `执行摘要：${formatDashboardAiGovernanceActionQueueSummary(
      visibleSummary
    )}`,
    "",
    "治理行动队列：",
    ...actionLines,
    "",
    "已暂隐行动：",
    ...dismissedActionLines,
    "",
    "已处理行动：",
    ...completedActionLines,
    "",
    "检索入口：",
    `- 可执行行动记录：${buildDashboardAiGovernanceActionSearchHref("active")}`,
    `- 已暂隐行动记录：${buildDashboardAiGovernanceActionSearchHref("dismissed")}`,
    `- 已处理行动记录：${buildDashboardAiGovernanceActionSearchHref("completed")}`,
    "",
    "风险处置背景：",
    ...issueLines,
    "",
    "优先建议：",
    ...summary.recommendations.map(item => `- ${item.title}：${item.body}`),
    "",
    "验收标准：",
    "- 高风险审批已人工确认或放弃。",
    "- 失败运行已定位 provider、输入、解析或文件上下文问题。",
    "- 资产体检中的重名和过期记忆已处理或延期并写明原因。",
    "- 需要长期复用的结论已保存为记忆、配方或模板。",
  ].join("\n");

  return buildCustomRecordsHref({
    templateId: "starter_ai_governance_action_plan",
    createNew: true,
    type: "ai-governance-action-plan",
    title: `AI 治理处置计划 ${date}`,
    value: actionItemCount,
    unit: "items",
    tags: ["ai", "governance", "action-plan", summary.level],
    notes,
    templateValues: {
      plan_title: `AI 治理处置计划 ${date}`,
      issue_count: actionItemCount,
      priority: summary.level === "critical" ? "critical" : "watch",
      action_items: actionLines.join("\n"),
      acceptance_criteria:
        "高风险审批已确认或放弃；失败运行已定位；资产问题已处理；可复用结论已沉淀。",
    },
  });
}

export function buildDashboardAiProviderHealthRecordHref(
  summary: DashboardAiGovernanceSummary
) {
  const date = formatGeneratedDate(summary.generatedAt);
  const unstableProviders = summary.providerHealth.filter(
    provider => provider.healthLevel !== "stable"
  );
  const providerStatus = unstableProviders.some(
    provider => provider.healthLevel === "critical"
  )
    ? "critical"
    : unstableProviders.length > 0
      ? "watch"
      : "stable";
  const providerLines =
    summary.providerHealth.length > 0
      ? summary.providerHealth.map(
          (provider, index) =>
            `${index + 1}. ${provider.label} / ${provider.model}：${formatDashboardAiGovernanceProviderHealthLevel(
              provider.healthLevel
            )}\n   - 总运行：${provider.totalCount}；成功率：${Math.round(
              provider.successRate * 100
            )}%；失败：${provider.failedCount}；警告：${
              provider.warningCount
            }；待审批：${provider.previewReadyCount}${
              provider.latestError
                ? `\n   - 最近问题：${provider.latestError}`
                : ""
            }`
        )
      : ["暂无 Provider 运行数据。"];
  const notes = [
    `AI Provider 健康报告：${unstableProviders.length} 个需关注接口`,
    "",
    "Provider 健康：",
    ...providerLines,
    "",
    "建议处理：",
    unstableProviders.length > 0
      ? "- 优先复盘不稳定 Provider 的失败运行，确认是模型输出、网络、解析还是文件上下文问题。"
      : "- 当前 Provider 表现稳定，可继续沉淀成功运行的提示词和配方。",
    "- 如果同一 Provider 连续失败，先降低自动化频率，改走 Inbox 预览再应用。",
    "- 需要切换模型或 baseUrl 时，先保存本报告作为变更前基线。",
  ].join("\n");

  return buildCustomRecordsHref({
    templateId: "starter_ai_provider_health_report",
    createNew: true,
    type: "ai-provider-health-report",
    title: `AI Provider 健康报告 ${date}`,
    value: unstableProviders.length,
    unit: "providers",
    tags: ["ai", "provider", "governance", "health"],
    notes,
    templateValues: {
      report_title: `AI Provider 健康报告 ${date}`,
      unstable_providers: unstableProviders.length,
      provider_status: providerStatus,
      health_summary: providerLines.join("\n"),
      baseline_context: "用于模型、baseUrl 或参数变更前后的健康对比。",
    },
  });
}

export function buildDashboardAiProviderHealthReviewHref(
  summary: DashboardAiGovernanceSummary
) {
  const providerLines =
    summary.providerHealth.length > 0
      ? summary.providerHealth
          .map(
            (provider, index) =>
              `${index + 1}. ${provider.label} / ${provider.model} / ${formatDashboardAiGovernanceProviderHealthLevel(
                provider.healthLevel
              )} / 总运行 ${provider.totalCount} / 成功率 ${Math.round(
                provider.successRate * 100
              )}% / 失败 ${provider.failedCount} / 警告 ${
                provider.warningCount
              } / 待审批 ${provider.previewReadyCount}${
                provider.latestError
                  ? ` / 最近问题：${provider.latestError}`
                  : ""
              }`
          )
          .join("\n")
      : "暂无 Provider 运行数据。";
  const baselineLines = summary.providerHealthBaseline?.baselineRecord
    ? [
        `最近基线：${summary.providerHealthBaseline.baselineRecord.title}`,
        ...summary.providerHealthBaseline.items.map(
          item =>
            `- ${item.label} / ${item.model} / 方向 ${item.direction} / 成功率变化 ${
              item.successRateDelta == null ? "新接口" : `${item.successRateDelta}%`
            } / 失败变化 ${
              item.failedCountDelta == null ? "新接口" : item.failedCountDelta
            } / 警告变化 ${
              item.warningCountDelta == null ? "新接口" : item.warningCountDelta
            }`
        ),
      ].join("\n")
    : "暂无已保存的 Provider 健康基线。";
  const draftText = [
    "请专项复盘 YurriTime AI Provider 健康，目标是判断哪些接口或模型需要调整、降级或保留。",
    "Provider 健康矩阵：",
    providerLines,
    "",
    "基线对比：",
    baselineLines,
    "请输出：1）最不稳定的 provider/model；2）可能原因（网络、模型输出、JSON 解析、文件上下文、提示词约束）；3）建议先做的验证步骤；4）是否需要切换模型/baseUrl/温度；5）所有写入必须进入 Inbox 预览。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}
