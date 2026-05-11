import { Bot, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { AiPlaybookRecommendation } from "@/lib/aiActionRegistry";
import type { AiPlaybookRecommendationFeedbackReason } from "@/lib/aiRecommendationFeedbacks";
import type { AiPlaybookRecommendationDiagnosticRow } from "@/lib/aiRecommendationDiagnostics";
import type { AiPlaybookRecommendationSnoozePreset } from "@/lib/aiRecommendationDismissals";
import {
  buildDashboardAiRecommendationsAiHref,
  formatDashboardAiRecommendationsCsv,
  formatDashboardAiRecommendationsMarkdown,
} from "@/lib/dashboardAiExports";
import {
  buildAiPlaybookRecommendationDiagnosticsAiHref,
  formatAiPlaybookRecommendationDiagnosticsCsv,
  formatAiPlaybookRecommendationDiagnosticsMarkdown,
} from "@/lib/aiRecommendationDiagnosticsExports";
import { AiRecommendationActionCard } from "@/components/ai/AiRecommendationActionCard";
import { AiRecommendationDiagnosticsPanel } from "@/components/ai/AiRecommendationDiagnosticsPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

type DashboardAiRecommendationsCardProps = {
  recommendations: AiPlaybookRecommendation[];
  recommendationDiagnostics?: AiPlaybookRecommendationDiagnosticRow[];
  hiddenRecommendationCount?: number;
  recommendationFeedbackCount?: number;
  customRecommendationRuleCount?: number;
  activeCustomRecommendationRuleCount?: number;
  routineLabelsByActionId?: ReadonlyMap<string, readonly string[]>;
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

export function DashboardAiRecommendationsCard({
  recommendations,
  recommendationDiagnostics = [],
  hiddenRecommendationCount = 0,
  recommendationFeedbackCount = 0,
  customRecommendationRuleCount = 0,
  activeCustomRecommendationRuleCount = 0,
  routineLabelsByActionId,
  onSnoozeRecommendation,
  onResetRecommendationSnoozes,
  onFeedbackRecommendation,
  onResetRecommendationFeedbacks,
}: DashboardAiRecommendationsCardProps) {
  const recommendationExportInput = {
    recommendations,
    hiddenRecommendationCount,
    recommendationFeedbackCount,
    customRecommendationRuleCount,
    activeCustomRecommendationRuleCount,
  };
  const recommendationsMarkdown = formatDashboardAiRecommendationsMarkdown(
    recommendationExportInput
  );
  const recommendationsCsv = formatDashboardAiRecommendationsCsv(
    recommendationExportInput
  );
  const recommendationsAiHref = buildDashboardAiRecommendationsAiHref(
    recommendationExportInput
  );
  const recommendationDiagnosticsMarkdown =
    formatAiPlaybookRecommendationDiagnosticsMarkdown({
      rows: recommendationDiagnostics,
      scopeLabel: "Dashboard 推荐调试",
    });
  const recommendationDiagnosticsCsv =
    formatAiPlaybookRecommendationDiagnosticsCsv({
      rows: recommendationDiagnostics,
      scopeLabel: "Dashboard 推荐调试",
    });
  const recommendationDiagnosticsAiHref =
    buildAiPlaybookRecommendationDiagnosticsAiHref({
      rows: recommendationDiagnostics,
      scopeLabel: "Dashboard 推荐调试",
    });

  const handleCopyRecommendations = async () => {
    try {
      await copyTextToClipboard(recommendationsMarkdown);
      toast.success("已复制 Dashboard AI 推荐摘要");
    } catch {
      toast.error("复制 Dashboard AI 推荐摘要失败");
    }
  };

  const handleDownloadRecommendationsMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-recommendations.md",
        recommendationsMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 推荐 Markdown");
    } catch {
      toast.error("导出 Dashboard AI 推荐 Markdown 失败");
    }
  };

  const handleDownloadRecommendationsCsv = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-recommendations.csv",
        recommendationsCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 推荐 CSV");
    } catch {
      toast.error("导出 Dashboard AI 推荐 CSV 失败");
    }
  };

  const handleCopyRecommendationDiagnostics = async () => {
    try {
      await copyTextToClipboard(recommendationDiagnosticsMarkdown);
      toast.success("已复制 Dashboard AI 推荐诊断");
    } catch {
      toast.error("复制 Dashboard AI 推荐诊断失败");
    }
  };

  const handleDownloadRecommendationDiagnosticsMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-recommendation-diagnostics.md",
        recommendationDiagnosticsMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 推荐诊断 Markdown");
    } catch {
      toast.error("导出 Dashboard AI 推荐诊断 Markdown 失败");
    }
  };

  const handleDownloadRecommendationDiagnosticsCsv = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-recommendation-diagnostics.csv",
        recommendationDiagnosticsCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 推荐诊断 CSV");
    } catch {
      toast.error("导出 Dashboard AI 推荐诊断 CSV 失败");
    }
  };

  return (
    <Card
      className="glass-card border-0"
      data-testid="dashboard-ai-recommendations"
    >
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Sparkles size={18} className="text-cyan-500" />
              AI 推荐动作
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              根据待审批草稿、最新文件、日期和最近自定义记录，给出今天更值得先运行的
              AI 入口。
            </p>
            {customRecommendationRuleCount > 0 ? (
              <p className="text-xs text-muted-foreground">
                已读取 {customRecommendationRuleCount} 条自定义推荐规则，其中{" "}
                {activeCustomRecommendationRuleCount}{" "}
                条当前生效；规则管理在智能行动中心完成。
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {recommendations.length > 0 ? (
              <Badge variant="outline">{recommendations.length} 个推荐</Badge>
            ) : null}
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
            {customRecommendationRuleCount > 0 ? (
              <Badge variant="outline">
                规则 {activeCustomRecommendationRuleCount}/
                {customRecommendationRuleCount} 生效
              </Badge>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        {recommendations.length > 0 ? (
          <>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {recommendations.map(recommendation => (
                <AiRecommendationActionCard
                  key={recommendation.action.id}
                  recommendation={recommendation}
                  testIdPrefix="dashboard-ai-recommendation"
                  launchMode={{ type: "link" }}
                  buttonLabelMode="verb-action"
                  cardClassName="rounded-xl border border-border/60 bg-background/40 p-4"
                  iconClassName="text-cyan-500"
                  manualBadgeLabel="手动打开"
                  routineLabels={
                    routineLabelsByActionId?.get(recommendation.action.id) ?? []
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
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-border/70 bg-background/35 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">暂时没有推荐动作</p>
                <p className="text-sm text-muted-foreground">
                  打开智能行动中心，查看全部复盘、规划、文件智能和审批入口。
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href="/ai">
                  打开智能行动中心
                  <Bot size={14} />
                </Link>
              </Button>
            </div>
          </div>
        )}
        <div
          className="rounded-xl border border-border/60 bg-background/35 p-4"
          data-testid="dashboard-ai-recommendation-analysis"
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">推荐分析</p>
              <p className="text-xs leading-5 text-muted-foreground">
                一组按钮导出当前推荐和推荐诊断两种视角，或交给 AI
                分析今天该先执行什么、哪些推荐应隐藏、降权或改成例程。
              </p>
            </div>
            <div
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border/50 bg-background/30 p-3"
              data-testid="dashboard-ai-recommendations-export"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium">推荐摘要</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  把当前推荐、隐藏数、反馈数和规则状态导出，或让 AI
                  帮你整理今天先执行哪几个入口。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyRecommendations}
                >
                  复制推荐摘要
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadRecommendationsMarkdown}
                >
                  下载推荐 Markdown
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadRecommendationsCsv}
                >
                  导出推荐 CSV
                </Button>
                <Button asChild size="sm">
                  <Link href={recommendationsAiHref}>AI 生成执行清单</Link>
                </Button>
              </div>
            </div>
            {recommendationDiagnostics.length > 0 ? (
              <div
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border/50 bg-background/30 p-3"
                data-testid="dashboard-ai-recommendation-diagnostics-export"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium">推荐诊断</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    导出 Dashboard 当前推荐调试、来源和评分拆解，或让 AI
                    分析哪些推荐应继续展示、隐藏或改成例程。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyRecommendationDiagnostics}
                  >
                    复制推荐诊断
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
                  <Button asChild size="sm">
                    <Link href={recommendationDiagnosticsAiHref}>
                      AI 分析推荐
                    </Link>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        <AiRecommendationDiagnosticsPanel
          rows={recommendationDiagnostics}
          testId="dashboard-ai-recommendation-diagnostics"
        />
        {customRecommendationRuleCount > 0 ? (
          <Button asChild size="sm" variant="outline">
            <Link href="/ai">管理自定义推荐规则</Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
