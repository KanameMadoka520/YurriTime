import { useEffect, useMemo, useState } from "react";
import type {
  AiRunRecord,
  LearningCenterState,
  LearningGovernanceAction,
} from "@shared/ai";
import {
  AiExportPanel,
  buildAiExportPanelActions,
} from "@/components/ai/AiExportPanel";
import { AiEmptyStatePanel } from "@/components/ai/AiEmptyStatePanel";
import { AiSectionPanel } from "@/components/ai/AiSectionPanel";
import { buildAiExportInteractions } from "@/components/ai/aiExportInteractions";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildAiApprovalState } from "@/lib/aiApprovals";
import { formatFeatureLabel, formatRunTime } from "@/lib/aiDisplay";
import {
  CheckCheck,
  ExternalLink,
  ListChecks,
  Save,
} from "lucide-react";
import {
  buildAiApprovalQueueReviewHref,
  formatAiApprovalQueueCsv,
  formatAiApprovalQueueMarkdown,
} from "@/lib/aiRunExports";
import {
  evaluateAiApprovalRisk,
  formatAiApprovalRiskLevel,
  getAiApprovalRiskTone,
  summarizeAiApprovalRisks,
  type AiApprovalRiskLevel,
} from "@/lib/aiApprovalRisk";

type AiApprovalInboxPanelProps = {
  runs: AiRunRecord[];
  activeRunId: string | null;
  learningState: LearningCenterState | null;
  isBatchConfirming: boolean;
  isBatchSavingRecords: boolean;
  isBatchSavingRecipes: boolean;
  isApprovingLearningDraft: boolean;
  isActivatingLearningDraft: boolean;
  isResolvingLearningGovernanceAction: boolean;
  isApplyingLearningAutomationRecommendation: boolean;
  isUndoingLearningAutomationRecommendation: boolean;
  onOpenRun: (runId: string) => void;
  onOpenLearningCenter: () => void;
  onConfirmRuns: (runIds: string[]) => Promise<unknown>;
  onSaveRunsAsRecords: (runIds: string[]) => Promise<unknown>;
  onSaveRunsAsRecipes: (runIds: string[]) => Promise<unknown>;
  onApproveLearningDraft: (draftId: string) => Promise<unknown>;
  onActivateLearningDraft: (draftId: string) => Promise<unknown>;
  onResolveLearningGovernanceAction: (
    actionId: string,
    outcome: "approved" | "dismissed"
  ) => Promise<unknown>;
  onApplyLearningAutomationRecommendation: (
    recommendationId: string
  ) => Promise<unknown>;
  onUndoLearningAutomationRecommendation: (
    recommendationId: string
  ) => Promise<unknown>;
};

export function AiApprovalInboxPanel({
  runs,
  activeRunId,
  learningState,
  isBatchConfirming,
  isBatchSavingRecords,
  isBatchSavingRecipes,
  isApprovingLearningDraft,
  isActivatingLearningDraft,
  isResolvingLearningGovernanceAction,
  isApplyingLearningAutomationRecommendation,
  isUndoingLearningAutomationRecommendation,
  onOpenRun,
  onOpenLearningCenter,
  onConfirmRuns,
  onSaveRunsAsRecords,
  onSaveRunsAsRecipes,
  onApproveLearningDraft,
  onActivateLearningDraft,
  onResolveLearningGovernanceAction,
  onApplyLearningAutomationRecommendation,
  onUndoLearningAutomationRecommendation,
}: AiApprovalInboxPanelProps) {
  const state = buildAiApprovalState(runs);
  const [selectedRunIds, setSelectedRunIds] = useState<string[]>([]);
  const [featureFilter, setFeatureFilter] = useState<
    "all" | AiRunRecord["feature"]
  >("all");
  const [riskFilter, setRiskFilter] = useState<"all" | AiApprovalRiskLevel>(
    "all"
  );

  useEffect(() => {
    setSelectedRunIds(current => {
      const allowed = new Set(state.pendingPreviewRuns.map(run => run.id));
      const next = current.filter(runId => allowed.has(runId));
      return next.length === current.length &&
        next.every((runId, index) => runId === current[index])
        ? current
        : next;
    });
  }, [state.pendingPreviewRuns]);

  const riskByRunId = useMemo(
    () =>
      new Map(
        state.pendingPreviewRuns.map(run => [
          run.id,
          evaluateAiApprovalRisk(run),
        ])
      ),
    [state.pendingPreviewRuns]
  );
  const riskSummary = useMemo(
    () => summarizeAiApprovalRisks(state.pendingPreviewRuns),
    [state.pendingPreviewRuns]
  );

  const filteredRuns = useMemo(
    () =>
      state.pendingPreviewRuns.filter(run => {
        if (featureFilter !== "all" && run.feature !== featureFilter) {
          return false;
        }
        if (riskFilter !== "all") {
          return riskByRunId.get(run.id)?.level === riskFilter;
        }
        return true;
      }),
    [featureFilter, riskByRunId, riskFilter, state.pendingPreviewRuns]
  );

  const selectedRuns = useMemo(
    () =>
      state.pendingPreviewRuns.filter(run => selectedRunIds.includes(run.id)),
    [selectedRunIds, state.pendingPreviewRuns]
  );

  const selectedOperationCount = selectedRuns.reduce(
    (sum, run) => sum + run.operations.length,
    0
  );
  const approvalQueueScopeLabel = useMemo(() => {
    const labels = [
      featureFilter === "all" ? "全部功能" : formatFeatureLabel(featureFilter),
      riskFilter === "all" ? null : formatAiApprovalRiskLevel(riskFilter),
      selectedRunIds.length > 0
        ? `已选 ${selectedRunIds.length} 条`
        : "当前队列",
    ].filter((label): label is string => Boolean(label));
    return labels.join(" / ");
  }, [featureFilter, riskFilter, selectedRunIds.length]);
  const approvalQueueSelectedRunIds =
    selectedRunIds.length > 0 ? selectedRunIds : undefined;
  const approvalQueueMarkdown = useMemo(
    () =>
      formatAiApprovalQueueMarkdown({
        runs: state.pendingPreviewRuns,
        scopeLabel: approvalQueueScopeLabel,
        selectedRunIds: approvalQueueSelectedRunIds,
      }),
    [
      approvalQueueScopeLabel,
      approvalQueueSelectedRunIds,
      state.pendingPreviewRuns,
    ]
  );
  const approvalQueueCsv = useMemo(
    () =>
      formatAiApprovalQueueCsv({
        runs: state.pendingPreviewRuns,
        scopeLabel: approvalQueueScopeLabel,
        selectedRunIds: approvalQueueSelectedRunIds,
      }),
    [
      approvalQueueScopeLabel,
      approvalQueueSelectedRunIds,
      state.pendingPreviewRuns,
    ]
  );
  const approvalQueueAiHref = useMemo(
    () =>
      buildAiApprovalQueueReviewHref({
        runs: state.pendingPreviewRuns,
        scopeLabel: approvalQueueScopeLabel,
      }),
    [approvalQueueScopeLabel, state.pendingPreviewRuns]
  );
  const selectedApprovalAiHref = useMemo(
    () =>
      buildAiApprovalQueueReviewHref({
        runs: state.pendingPreviewRuns,
        scopeLabel: `${approvalQueueScopeLabel} / 所选草稿`,
        selectedRunIds,
      }),
    [approvalQueueScopeLabel, selectedRunIds, state.pendingPreviewRuns]
  );

  const toggleSelectedRun = (runId: string, checked: boolean) => {
    setSelectedRunIds(current => {
      if (checked) {
        return current.includes(runId) ? current : [...current, runId];
      }
      return current.filter(id => id !== runId);
    });
  };

  const selectAll = () => {
    setSelectedRunIds(current =>
      Array.from(new Set([...current, ...filteredRuns.map(run => run.id)]))
    );
  };

  const clearSelection = () => {
    setSelectedRunIds([]);
  };

  const approvalQueueExportInteractions = buildAiExportInteractions({
    label: "审批队列摘要",
    markdown: approvalQueueMarkdown,
    markdownFilename: "yurritime-ai-approval-queue.md",
    csv: approvalQueueCsv,
    csvFilename: "yurritime-ai-approval-queue.csv",
  });

  const pendingLearningGovernanceActions = useMemo(
    () =>
      (learningState?.governanceActions ?? []).filter(
        action => action.status === "pending"
      ),
    [learningState]
  );

  const learningDraftById = useMemo(
    () =>
      new Map((learningState?.drafts ?? []).map(draft => [draft.id, draft])),
    [learningState]
  );
  const learningRecommendationById = useMemo(
    () =>
      new Map(
        (learningState?.automationRecommendations ?? []).map(
          recommendation => [recommendation.id, recommendation]
        )
      ),
    [learningState]
  );
  const learningRiskById = useMemo(
    () => new Map((learningState?.risks ?? []).map(risk => [risk.id, risk])),
    [learningState]
  );
  const learningMemoryById = useMemo(
    () =>
      new Map(
        (learningState?.memoryAssets ?? []).map(asset => [asset.id, asset])
      ),
    [learningState]
  );

  function renderLearningGovernanceActions(
    action: LearningGovernanceAction
  ) {
    const draft = action.draftId ? learningDraftById.get(action.draftId) : null;
    const recommendation =
      action.resourceType === "automation"
        ? learningRecommendationById.get(action.resourceId) ?? null
        : null;
    const risk =
      action.resourceType === "risk"
        ? learningRiskById.get(action.resourceId) ?? null
        : null;
    const memoryAsset =
      action.resourceType === "memory"
        ? learningMemoryById.get(action.resourceId) ?? null
        : null;

    switch (action.type) {
      case "approve-draft":
        return (
          <Button
            size="sm"
            onClick={() => draft && void onApproveLearningDraft(draft.id)}
            disabled={!draft || isApprovingLearningDraft}
          >
            <CheckCheck />
            {isApprovingLearningDraft ? "审批中..." : "审批草稿"}
          </Button>
        );
      case "activate-plan":
        return (
          <Button
            size="sm"
            onClick={() => draft && void onActivateLearningDraft(draft.id)}
            disabled={!draft || isActivatingLearningDraft}
          >
            <CheckCheck />
            {isActivatingLearningDraft ? "执行中..." : "执行计划"}
          </Button>
        );
      case "review-automation":
        return (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void onResolveLearningGovernanceAction(action.id, "approved")
              }
              disabled={isResolvingLearningGovernanceAction}
            >
              <CheckCheck />
              标记已审查
            </Button>
            <Button
              size="sm"
              onClick={() =>
                recommendation &&
                void onApplyLearningAutomationRecommendation(recommendation.id)
              }
              disabled={
                !recommendation ||
                isApplyingLearningAutomationRecommendation ||
                recommendation.status === "applied"
              }
            >
              <Save />
              {isApplyingLearningAutomationRecommendation
                ? "应用中..."
                : "应用自动化"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                recommendation &&
                recommendation.status === "applied" &&
                void onUndoLearningAutomationRecommendation(recommendation.id)
              }
              disabled={
                !recommendation ||
                recommendation.status !== "applied" ||
                isUndoingLearningAutomationRecommendation
              }
            >
              <Save />
              {isUndoingLearningAutomationRecommendation
                ? "撤销中..."
                : "撤销自动化"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                void onResolveLearningGovernanceAction(action.id, "dismissed")
              }
              disabled={isResolvingLearningGovernanceAction}
            >
              忽略
            </Button>
          </>
        );
      case "review-risk":
      case "review-memory":
        return (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void onResolveLearningGovernanceAction(action.id, "approved")
              }
              disabled={isResolvingLearningGovernanceAction}
            >
              <CheckCheck />
              标记已审查
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                void onResolveLearningGovernanceAction(action.id, "dismissed")
              }
              disabled={isResolvingLearningGovernanceAction}
            >
              忽略
            </Button>
          </>
        );
    }
  }

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <ListChecks size={18} className="text-emerald-500" />
            待审批列表
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-[180px]">
              <Select
                value={featureFilter}
                onValueChange={value =>
                  setFeatureFilter(value as "all" | AiRunRecord["feature"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部功能</SelectItem>
                  {state.featureBreakdown.map(item => (
                    <SelectItem key={item.feature} value={item.feature}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[150px]">
              <Select
                value={riskFilter}
                onValueChange={value =>
                  setRiskFilter(value as "all" | AiApprovalRiskLevel)
                }
              >
                <SelectTrigger aria-label="筛选审批风险">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部风险</SelectItem>
                  <SelectItem value="high">高风险</SelectItem>
                  <SelectItem value="medium">中风险</SelectItem>
                  <SelectItem value="low">低风险</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={selectAll}
              disabled={filteredRuns.length === 0}
            >
              全选当前筛选
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={clearSelection}
              disabled={selectedRunIds.length === 0}
            >
              清空
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        {pendingLearningGovernanceActions.length > 0 ? (
          <AiSectionPanel
            title={`学习治理动作 ${pendingLearningGovernanceActions.length} 项`}
            description="这些动作来自新的学习计划闭环：草稿审批、计划执行、风险/记忆复核，以及自动化推荐的应用与撤销。"
            className="rounded-xl border border-border/60 bg-background/30 p-4"
            actions={
              <Button variant="outline" onClick={onOpenLearningCenter}>
                <ExternalLink />
                打开学习计划中心
              </Button>
            }
          >
            <div className="mt-3 space-y-3">
              {pendingLearningGovernanceActions.map(action => {
                const draft = action.draftId
                  ? learningDraftById.get(action.draftId) ?? null
                  : null;
                const recommendation =
                  action.resourceType === "automation"
                    ? learningRecommendationById.get(action.resourceId) ?? null
                    : null;
                const risk =
                  action.resourceType === "risk"
                    ? learningRiskById.get(action.resourceId) ?? null
                    : null;
                const memoryAsset =
                  action.resourceType === "memory"
                    ? learningMemoryById.get(action.resourceId) ?? null
                    : null;

                return (
                  <div
                    key={action.id}
                    className="rounded-xl border border-border/60 bg-background/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{action.title}</p>
                          <Badge variant="outline">{action.type}</Badge>
                          <Badge variant="outline">{action.resourceType}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {action.summary}
                        </p>
                        {draft ? (
                          <p className="text-xs text-muted-foreground">
                            草稿：{draft.title} · 状态 {draft.state}
                          </p>
                        ) : null}
                        {recommendation ? (
                          <p className="text-xs text-muted-foreground">
                            推荐：{recommendation.title} · 状态{" "}
                            {recommendation.status}
                          </p>
                        ) : null}
                        {risk ? (
                          <p className="text-xs text-muted-foreground">
                            风险：{risk.title} · {risk.severity}
                          </p>
                        ) : null}
                        {memoryAsset ? (
                          <p className="text-xs text-muted-foreground">
                            记忆资产：{memoryAsset.title}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {renderLearningGovernanceActions(action)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </AiSectionPanel>
        ) : null}

        <AiSectionPanel
          title={`已选 ${selectedRunIds.length} 份草稿`}
          description={
            <>
              本次会顺序确认每个草稿的全部结构化操作，共{" "}
              {selectedOperationCount}{" "}
              条。每份草稿后续仍可在运行日志里单独撤销。风险分布：高{" "}
              {riskSummary.high} / 中 {riskSummary.medium} / 低{" "}
              {riskSummary.low}。
            </>
          }
          className="rounded-xl border border-border/60 bg-background/30 p-4"
          actions={
            <>
              <Button
                variant="outline"
                onClick={() => void onSaveRunsAsRecords(selectedRunIds)}
                disabled={selectedRunIds.length === 0 || isBatchSavingRecords}
              >
                <Save />
                {isBatchSavingRecords ? "保存记录中..." : "保存为记录"}
              </Button>
              <Button
                variant="outline"
                onClick={() => void onSaveRunsAsRecipes(selectedRunIds)}
                disabled={selectedRunIds.length === 0 || isBatchSavingRecipes}
              >
                <Save />
                {isBatchSavingRecipes ? "保存配方中..." : "保存为配方"}
              </Button>
              <Button
                onClick={() => void onConfirmRuns(selectedRunIds)}
                disabled={selectedRunIds.length === 0 || isBatchConfirming}
              >
                <CheckCheck />
                {isBatchConfirming
                  ? "批量确认中..."
                  : `确认所选 (${selectedRunIds.length})`}
              </Button>
            </>
          }
        />

        <AiExportPanel
          testId="ai-approval-queue-export"
          title="审批队列导出与复盘"
          description={`范围：${approvalQueueScopeLabel}。可导出当前待审批草稿，也可以交给 AI 先生成审批清单，再决定哪些确认、哪些保留人工审核。`}
          actions={buildAiExportPanelActions({
            interactions: approvalQueueExportInteractions,
            copyLabel: "复制审批队列",
            markdownLabel: "下载 Markdown",
            csvLabel: "导出 CSV",
            extraActions: [
              {
                kind: "link",
                label: "AI 生成审批清单",
                href: approvalQueueAiHref,
              },
              ...(selectedRunIds.length > 0
                ? [
                    {
                      kind: "link" as const,
                      label: "AI 复盘所选",
                      href: selectedApprovalAiHref,
                      variant: "outline" as const,
                    },
                  ]
                : []),
            ],
          })}
        />

        {filteredRuns.length === 0 ? (
          <AiEmptyStatePanel>
            {state.pendingPreviewRuns.length === 0
              ? pendingLearningGovernanceActions.length === 0
                ? "当前没有待审批草稿或学习治理动作。自动化和 AI 运行生成新 preview 或治理动作后，会自动出现在这里。"
                : "当前没有待审批草稿，只有学习治理动作待处理。"
              : "当前筛选条件下没有待审批草稿。"}
          </AiEmptyStatePanel>
        ) : (
          <div className="space-y-3">
            {filteredRuns.map(run => {
              const isSelected = selectedRunIds.includes(run.id);
              const risk = riskByRunId.get(run.id);

              return (
                <div
                  key={run.id}
                  className={`rounded-xl border p-4 ${
                    activeRunId === run.id
                      ? "border-sky-300 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                      : "border-border/60 bg-background/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={checked =>
                          toggleSelectedRun(run.id, checked === true)
                        }
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">
                            {formatFeatureLabel(run.feature)}
                          </p>
                          <Badge variant="outline">
                            {run.operations.length} 条操作
                          </Badge>
                          {activeRunId === run.id ? (
                            <Badge variant="outline">当前打开</Badge>
                          ) : null}
                          {risk ? (
                            <Badge
                              className={getAiApprovalRiskTone(risk.level)}
                            >
                              {risk.label} {risk.score}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          最近更新于 {formatRunTime(run.updatedAt)}
                        </p>
                        {risk?.reasons.length ? (
                          <p className="text-xs text-muted-foreground">
                            风险原因：
                            {risk.reasons
                              .slice(0, 3)
                              .map(reason => reason.label)
                              .join("、")}
                          </p>
                        ) : null}
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {run.summary || "草稿已准备好，等待确认。"}
                        </p>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenRun(run.id)}
                    >
                      <ExternalLink />
                      打开
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
