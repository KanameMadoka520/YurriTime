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
import { Brain, GitBranchPlus } from "lucide-react";

type TextRun = Pick<AiRunRecord, "id" | "createdAt" | "responseText">;

type AiAlertsWorkflowPanelsProps = {
  streamingAlerts: boolean;
  streamingAlertsText: string;
  latestAlertsRun?: TextRun | null;
  onGenerateAlerts: () => void;
  isSaveRunPending: boolean;
  isSaveMemoryCardPending: boolean;
  onSaveRun: (runId: string, fallbackTitle: string) => void;
  onSaveMemoryCard: (runId: string) => void;
  workflowPeriod: "week" | "month";
  onWorkflowPeriodChange: (value: "week" | "month") => void;
  workflowHorizon: "day" | "week";
  onWorkflowHorizonChange: (value: "day" | "week") => void;
  workflowObjective: string;
  onWorkflowObjectiveChange: (value: string) => void;
  onRunWorkflow: () => void;
  isWorkflowPending: boolean;
};

export function AiAlertsWorkflowPanels({
  streamingAlerts,
  streamingAlertsText,
  latestAlertsRun,
  onGenerateAlerts,
  isSaveRunPending,
  isSaveMemoryCardPending,
  onSaveRun,
  onSaveMemoryCard,
  workflowPeriod,
  onWorkflowPeriodChange,
  workflowHorizon,
  onWorkflowHorizonChange,
  workflowObjective,
  onWorkflowObjectiveChange,
  onRunWorkflow,
  isWorkflowPending,
}: AiAlertsWorkflowPanelsProps) {
  return (
    <>
      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Brain size={18} className="text-rose-500" />
            AI Alerts
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <form
            className="space-y-4"
            data-testid="ai-alerts-form"
            onSubmit={event => {
              event.preventDefault();
              onGenerateAlerts();
            }}
          >
            <p className="text-sm text-muted-foreground">
              基于当前数据生成最值得关注的风险、波动和可强化的好习惯。
            </p>

            <Button type="submit" disabled={streamingAlerts}>
              <Brain />
              {streamingAlerts ? "流式分析中..." : "生成提醒"}
            </Button>
          </form>

          <AiTextOutputCard
            streaming={streamingAlerts}
            streamingText={streamingAlertsText}
            run={latestAlertsRun}
            streamingLabel="AI 正在流式分析..."
            isSaving={isSaveRunPending}
            isSavingMemoryCard={isSaveMemoryCardPending}
            saveTitle={`AI Alerts ${getTodayDateString()}`}
            onSave={onSaveRun}
            onSaveMemoryCard={onSaveMemoryCard}
          />
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <GitBranchPlus size={18} className="text-rose-500" />
            Agentic Workflow
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <form
            className="space-y-4"
            data-testid="ai-workflow-form"
            onSubmit={event => {
              event.preventDefault();
              onRunWorkflow();
            }}
          >
            <div className="grid gap-4 lg:grid-cols-[180px_180px_1fr]">
              <div className="space-y-2">
                <Label htmlFor="ai-workflow-period">复盘输入范围</Label>
                <Select
                  value={workflowPeriod}
                  onValueChange={value =>
                    onWorkflowPeriodChange(value as "week" | "month")
                  }
                >
                  <SelectTrigger id="ai-workflow-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">最近一周</SelectItem>
                    <SelectItem value="month">最近一月</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai-workflow-horizon">计划输出范围</Label>
                <Select
                  value={workflowHorizon}
                  onValueChange={value =>
                    onWorkflowHorizonChange(value as "day" | "week")
                  }
                >
                  <SelectTrigger id="ai-workflow-horizon">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">下一天</SelectItem>
                    <SelectItem value="week">下一周</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai-workflow-objective">目标</Label>
                <Input
                  id="ai-workflow-objective"
                  value={workflowObjective}
                  onChange={event =>
                    onWorkflowObjectiveChange(event.target.value)
                  }
                  placeholder="例如：根据我最近状态，自动给出下一周的恢复型学习计划"
                />
              </div>
            </div>

            <Button type="submit" disabled={isWorkflowPending}>
              <GitBranchPlus />
              {isWorkflowPending ? "执行中..." : "运行 review -> plan workflow"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
