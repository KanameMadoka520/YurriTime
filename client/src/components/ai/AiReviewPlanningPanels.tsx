import type { AiRunRecord } from "@shared/ai";
import { AiTextOutputCard } from "@/components/ai/AiTextOutputCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getTodayDateString } from "@/lib/aiDisplay";
import { GitBranchPlus, NotebookPen } from "lucide-react";

type TextRun = Pick<
  AiRunRecord,
  "id" | "createdAt" | "responseText" | "inputText"
>;

type AiReviewPlanningPanelsProps = {
  reviewPeriod: "week" | "month";
  onReviewPeriodChange: (value: "week" | "month") => void;
  reviewFocus: string;
  onReviewFocusChange: (value: string) => void;
  onGenerateReview: () => void;
  streamingReview: boolean;
  streamingReviewText: string;
  latestReviewRun?: TextRun | null;
  latestPlanningRun?: TextRun | null;
  isSaveRunPending: boolean;
  isSaveMemoryCardPending: boolean;
  onSaveRun: (runId: string, fallbackTitle: string) => void;
  onSaveMemoryCard: (runId: string) => void;
  isSaveReviewTemplatePending: boolean;
  onSaveReviewAsTemplateRecord: () => void;
  isSavePlanningTemplatePending: boolean;
  onSavePlanningAsTemplateRecord: () => void;
  planHorizon: "day" | "week";
  onPlanHorizonChange: (value: "day" | "week") => void;
  planGoal: string;
  onPlanGoalChange: (value: string) => void;
  onGeneratePlan: () => void;
  isPlanningPending: boolean;
};

export function AiReviewPlanningPanels({
  reviewPeriod,
  onReviewPeriodChange,
  reviewFocus,
  onReviewFocusChange,
  onGenerateReview,
  streamingReview,
  streamingReviewText,
  latestReviewRun,
  latestPlanningRun,
  isSaveRunPending,
  isSaveMemoryCardPending,
  onSaveRun,
  onSaveMemoryCard,
  isSaveReviewTemplatePending,
  onSaveReviewAsTemplateRecord,
  isSavePlanningTemplatePending,
  onSavePlanningAsTemplateRecord,
  planHorizon,
  onPlanHorizonChange,
  planGoal,
  onPlanGoalChange,
  onGeneratePlan,
  isPlanningPending,
}: AiReviewPlanningPanelsProps) {
  const reviewTemplateLabel =
    latestReviewRun?.inputText.split(":")[0] === "month" ? "月" : "周";
  const planningTemplateLabel =
    latestPlanningRun?.inputText.split(":")[0] === "day" ? "日" : "周";

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <NotebookPen size={18} className="text-violet-500" />
            Review Agent
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <form
            className="space-y-4"
            data-testid="ai-review-form"
            onSubmit={event => {
              event.preventDefault();
              onGenerateReview();
            }}
          >
            <div className="grid gap-4 lg:grid-cols-[180px_1fr]">
              <div className="space-y-2">
                <Label htmlFor="ai-review-period">复盘周期</Label>
                <Select
                  value={reviewPeriod}
                  onValueChange={value =>
                    onReviewPeriodChange(value as "week" | "month")
                  }
                >
                  <SelectTrigger id="ai-review-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">最近一周</SelectItem>
                    <SelectItem value="month">最近一月</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai-review-focus">关注点（可选）</Label>
                <Input
                  id="ai-review-focus"
                  value={reviewFocus}
                  onChange={event => onReviewFocusChange(event.target.value)}
                  placeholder="例如：睡眠波动、算法训练效率、整体节奏"
                />
              </div>
            </div>

            <Button type="submit" disabled={streamingReview}>
              <NotebookPen />
              {streamingReview ? "流式生成中..." : "生成 AI 复盘"}
            </Button>
          </form>

          <AiTextOutputCard
            streaming={streamingReview}
            streamingText={streamingReviewText}
            run={latestReviewRun}
            streamingLabel="AI 正在流式生成..."
            isSaving={isSaveRunPending}
            isSavingMemoryCard={isSaveMemoryCardPending}
            saveTitle={`AI 复盘 ${reviewPeriod === "week" ? "周" : "月"} ${getTodayDateString()}`}
            onSave={onSaveRun}
            onSaveMemoryCard={onSaveMemoryCard}
          />
          {!streamingReview && latestReviewRun ? (
            <Button
              variant="outline"
              onClick={onSaveReviewAsTemplateRecord}
              disabled={isSaveReviewTemplatePending}
            >
              <NotebookPen />
              {isSaveReviewTemplatePending
                ? "保存中..."
                : `保存为${reviewTemplateLabel}复盘模板记录`}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <GitBranchPlus size={18} className="text-amber-500" />
            Planning Agent
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <form
            className="space-y-4"
            data-testid="ai-planning-form"
            onSubmit={event => {
              event.preventDefault();
              onGeneratePlan();
            }}
          >
            <div className="grid gap-4 lg:grid-cols-[180px_1fr]">
              <div className="space-y-2">
                <Label htmlFor="ai-plan-horizon">规划范围</Label>
                <Select
                  value={planHorizon}
                  onValueChange={value =>
                    onPlanHorizonChange(value as "day" | "week")
                  }
                >
                  <SelectTrigger id="ai-plan-horizon">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">下一天</SelectItem>
                    <SelectItem value="week">下一周</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai-plan-goal">目标</Label>
                <Input
                  id="ai-plan-goal"
                  value={planGoal}
                  onChange={event => onPlanGoalChange(event.target.value)}
                  placeholder="例如：下周把算法训练稳定到 5 天，同时把睡眠拉回 7 小时以上"
                />
              </div>
            </div>

            <Button type="submit" disabled={isPlanningPending}>
              <GitBranchPlus />
              {isPlanningPending ? "规划中..." : "生成计划草稿"}
            </Button>
          </form>

          {!isPlanningPending && latestPlanningRun ? (
            <div className="rounded-xl border border-amber-200/70 bg-amber-50/60 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-100">
              <p className="mb-3">
                最近的 AI
                计划草稿可以先沉淀为结构化记录；这不会自动应用草稿操作，写入仍需在审批队列中确认。
              </p>
              <Button
                variant="outline"
                onClick={onSavePlanningAsTemplateRecord}
                disabled={isSavePlanningTemplatePending}
              >
                <NotebookPen />
                {isSavePlanningTemplatePending
                  ? "保存中..."
                  : `保存为${planningTemplateLabel}计划模板记录`}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
