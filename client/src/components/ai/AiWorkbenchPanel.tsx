import type { AutomationJobRecord } from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import type { AiDraftInboxItem } from "@/lib/aiWorkspace";
import type {
  AiRunLogPreset,
  AiRunLogPresetSourceType,
  AiRunLogPresetState,
} from "@/lib/aiRunLogPresets";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFeatureLabel, formatRunTime } from "@/lib/aiDisplay";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import {
  buildAiRunLogHref,
  buildAiRunLogHrefForIssueCluster,
} from "@/lib/aiRunLogRoute";
import {
  buildAiRunLogPresetDraftForIssueCluster,
  formatAiRunLogPresetSourceLabel,
  findMatchingAiRunLogPreset,
  recommendAiRunLogPresetForIssueClusters,
} from "@/lib/aiRunLogPresets";
import {
  buildAiWorkbenchState,
  buildWorkbenchFileActionHrefs,
  type WorkbenchFile,
} from "@/lib/aiWorkbench";
import {
  AlarmClockCheck,
  ArrowDownToLine,
  Bot,
  CheckCheck,
  Files,
  Inbox,
  Play,
  Trash2,
} from "lucide-react";

type AiWorkbenchPanelProps = {
  runs: AiRunRecord[];
  jobs: AutomationJobRecord[];
  files: WorkbenchFile[];
  draftInboxItems: AiDraftInboxItem[];
  isPreviewingDraftInboxItem: boolean;
  isRetryingAutomationRule: boolean;
  onOpenRun: (runId: string) => void;
  onSelectFile: (fileId: string) => void;
  onApplyDraftInboxItem: (item: AiDraftInboxItem) => void;
  onPreviewDraftInboxItem: (item: AiDraftInboxItem) => void;
  onDeleteDraftInboxItem: (itemId: string) => void;
  onRetryAutomationRule: (ruleId: string) => void;
  onJumpToFiles: () => void;
  onJumpToAutomation: () => void;
  runLogPresets?: AiRunLogPreset[];
  onSaveRunLogPreset?: (input: {
    label: string;
    presetId: string | null;
    sourceType?: AiRunLogPresetSourceType;
    sourceLabel?: string | null;
    state: AiRunLogPresetState;
  }) => Promise<unknown> | unknown;
  onOpenRunLogPreset?: (presetId: string) => Promise<unknown> | unknown;
  dismissedRunLogPresetRecommendationKeys?: ReadonlySet<string>;
  onDismissRunLogPresetRecommendation?: (
    recommendationKey: string
  ) => Promise<unknown> | unknown;
  isSavingRunLogPreset?: boolean;
};

function formatJobStatus(status: AutomationJobRecord["status"]) {
  switch (status) {
    case "pending":
      return "待执行";
    case "running":
      return "执行中";
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
  }
}

function getJobStatusTone(status: AutomationJobRecord["status"]) {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "running":
      return "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300";
    case "pending":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    case "failed":
    default:
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
  }
}

function formatAutomationFeature(feature: AutomationJobRecord["feature"]) {
  switch (feature) {
    case "alerts":
      return "AI Alerts";
    case "review":
      return "AI 复盘";
    case "planning":
      return "AI 规划";
    case "workflow":
      return "Agent Workflow";
  }
}

export function AiWorkbenchPanel({
  runs,
  jobs,
  files,
  draftInboxItems,
  isPreviewingDraftInboxItem,
  isRetryingAutomationRule,
  onOpenRun,
  onSelectFile,
  onApplyDraftInboxItem,
  onPreviewDraftInboxItem,
  onDeleteDraftInboxItem,
  onRetryAutomationRule,
  onJumpToFiles,
  onJumpToAutomation,
  runLogPresets = [],
  onSaveRunLogPreset,
  onOpenRunLogPreset,
  dismissedRunLogPresetRecommendationKeys,
  onDismissRunLogPresetRecommendation,
  isSavingRunLogPreset = false,
}: AiWorkbenchPanelProps) {
  const state = buildAiWorkbenchState({ runs, jobs, files, draftInboxItems });
  const rawRecommendedRunLogPreset = recommendAiRunLogPresetForIssueClusters(
    runLogPresets,
    state.issueClusters
  );
  const recommendedRunLogPreset =
    rawRecommendedRunLogPreset &&
    !dismissedRunLogPresetRecommendationKeys?.has(
      rawRecommendedRunLogPreset.recommendationKey
    )
      ? rawRecommendedRunLogPreset
      : null;
  const draftInboxById = new Map(
    state.draftInboxItems.map(item => [item.id, item])
  );

  const handleNextAction = (actionId: string) => {
    const action = state.nextActions.find(item => item.id === actionId);
    if (!action) return;

    switch (action.type) {
      case "failed-job":
        if (action.ruleId) onRetryAutomationRule(action.ruleId);
        break;
      case "pending-preview":
        if (action.runId) onOpenRun(action.runId);
        break;
      case "pending-job":
        if (action.runId) {
          onOpenRun(action.runId);
        } else {
          onJumpToAutomation();
        }
        break;
      case "draft-inbox": {
        const item = action.draftInboxItemId
          ? draftInboxById.get(action.draftInboxItemId)
          : null;
        if (item) onPreviewDraftInboxItem(item);
        break;
      }
      case "unprocessed-file":
        if (action.fileId != null) onSelectFile(String(action.fileId));
        break;
      case "issue-cluster":
        if (action.runId) {
          onOpenRun(action.runId);
        }
        break;
    }
  };

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Inbox size={18} className="text-sky-500" />
          Inbox 工作台
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 pb-5">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <div className="rounded-xl border border-border/60 bg-background/30 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Inbox size={16} className="text-indigo-500" />
              草稿 Inbox
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.draftInboxCount}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/30 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <CheckCheck size={16} className="text-emerald-500" />
              待确认草稿
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.pendingPreviewCount}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/30 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <AlarmClockCheck size={16} className="text-amber-500" />
              队列中任务
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.pendingJobCount}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/30 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Bot size={16} className="text-rose-500" />
              失败任务
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.failedJobCount}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/30 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Files size={16} className="text-cyan-500" />
              待处理文件
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.recentFileCount}
            </p>
          </div>
        </div>

        {state.nextActions.length > 0 ? (
          <div
            className="rounded-2xl border border-sky-500/20 bg-sky-500/10 p-4"
            data-testid="ai-workbench-next-actions"
          >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">建议先处理</p>
                  <p className="text-xs text-muted-foreground">
                    按失败恢复、问题簇、待确认草稿、排队任务、Inbox 草稿和未处理文件排序。
                  </p>
                </div>
              <Badge variant="outline">{state.nextActions.length} 项</Badge>
            </div>
            <div className="mt-3 grid gap-2 lg:grid-cols-2">
              {state.nextActions.map(action => (
                <div
                  key={action.id}
                  className="rounded-xl border border-border/60 bg-background/55 p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium">
                        {action.title}
                      </p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {action.reason}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {action.type === "unprocessed-file" &&
                      action.fileActionHrefs ? (
                        <>
                          <Button size="sm" variant="outline" asChild>
                            <a href={action.fileActionHrefs.analysis}>
                              分析文件
                            </a>
                          </Button>
                          <Button size="sm" variant="outline" asChild>
                            <a href={action.fileActionHrefs.query}>问文件</a>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleNextAction(action.id)}
                          >
                            选中查看
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleNextAction(action.id)}
                            disabled={
                              action.type === "failed-job" &&
                              isRetryingAutomationRule
                            }
                          >
                            {action.actionLabel}
                          </Button>
                          {action.href ? (
                            <Button size="sm" variant="outline" asChild>
                              <a href={action.href}>查看任务</a>
                            </Button>
                          ) : null}
                          {action.secondaryHref && action.secondaryLabel ? (
                            <Button size="sm" variant="outline" asChild>
                              <a href={action.secondaryHref}>
                                {action.secondaryLabel}
                              </a>
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {runLogPresets.length > 0 ? (
          <div
            className="rounded-2xl border border-sky-500/15 bg-sky-500/5 p-4"
            data-testid="ai-workbench-run-log-presets"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">最近日志预设</p>
                <p className="text-xs text-muted-foreground">
                  直接回到你常用的失败复盘、能力域诊断和 Provider 排障视图。
                </p>
              </div>
              <Badge variant="outline">{runLogPresets.length} 个</Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {runLogPresets.slice(0, 4).map(preset => (
                <div key={preset.id} className="flex items-center gap-2">
                  <Button size="sm" variant="outline" asChild>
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
                  <span className="self-center text-[11px] text-muted-foreground">
                    {formatAiRunLogPresetSourceLabel(
                      preset.sourceType,
                      preset.sourceLabel
                    )}
                  </span>
                </div>
              ))}
            </div>
            {recommendedRunLogPreset ? (
              <div className="mt-3 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">推荐打开的预设</p>
                <p className="mt-1">{recommendedRunLogPreset.reason}</p>
                <div className="mt-2">
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" asChild>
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
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {state.issueClusters.length > 0 ? (
          <div
            className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4"
            data-testid="ai-workbench-issue-clusters"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">问题簇速览</p>
                <p className="text-xs text-muted-foreground">
                  直接看最近最常见的失败与警告模式，优先缩短排障路径。
                </p>
              </div>
              <Badge variant="outline">{state.issueClusters.length} 项</Badge>
            </div>
            <div className="mt-3 grid gap-2 lg:grid-cols-2">
              {state.issueClusters.map(cluster => {
                const presetDraft = buildAiRunLogPresetDraftForIssueCluster(cluster);
                const matchingPreset = findMatchingAiRunLogPreset(
                  runLogPresets,
                  presetDraft.state
                );

                return (
                  <div
                    key={cluster.key}
                    className="rounded-xl border border-border/60 bg-background/55 p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium">
                            {cluster.label}
                          </p>
                          {matchingPreset ? (
                            <Badge variant="secondary">
                              已存预设
                            </Badge>
                          ) : null}
                        </div>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {cluster.count} 次命中，失败 {cluster.failedCount}，警告{" "}
                          {cluster.warningCount}。
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`${cluster.primaryActionLabel}${cluster.label}`}
                          onClick={() => {
                            if (cluster.primaryRunId) {
                              onOpenRun(cluster.primaryRunId);
                            }
                          }}
                        >
                          {cluster.primaryActionLabel}
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a
                            aria-label={`查看${cluster.label}日志`}
                            href={buildAiRunLogHrefForIssueCluster(cluster)}
                          >
                            查看日志
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!onSaveRunLogPreset || isSavingRunLogPreset}
                          aria-label={`${matchingPreset ? "更新" : "保存"}${cluster.label}日志预设`}
                          onClick={() => {
                            if (!onSaveRunLogPreset) return;
                            void onSaveRunLogPreset({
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
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <Accordion
          type="multiple"
          defaultValue={[
            "draft-inbox",
            "pending-previews",
            "automation-jobs",
            "recent-files",
          ]}
          className="space-y-3"
        >
          <AccordionItem
            value="draft-inbox"
            className="rounded-xl border border-border/60 bg-background/25 px-4"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <div className="flex flex-wrap items-center gap-2 text-left">
                <span className="text-sm font-medium">草稿收件箱</span>
                <Badge variant="outline">
                  {state.draftInboxItems.length} 条
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-4">
              {state.draftInboxItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/60 bg-background/30 px-4 py-6 text-sm text-muted-foreground">
                  当前没有暂存草稿。可以先在自然语言输入区把片段加入 Inbox。
                </div>
              ) : (
                state.draftInboxItems.map(item => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{item.title}</p>
                          <Badge variant="outline">
                            {item.content.length} 字
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          保存于 {formatRunTime(item.createdAt)}
                        </p>
                        <p className="text-sm text-muted-foreground line-clamp-3 whitespace-pre-wrap">
                          {item.content}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onApplyDraftInboxItem(item)}
                        >
                          填入草稿
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => onPreviewDraftInboxItem(item)}
                          disabled={isPreviewingDraftInboxItem}
                        >
                          <Play />
                          直接预览
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onDeleteDraftInboxItem(item.id)}
                        >
                          <Trash2 />
                          删除
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="pending-previews"
            className="rounded-xl border border-border/60 bg-background/25 px-4"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <div className="flex flex-wrap items-center gap-2 text-left">
                <span className="text-sm font-medium">待确认草稿</span>
                <Badge variant="outline">
                  {state.pendingPreviewRuns.length} 条
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-4">
              {state.pendingPreviewRuns.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/60 bg-background/30 px-4 py-6 text-sm text-muted-foreground">
                  当前没有待确认草稿。
                </div>
              ) : (
                state.pendingPreviewRuns.map(run => (
                  <div
                    key={run.id}
                    className="rounded-xl border border-border/60 bg-background/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">
                            {formatFeatureLabel(run.feature)}
                          </p>
                          <Badge variant="outline">
                            {run.operations.length} 条操作
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {run.provider.providerLabel} ·{" "}
                          {formatRunTime(run.updatedAt)}
                        </p>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {run.summary || "草稿已准备好，等待你确认。"}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => onOpenRun(run.id)}>
                        打开草稿
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="automation-jobs"
            className="rounded-xl border border-border/60 bg-background/25 px-4"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <div className="flex flex-wrap items-center gap-2 text-left">
                <span className="text-sm font-medium">自动化任务</span>
                <Badge variant="outline">
                  {state.actionableJobs.length} 条
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-4">
              {state.actionableJobs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/60 bg-background/30 px-4 py-6 text-sm text-muted-foreground">
                  当前没有需要关注的自动化任务。
                </div>
              ) : (
                state.actionableJobs.map(job => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-border/60 bg-background/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{job.label}</p>
                          <Badge className={getJobStatusTone(job.status)}>
                            {formatJobStatus(job.status)}
                          </Badge>
                          <Badge variant="outline">
                            {formatAutomationFeature(job.feature)}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {job.triggerSource === "manual"
                            ? "手动任务"
                            : "定时任务"}{" "}
                          · {formatRunTime(job.updatedAt)}
                        </p>
                        {job.error ? (
                          <p className="text-sm text-rose-600 dark:text-rose-300">
                            {job.error}
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {job.resultSummary ||
                              "自动化任务已完成，查看输出详情。"}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {job.status === "failed" && job.ruleId ? (
                          <Button
                            size="sm"
                            onClick={() => onRetryAutomationRule(job.ruleId)}
                            disabled={isRetryingAutomationRule}
                          >
                            <Play />
                            重试
                          </Button>
                        ) : null}
                        {job.runId ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenRun(job.runId!)}
                          >
                            打开运行
                          </Button>
                        ) : null}
                        <Button size="sm" variant="outline" asChild>
                          <a
                            href={buildAiAssistantHref({
                              sectionId: "ai-automation-jobs",
                              automationRuleId: job.ruleId,
                              automationJobId: job.id,
                              automationJobStatus: job.status,
                            })}
                          >
                            查看任务
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={onJumpToAutomation}
                        >
                          去规则区
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="recent-files"
            className="rounded-xl border border-border/60 bg-background/25 px-4"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <div className="flex flex-wrap items-center gap-2 text-left">
                <span className="text-sm font-medium">最近待处理文件</span>
                <Badge variant="outline">
                  {state.recentFilesNeedingAttention.length} 份
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-4">
              {state.recentFilesNeedingAttention.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/60 bg-background/30 px-4 py-6 text-sm text-muted-foreground">
                  最近文件都已有 AI 处理痕迹，或者还没有上传文件。
                </div>
              ) : (
                state.recentFilesNeedingAttention.map(file => {
                  const fileActionHrefs = buildWorkbenchFileActionHrefs(file);
                  return (
                    <div
                      key={file.id}
                      className="rounded-xl border border-border/60 bg-background/40 p-4"
                    >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{file.filename}</p>
                          {file.category ? (
                            <Badge variant="outline">{file.category}</Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          上传于{" "}
                          {formatRunTime(
                            file.createdAt instanceof Date
                              ? file.createdAt.toISOString()
                              : file.createdAt
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onSelectFile(String(file.id))}
                        >
                          选中该文件
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a href={fileActionHrefs.analysis}>分析文件</a>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a href={fileActionHrefs.query}>问文件</a>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a
                            href={buildAiAssistantHref({
                              action: "file-record-preview",
                              autoRun: true,
                              fileId: file.id,
                              filePrompt:
                                file.category ?? `转成记录：${file.filename}`,
                            })}
                          >
                            生成记录草稿
                          </a>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a
                            href={buildAiAssistantHref({
                              action: "file-workflow",
                              autoRun: true,
                              fileId: file.id,
                              filePrompt:
                                file.category ?? `推进文件：${file.filename}`,
                            })}
                          >
                            跑文件工作流
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={onJumpToFiles}
                        >
                          <ArrowDownToLine />
                          去文件区
                        </Button>
                      </div>
                    </div>
                    </div>
                  );
                })
              )}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}
