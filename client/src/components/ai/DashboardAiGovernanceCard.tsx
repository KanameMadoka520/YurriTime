import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Bot,
  Boxes,
  ClipboardList,
  Gauge,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AiCalloutPanel } from "@/components/ai/AiCalloutPanel";
import { copyAiTextToClipboard } from "@/components/ai/aiExportInteractions";
import { buildAiExportInteractions } from "@/components/ai/aiExportInteractions";
import {
  AiExportPanel,
  buildAiExportPanelActions,
} from "@/components/ai/AiExportPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import {
  AI_GOVERNANCE_ACTION_DISMISSAL_PRESETS,
  type DashboardAiGovernanceActionDismissal,
  type DashboardAiGovernanceActionDismissalPreset,
} from "@/lib/dashboardAiGovernanceActionDismissals";
import { type DashboardAiGovernanceActionCompletion } from "@/lib/dashboardAiGovernanceActionCompletions";
import {
  buildDashboardAiGovernanceActionSearchHref,
} from "@/lib/dashboardAiGovernanceActionSearch";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import {
  buildLearningObservabilityHref,
  clearPersistedLearningObservabilityRouteSeed,
  formatLearningObservabilityRouteSeedLabel,
  readPersistedLearningObservabilityRouteSeed,
  type LearningObservabilityRouteSeed,
} from "@/lib/learningObservabilityRouteState";
import {
  buildAiRunLogPresetCleanupResult,
  buildAiRunLogPresetMaintenancePreview,
  buildAiRunLogPresetMaintenanceSignals,
  buildAiRunLogPresetMergeResult,
  formatAiRunLogPresetSourceLabel,
  findMatchingAiRunLogPreset,
  recommendAiRunLogPresetForProviderHealth,
  type AiRunLogPreset,
  type AiRunLogPresetMaintenanceActionResult,
  type AiRunLogPresetSourceType,
  type AiRunLogPresetState,
} from "@/lib/aiRunLogPresets";
import {
  buildDashboardAiGovernanceActionQueueSummary,
  buildDashboardAiGovernanceActionPlanRecordHref,
  buildDashboardAiGovernanceReviewHref,
  buildDashboardAiProviderHealthRunLogPresetDraft,
  buildDashboardAiGovernanceSnapshotRecordHref,
  buildDashboardAiProviderHealthReviewHref,
  buildDashboardAiProviderHealthRecordHref,
  formatDashboardAiGovernanceActionEffort,
  formatDashboardAiGovernanceActionMode,
  formatDashboardAiGovernanceActionTrack,
  formatDashboardAiGovernanceCsv,
  formatDashboardAiGovernanceIssueSource,
  formatDashboardAiGovernanceJson,
  formatDashboardAiGovernanceMarkdown,
  formatDashboardAiGovernanceProviderHealthLevel,
  type DashboardAiGovernanceActionItem,
  type DashboardAiGovernanceLevel,
  type DashboardAiGovernanceProviderHealthLevel,
  type DashboardAiGovernanceRecommendationSeverity,
  type DashboardAiGovernanceSummary,
} from "@/lib/dashboardAiGovernance";

type DismissedDashboardAiGovernanceAction = {
  action: DashboardAiGovernanceActionItem;
  dismissal: DashboardAiGovernanceActionDismissal;
};

type CompletedDashboardAiGovernanceAction = {
  action: DashboardAiGovernanceActionItem;
  completion: DashboardAiGovernanceActionCompletion;
};

type DashboardAiGovernanceCardProps = {
  summary: DashboardAiGovernanceSummary;
  persistenceScopeKey?: string | null;
  runLogPresets?: AiRunLogPreset[];
  onSaveRunLogPreset?: (input: {
    label: string;
    presetId: string | null;
    sourceType?: AiRunLogPresetSourceType;
    sourceLabel?: string | null;
    state: AiRunLogPresetState;
  }) => Promise<unknown> | unknown;
  onOpenRunLogPreset?: (presetId: string) => Promise<unknown> | unknown;
  onCleanupStaleRunLogPresets?: () => Promise<unknown> | unknown;
  onMergeDuplicateRunLogPresets?: () => Promise<unknown> | unknown;
  onApplyProviderRoutingPatch?: () => Promise<unknown> | unknown;
  onDismissGovernanceAction?: (
    actionId: string,
    preset: DashboardAiGovernanceActionDismissalPreset
  ) => Promise<unknown> | unknown;
  onCompleteGovernanceAction?: (actionId: string) => Promise<unknown> | unknown;
  onResetGovernanceActionDismissals?: () => Promise<unknown> | unknown;
  onResetGovernanceActionCompletions?: () => Promise<unknown> | unknown;
  onRestoreGovernanceAction?: (actionId: string) => Promise<unknown> | unknown;
  onRestoreGovernanceActionCompletion?: (
    actionId: string
  ) => Promise<unknown> | unknown;
  dismissedGovernanceActions?: DismissedDashboardAiGovernanceAction[];
  dismissedGovernanceActionCount?: number;
  completedGovernanceActions?: CompletedDashboardAiGovernanceAction[];
  completedGovernanceActionCount?: number;
  dismissedRunLogPresetRecommendationKeys?: ReadonlySet<string>;
  onDismissRunLogPresetRecommendation?: (
    recommendationKey: string
  ) => Promise<unknown> | unknown;
  isSavingRunLogPreset?: boolean;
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

function getLevelTone(level: DashboardAiGovernanceLevel) {
  switch (level) {
    case "critical":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
    case "watch":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "stable":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    default:
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
  }
}

function getRecommendationTone(
  severity: DashboardAiGovernanceRecommendationSeverity
) {
  switch (severity) {
    case "critical":
      return "border-rose-500/30 bg-rose-500/10";
    case "warning":
      return "border-amber-500/30 bg-amber-500/10";
    case "success":
      return "border-emerald-500/30 bg-emerald-500/10";
    default:
      return "border-sky-500/30 bg-sky-500/10";
  }
}

function getProviderHealthTone(
  level: DashboardAiGovernanceProviderHealthLevel
) {
  switch (level) {
    case "critical":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
    case "watch":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    default:
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
}

function formatScoreDelta(delta: number | null) {
  if (delta == null) return "暂无上次快照";
  if (delta === 0) return "较上次持平";
  return delta > 0 ? `较上次 +${delta}` : `较上次 ${delta}`;
}

function formatProviderBaselineDelta(delta: number | null, suffix: string) {
  if (delta == null) return "新接口";
  if (delta === 0) return `持平${suffix}`;
  return delta > 0 ? `+${delta}${suffix}` : `${delta}${suffix}`;
}

function formatGovernanceActionDismissedUntil(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "暂隐中";
  if (date.getUTCFullYear() >= 9999) return "不再显示";
  const iso = date.toISOString();
  return `暂隐至 ${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function formatGovernanceActionCompletedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "已处理";
  const iso = date.toISOString();
  return `已处理于 ${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

export function DashboardAiGovernanceCard({
  summary,
  persistenceScopeKey = null,
  runLogPresets = [],
  onSaveRunLogPreset,
  onOpenRunLogPreset,
  onCleanupStaleRunLogPresets,
  onMergeDuplicateRunLogPresets,
  onApplyProviderRoutingPatch,
  onDismissGovernanceAction,
  onCompleteGovernanceAction,
  onResetGovernanceActionDismissals,
  onResetGovernanceActionCompletions,
  onRestoreGovernanceAction,
  onRestoreGovernanceActionCompletion,
  dismissedGovernanceActions = [],
  dismissedGovernanceActionCount = 0,
  completedGovernanceActions = [],
  completedGovernanceActionCount = 0,
  dismissedRunLogPresetRecommendationKeys,
  onDismissRunLogPresetRecommendation,
  isSavingRunLogPreset = false,
}: DashboardAiGovernanceCardProps) {
  const [maintenanceResult, setMaintenanceResult] =
    useState<AiRunLogPresetMaintenanceActionResult | null>(null);
  const maintenanceResultRef = useRef<HTMLDivElement | null>(null);
  const runLogPresetsSectionRef = useRef<HTMLDivElement | null>(null);
  const [pendingRunLogPresetReveal, setPendingRunLogPresetReveal] =
    useState(false);
  const [highlightRunLogPresets, setHighlightRunLogPresets] = useState(false);
  const [routingPatchAppliedCount, setRoutingPatchAppliedCount] = useState<
    number | null
  >(null);
  const routingPatchResultRef = useRef<HTMLDivElement | null>(null);
  const [persistedObservabilitySeed, setPersistedObservabilitySeed] =
    useState<LearningObservabilityRouteSeed | null>(null);
  const exportActionState = {
    visibleActions: summary.actionQueue,
    dismissedActions: dismissedGovernanceActions.map(item => item.action),
    completedActions: completedGovernanceActions.map(item => item.action),
  };
  const markdown = formatDashboardAiGovernanceMarkdown(
    summary,
    exportActionState
  );
  const csv = formatDashboardAiGovernanceCsv(summary, exportActionState);
  const json = formatDashboardAiGovernanceJson(summary, exportActionState);
  const reviewHref = buildDashboardAiGovernanceReviewHref(
    summary,
    exportActionState
  );
  const exportInteractions = buildAiExportInteractions({
    label: " Dashboard AI 治理概览",
    markdown,
    markdownFilename: "yurritime-dashboard-ai-governance.md",
    csv,
    csvFilename: "yurritime-dashboard-ai-governance.csv",
    json,
    jsonFilename: "yurritime-dashboard-ai-governance.json",
  });
  const snapshotRecordHref =
    buildDashboardAiGovernanceSnapshotRecordHref(summary, exportActionState);
  const actionPlanRecordHref =
    buildDashboardAiGovernanceActionPlanRecordHref(summary, exportActionState);
  const providerHealthRecordHref =
    buildDashboardAiProviderHealthRecordHref(summary);
  const providerHealthReviewHref =
    buildDashboardAiProviderHealthReviewHref(summary);
  const rawRecommendedRunLogPreset = recommendAiRunLogPresetForProviderHealth(
    runLogPresets,
    summary.providerHealth
  );
  const recommendedRunLogPreset =
    rawRecommendedRunLogPreset &&
    !dismissedRunLogPresetRecommendationKeys?.has(
      rawRecommendedRunLogPreset.recommendationKey
    )
      ? rawRecommendedRunLogPreset
      : null;
  const runLogPresetMaintenance = buildAiRunLogPresetMaintenanceSignals(
    runLogPresets
  );
  const runLogPresetMaintenancePreview =
    buildAiRunLogPresetMaintenancePreview(runLogPresets);
  const actionQueueSummary = buildDashboardAiGovernanceActionQueueSummary(
    summary.actionQueue
  );
  const activeGovernanceActionSearchHref =
    buildDashboardAiGovernanceActionSearchHref("active");
  const dismissedGovernanceActionSearchHref =
    buildDashboardAiGovernanceActionSearchHref("dismissed");
  const completedGovernanceActionSearchHref =
    buildDashboardAiGovernanceActionSearchHref("completed");
  const hasLearningObservability =
    summary.learningObservability.draftCount > 0 ||
    summary.learningObservability.auditEventCount > 0 ||
    summary.learningObservability.receiptCount > 0 ||
    summary.learningObservability.failedAgentEnvelopeCount > 0 ||
    summary.learningObservability.pendingGovernanceActionCount > 0 ||
    persistedObservabilitySeed !== null;

  useEffect(() => {
    setPersistedObservabilitySeed(
      readPersistedLearningObservabilityRouteSeed(persistenceScopeKey)
    );
  }, [persistenceScopeKey]);

  useEffect(() => {
    if (!maintenanceResult) return;
    maintenanceResultRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [maintenanceResult]);

  useEffect(() => {
    if (!pendingRunLogPresetReveal || runLogPresets.length === 0) return;
    runLogPresetsSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setHighlightRunLogPresets(true);
    setPendingRunLogPresetReveal(false);
  }, [pendingRunLogPresetReveal, runLogPresets.length]);

  useEffect(() => {
    if (!highlightRunLogPresets) return;
    const timerId = window.setTimeout(() => {
      setHighlightRunLogPresets(false);
    }, 4_000);
    return () => window.clearTimeout(timerId);
  }, [highlightRunLogPresets]);

  useEffect(() => {
    if (!routingPatchAppliedCount) return;
    routingPatchResultRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [routingPatchAppliedCount]);

  const handleCopyLearningObservabilityHref = async (
    label: string,
    href: string
  ) => {
    try {
      const absoluteHref =
        typeof window === "undefined" ? href : `${window.location.origin}${href}`;
      await copyAiTextToClipboard(absoluteHref);
      toast.success(`已复制${label}深链`);
    } catch {
      toast.error(`复制${label}深链失败`);
    }
  };

  const handleClearPersistedObservabilitySeed = () => {
    clearPersistedLearningObservabilityRouteSeed(persistenceScopeKey);
    setPersistedObservabilitySeed(null);
    toast.success("已清除保存的学习闭环诊断");
  };

  const handleCleanupStaleRunLogPresets = async () => {
    if (!onCleanupStaleRunLogPresets) return;
    const result = buildAiRunLogPresetCleanupResult(
      runLogPresetMaintenancePreview
    );
    await onCleanupStaleRunLogPresets();
    setMaintenanceResult(result);
  };

  const handleMergeDuplicateRunLogPresets = async () => {
    if (!onMergeDuplicateRunLogPresets) return;
    const result = buildAiRunLogPresetMergeResult(
      runLogPresetMaintenancePreview
    );
    await onMergeDuplicateRunLogPresets();
    setMaintenanceResult(result);
  };

  const handleApplyProviderRoutingPatch = async () => {
    if (!onApplyProviderRoutingPatch) return;
    await onApplyProviderRoutingPatch();
    setRoutingPatchAppliedCount(summary.providerRoutingPatchSuggestions.length);
  };

  const handleSaveRunLogPreset = async (input: {
    label: string;
    presetId: string | null;
    sourceType?: AiRunLogPresetSourceType;
    sourceLabel?: string | null;
    state: AiRunLogPresetState;
  }) => {
    if (!onSaveRunLogPreset) return;
    await onSaveRunLogPreset(input);
    setPendingRunLogPresetReveal(true);
  };
  const metrics = [
    {
      label: "失败运行",
      value: summary.failedRuns,
      detail: `${summary.runTotal} 次运行中需要复盘`,
      icon: AlertTriangle,
    },
    {
      label: "高风险审批",
      value: summary.highRiskApprovals,
      detail: `${summary.pendingApprovals} 个待审批草稿`,
      icon: BellRing,
    },
    {
      label: "资产体检",
      value: summary.workspaceAssetTotal,
      detail: `${summary.duplicateAssetGroups} 组重名资产`,
      icon: Boxes,
    },
    {
      label: "证据债务",
      value: summary.planEvidenceDebtScore,
      detail: summary.planEvidenceDebt?.debtLabel ?? "暂无计划证据缺口",
      icon: ClipboardList,
    },
    {
      label: "路由覆盖",
      value: `${summary.providerRoutingAssignedCount}/${summary.providerRoutingTotalCount}`,
      detail: "已指定能力级 Provider 路由",
      icon: Bot,
      href: AI_CONFIG_HREF,
    },
  ];

  return (
    <Card className="glass-card border-0" data-testid="dashboard-ai-governance">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-500" />
              AI 治理概览
            </CardTitle>
            <p className="max-w-3xl text-sm text-muted-foreground">
              汇总运行质量、审批风险、工作区资产和计划证据债务，首页先看到最该处理的
              AI 风险。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={getLevelTone(summary.level)}>
              {summary.levelLabel}
            </Badge>
            {summary.criticalIssueCount > 0 ? (
              <Badge variant="secondary">
                关键项 {summary.criticalIssueCount}
              </Badge>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        <div className="rounded-2xl border border-border/60 bg-background/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <Gauge className="text-emerald-500" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Governance Score
                </p>
                <p className="text-3xl font-semibold">
                  {summary.score}
                  <span className="text-base text-muted-foreground">/100</span>
                </p>
              </div>
            </div>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {summary.headline}
            </p>
          </div>
        </div>

        {summary.snapshotTrend.latest ? (
          <div
            className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4"
            data-testid="dashboard-ai-governance-snapshot-trend"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">治理快照趋势</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  最近快照 {summary.snapshotTrend.latest.score}/100，最近{" "}
                  {summary.snapshotTrend.total} 次均分{" "}
                  {summary.snapshotTrend.averageScore}，最佳{" "}
                  {summary.snapshotTrend.bestScore}，最低{" "}
                  {summary.snapshotTrend.worstScore}。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {formatScoreDelta(summary.snapshotTrend.scoreDelta)}
                </Badge>
                <Button asChild size="sm" variant="outline">
                  <a href={summary.snapshotTrend.latest.href}>打开最新快照</a>
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {metrics.map(metric => (
            <div
              key={metric.label}
              className="rounded-xl border border-border/60 bg-background/40 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {metric.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold">{metric.value}</p>
                </div>
                <metric.icon size={18} className="text-sky-500" />
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {metric.detail}
              </p>
              {"href" in metric && metric.href ? (
                <div className="mt-3">
                  <Button asChild size="sm" variant="outline">
                    <a href={metric.href}>打开</a>
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        {summary.planEvidenceDebt ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-evidence-pack"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">证据债务修复包</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  直接处理下一条缺口，或把高风险、快速补齐和 15 分钟冲刺入口带到首页。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {summary.planEvidenceDebt.debtLabel}
                </Badge>
                <Badge variant="secondary">
                  缺口 {summary.planEvidenceDebt.total}
                </Badge>
              </div>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">高风险</p>
                <p className="mt-1">{summary.planEvidenceDebt.highRiskTotal} 条</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">长期积压</p>
                <p className="mt-1">{summary.planEvidenceDebt.staleTotal} 条</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">超期</p>
                <p className="mt-1">{summary.planEvidenceDebt.overdueTotal} 条</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">债务分</p>
                <p className="mt-1">{summary.planEvidenceDebt.debtScore}/100</p>
              </div>
            </div>
            {summary.planEvidenceDebt.nextItem ? (
              <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  下一条缺口：{summary.planEvidenceDebt.nextItem.title}
                </p>
                <p className="mt-1">{summary.planEvidenceDebt.nextItem.rankReason}</p>
                <p className="mt-1">
                  下一步：{summary.planEvidenceDebt.nextItem.nextActionLabel} ·
                  {summary.planEvidenceDebt.nextItem.effortLabel} ·
                  {summary.planEvidenceDebt.nextItem.confirmationLabel}
                </p>
                <p className="mt-1">
                  缺口标签：
                  {summary.planEvidenceDebt.nextItem.supportBadges.join(" / ")}
                </p>
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {summary.planEvidenceDebt.nextItem?.fillHref ? (
                <Button asChild size="sm" variant="outline">
                  <a href={summary.planEvidenceDebt.nextItem.fillHref}>
                    处理下一条
                  </a>
                </Button>
              ) : null}
              {summary.planEvidenceDebt.aiTriageHref ? (
                <Button asChild size="sm" variant="outline">
                  <a href={summary.planEvidenceDebt.aiTriageHref}>
                    AI 生成补齐计划
                  </a>
                </Button>
              ) : null}
              {summary.planEvidenceDebt.dailyWorklistHref ? (
                <Button asChild size="sm" variant="outline">
                  <a href={summary.planEvidenceDebt.dailyWorklistHref}>
                    今日工作清单
                  </a>
                </Button>
              ) : null}
              {summary.planEvidenceDebt.sprintHref ? (
                <Button asChild size="sm" variant="outline">
                  <a href={summary.planEvidenceDebt.sprintHref}>
                    15 分钟冲刺
                  </a>
                </Button>
              ) : null}
              {summary.planEvidenceDebt.quickWinHref ? (
                <Button asChild size="sm" variant="outline">
                  <a href={summary.planEvidenceDebt.quickWinHref}>
                    快速补证据
                  </a>
                </Button>
              ) : null}
              {summary.planEvidenceDebt.confirmationQuestionsHref ? (
                <Button asChild size="sm" variant="outline">
                  <a href={summary.planEvidenceDebt.confirmationQuestionsHref}>
                    待确认清单
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {summary.workspaceAssetRepairPack.duplicateGroups.length > 0 ||
        summary.workspaceAssetRepairPack.staleMemoryCards.length > 0 ||
        summary.workspaceAssetRepairPack.untaggedMemoryCards.length > 0 ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-asset-repair-pack"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">资产治理修复包</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  先处理重名资产、长期未复查记忆和无标签记忆，再决定要沉淀哪些高价值资产。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  重名 {summary.workspaceAssetRepairPack.duplicateGroups.length} 组
                </Badge>
                <Badge variant="secondary">
                  待复查 {summary.workspaceAssetRepairPack.staleMemoryCards.length} 张
                </Badge>
              </div>
            </div>
            <div className="mt-3 space-y-1 rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">当前建议</p>
              {summary.workspaceAssetRepairPack.recommendations.map(item => (
                <p key={`asset-pack-recommendation-${item}`}>{item}</p>
              ))}
            </div>
            {summary.workspaceAssetRepairPack.duplicateGroups.length > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">重名资产</p>
                {summary.workspaceAssetRepairPack.duplicateGroups.map(item => (
                  <p key={`asset-duplicate-${item.kind}-${item.title}`} className="mt-1">
                    {item.label} · {item.title} × {item.count}
                  </p>
                ))}
              </div>
            ) : null}
            {summary.workspaceAssetRepairPack.staleMemoryCards.length > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">待复查记忆</p>
                {summary.workspaceAssetRepairPack.staleMemoryCards.map(card => (
                  <p key={`asset-stale-memory-${card.id}`} className="mt-1">
                    {card.title} · {card.summary}
                  </p>
                ))}
              </div>
            ) : null}
            {summary.workspaceAssetRepairPack.untaggedMemoryCards.length > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">无标签记忆</p>
                {summary.workspaceAssetRepairPack.untaggedMemoryCards.map(card => (
                  <p key={`asset-untagged-memory-${card.id}`} className="mt-1">
                    {card.title} · {card.summary}
                  </p>
                ))}
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <a href={summary.workspaceAssetRepairPack.inventoryReviewHref}>
                  AI 整理资产
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={WORKSPACE_ASSETS_HREF}>打开资产体检</a>
              </Button>
            </div>
          </div>
        ) : null}

        {summary.providerRoutingChecklist.length > 0 ? (
          <div className="rounded-xl border border-border/60 bg-background/35 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Provider 路由优先清单</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  用最少步骤先补齐覆盖不足、再处理失败偏多的能力路由。
                </p>
              </div>
              <Badge variant="outline">
                {summary.providerRoutingChecklist.length} 项
              </Badge>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {summary.providerRoutingChecklist.map(item => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border/60 bg-background/40 p-3"
                >
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.body}
                  </p>
                  <div className="mt-3">
                    <Button asChild size="sm" variant="outline">
                      <a href={item.href}>打开</a>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {summary.providerRoutingDiagnostics.length > 0 ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-routing-diagnostics"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Provider 路由诊断</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  先看未指定 Provider 的能力域，再看最近失败率偏高的已分配能力。
                </p>
              </div>
              <Badge variant="outline">
                {summary.providerRoutingDiagnostics.length} 项
              </Badge>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {summary.providerRoutingDiagnostics.map(item => (
                <div
                  key={item.scope}
                  className="rounded-lg border border-border/60 bg-background/40 p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{item.label}</p>
                    {item.isUnassigned ? (
                      <Badge variant="outline">未指定</Badge>
                    ) : item.hasHighFailureRatio ? (
                      <Badge variant="secondary">失败率偏高</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    当前路由：
                    {item.assignedProfileLabel ?? "跟随主用/回退链"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    最近运行 {item.recentRunCount} 次，失败 {item.recentFailedCount} 次。
                  </p>
                  {item.suggestionReason ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      建议：{item.suggestionReason}
                      {item.suggestedProfileLabel
                        ? `，可考虑切换到 ${item.suggestedProfileLabel}`
                        : ""}
                      。
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={
                          item.recentFailedCount > 0
                            ? item.failedRunLogHref
                            : item.runLogHref
                        }
                      >
                        {item.recentFailedCount > 0
                          ? "查看失败日志"
                          : "查看能力日志"}
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a href={AI_CONFIG_HREF}>打开路由配置</a>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {summary.providerRoutingPatchSuggestions.length > 0 ? (
              <AiCalloutPanel
                testId="dashboard-ai-governance-routing-patch-preview"
                title="建议路由补丁预览"
                description={
                  <>
                    将一次性处理
                    {summary.providerRoutingPatchSuggestions.length}
                    个能力域的路由缺口或异常分配。
                  </>
                }
                actions={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!onApplyProviderRoutingPatch}
                    onClick={() => {
                      void handleApplyProviderRoutingPatch();
                    }}
                  >
                    一键应用建议路由
                  </Button>
                }
                className="mt-3 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-muted-foreground"
              >
                <div className="space-y-1">
                  {summary.providerRoutingPatchSuggestions.map(item => (
                    <p key={`routing-patch-${item.scope}`}>
                      {item.label}：
                      {item.mode === "assign" ? "指定" : "改为"}
                      {item.nextProfileLabel}
                      （当前 {item.currentProfileLabel ?? "跟随主用/回退链"}；原因：
                      {item.reason}）
                    </p>
                  ))}
                </div>
                {routingPatchAppliedCount ? (
                  <div
                    ref={routingPatchResultRef}
                    className="mt-3 rounded-md border border-emerald-500/20 bg-emerald-500/10 p-3"
                    data-testid="dashboard-ai-governance-routing-patch-result"
                  >
                    <p className="font-medium text-foreground">应用结果</p>
                    <p className="mt-1">
                      已应用 {routingPatchAppliedCount}
                      个能力域的建议路由补丁。建议继续查看失败日志或打开路由配置核对结果。
                    </p>
                  </div>
                ) : null}
              </AiCalloutPanel>
            ) : null}
          </div>
        ) : null}

        {summary.providerHealth.length > 0 ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-provider-health"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Provider 健康矩阵</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  按接口和模型汇总成功率、失败、警告和待审批，优先定位不稳定 AI
                  接口。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {summary.providerHealth.length} 个
                </Badge>
                <Button asChild size="sm" variant="outline">
                  <a href={providerHealthReviewHref}>AI 复盘 Provider</a>
                </Button>
              </div>
            </div>
            {summary.providerHealthBaseline?.baselineRecord ? (
              <div className="mt-3 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">相对最近基线</p>
                  <a
                    href={summary.providerHealthBaseline.baselineRecord.href}
                    className="text-sky-700 underline-offset-2 hover:underline dark:text-sky-300"
                  >
                    打开基线记录
                  </a>
                </div>
                <p className="mt-1 text-muted-foreground">
                  基线：
                  {summary.providerHealthBaseline.baselineRecord.title}，
                  变化 {summary.providerHealthBaseline.changedCount} 个，
                  回退 {summary.providerHealthBaseline.regressionCount} 个，
                  改善 {summary.providerHealthBaseline.improvementCount} 个。
                </p>
              </div>
            ) : null}
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {summary.providerHealth.map(provider => {
                const baseline =
                  summary.providerHealthBaseline?.items.find(
                    item => item.key === provider.key
                  ) ?? null;
                const presetDraft =
                  buildDashboardAiProviderHealthRunLogPresetDraft(provider);
                const matchingPreset = findMatchingAiRunLogPreset(
                  runLogPresets,
                  presetDraft.state
                );
                const providerDetailHref = buildAiRunLogHref({
                  searchText: provider.latestError ?? provider.label,
                  providerType: provider.providerType,
                  feature:
                    provider.latestError?.includes("规划") ? "planning" : null,
                  status: "failed",
                });
                return (
                  <div
                    key={provider.key}
                    className="rounded-lg border border-border/60 bg-background/40 p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium">
                            {provider.label}
                          </p>
                          {matchingPreset ? (
                            <Badge variant="secondary">
                              已存预设 ·{" "}
                              {formatAiRunLogPresetSourceLabel(
                                matchingPreset.sourceType,
                                matchingPreset.sourceLabel
                              )}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {provider.model}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={getProviderHealthTone(provider.healthLevel)}
                      >
                        {formatDashboardAiGovernanceProviderHealthLevel(
                          provider.healthLevel
                        )}
                      </Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                      <span>总数 {provider.totalCount}</span>
                      <span>成功 {Math.round(provider.successRate * 100)}%</span>
                      <span>失败 {provider.failedCount}</span>
                      <span>警告 {provider.warningCount}</span>
                    </div>
                    {baseline ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        对比基线：成功率
                        {formatProviderBaselineDelta(
                          baseline.successRateDelta,
                          "%"
                        )}
                        ，失败
                        {formatProviderBaselineDelta(
                          baseline.failedCountDelta,
                          " 条"
                        )}
                        ，警告
                        {formatProviderBaselineDelta(
                          baseline.warningCountDelta,
                          " 条"
                        )}
                      </p>
                    ) : null}
                    {provider.latestError ? (
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                        最近问题：{provider.latestError}
                      </p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={providerDetailHref}
                          aria-label={`查看 ${provider.label} 失败日志`}
                        >
                          查看失败日志
                        </a>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!onSaveRunLogPreset || isSavingRunLogPreset}
                        aria-label={`${matchingPreset ? "更新" : "保存"} ${provider.label} 失败预设`}
                        onClick={() => {
                          void handleSaveRunLogPreset({
                            label: matchingPreset?.label ?? presetDraft.label,
                            presetId: matchingPreset?.id ?? null,
                            sourceType:
                              matchingPreset?.sourceType ?? presetDraft.sourceType,
                            sourceLabel:
                              matchingPreset?.sourceLabel ?? presetDraft.sourceLabel,
                            state: presetDraft.state,
                          });
                        }}
                      >
                        {matchingPreset ? "更新预设" : "保存预设"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {summary.actionQueue.length > 0 ||
        dismissedGovernanceActionCount > 0 ||
        completedGovernanceActionCount > 0 ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-action-queue"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">治理行动队列</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  把首页分散的修复块压成一个优先队列，按风险、耗时和执行方式排序。
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="ghost">
                    <a href={activeGovernanceActionSearchHref}>
                      查看可执行行动记录
                    </a>
                  </Button>
                  {dismissedGovernanceActionCount > 0 ? (
                    <Button asChild size="sm" variant="ghost">
                      <a href={dismissedGovernanceActionSearchHref}>
                        查看已暂隐行动记录
                      </a>
                    </Button>
                  ) : null}
                  {completedGovernanceActionCount > 0 ? (
                    <Button asChild size="sm" variant="ghost">
                      <a href={completedGovernanceActionSearchHref}>
                        查看已处理行动记录
                      </a>
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{summary.actionQueue.length} 项</Badge>
                {onResetGovernanceActionDismissals &&
                dismissedGovernanceActionCount > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void onResetGovernanceActionDismissals();
                    }}
                  >
                    恢复全部 ({dismissedGovernanceActionCount})
                  </Button>
                ) : null}
                {onResetGovernanceActionCompletions &&
                completedGovernanceActionCount > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void onResetGovernanceActionCompletions();
                    }}
                  >
                    恢复已处理 ({completedGovernanceActionCount})
                  </Button>
                ) : null}
              </div>
            </div>
            {summary.actionQueue.length > 0 ? (
              <div
                className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
                data-testid="dashboard-ai-governance-action-queue-summary"
              >
                {[
                  {
                    label: "人工确认",
                    value: actionQueueSummary.manualReviewCount,
                    detail: "需逐项审批或复盘",
                  },
                  {
                    label: "直接处理",
                    value: actionQueueSummary.directFixCount,
                    detail: "可按建议入口修复",
                  },
                  {
                    label: "AI 协助",
                    value: actionQueueSummary.guidedAiCount,
                    detail: "先生成草稿再确认",
                  },
                  {
                    label: "5 分钟行动",
                    value: actionQueueSummary.quickCount,
                    detail: "适合先清掉",
                  },
                ].map(item => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-border/50 bg-background/45 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {item.label}
                      </span>
                      <Badge variant="secondary">{item.value}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            {summary.actionQueue.length > 0 ? (
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {summary.actionQueue.map(item => (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-3 text-left transition hover:bg-background/60 ${getRecommendationTone(
                      item.severity
                    )}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{item.title}</p>
                        <Badge variant="secondary">
                          {formatDashboardAiGovernanceActionTrack(item.track)}
                        </Badge>
                        <Badge variant="outline">
                          {formatDashboardAiGovernanceActionMode(item.mode)}
                        </Badge>
                        <Badge variant="outline">
                          {formatDashboardAiGovernanceActionEffort(item.effort)}
                        </Badge>
                      </div>
                      {item.dismissible !== false && onDismissGovernanceAction ? (
                        <div className="flex flex-wrap gap-1">
                          {AI_GOVERNANCE_ACTION_DISMISSAL_PRESETS.map(preset => (
                            <Button
                              key={`${item.id}-${preset.id}`}
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`${preset.label} ${item.title}`}
                              onClick={() => {
                                void onDismissGovernanceAction(item.id, preset.id);
                              }}
                            >
                              {preset.label}
                            </Button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {item.body}
                    </p>
                    <div className="mt-3">
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <a href={item.href}>打开行动</a>
                        </Button>
                        {onCompleteGovernanceAction ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            aria-label={`标记已处理 ${item.title}`}
                            onClick={() => {
                              void onCompleteGovernanceAction(item.id);
                            }}
                          >
                            标记已处理
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-border/60 bg-background/40 p-4 text-xs text-muted-foreground">
                当前行动已全部处理、暂时隐藏，或尚无新的治理风险进入首页队列。
              </div>
            )}
            {dismissedGovernanceActions.length > 0 ? (
              <div
                className="mt-3 rounded-lg border border-dashed border-border/60 bg-background/40 p-3"
                data-testid="dashboard-ai-governance-dismissed-actions"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium">已暂隐行动</p>
                    <p className="text-xs text-muted-foreground">
                      暂隐只影响首页队列展示，不会删除运行日志、审批草稿或工作区资产。
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {dismissedGovernanceActions.length} 项
                    </Badge>
                    <Button asChild size="sm" variant="ghost">
                      <a href={dismissedGovernanceActionSearchHref}>
                        搜索记录
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2">
                  {dismissedGovernanceActions.map(({ action, dismissal }) => (
                    <div
                      key={action.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 bg-background/45 p-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">
                          {action.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatGovernanceActionDismissedUntil(
                            dismissal.dismissedUntil
                          )}
                        </p>
                      </div>
                      {onRestoreGovernanceAction ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={`恢复 ${action.title}`}
                          onClick={() => {
                            void onRestoreGovernanceAction(action.id);
                          }}
                        >
                          恢复
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {completedGovernanceActions.length > 0 ? (
              <div
                className="mt-3 rounded-lg border border-dashed border-emerald-500/30 bg-emerald-500/5 p-3"
                data-testid="dashboard-ai-governance-completed-actions"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium">已处理行动</p>
                    <p className="text-xs text-muted-foreground">
                      已处理会先从首页治理队列移除；如果同类问题升级或内容变化，会自动重新出现。
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {completedGovernanceActions.length} 项
                    </Badge>
                    <Button asChild size="sm" variant="ghost">
                      <a href={completedGovernanceActionSearchHref}>
                        搜索记录
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2">
                  {completedGovernanceActions.map(({ action, completion }) => (
                    <div
                      key={action.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-500/20 bg-background/45 p-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">
                          {action.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatGovernanceActionCompletedAt(
                            completion.completedAt
                          )}
                        </p>
                      </div>
                      {onRestoreGovernanceActionCompletion ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={`恢复待办 ${action.title}`}
                          onClick={() => {
                            void onRestoreGovernanceActionCompletion(action.id);
                          }}
                        >
                          恢复待办
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {runLogPresets.length > 0 ? (
          <div
            ref={runLogPresetsSectionRef}
            data-focus-target={highlightRunLogPresets ? "true" : "false"}
            className={
              highlightRunLogPresets
                ? "rounded-xl border border-amber-300 bg-amber-50/80 p-4 dark:border-amber-700 dark:bg-amber-950/20"
                : "rounded-xl border border-border/60 bg-background/35 p-4"
            }
            data-testid="dashboard-ai-governance-run-log-presets"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">运行日志预设</p>
                {highlightRunLogPresets ? (
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
                    已定位到运行日志预设，可继续打开或管理这些筛选。
                  </p>
                ) : null}
                <p className="text-xs leading-5 text-muted-foreground">
                  首页直接打开你沉淀过的失败复盘、能力域排障和 Provider 诊断视图。
                </p>
              </div>
              <Badge variant="outline">{runLogPresets.length} 个</Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {runLogPresets.slice(0, 4).map(preset => (
                <Button key={preset.id} asChild size="sm" variant="outline">
                  <a
                    href={buildAiRunLogHref({
                      searchText: preset.searchText,
                      feature: preset.feature,
                      status: preset.status,
                      providerType: preset.providerType,
                      routeScope: preset.routeScope,
                      scope: preset.scope,
                    })}
                    onClick={() => {
                      if (!onOpenRunLogPreset) return;
                      void onOpenRunLogPreset(preset.id);
                    }}
                  >
                    {preset.pinned ? "固定 · " : ""}
                    {preset.label}
                  </a>
                </Button>
              ))}
            </div>
            {runLogPresetMaintenance.totalIssues > 0 ? (
              <AiCalloutPanel
                testId="dashboard-ai-governance-run-log-preset-maintenance"
                title="预设维护提醒"
                badgeLabel={`${runLogPresetMaintenance.totalIssues} 项`}
                actions={
                  <Button asChild size="sm" variant="outline">
                    <a href={RUN_LOG_HREF}>打开日志预设管理</a>
                  </Button>
                }
                className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-muted-foreground"
              >
                <div className="flex flex-wrap gap-2">
                  {runLogPresetMaintenance.stalePresets.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        !onCleanupStaleRunLogPresets || isSavingRunLogPreset
                      }
                      onClick={() => {
                        void handleCleanupStaleRunLogPresets();
                      }}
                    >
                      清理长期未用预设
                    </Button>
                  ) : null}
                  {runLogPresetMaintenance.duplicateGroups.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        !onMergeDuplicateRunLogPresets || isSavingRunLogPreset
                      }
                      onClick={() => {
                        void handleMergeDuplicateRunLogPresets();
                      }}
                    >
                      合并重复筛选
                    </Button>
                  ) : null}
                </div>
                {runLogPresetMaintenance.stalePresets.length > 0 ? (
                  <p className="mt-2">
                    长期未打开：
                    {runLogPresetMaintenance.stalePresets
                      .slice(0, 3)
                      .map(preset => preset.label)
                      .join("、")}
                    {runLogPresetMaintenance.stalePresets.length > 3
                      ? " 等"
                      : ""}
                    。
                  </p>
                ) : null}
                {runLogPresetMaintenance.duplicateGroups.length > 0 ? (
                  <p className="mt-1">
                    重复筛选：
                    {runLogPresetMaintenance.duplicateGroups
                      .slice(0, 2)
                      .map(group =>
                        group.presets.map(preset => preset.label).join(" / ")
                      )
                      .join("；")}
                    {runLogPresetMaintenance.duplicateGroups.length > 2
                      ? " 等"
                      : ""}
                    。
                  </p>
                ) : null}
                {maintenanceResult ? (
                  <div
                    ref={maintenanceResultRef}
                    className="mt-3 rounded-md border border-emerald-500/20 bg-emerald-500/10 p-3"
                    data-testid="dashboard-ai-governance-run-log-preset-maintenance-result"
                  >
                    <p className="font-medium text-foreground">维护结果</p>
                    {maintenanceResult.action === "cleanup-stale" ? (
                      <p className="mt-1">
                        已移除 {maintenanceResult.removedCount}
                        个长期未用预设：
                        {maintenanceResult.removedPresets
                          .slice(0, 2)
                          .map(preset => preset.label)
                          .join("、")}
                        {maintenanceResult.removedPresets.length > 2
                          ? " 等"
                          : ""}
                        。
                      </p>
                    ) : (
                      <>
                        <p className="mt-1">
                          已合并 {maintenanceResult.removedCount} 个重复预设副本，保留：
                          {maintenanceResult.keptPresets
                            .slice(0, 2)
                            .map(preset => preset.label)
                            .join("、")}
                          ，合并后累计已开{" "}
                          {maintenanceResult.mergedUsageCount} 次。
                        </p>
                        {maintenanceResult.keptPresets[0] ? (
                          <div className="mt-2">
                            <Button asChild size="sm" variant="outline">
                              <a
                                href={buildAiRunLogHref({
                                  searchText:
                                    maintenanceResult.keptPresets[0].searchText,
                                  feature:
                                    maintenanceResult.keptPresets[0].feature,
                                  status:
                                    maintenanceResult.keptPresets[0].status,
                                  providerType:
                                    maintenanceResult.keptPresets[0]
                                      .providerType,
                                  routeScope:
                                    maintenanceResult.keptPresets[0].routeScope,
                                  scope: maintenanceResult.keptPresets[0].scope,
                                })}
                                onClick={() => {
                                  const keptPreset =
                                    maintenanceResult.keptPresets[0];
                                  if (!keptPreset || !onOpenRunLogPreset) return;
                                  void onOpenRunLogPreset(keptPreset.id);
                                }}
                              >
                                打开保留预设
                              </a>
                            </Button>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
                <div className="mt-3 space-y-1 rounded-md border border-amber-500/15 bg-background/40 p-3">
                  <p className="font-medium text-foreground">执行预览</p>
                  {runLogPresetMaintenancePreview.stalePresets.length > 0 ? (
                    <p>
                      清理后将移除：
                      {runLogPresetMaintenancePreview.stalePresets
                        .slice(0, 2)
                        .map(preset => preset.label)
                        .join("、")}
                      {runLogPresetMaintenancePreview.stalePresets.length > 2
                        ? " 等"
                        : ""}
                      。
                    </p>
                  ) : null}
                  {runLogPresetMaintenancePreview.duplicateMergePreviews.length >
                  0 ? (
                    <p>
                      合并后将保留：
                      {runLogPresetMaintenancePreview.duplicateMergePreviews
                        .slice(0, 2)
                        .map(preview => preview.keptPreset.label)
                        .join("、")}
                      ，累计删除
                      {runLogPresetMaintenancePreview.removedByMergeCount}
                      个副本。
                    </p>
                  ) : null}
                </div>
              </AiCalloutPanel>
            ) : null}
            {recommendedRunLogPreset ? (
              <AiCalloutPanel
                title="推荐打开的预设"
                description={recommendedRunLogPreset.reason}
                className="mt-3 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-muted-foreground"
              >
                <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={buildAiRunLogHref({
                          searchText: recommendedRunLogPreset.preset.searchText,
                          feature: recommendedRunLogPreset.preset.feature,
                          status: recommendedRunLogPreset.preset.status,
                          providerType:
                            recommendedRunLogPreset.preset.providerType,
                          routeScope:
                            recommendedRunLogPreset.preset.routeScope,
                          scope: recommendedRunLogPreset.preset.scope,
                        })}
                        onClick={() => {
                          if (!onOpenRunLogPreset) return;
                          void onOpenRunLogPreset(
                            recommendedRunLogPreset.preset.id
                          );
                        }}
                      >
                        打开 {recommendedRunLogPreset.preset.label}
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!onDismissRunLogPresetRecommendation}
                      aria-label={`关闭推荐预设 ${recommendedRunLogPreset.preset.label}`}
                      onClick={() => {
                        if (!onDismissRunLogPresetRecommendation) return;
                        void onDismissRunLogPresetRecommendation(
                          recommendedRunLogPreset.recommendationKey
                        );
                      }}
                    >
                      关闭推荐
                    </Button>
                </div>
              </AiCalloutPanel>
            ) : null}
          </div>
        ) : null}

        <div
          className="rounded-xl border border-border/60 bg-background/35 p-4"
          data-testid="dashboard-ai-governance-recommendations"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">优先治理建议</p>
              <p className="text-xs leading-5 text-muted-foreground">
                建议只生成审批草稿或跳转人工确认，不直接写入业务数据。
              </p>
            </div>
            <Button asChild size="sm">
              <a href={reviewHref}>
                <Bot size={14} />
                AI 生成治理清单
              </a>
            </Button>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {summary.recommendations.map(item => (
              <a
                key={item.id}
                href={item.href}
                className={`rounded-lg border p-3 text-left transition hover:bg-background/60 ${getRecommendationTone(
                  item.severity
                )}`}
              >
                <p className="text-sm font-medium">{item.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {item.body}
                </p>
              </a>
            ))}
          </div>
        </div>

        {hasLearningObservability ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-observability"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">学习闭环观测</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  直接跳到最近草稿、待治理动作、审计事件、失败 Agent Envelope 和幂等回执，快速定位闭环异常或确认最新写入。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">
                  草稿 {summary.learningObservability.draftCount}
                </Badge>
                <Badge variant="outline">
                  审计 {summary.learningObservability.auditEventCount}
                </Badge>
                <Badge variant="outline">
                  Envelope {summary.learningObservability.failedAgentEnvelopeCount}
                </Badge>
                <Badge variant="outline">
                  回执 {summary.learningObservability.receiptCount}
                </Badge>
                <Badge variant="outline">
                  治理 {summary.learningObservability.pendingGovernanceActionCount}
                </Badge>
              </div>
            </div>
            {persistedObservabilitySeed ? (
              <div
                className="mt-3 rounded-lg border border-sky-500/20 bg-sky-500/10 p-3"
                data-testid="dashboard-ai-governance-observability-resume"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      继续上次诊断
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {formatLearningObservabilityRouteSeedLabel(
                        persistedObservabilitySeed
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={buildLearningObservabilityHref(
                          persistedObservabilitySeed
                        )}
                      >
                        继续查看
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={handleClearPersistedObservabilitySeed}
                    >
                      清除已保存诊断
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-5">
              {summary.learningObservability.latestDraft ? (
                <div className="rounded-lg border border-border/60 bg-background/45 p-3 transition hover:bg-background/60">
                  <p className="text-xs text-muted-foreground">最近草稿</p>
                  <a
                    href={summary.learningObservability.latestDraft.href}
                    className="mt-1 block text-sm font-medium"
                  >
                    {summary.learningObservability.latestDraft.title}
                  </a>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {summary.learningObservability.latestDraft.state} ·{" "}
                    {summary.learningObservability.latestDraft.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyLearningObservabilityHref(
                          "最近草稿",
                          summary.learningObservability.latestDraft!.href
                        );
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                </div>
              ) : null}
              {summary.learningObservability.latestAuditEvent ? (
                <div className="rounded-lg border border-border/60 bg-background/45 p-3 transition hover:bg-background/60">
                  <p className="text-xs text-muted-foreground">最近审计</p>
                  <a
                    href={summary.learningObservability.latestAuditEvent.href}
                    className="mt-1 block text-sm font-medium"
                  >
                    {summary.learningObservability.latestAuditEvent.type}
                  </a>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {summary.learningObservability.latestAuditEvent.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyLearningObservabilityHref(
                          "最近审计",
                          summary.learningObservability.latestAuditEvent!.href
                        );
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                </div>
              ) : null}
              {summary.learningObservability.firstFailedAgentEnvelope ? (
                <div className="rounded-lg border border-border/60 bg-background/45 p-3 transition hover:bg-background/60">
                  <p className="text-xs text-muted-foreground">失败 Agent</p>
                  <a
                    href={summary.learningObservability.firstFailedAgentEnvelope.href}
                    className="mt-1 block text-sm font-medium"
                  >
                    {summary.learningObservability.firstFailedAgentEnvelope.agentId}
                  </a>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {summary.learningObservability.firstFailedAgentEnvelope.errorMessage ??
                      "需要复核 Agent 输出"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyLearningObservabilityHref(
                          "失败 Agent",
                          summary.learningObservability.firstFailedAgentEnvelope!.href
                        );
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                </div>
              ) : null}
              {summary.learningObservability.latestReceipt ? (
                <div className="rounded-lg border border-border/60 bg-background/45 p-3 transition hover:bg-background/60">
                  <p className="text-xs text-muted-foreground">最近回执</p>
                  <a
                    href={summary.learningObservability.latestReceipt.href}
                    className="mt-1 block text-sm font-medium"
                  >
                    {summary.learningObservability.latestReceipt.action}
                  </a>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {summary.learningObservability.latestReceipt.resourceType} /{" "}
                    {summary.learningObservability.latestReceipt.resourceId}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyLearningObservabilityHref(
                          "最近回执",
                          summary.learningObservability.latestReceipt!.href
                        );
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                </div>
              ) : null}
              {summary.learningObservability.firstPendingGovernanceAction ? (
                <div className="rounded-lg border border-border/60 bg-background/45 p-3 transition hover:bg-background/60">
                  <p className="text-xs text-muted-foreground">待治理动作</p>
                  <a
                    href={
                      summary.learningObservability.firstPendingGovernanceAction
                        .href
                    }
                    className="mt-1 block text-sm font-medium"
                  >
                    {
                      summary.learningObservability.firstPendingGovernanceAction
                        .title
                    }
                  </a>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {
                      summary.learningObservability.firstPendingGovernanceAction
                        .status
                    }{" "}
                    ·{" "}
                    {
                      summary.learningObservability.firstPendingGovernanceAction
                        .summary
                    }
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyLearningObservabilityHref(
                          "待治理动作",
                          summary.learningObservability
                            .firstPendingGovernanceAction!.href
                        );
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {summary.issueQueue.length > 0 ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-governance-issue-queue"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">治理处置队列</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  从高风险审批、失败运行、证据缺口和资产体检中抽取具体可点的处理项。
                </p>
              </div>
              <Badge variant="outline">{summary.issueQueue.length} 项</Badge>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {summary.issueQueue.map(item => (
                <a
                  key={item.id}
                  href={item.href}
                  className={`rounded-lg border p-3 text-left transition hover:bg-background/60 ${getRecommendationTone(
                    item.severity
                  )}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{item.title}</p>
                    <Badge variant="secondary">
                      {formatDashboardAiGovernanceIssueSource(item.source)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {item.body}
                  </p>
                </a>
              ))}
            </div>
          </div>
        ) : null}

        <AiExportPanel
          testId="dashboard-ai-governance-export"
          title="治理导出与处置"
          description="导出当前治理概览，或快速打开运行洞察、审批队列、资产体检与治理记录入口。"
          actions={buildAiExportPanelActions({
            interactions: exportInteractions,
            copyLabel: "复制治理摘要",
            markdownLabel: "下载治理 Markdown",
            csvLabel: "导出治理 CSV",
            jsonLabel: "导出治理 JSON",
            extraActions: [
              {
                kind: "link",
                label: "打开运行洞察",
                href: RUN_LOG_HREF,
                variant: "outline",
              },
              {
                kind: "link",
                label: "打开审批队列",
                href: APPROVAL_INBOX_HREF,
                variant: "outline",
              },
              {
                kind: "link",
                label: "打开资产体检",
                href: WORKSPACE_ASSETS_HREF,
                variant: "outline",
              },
              {
                kind: "link",
                label: "保存治理快照",
                href: snapshotRecordHref,
                variant: "outline",
              },
              {
                kind: "link",
                label: "保存处置计划",
                href: actionPlanRecordHref,
                variant: "outline",
              },
              {
                kind: "link",
                label: "保存 Provider 健康",
                href: providerHealthRecordHref,
                variant: "outline",
              },
            ],
          })}
        />
      </CardContent>
    </Card>
  );
}
