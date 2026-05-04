import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { AiRunRecord } from "@shared/ai";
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
  Bot,
  CheckCheck,
  Copy,
  Download,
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
  isBatchConfirming: boolean;
  isBatchSavingRecords: boolean;
  isBatchSavingRecipes: boolean;
  onOpenRun: (runId: string) => void;
  onConfirmRuns: (runIds: string[]) => Promise<unknown>;
  onSaveRunsAsRecords: (runIds: string[]) => Promise<unknown>;
  onSaveRunsAsRecipes: (runIds: string[]) => Promise<unknown>;
};

export function AiApprovalInboxPanel({
  runs,
  activeRunId,
  isBatchConfirming,
  isBatchSavingRecords,
  isBatchSavingRecipes,
  onOpenRun,
  onConfirmRuns,
  onSaveRunsAsRecords,
  onSaveRunsAsRecipes,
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

  const handleCopyApprovalQueue = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(approvalQueueMarkdown);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      toast.success("已复制审批队列摘要");
    } catch {
      toast.error("复制审批队列摘要失败");
    }
  };

  const handleDownloadApprovalQueueMarkdown = () => {
    try {
      const blob = new Blob([approvalQueueMarkdown], {
        type: "text/markdown;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "yurritime-ai-approval-queue.md";
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("已导出审批队列 Markdown");
    } catch {
      toast.error("导出审批队列 Markdown 失败");
    }
  };

  const handleDownloadApprovalQueueCsv = () => {
    try {
      const blob = new Blob([approvalQueueCsv], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "yurritime-ai-approval-queue.csv";
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("已导出审批队列 CSV");
    } catch {
      toast.error("导出审批队列 CSV 失败");
    }
  };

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
        <div className="rounded-xl border border-border/60 bg-background/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">
                已选 {selectedRunIds.length} 份草稿
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                本次会顺序确认每个草稿的全部结构化操作，共{" "}
                {selectedOperationCount}{" "}
                条。每份草稿后续仍可在运行日志里单独撤销。风险分布：高{" "}
                {riskSummary.high} / 中 {riskSummary.medium} / 低{" "}
                {riskSummary.low}。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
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
            </div>
          </div>
        </div>

        <div
          className="rounded-xl border border-border/60 bg-background/35 p-4"
          data-testid="ai-approval-queue-export"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-medium">审批队列导出与复盘</p>
              <p className="text-xs leading-5 text-muted-foreground">
                范围：{approvalQueueScopeLabel}。可导出当前待审批草稿，
                也可以交给 AI 先生成审批清单，再决定哪些确认、哪些保留人工审核。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyApprovalQueue}
              >
                <Copy />
                复制审批队列
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadApprovalQueueMarkdown}
              >
                <Download />
                下载 Markdown
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadApprovalQueueCsv}
              >
                <Download />
                导出 CSV
              </Button>
              <Button asChild size="sm">
                <a href={approvalQueueAiHref}>
                  <Bot />
                  AI 生成审批清单
                </a>
              </Button>
              {selectedRunIds.length > 0 ? (
                <Button asChild size="sm" variant="outline">
                  <a href={selectedApprovalAiHref}>
                    <Bot />
                    AI 复盘所选
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
            {state.pendingPreviewRuns.length === 0
              ? "当前没有待审批草稿。自动化和 AI 运行生成新 preview 后，会自动出现在这里。"
              : "当前筛选条件下没有待审批草稿。"}
          </div>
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
