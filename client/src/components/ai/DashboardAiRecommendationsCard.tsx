import { Bot, Sparkles } from "lucide-react";
import type { AiPlaybookRecommendation } from "@/lib/aiActionRegistry";
import type { AiPlaybookRecommendationFeedbackReason } from "@/lib/aiRecommendationFeedbacks";
import type { AiPlaybookRecommendationDiagnosticRow } from "@/lib/aiRecommendationDiagnostics";
import type { AiPlaybookRecommendationSnoozePreset } from "@/lib/aiRecommendationDismissals";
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
              根据待审批草稿、最新文件、日期和最近自定义记录，给出今天更值得先运行的 AI 入口。
            </p>
            {customRecommendationRuleCount > 0 ? (
              <p className="text-xs text-muted-foreground">
                已读取 {customRecommendationRuleCount} 条自定义推荐规则，其中{" "}
                {activeCustomRecommendationRuleCount} 条当前生效；规则管理在智能行动中心完成。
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
