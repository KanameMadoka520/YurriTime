import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BellRing,
  Bot,
  Brain,
  Files,
  GitBranchPlus,
  ListChecks,
  Search,
  Star,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  AI_PLAYBOOK_GROUPS,
  filterAiPlaybookActions,
  getAiPlaybookActionButtonLabel,
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
  type AiPlaybookAction,
  type AiPlaybookGroupId,
  type AiPlaybookIconKey,
  type AiPlaybookRecommendation,
} from "@/lib/aiActionRegistry";
import { AiCustomRecommendationRulesPanel } from "@/components/ai/AiCustomRecommendationRulesPanel";
import { AiPlaybookRoutinesPanel } from "@/components/ai/AiPlaybookRoutinesPanel";
import { AiRecommendationActionCard } from "@/components/ai/AiRecommendationActionCard";
import { AiRecommendationDiagnosticsPanel } from "@/components/ai/AiRecommendationDiagnosticsPanel";
import type { AiPlaybookRecommendationFeedbackReason } from "@/lib/aiRecommendationFeedbacks";
import type { AiPlaybookRecommendationSnoozePreset } from "@/lib/aiRecommendationDismissals";
import type { AiPlaybookRecommendationDiagnosticRow } from "@/lib/aiRecommendationDiagnostics";
import type {
  AiPlaybookCustomRecommendationRule,
  AiPlaybookCustomRecommendationRuleEvaluation,
  AiPlaybookCustomRecommendationRuleInput,
} from "@/lib/aiRecommendationCustomRules";
import { listFavoriteAiPlaybookActions } from "@/lib/aiPlaybookFavorites";
import type {
  AiPlaybookRoutine,
  AiPlaybookRoutineDiagnostic,
  AiPlaybookRoutineInput,
  AiPlaybookRoutineMomentum,
  AiPlaybookRoutineProgressSummary,
} from "@/lib/aiPlaybookRoutines";
import {
  findAiPlaybookRoutineLabelsForAction,
  listEnabledAiPlaybookRoutines,
} from "@/lib/aiPlaybookRoutines";
import {
  buildAiPlaybookActionCatalogAiHref,
  formatAiPlaybookActionCatalogCsv,
  formatAiPlaybookActionCatalogMarkdown,
} from "@/lib/aiPlaybookExports";
import {
  buildAiPlaybookRecommendationDiagnosticsAiHref,
  formatAiPlaybookRecommendationDiagnosticsCsv,
  formatAiPlaybookRecommendationDiagnosticsMarkdown,
} from "@/lib/aiRecommendationDiagnosticsExports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type AiPlaybookCenterProps = {
  actions: AiPlaybookAction[];
  favoriteActionIds?: string[];
  recommendedActions?: AiPlaybookRecommendation[];
  recommendationDiagnostics?: AiPlaybookRecommendationDiagnosticRow[];
  hiddenRecommendationCount?: number;
  recommendationFeedbackCount?: number;
  routines?: readonly AiPlaybookRoutine[];
  routineProgressSummaries?: readonly AiPlaybookRoutineProgressSummary[];
  routineMomentum?: readonly AiPlaybookRoutineMomentum[];
  routineDiagnostics?: readonly AiPlaybookRoutineDiagnostic[];
  customRecommendationRules?: readonly AiPlaybookCustomRecommendationRule[];
  customRecommendationRuleEvaluations?: readonly AiPlaybookCustomRecommendationRuleEvaluation[];
  onOpenAction: (href: string) => void;
  onToggleFavorite?: (actionId: string) => void;
  onUpsertRoutine?: (input: AiPlaybookRoutineInput) => void;
  onToggleRoutine?: (routineId: string) => void;
  onDeleteRoutine?: (routineId: string) => void;
  onReplaceRoutines?: (routines: readonly AiPlaybookRoutine[]) => void;
  onMergeRoutines?: (routines: readonly AiPlaybookRoutine[]) => void;
  onCompleteRoutineStep?: (routineId: string, actionId: string) => void;
  onResetRoutineProgress?: (routineId: string) => void;
  onMoveRoutine?: (routineId: string, direction: "up" | "down") => void;
  onDuplicateRoutine?: (routineId: string) => void;
  onToggleRoutineArchived?: (routineId: string) => void;
  onUpsertCustomRecommendationRule?: (
    input: AiPlaybookCustomRecommendationRuleInput
  ) => void;
  onToggleCustomRecommendationRule?: (ruleId: string) => void;
  onDeleteCustomRecommendationRule?: (ruleId: string) => void;
  onReplaceCustomRecommendationRules?: (
    rules: readonly AiPlaybookCustomRecommendationRule[]
  ) => void;
  onMergeCustomRecommendationRules?: (
    rules: readonly AiPlaybookCustomRecommendationRule[]
  ) => void;
  onSnoozeRecommendation?: (
    actionId: string,
    preset: AiPlaybookRecommendationSnoozePreset
  ) => void;
  onResetRecommendationSnoozes?: () => void;
  onFeedbackRecommendation?: (
    actionId: string,
    reason: AiPlaybookRecommendationFeedbackReason
  ) => void;
  onResetRecommendationFeedbacks?: () => void;
};

const ICONS = {
  review: Bot,
  planning: ListChecks,
  approval: BellRing,
  memory: Brain,
  file: Files,
  project: GitBranchPlus,
  alerts: BellRing,
  workflow: GitBranchPlus,
} satisfies Record<AiPlaybookIconKey, LucideIcon>;

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  throw new Error("Clipboard API unavailable");
}

export function AiPlaybookCenter({
  actions,
  favoriteActionIds = [],
  recommendedActions = [],
  recommendationDiagnostics = [],
  hiddenRecommendationCount = 0,
  recommendationFeedbackCount = 0,
  routines = [],
  routineProgressSummaries = [],
  routineMomentum = [],
  routineDiagnostics = [],
  customRecommendationRules = [],
  customRecommendationRuleEvaluations = [],
  onOpenAction,
  onToggleFavorite,
  onUpsertRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onReplaceRoutines,
  onMergeRoutines,
  onCompleteRoutineStep,
  onResetRoutineProgress,
  onMoveRoutine,
  onDuplicateRoutine,
  onToggleRoutineArchived,
  onUpsertCustomRecommendationRule,
  onToggleCustomRecommendationRule,
  onDeleteCustomRecommendationRule,
  onReplaceCustomRecommendationRules,
  onMergeCustomRecommendationRules,
  onSnoozeRecommendation,
  onResetRecommendationSnoozes,
  onFeedbackRecommendation,
  onResetRecommendationFeedbacks,
}: AiPlaybookCenterProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<AiPlaybookGroupId | "all">(
    "all"
  );
  const filteredActions = useMemo(
    () =>
      filterAiPlaybookActions(actions, {
        query: searchQuery,
        groupId: groupFilter,
      }),
    [actions, groupFilter, searchQuery]
  );
  const favoriteActions = listFavoriteAiPlaybookActions(
    filteredActions,
    favoriteActionIds
  );
  const filteredActionIdSet = new Set(filteredActions.map(action => action.id));
  const filteredRecommendedActions = recommendedActions.filter(item =>
    filteredActionIdSet.has(item.action.id)
  );
  const favoriteIdSet = new Set(favoriteActionIds);
  const hasActiveFilters =
    searchQuery.trim().length > 0 || groupFilter !== "all";
  const actionCatalogScopeLabel = useMemo(() => {
    const groupLabel =
      groupFilter === "all"
        ? "全部分组"
        : (AI_PLAYBOOK_GROUPS.find(group => group.id === groupFilter)?.label ??
          groupFilter);
    const queryLabel = searchQuery.trim() ? `搜索：${searchQuery.trim()}` : "";
    return [groupLabel, queryLabel].filter(Boolean).join(" / ");
  }, [groupFilter, searchQuery]);
  const actionCatalogMarkdown = useMemo(
    () =>
      formatAiPlaybookActionCatalogMarkdown({
        actions: filteredActions,
        scopeLabel: actionCatalogScopeLabel,
      }),
    [actionCatalogScopeLabel, filteredActions]
  );
  const actionCatalogCsv = useMemo(
    () =>
      formatAiPlaybookActionCatalogCsv({
        actions: filteredActions,
        scopeLabel: actionCatalogScopeLabel,
      }),
    [actionCatalogScopeLabel, filteredActions]
  );
  const actionCatalogAiHref = useMemo(
    () =>
      buildAiPlaybookActionCatalogAiHref({
        actions: filteredActions,
        scopeLabel: actionCatalogScopeLabel,
      }),
    [actionCatalogScopeLabel, filteredActions]
  );
  const enabledRoutinesWithActions = useMemo(
    () => listEnabledAiPlaybookRoutines(routines, actions),
    [actions, routines]
  );
  const routineLabelsByActionId = useMemo(
    () =>
      new Map(
        actions.map(action => [
          action.id,
          findAiPlaybookRoutineLabelsForAction(
            action.id,
            enabledRoutinesWithActions
          ),
        ])
      ),
    [actions, enabledRoutinesWithActions]
  );
  const filteredRecommendationDiagnostics = useMemo(
    () =>
      recommendationDiagnostics.filter(row => filteredActionIdSet.has(row.actionId)),
    [filteredActionIdSet, recommendationDiagnostics]
  );
  const recommendationDiagnosticsScopeLabel = useMemo(() => {
    const groupLabel =
      groupFilter === "all"
        ? "全部分组"
        : (AI_PLAYBOOK_GROUPS.find(group => group.id === groupFilter)?.label ??
          groupFilter);
    const queryLabel = searchQuery.trim() ? `搜索：${searchQuery.trim()}` : "";
    return ["推荐调试", groupLabel, queryLabel].filter(Boolean).join(" / ");
  }, [groupFilter, searchQuery]);
  const recommendationDiagnosticsMarkdown = useMemo(
    () =>
      formatAiPlaybookRecommendationDiagnosticsMarkdown({
        rows: filteredRecommendationDiagnostics,
        scopeLabel: recommendationDiagnosticsScopeLabel,
      }),
    [filteredRecommendationDiagnostics, recommendationDiagnosticsScopeLabel]
  );
  const recommendationDiagnosticsCsv = useMemo(
    () =>
      formatAiPlaybookRecommendationDiagnosticsCsv({
        rows: filteredRecommendationDiagnostics,
        scopeLabel: recommendationDiagnosticsScopeLabel,
      }),
    [filteredRecommendationDiagnostics, recommendationDiagnosticsScopeLabel]
  );
  const recommendationDiagnosticsAiHref = useMemo(
    () =>
      buildAiPlaybookRecommendationDiagnosticsAiHref({
        rows: filteredRecommendationDiagnostics,
        scopeLabel: recommendationDiagnosticsScopeLabel,
      }),
    [filteredRecommendationDiagnostics, recommendationDiagnosticsScopeLabel]
  );

  const clearFilters = () => {
    setSearchQuery("");
    setGroupFilter("all");
  };

  const handleCopyActionCatalog = async () => {
    try {
      await copyTextToClipboard(actionCatalogMarkdown);
      toast.success("已复制 AI 行动目录");
    } catch {
      toast.error("复制 AI 行动目录失败");
    }
  };

  const handleDownloadActionCatalogMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-ai-action-catalog.md",
        actionCatalogMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 AI 行动目录 Markdown");
    } catch {
      toast.error("导出 AI 行动目录 Markdown 失败");
    }
  };

  const handleDownloadActionCatalogCsv = () => {
    try {
      downloadTextFile(
        "yurritime-ai-action-catalog.csv",
        actionCatalogCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 AI 行动目录 CSV");
    } catch {
      toast.error("导出 AI 行动目录 CSV 失败");
    }
  };

  const handleCopyRecommendationDiagnostics = async () => {
    try {
      await copyTextToClipboard(recommendationDiagnosticsMarkdown);
      toast.success("已复制 AI 推荐诊断");
    } catch {
      toast.error("复制 AI 推荐诊断失败");
    }
  };

  const handleDownloadRecommendationDiagnosticsMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-ai-recommendation-diagnostics.md",
        recommendationDiagnosticsMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 AI 推荐诊断 Markdown");
    } catch {
      toast.error("导出 AI 推荐诊断 Markdown 失败");
    }
  };

  const handleDownloadRecommendationDiagnosticsCsv = () => {
    try {
      downloadTextFile(
        "yurritime-ai-recommendation-diagnostics.csv",
        recommendationDiagnosticsCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 AI 推荐诊断 CSV");
    } catch {
      toast.error("导出 AI 推荐诊断 CSV 失败");
    }
  };

  const renderActionCard = (
    action: AiPlaybookAction,
    options: { testIdPrefix?: string } = {}
  ) => {
    const Icon = ICONS[action.iconKey];
    const buttonLabel = getAiPlaybookActionButtonLabel(action);
    const launchHint = getAiPlaybookActionLaunchHint(action);
    const isFavorite = favoriteIdSet.has(action.id);
    const testIdPrefix = options.testIdPrefix ?? "ai-playbook-action";

    return (
      <article
        key={action.id}
        className="rounded-xl border border-border/60 bg-background/35 p-4"
        data-testid={`${testIdPrefix}-${action.id}`}
      >
        <div className="flex h-full flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg border border-border/60 bg-background/60 p-2">
              <Icon size={17} className="text-sky-500" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="text-sm font-semibold">{action.label}</h3>
              <p className="text-xs leading-5 text-muted-foreground">
                {action.description}
              </p>
              {launchHint ? (
                <p className="text-xs leading-5 text-muted-foreground">
                  {launchHint}
                </p>
              ) : null}
            </div>
            {onToggleFavorite ? (
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => onToggleFavorite(action.id)}
                aria-label={
                  isFavorite
                    ? `取消收藏 ${action.label}`
                    : `收藏 ${action.label}`
                }
              >
                <Star
                  className={
                    isFavorite
                      ? "fill-amber-400 text-amber-500"
                      : "text-muted-foreground"
                  }
                />
              </Button>
            ) : null}
          </div>

          <div className="mt-auto flex flex-wrap items-center gap-2">
            <Badge variant={action.autoRun ? "secondary" : "outline"}>
              {getAiPlaybookActionModeBadgeLabel(action)}
            </Badge>
            {action.producesDraft ? (
              <Badge variant="outline">生成草稿</Badge>
            ) : null}
            {action.requiresFile ? (
              <Badge variant="outline">
                {action.fallback ? "需要文件" : "最新文件"}
              </Badge>
            ) : null}
            {isFavorite ? <Badge variant="outline">常用</Badge> : null}
          </div>

          <Button
            size="sm"
            variant={action.fallback ? "outline" : "default"}
            onClick={() => onOpenAction(action.href)}
            aria-label={`${buttonLabel} ${action.label}`}
          >
            {buttonLabel}
          </Button>
        </div>
      </article>
    );
  };

  return (
    <Card className="glass-card border-0" data-testid="ai-playbook-center">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Bot size={18} className="text-cyan-500" />
          智能行动中心
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          把常用 AI
          能力收束成可直接运行的入口：复盘、规划、文件分析、工作流和待审批草稿。
        </p>
      </CardHeader>
      <CardContent className="space-y-5 pb-5">
        <section className="space-y-3" data-testid="ai-playbook-filters">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="搜索 AI 动作"
                value={searchQuery}
                onChange={event => setSearchQuery(event.currentTarget.value)}
                placeholder="搜索：周报、审批、最新文件、工作流、规划、记忆..."
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {filteredActions.length} / {actions.length} 个动作
              </Badge>
              {hasActiveFilters ? (
                <Button size="sm" variant="outline" onClick={clearFilters}>
                  <X size={14} />
                  清除筛选
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2" aria-label="AI 动作分组筛选">
            <Button
              size="sm"
              variant={groupFilter === "all" ? "default" : "outline"}
              aria-pressed={groupFilter === "all"}
              onClick={() => setGroupFilter("all")}
            >
              全部
            </Button>
            {AI_PLAYBOOK_GROUPS.map(group => (
              <Button
                key={group.id}
                size="sm"
                variant={groupFilter === group.id ? "default" : "outline"}
                aria-pressed={groupFilter === group.id}
                onClick={() => setGroupFilter(group.id)}
              >
                {group.label}
              </Button>
            ))}
          </div>
        </section>

        <section
          className="rounded-xl border border-border/60 bg-background/30 p-4"
          data-testid="ai-playbook-action-catalog-export"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">AI 行动目录导出</h2>
              <p className="text-xs leading-5 text-muted-foreground">
                把当前筛选下的 AI 入口导出成 Markdown/CSV，或交给 AI
                审查入口是否该置顶、合并、拆短。这里只导出入口元数据，不会执行动作。
              </p>
              <p className="text-xs text-muted-foreground">
                当前范围：{actionCatalogScopeLabel} · {filteredActions.length}{" "}
                个动作
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyActionCatalog}
              >
                复制目录
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadActionCatalogMarkdown}
              >
                下载 Markdown
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadActionCatalogCsv}
              >
                导出 CSV
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenAction(actionCatalogAiHref)}
              >
                AI 优化目录
              </Button>
            </div>
          </div>
        </section>

        {filteredActions.length === 0 ? (
          <div
            className="rounded-xl border border-dashed border-border/70 bg-background/35 p-5"
            data-testid="ai-playbook-empty"
          >
            <p className="text-sm font-medium">没有匹配的 AI 动作</p>
            <p className="mt-1 text-sm text-muted-foreground">
              换一个关键词，或清除筛选后查看全部复盘、规划、文件和审批入口。
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={clearFilters}
            >
              清除筛选
            </Button>
          </div>
        ) : null}

        {onUpsertCustomRecommendationRule ||
        customRecommendationRules.length > 0 ? (
          <AiCustomRecommendationRulesPanel
            actions={actions}
            rules={customRecommendationRules}
            ruleEvaluations={customRecommendationRuleEvaluations}
            onUpsertRule={onUpsertCustomRecommendationRule}
            onToggleRule={onToggleCustomRecommendationRule}
            onDeleteRule={onDeleteCustomRecommendationRule}
            onReplaceRules={onReplaceCustomRecommendationRules}
            onMergeRules={onMergeCustomRecommendationRules}
          />
        ) : null}

        {onUpsertRoutine || routines.length > 0 ? (
          <AiPlaybookRoutinesPanel
            actions={actions}
            routines={routines}
            onOpenAction={onOpenAction}
            onUpsertRoutine={onUpsertRoutine}
            onToggleRoutine={onToggleRoutine}
            onDeleteRoutine={onDeleteRoutine}
            onReplaceRoutines={onReplaceRoutines}
            onMergeRoutines={onMergeRoutines}
            routineProgressSummaries={routineProgressSummaries}
            routineMomentum={routineMomentum}
            routineDiagnostics={routineDiagnostics}
            onCompleteRoutineStep={onCompleteRoutineStep}
            onResetRoutineProgress={onResetRoutineProgress}
            onMoveRoutine={onMoveRoutine}
            onDuplicateRoutine={onDuplicateRoutine}
            onToggleRoutineArchived={onToggleRoutineArchived}
          />
        ) : null}

        {filteredRecommendedActions.length > 0 ||
        hiddenRecommendationCount > 0 ? (
          <section
            className="space-y-3"
            data-testid="ai-playbook-recommendations"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">推荐动作</h2>
                <p className="text-xs text-muted-foreground">
                  根据最新文件、待审批草稿和当前日期，优先显示最值得运行的 AI
                  入口。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {filteredRecommendedActions.length} 个推荐
                </Badge>
                {hiddenRecommendationCount > 0 ? (
                  <>
                    <Badge variant="secondary">
                      已隐藏 {hiddenRecommendationCount} 个
                    </Badge>
                    {onResetRecommendationSnoozes ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={onResetRecommendationSnoozes}
                      >
                        恢复推荐
                      </Button>
                    ) : null}
                  </>
                ) : null}
                {recommendationFeedbackCount > 0 ? (
                  <>
                    <Badge variant="secondary">
                      已反馈 {recommendationFeedbackCount} 个
                    </Badge>
                    {onResetRecommendationFeedbacks ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={onResetRecommendationFeedbacks}
                      >
                        重置反馈
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
            {filteredRecommendedActions.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredRecommendedActions.map(item => (
                  <AiRecommendationActionCard
                    key={item.action.id}
                    recommendation={item}
                    testIdPrefix="ai-playbook-recommendation"
                    launchMode={{ type: "button", onOpenAction }}
                    routineLabels={
                      routineLabelsByActionId.get(item.action.id) ?? []
                    }
                    favoriteControl={
                      onToggleFavorite
                        ? {
                            isFavorite: favoriteIdSet.has(item.action.id),
                            onToggleFavorite,
                          }
                        : undefined
                    }
                    snoozeControl={
                      onSnoozeRecommendation
                        ? { onSnooze: onSnoozeRecommendation }
                        : undefined
                    }
                    feedbackControl={
                      onFeedbackRecommendation
                        ? { onFeedback: onFeedbackRecommendation }
                        : undefined
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/70 bg-background/35 p-4 text-sm text-muted-foreground">
                当前筛选下的推荐已隐藏。可以恢复推荐，或继续从下方全部动作中选择。
              </div>
            )}
            {filteredRecommendationDiagnostics.length > 0 ? (
              <div
                className="rounded-xl border border-border/60 bg-background/30 p-4"
                data-testid="ai-playbook-recommendation-analysis"
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">推荐分析</h3>
                    <p className="text-xs leading-5 text-muted-foreground">
                      导出当前筛选下的推荐诊断、来源和评分拆解，或交给 AI
                      分析哪些推荐应该继续展示、降权或改成例程。
                    </p>
                  </div>
                  <div
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border/50 bg-background/30 p-3"
                    data-testid="ai-playbook-recommendation-diagnostics-export"
                  >
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold">推荐诊断</h4>
                      <p className="text-xs leading-5 text-muted-foreground">
                        当前范围：{recommendationDiagnosticsScopeLabel} ·{" "}
                        {filteredRecommendationDiagnostics.length} 条诊断
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleCopyRecommendationDiagnostics}
                      >
                        复制诊断
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleDownloadRecommendationDiagnosticsMarkdown}
                      >
                        下载诊断 Markdown
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleDownloadRecommendationDiagnosticsCsv}
                      >
                        导出诊断 CSV
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          onOpenAction(recommendationDiagnosticsAiHref)
                        }
                      >
                        AI 分析推荐
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
            <AiRecommendationDiagnosticsPanel
              rows={filteredRecommendationDiagnostics}
              testId="ai-playbook-recommendation-diagnostics"
            />
          </section>
        ) : null}

        {favoriteActions.length > 0 ? (
          <section className="space-y-3" data-testid="ai-playbook-favorites">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">常用动作</h2>
                <p className="text-xs text-muted-foreground">
                  置顶你最常运行的 AI 工作流，打开 AI 页面后优先处理。
                </p>
              </div>
              <Badge variant="outline">{favoriteActions.length} 个收藏</Badge>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {favoriteActions.map(action => renderActionCard(action))}
            </div>
          </section>
        ) : null}

        {AI_PLAYBOOK_GROUPS.map(group => {
          const groupActions = filteredActions.filter(
            action => action.groupId === group.id
          );
          if (groupActions.length === 0) return null;

          return (
            <section key={group.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{group.label}</h2>
                  <p className="text-xs text-muted-foreground">
                    {group.description}
                  </p>
                </div>
                <Badge variant="outline">{groupActions.length} 个动作</Badge>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {groupActions.map(action => renderActionCard(action))}
              </div>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
