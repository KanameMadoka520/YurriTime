import { Bot, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { getAiPlaybookActionButtonLabel } from "@/lib/aiActionRegistry";
import type {
  AiPlaybookRoutineMomentum,
  AiPlaybookRoutineProgressSummary,
  AiPlaybookRoutineWithActions,
} from "@/lib/aiPlaybookRoutines";
import {
  getAiPlaybookRoutineCadenceLabel,
  getAiPlaybookRoutineCategoryLabel,
  getAiPlaybookRoutineHealthItems,
  getAiPlaybookRoutineMaintenancePlans,
  getAiPlaybookRoutineMaintenanceSignals,
  getAiPlaybookRoutinePriorityLabel,
  getAiPlaybookRoutineScheduleItems,
} from "@/lib/aiPlaybookRoutines";
import {
  buildDashboardAiRoutinesAiHref,
  formatDashboardAiRoutinesCsv,
  formatDashboardAiRoutinesMarkdown,
} from "@/lib/dashboardAiExports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

type DashboardAiRoutinesCardProps = {
  routines: AiPlaybookRoutineWithActions[];
  routineProgressSummaries?: readonly AiPlaybookRoutineProgressSummary[];
  routineMomentum?: readonly AiPlaybookRoutineMomentum[];
  onCompleteRoutineStep?: (routineId: string, actionId: string) => void;
  onResetRoutineProgress?: (routineId: string) => void;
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

export function DashboardAiRoutinesCard({
  routines,
  routineProgressSummaries = [],
  routineMomentum = [],
  onCompleteRoutineStep,
  onResetRoutineProgress,
}: DashboardAiRoutinesCardProps) {
  if (routines.length === 0) return null;
  const progressByRoutineId = new Map(
    routineProgressSummaries.map(summary => [summary.routine.id, summary])
  );
  const momentumByRoutineId = new Map(
    routineMomentum.map(momentum => [momentum.routine.id, momentum])
  );
  const routineScheduleItems = getAiPlaybookRoutineScheduleItems(
    routineProgressSummaries
  );
  const routineScheduleById = new Map(
    routineScheduleItems.map(item => [item.routine.id, item])
  );
  const routineMaintenanceSignals = getAiPlaybookRoutineMaintenanceSignals(
    routineScheduleItems,
    routineMomentum
  );
  const routineMaintenanceById = new Map(
    routines.map(routine => [
      routine.id,
      routineMaintenanceSignals.filter(
        signal => signal.routineId === routine.id
      ),
    ])
  );
  const routineHealthItems = getAiPlaybookRoutineHealthItems(
    routineScheduleItems,
    routineMomentum,
    routineMaintenanceSignals
  );
  const routineHealthById = new Map(
    routineHealthItems.map(item => [item.routine.id, item])
  );
  const routineMaintenancePlans = getAiPlaybookRoutineMaintenancePlans(
    routineHealthItems,
    { limit: 2 }
  );
  const routineExportInput = {
    routines,
    routineProgressSummaries,
    routineMomentum,
  };
  const routinesMarkdown =
    formatDashboardAiRoutinesMarkdown(routineExportInput);
  const routinesCsv = formatDashboardAiRoutinesCsv(routineExportInput);
  const routinesAiHref = buildDashboardAiRoutinesAiHref(routineExportInput);
  const dueRoutineCount = routineScheduleItems.filter(
    item => item.dueState === "due"
  ).length;
  const routineHealthAttentionCount = routineHealthItems.filter(
    item => item.level === "attention" || item.level === "stale"
  ).length;
  const focusItem =
    routineScheduleItems.find(
      item => item.dueState === "due" && item.nextAction
    ) ??
    routineScheduleItems.find(
      item => item.dueState === "upcoming" && item.nextAction
    ) ??
    routineScheduleItems.find(item => item.nextAction);

  const handleCopyRoutines = async () => {
    try {
      await copyTextToClipboard(routinesMarkdown);
      toast.success("已复制 Dashboard AI 例程摘要");
    } catch {
      toast.error("复制 Dashboard AI 例程摘要失败");
    }
  };

  const handleDownloadRoutinesMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-routines.md",
        routinesMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 例程 Markdown");
    } catch {
      toast.error("导出 Dashboard AI 例程 Markdown 失败");
    }
  };

  const handleDownloadRoutinesCsv = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-routines.csv",
        routinesCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 例程 CSV");
    } catch {
      toast.error("导出 Dashboard AI 例程 CSV 失败");
    }
  };

  return (
    <Card className="glass-card border-0" data-testid="dashboard-ai-routines">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ListChecks size={18} className="text-emerald-500" />
              AI 例程
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              把常用 AI
              动作按顺序放到首页。这里不会批量自动执行，仍需逐个点击入口。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{routines.length} 个启用</Badge>
            <Badge variant={dueRoutineCount > 0 ? "secondary" : "outline"}>
              今日应处理 {dueRoutineCount} 个
            </Badge>
            <Badge
              variant={
                routineHealthAttentionCount > 0 ? "secondary" : "outline"
              }
            >
              需关注 {routineHealthAttentionCount} 个
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        {focusItem?.nextAction ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
            <p className="font-medium text-foreground">今日优先下一步</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {focusItem.routine.label} · {focusItem.nextAction.label} ·{" "}
              {focusItem.dueLabel}。{focusItem.dueReason}
              点击仍然只打开这一项，不会批量执行整套例程。
            </p>
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link
                href={focusItem.nextAction.href}
                onClick={() =>
                  onCompleteRoutineStep?.(
                    focusItem.routine.id,
                    focusItem.nextAction!.id
                  )
                }
              >
                {getAiPlaybookActionButtonLabel(focusItem.nextAction)}{" "}
                {focusItem.nextAction.label}
              </Link>
            </Button>
          </div>
        ) : null}
        {routineMaintenancePlans.length > 0 ? (
          <div
            className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"
            data-testid="dashboard-ai-routine-maintenance-queue"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-foreground">例程维护队列</p>
              <Badge variant="secondary">
                {routineMaintenancePlans.length} 个建议
              </Badge>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {routineMaintenancePlans.map(plan => (
                <div
                  key={plan.routineId}
                  className="rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs"
                >
                  <p className="font-medium text-foreground">
                    {plan.routineLabel} · {plan.severityLabel}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {plan.actionLabel} · {plan.summary}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    下一步：{plan.checklist[0]}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              队列只读，只帮助判断哪些例程要维护；不会修改例程或自动运行 AI
              动作。
            </p>
          </div>
        ) : null}
        <div
          className="rounded-xl border border-border/60 bg-background/35 p-4"
          data-testid="dashboard-ai-routines-export"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-medium">例程摘要导出</p>
              <p className="text-xs leading-5 text-muted-foreground">
                导出首页启用例程、今日进度、完成率和健康判断；AI
                维护入口只生成建议，不会批量运行例程。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyRoutines}
              >
                复制例程摘要
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadRoutinesMarkdown}
              >
                下载例程 Markdown
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadRoutinesCsv}
              >
                导出例程 CSV
              </Button>
              <Button asChild size="sm">
                <Link href={routinesAiHref}>AI 维护例程</Link>
              </Button>
            </div>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {routines.map(routine => {
            const scheduleItem = routineScheduleById.get(routine.id);
            const maintenanceSignals =
              routineMaintenanceById.get(routine.id) ?? [];
            const progressSummary = progressByRoutineId.get(routine.id);
            const momentum = momentumByRoutineId.get(routine.id);
            const healthItem = routineHealthById.get(routine.id);

            return (
              <article
                key={routine.id}
                className="rounded-xl border border-border/60 bg-background/40 p-4"
                data-testid={`dashboard-ai-routine-${routine.id}`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{routine.label}</h3>
                      {routine.description ? (
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {routine.description}
                        </p>
                      ) : null}
                    </div>
                    <Badge variant="secondary">
                      {routine.actions.length} 步
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="outline">
                      {getAiPlaybookRoutineCategoryLabel(routine.category)}
                    </Badge>
                    <Badge variant="outline">
                      {getAiPlaybookRoutineCadenceLabel(routine.cadence)}
                    </Badge>
                    <Badge variant="outline">
                      {getAiPlaybookRoutinePriorityLabel(routine.priority)}
                    </Badge>
                    {healthItem ? (
                      <Badge
                        variant={
                          healthItem.level === "attention" ||
                          healthItem.level === "stale"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {healthItem.summary}
                      </Badge>
                    ) : null}
                  </div>
                  {scheduleItem ? (
                    <div className="rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs text-muted-foreground">
                      节奏状态：{scheduleItem.dueLabel} ·{" "}
                      {scheduleItem.dueReason}
                    </div>
                  ) : null}
                  {progressSummary ? (
                    <div className="rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs text-muted-foreground">
                      今日已点击 {progressSummary.completedCount}/
                      {progressSummary.totalCount}
                      {progressSummary.nextAction
                        ? ` · 下一步：${progressSummary.nextAction.label}`
                        : progressSummary.isComplete
                          ? " · 今日清单已完成"
                          : ""}
                    </div>
                  ) : null}
                  {momentum ? (
                    <p className="text-xs text-muted-foreground">
                      近 {momentum.days.length} 天完成率{" "}
                      {Math.round(momentum.completionRate * 100)}% · 当前连续{" "}
                      {momentum.currentStreakDays} 天
                    </p>
                  ) : null}
                  {maintenanceSignals.length > 0 ? (
                    <div className="rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs text-muted-foreground">
                      {maintenanceSignals.slice(0, 2).map(signal => (
                        <p key={`${signal.routineId}-${signal.label}`}>
                          {signal.label}：{signal.message}
                        </p>
                      ))}
                    </div>
                  ) : null}
                  {healthItem ? (
                    <div className="rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs text-muted-foreground">
                      <p>健康判断：{healthItem.reasons.join(" · ")}</p>
                      <p>建议：{healthItem.suggestions[0]}</p>
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    顺序：
                    {routine.actions.map(action => action.label).join(" -> ")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {routine.actions.map(action => (
                      <Button
                        key={action.id}
                        asChild
                        size="sm"
                        variant="outline"
                      >
                        <Link
                          href={action.href}
                          onClick={() =>
                            onCompleteRoutineStep?.(routine.id, action.id)
                          }
                        >
                          {getAiPlaybookActionButtonLabel(action)}{" "}
                          {action.label}
                        </Link>
                      </Button>
                    ))}
                  </div>
                  {onResetRoutineProgress &&
                  (progressSummary?.completedCount ?? 0) > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onResetRoutineProgress(routine.id)}
                    >
                      重置今日进度
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/ai">
            管理 AI 例程
            <Bot size={14} />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
