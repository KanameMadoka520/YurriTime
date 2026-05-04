import * as React from "react";
import { toast } from "sonner";
import {
  getAiPlaybookActionButtonLabel,
  type AiPlaybookAction,
} from "@/lib/aiActionRegistry";
import {
  buildAiPlaybookRoutineMaintenanceAiHref,
  buildAiPlaybookSingleRoutineOptimizationAiHref,
  formatAiPlaybookRoutineOverviewCsv,
  formatAiPlaybookRoutineOverviewMarkdown,
} from "@/lib/aiPlaybookExports";
import {
  AI_PLAYBOOK_ROUTINE_CADENCES,
  AI_PLAYBOOK_ROUTINE_CATEGORIES,
  AI_PLAYBOOK_ROUTINE_PRIORITIES,
  AI_PLAYBOOK_ROUTINE_TEMPLATES,
  getAiPlaybookRoutineCadenceLabel,
  getAiPlaybookRoutineCategoryLabel,
  getAiPlaybookRoutineHealthItems,
  getAiPlaybookRoutineMaintenancePlans,
  getAiPlaybookRoutineMaintenanceSignals,
  getAiPlaybookRoutinePriorityLabel,
  getAiPlaybookRoutineScheduleItems,
  listAiPlaybookRoutineActions,
  previewAiPlaybookRoutinesImport,
  serializeAiPlaybookRoutines,
  type AiPlaybookRoutine,
  type AiPlaybookRoutineDiagnostic,
  type AiPlaybookRoutineInput,
  type AiPlaybookRoutineMomentum,
  type AiPlaybookRoutineProgressSummary,
} from "@/lib/aiPlaybookRoutines";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type AiPlaybookRoutinesPanelProps = {
  actions: AiPlaybookAction[];
  routines?: readonly AiPlaybookRoutine[];
  onOpenAction: (href: string) => void;
  onUpsertRoutine?: (input: AiPlaybookRoutineInput) => void;
  onToggleRoutine?: (routineId: string) => void;
  onDeleteRoutine?: (routineId: string) => void;
  onReplaceRoutines?: (routines: readonly AiPlaybookRoutine[]) => void;
  onMergeRoutines?: (routines: readonly AiPlaybookRoutine[]) => void;
  routineProgressSummaries?: readonly AiPlaybookRoutineProgressSummary[];
  routineMomentum?: readonly AiPlaybookRoutineMomentum[];
  routineDiagnostics?: readonly AiPlaybookRoutineDiagnostic[];
  onCompleteRoutineStep?: (routineId: string, actionId: string) => void;
  onResetRoutineProgress?: (routineId: string) => void;
  onMoveRoutine?: (routineId: string, direction: "up" | "down") => void;
  onDuplicateRoutine?: (routineId: string) => void;
  onToggleRoutineArchived?: (routineId: string) => void;
};

const MAX_ROUTINE_ACTION_SLOTS = 6;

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

function getValidRoutineActionIds(actionIds: readonly string[]) {
  const seen = new Set<string>();
  return actionIds.filter(actionId => {
    if (!actionId || seen.has(actionId)) return false;
    seen.add(actionId);
    return true;
  });
}

export function AiPlaybookRoutinesPanel({
  actions,
  routines = [],
  onOpenAction,
  onUpsertRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onReplaceRoutines,
  onMergeRoutines,
  routineProgressSummaries = [],
  routineMomentum = [],
  routineDiagnostics = [],
  onCompleteRoutineStep,
  onResetRoutineProgress,
  onMoveRoutine,
  onDuplicateRoutine,
  onToggleRoutineArchived,
}: AiPlaybookRoutinesPanelProps) {
  const [editingRoutineId, setEditingRoutineId] = React.useState<string | null>(
    null
  );
  const [routineFilter, setRoutineFilter] = React.useState("");
  const [routineLabel, setRoutineLabel] = React.useState("");
  const [routineDescription, setRoutineDescription] = React.useState("");
  const [routineCategory, setRoutineCategory] = React.useState("");
  const [routineCadence, setRoutineCadence] = React.useState("");
  const [routinePriority, setRoutinePriority] = React.useState("normal");
  const [routineActionIds, setRoutineActionIds] = React.useState<string[]>([
    "",
    "",
    "",
  ]);
  const [importJson, setImportJson] = React.useState("");
  const actionOptions = actions;
  const validActionIds = actionOptions.map(action => action.id);
  const selectedActionIds = getValidRoutineActionIds(routineActionIds);
  const exportJson = React.useMemo(
    () => serializeAiPlaybookRoutines(routines, { validIds: validActionIds }),
    [routines, validActionIds]
  );
  const importPreview = React.useMemo(
    () =>
      previewAiPlaybookRoutinesImport(importJson, { validIds: validActionIds }),
    [importJson, validActionIds]
  );
  const availableTemplates = AI_PLAYBOOK_ROUTINE_TEMPLATES.filter(template =>
    (template.input.actionIds ?? []).every(actionId =>
      validActionIds.includes(actionId)
    )
  );
  const routineProgressById = React.useMemo(
    () =>
      new Map(
        routineProgressSummaries.map(summary => [summary.routine.id, summary])
      ),
    [routineProgressSummaries]
  );
  const routineMomentumById = React.useMemo(
    () =>
      new Map(routineMomentum.map(momentum => [momentum.routine.id, momentum])),
    [routineMomentum]
  );
  const routineDiagnosticsById = React.useMemo(
    () =>
      new Map(
        routineDiagnostics.map(diagnostic => [diagnostic.routineId, diagnostic])
      ),
    [routineDiagnostics]
  );
  const warningDiagnostics = routineDiagnostics.filter(
    diagnostic => diagnostic.status === "warning"
  );
  const routineScheduleItems = React.useMemo(
    () => getAiPlaybookRoutineScheduleItems(routineProgressSummaries),
    [routineProgressSummaries]
  );
  const routineScheduleById = React.useMemo(
    () => new Map(routineScheduleItems.map(item => [item.routine.id, item])),
    [routineScheduleItems]
  );
  const routineMaintenanceSignals = React.useMemo(
    () =>
      getAiPlaybookRoutineMaintenanceSignals(
        routineScheduleItems,
        routineMomentum
      ),
    [routineMomentum, routineScheduleItems]
  );
  const routineMaintenanceById = React.useMemo(() => {
    const signalsById = new Map<string, typeof routineMaintenanceSignals>();
    for (const signal of routineMaintenanceSignals) {
      signalsById.set(signal.routineId, [
        ...(signalsById.get(signal.routineId) ?? []),
        signal,
      ]);
    }
    return signalsById;
  }, [routineMaintenanceSignals]);
  const routineHealthItems = React.useMemo(
    () =>
      getAiPlaybookRoutineHealthItems(
        routineScheduleItems,
        routineMomentum,
        routineMaintenanceSignals
      ),
    [routineMaintenanceSignals, routineMomentum, routineScheduleItems]
  );
  const routineHealthById = React.useMemo(
    () => new Map(routineHealthItems.map(item => [item.routine.id, item])),
    [routineHealthItems]
  );
  const routineMaintenancePlans = React.useMemo(
    () =>
      getAiPlaybookRoutineMaintenancePlans(routineHealthItems, {
        limit: 3,
      }),
    [routineHealthItems]
  );
  const routineOverviewMarkdown = React.useMemo(
    () =>
      formatAiPlaybookRoutineOverviewMarkdown({
        routines,
        actions,
        progressSummaries: routineProgressSummaries,
        momentum: routineMomentum,
        diagnostics: routineDiagnostics,
      }),
    [
      actions,
      routineDiagnostics,
      routineMomentum,
      routineProgressSummaries,
      routines,
    ]
  );
  const routineOverviewCsv = React.useMemo(
    () =>
      formatAiPlaybookRoutineOverviewCsv({
        routines,
        actions,
        progressSummaries: routineProgressSummaries,
        momentum: routineMomentum,
        diagnostics: routineDiagnostics,
      }),
    [
      actions,
      routineDiagnostics,
      routineMomentum,
      routineProgressSummaries,
      routines,
    ]
  );
  const routineMaintenanceAiHref = React.useMemo(
    () =>
      buildAiPlaybookRoutineMaintenanceAiHref({
        routines,
        actions,
        progressSummaries: routineProgressSummaries,
        momentum: routineMomentum,
        diagnostics: routineDiagnostics,
      }),
    [
      actions,
      routineDiagnostics,
      routineMomentum,
      routineProgressSummaries,
      routines,
    ]
  );
  const routineOptimizationHrefById = React.useMemo(
    () =>
      new Map(
        routines.map(routine => [
          routine.id,
          buildAiPlaybookSingleRoutineOptimizationAiHref({
            routine,
            actions,
            progressSummary: routineProgressById.get(routine.id),
            momentum: routineMomentumById.get(routine.id),
            diagnostic: routineDiagnosticsById.get(routine.id),
          }),
        ])
      ),
    [
      actions,
      routineDiagnosticsById,
      routineMomentumById,
      routineProgressById,
      routines,
    ]
  );
  const dueRoutineCount = routineScheduleItems.filter(
    item => item.dueState === "due"
  ).length;
  const warningMaintenanceCount = routineMaintenanceSignals.filter(
    signal => signal.level === "warning"
  ).length;
  const routineHealthAttentionCount = routineHealthItems.filter(
    item => item.level === "attention" || item.level === "stale"
  ).length;
  const filteredRoutines = React.useMemo(() => {
    const query = routineFilter.trim().toLocaleLowerCase();
    if (!query) return routines;

    return routines.filter(routine =>
      [
        routine.label,
        routine.description,
        routine.category
          ? getAiPlaybookRoutineCategoryLabel(routine.category)
          : "",
        routine.cadence
          ? getAiPlaybookRoutineCadenceLabel(routine.cadence)
          : "",
        routine.priority
          ? getAiPlaybookRoutinePriorityLabel(routine.priority)
          : "",
        routineScheduleById.get(routine.id)?.dueLabel ?? "",
        routineScheduleById.get(routine.id)?.dueReason ?? "",
        routineHealthById.get(routine.id)?.levelLabel ?? "",
        routineHealthById.get(routine.id)?.summary ?? "",
        routine.archived ? "归档" : "",
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query)
    );
  }, [routineFilter, routineHealthById, routineScheduleById, routines]);

  const updateRoutineActionId = (index: number, actionId: string) => {
    setRoutineActionIds(current =>
      current.map((item, itemIndex) => (itemIndex === index ? actionId : item))
    );
  };

  const addRoutineActionSlot = () => {
    setRoutineActionIds(current =>
      current.length >= MAX_ROUTINE_ACTION_SLOTS ? current : [...current, ""]
    );
  };

  const removeRoutineActionSlot = () => {
    setRoutineActionIds(current =>
      current.length <= 1 ? current : current.slice(0, -1)
    );
  };

  const resetRoutineEditor = () => {
    setEditingRoutineId(null);
    setRoutineLabel("");
    setRoutineDescription("");
    setRoutineCategory("");
    setRoutineCadence("");
    setRoutinePriority("normal");
    setRoutineActionIds(["", "", ""]);
  };

  const startEditingRoutine = (routine: AiPlaybookRoutine) => {
    setEditingRoutineId(routine.id);
    setRoutineLabel(routine.label);
    setRoutineDescription(routine.description);
    setRoutineCategory(routine.category ?? "");
    setRoutineCadence(routine.cadence ?? "");
    setRoutinePriority(routine.priority ?? "normal");
    setRoutineActionIds(
      [
        ...routine.actionIds.slice(0, MAX_ROUTINE_ACTION_SLOTS),
        "",
        "",
        "",
      ].slice(
        0,
        Math.max(
          3,
          Math.min(MAX_ROUTINE_ACTION_SLOTS, routine.actionIds.length + 1)
        )
      )
    );
  };

  const handleAddRoutine = () => {
    if (!onUpsertRoutine || selectedActionIds.length === 0) return;
    const editingRoutine = editingRoutineId
      ? routines.find(routine => routine.id === editingRoutineId)
      : null;
    const input: AiPlaybookRoutineInput = {
      label: routineLabel,
      description: routineDescription,
      actionIds: selectedActionIds,
      enabled: editingRoutine?.enabled ?? true,
    };
    if (editingRoutineId) input.id = editingRoutineId;
    if (routineCategory || editingRoutine?.category) {
      input.category = routineCategory as AiPlaybookRoutineInput["category"];
    }
    if (routineCadence || editingRoutine?.cadence) {
      input.cadence = routineCadence as AiPlaybookRoutineInput["cadence"];
    }
    if (
      routinePriority &&
      (routinePriority !== "normal" || editingRoutine?.priority)
    ) {
      input.priority = routinePriority as AiPlaybookRoutineInput["priority"];
    }
    if (editingRoutine?.archived) input.archived = true;
    onUpsertRoutine(input);
    resetRoutineEditor();
  };

  const canImport = importPreview.status === "valid";

  const handleCopyRoutineOverview = async () => {
    try {
      await copyTextToClipboard(routineOverviewMarkdown);
      toast.success("已复制 AI 例程概览");
    } catch {
      toast.error("复制 AI 例程概览失败");
    }
  };

  const handleDownloadRoutineOverviewMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-ai-routines.md",
        routineOverviewMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 AI 例程 Markdown");
    } catch {
      toast.error("导出 AI 例程 Markdown 失败");
    }
  };

  const handleDownloadRoutineOverviewCsv = () => {
    try {
      downloadTextFile(
        "yurritime-ai-routines.csv",
        routineOverviewCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 AI 例程 CSV");
    } catch {
      toast.error("导出 AI 例程 CSV 失败");
    }
  };

  return (
    <section
      className="space-y-4 rounded-xl border border-dashed border-border/70 bg-background/25 p-4"
      data-testid="ai-playbook-routines"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">AI 例程</h2>
          <p className="text-xs text-muted-foreground">
            把多个已有 AI
            动作组织成日常检查清单；这里只保存入口顺序，不会批量自动执行。
          </p>
        </div>
        <Badge variant="outline">{routines.length} 个例程</Badge>
      </div>

      {routineScheduleItems.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border/50 bg-background/30 p-3 text-xs"
          data-testid="ai-playbook-routine-schedule-summary"
        >
          <Badge variant={dueRoutineCount > 0 ? "secondary" : "outline"}>
            今日应处理 {dueRoutineCount} 个
          </Badge>
          <Badge
            variant={warningMaintenanceCount > 0 ? "secondary" : "outline"}
          >
            维护建议 {routineMaintenanceSignals.length} 条
          </Badge>
          <Badge
            variant={routineHealthAttentionCount > 0 ? "secondary" : "outline"}
          >
            需关注 {routineHealthAttentionCount} 个
          </Badge>
          <span className="text-muted-foreground">
            按节奏、优先级和完成状态给例程排序提示；仍然不会自动运行。
          </span>
        </div>
      ) : null}

      {routineMaintenancePlans.length > 0 ? (
        <div
          className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs"
          data-testid="ai-playbook-routine-maintenance-queue"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-foreground">例程维护队列</p>
            <Badge variant="secondary">
              {routineMaintenancePlans.length} 个建议
            </Badge>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {routineMaintenancePlans.map(plan => (
              <div
                key={plan.routineId}
                className="rounded-md border border-border/50 bg-background/40 p-2"
              >
                <div className="flex flex-wrap items-center gap-1">
                  <Badge
                    variant={
                      plan.severity === "critical" ? "secondary" : "outline"
                    }
                  >
                    {plan.severityLabel}
                  </Badge>
                  <span className="font-medium text-foreground">
                    {plan.routineLabel}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  {plan.actionLabel} · {plan.summary}
                </p>
                <p className="mt-1 text-muted-foreground">
                  下一步：{plan.checklist[0]}
                </p>
              </div>
            ))}
          </div>
          <p className="text-muted-foreground">
            维护队列只读，不会修改例程、不会启动动作，也不会绕过 AI 写入确认。
          </p>
        </div>
      ) : null}

      {routines.length > 0 ? (
        <div
          className="rounded-lg border border-border/50 bg-background/30 p-3 text-xs"
          data-testid="ai-playbook-routine-overview-export"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-medium text-foreground">例程导出与维护</p>
              <p className="leading-5 text-muted-foreground">
                导出当前 AI 例程、今日节奏、健康分和维护建议；AI
                维护入口只生成建议，不会批量运行例程或写入数据。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyRoutineOverview}
              >
                复制例程概览
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadRoutineOverviewMarkdown}
              >
                下载例程 Markdown
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadRoutineOverviewCsv}
              >
                导出例程 CSV
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenAction(routineMaintenanceAiHref)}
              >
                AI 维护例程
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {onUpsertRoutine ? (
        <div className="space-y-3 rounded-lg border border-border/50 bg-background/30 p-3">
          {editingRoutineId ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                正在编辑已有例程；保存后仍只更新入口元数据，不会执行动作。
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={resetRoutineEditor}
              >
                取消编辑
              </Button>
            </div>
          ) : null}
          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                例程名称
              </span>
              <Input
                aria-label="AI 例程名称"
                value={routineLabel}
                onChange={event => setRoutineLabel(event.currentTarget.value)}
                placeholder="例如：晨间启动"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">说明</span>
              <Input
                aria-label="AI 例程说明"
                value={routineDescription}
                onChange={event =>
                  setRoutineDescription(event.currentTarget.value)
                }
                placeholder="例如：先查趋势，再生成计划"
              />
            </label>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">分类</span>
              <select
                aria-label="AI 例程分类"
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                value={routineCategory}
                onChange={event =>
                  setRoutineCategory(event.currentTarget.value)
                }
              >
                <option value="">未分类</option>
                {AI_PLAYBOOK_ROUTINE_CATEGORIES.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">节奏</span>
              <select
                aria-label="AI 例程节奏"
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                value={routineCadence}
                onChange={event => setRoutineCadence(event.currentTarget.value)}
              >
                <option value="">未设置</option>
                {AI_PLAYBOOK_ROUTINE_CADENCES.map(cadence => (
                  <option key={cadence.id} value={cadence.id}>
                    {cadence.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">优先级</span>
              <select
                aria-label="AI 例程优先级"
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                value={routinePriority}
                onChange={event =>
                  setRoutinePriority(event.currentTarget.value)
                }
              >
                {AI_PLAYBOOK_ROUTINE_PRIORITIES.map(priority => (
                  <option key={priority.id} value={priority.id}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {routineActionIds.map((actionId, index) => (
              <label className="grid gap-1 text-xs" key={index}>
                <span className="font-medium text-muted-foreground">
                  动作 {index + 1}
                </span>
                <select
                  aria-label={`AI 例程动作 ${index + 1}`}
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  value={actionId}
                  onChange={event =>
                    updateRoutineActionId(index, event.currentTarget.value)
                  }
                >
                  <option value="">不设置</option>
                  {actionOptions.map(action => (
                    <option key={action.id} value={action.id}>
                      {action.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleAddRoutine}
              disabled={selectedActionIds.length === 0}
            >
              {editingRoutineId ? "保存例程" : "添加例程"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addRoutineActionSlot}
              disabled={routineActionIds.length >= MAX_ROUTINE_ACTION_SLOTS}
            >
              添加动作槽
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={removeRoutineActionSlot}
              disabled={routineActionIds.length <= 1}
            >
              减少动作槽
            </Button>
            <span className="text-xs text-muted-foreground">
              当前选择 {selectedActionIds.length} 个动作，最多{" "}
              {MAX_ROUTINE_ACTION_SLOTS} 个。执行时仍需逐个点击入口。
            </span>
          </div>
        </div>
      ) : null}

      {routines.length > 0 ? (
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-muted-foreground">
            筛选 AI 例程
          </span>
          <Input
            aria-label="筛选 AI 例程"
            value={routineFilter}
            onChange={event => setRoutineFilter(event.currentTarget.value)}
            placeholder="按名称、分类、节奏、优先级或归档状态筛选"
          />
        </label>
      ) : null}

      {availableTemplates.length > 0 && onUpsertRoutine ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">例程模板</p>
          <div className="flex flex-wrap gap-2">
            {availableTemplates.map(template => (
              <Button
                key={template.id}
                type="button"
                size="sm"
                variant="outline"
                title={template.description}
                onClick={() => onUpsertRoutine(template.input)}
              >
                {template.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {routines.length > 0 ? (
        <div className="grid gap-2 md:grid-cols-2">
          {filteredRoutines.map((routine, routineIndex) => {
            const routineActions = listAiPlaybookRoutineActions(
              routine,
              actions
            );
            const progressSummary = routineProgressById.get(routine.id);
            const momentum = routineMomentumById.get(routine.id);
            const scheduleItem = routineScheduleById.get(routine.id);
            const maintenanceSignals =
              routineMaintenanceById.get(routine.id) ?? [];
            const healthItem = routineHealthById.get(routine.id);
            const completedActionIds = new Set(
              progressSummary?.completedActionIds ?? []
            );
            const diagnostic = routineDiagnosticsById.get(routine.id);
            return (
              <div
                key={routine.id}
                className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs"
                data-testid={`ai-playbook-routine-${routine.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-medium text-foreground">
                      {routine.label}
                    </p>
                    {routine.description ? (
                      <p className="text-muted-foreground">
                        {routine.description}
                      </p>
                    ) : null}
                    <p className="flex flex-wrap gap-1 text-muted-foreground">
                      <Badge variant="outline">
                        {getAiPlaybookRoutineCategoryLabel(routine.category)}
                      </Badge>
                      <Badge variant="outline">
                        {getAiPlaybookRoutineCadenceLabel(routine.cadence)}
                      </Badge>
                      <Badge variant="outline">
                        {getAiPlaybookRoutinePriorityLabel(routine.priority)}
                      </Badge>
                      {routine.archived ? (
                        <Badge variant="secondary">已归档</Badge>
                      ) : null}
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
                    </p>
                    <p className="text-muted-foreground">
                      动作顺序：
                      {routineActions.length > 0
                        ? routineActions
                            .map(action => action.label)
                            .join(" -> ")
                        : "当前没有可用动作"}
                    </p>
                    {progressSummary ? (
                      <p className="text-muted-foreground">
                        今日已点击：{progressSummary.completedCount}/
                        {progressSummary.totalCount}
                        {progressSummary.nextAction
                          ? ` · 下一步：${progressSummary.nextAction.label}`
                          : progressSummary.isComplete
                            ? " · 今日清单已完成"
                            : ""}
                      </p>
                    ) : null}
                    {scheduleItem ? (
                      <p className="text-muted-foreground">
                        节奏状态：{scheduleItem.dueLabel} ·{" "}
                        {scheduleItem.dueReason}
                      </p>
                    ) : null}
                    {momentum ? (
                      <p className="text-muted-foreground">
                        近 {momentum.days.length} 天完成率：
                        {Math.round(momentum.completionRate * 100)}% · 当前连续{" "}
                        {momentum.currentStreakDays} 天 · 最长连续{" "}
                        {momentum.bestStreakDays} 天
                      </p>
                    ) : null}
                    {diagnostic?.status === "warning" ? (
                      <p className="text-destructive">
                        {diagnostic.message} 缺失：
                        {diagnostic.missingActionIds.join(", ")}
                      </p>
                    ) : null}
                    {maintenanceSignals.length > 0 ? (
                      <div className="space-y-1 rounded-md border border-border/50 bg-background/35 p-2">
                        {maintenanceSignals.slice(0, 2).map(signal => (
                          <p
                            key={`${signal.routineId}-${signal.label}`}
                            className={
                              signal.level === "warning"
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted-foreground"
                            }
                          >
                            {signal.label}：{signal.message}
                          </p>
                        ))}
                      </div>
                    ) : null}
                    {healthItem ? (
                      <div className="space-y-1 rounded-md border border-border/50 bg-background/35 p-2 text-muted-foreground">
                        <p>健康判断：{healthItem.reasons.join(" · ")}</p>
                        <p>建议：{healthItem.suggestions[0]}</p>
                      </div>
                    ) : null}
                  </div>
                  <Badge variant={routine.enabled ? "secondary" : "outline"}>
                    {routine.enabled ? "启用" : "停用"}
                  </Badge>
                </div>
                {routineActions.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {routineActions.map(action => (
                      <Button
                        key={action.id}
                        type="button"
                        size="sm"
                        variant={
                          completedActionIds.has(action.id)
                            ? "secondary"
                            : "outline"
                        }
                        onClick={() => {
                          onCompleteRoutineStep?.(routine.id, action.id);
                          onOpenAction(action.href);
                        }}
                        aria-label={`${getAiPlaybookActionButtonLabel(action)} ${
                          routine.label
                        }：${action.label}`}
                      >
                        {getAiPlaybookActionButtonLabel(action)} {action.label}
                        {completedActionIds.has(action.id) ? " · 已点击" : ""}
                      </Button>
                    ))}
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onOpenAction(
                        routineOptimizationHrefById.get(routine.id) ??
                          routineMaintenanceAiHref
                      )
                    }
                  >
                    AI 优化
                  </Button>
                  {onUpsertRoutine ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingRoutine(routine)}
                    >
                      编辑
                    </Button>
                  ) : null}
                  {onMoveRoutine ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={routineIndex === 0}
                        onClick={() => onMoveRoutine(routine.id, "up")}
                      >
                        上移
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={routineIndex === filteredRoutines.length - 1}
                        onClick={() => onMoveRoutine(routine.id, "down")}
                      >
                        下移
                      </Button>
                    </>
                  ) : null}
                  {onDuplicateRoutine ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onDuplicateRoutine(routine.id)}
                    >
                      复制
                    </Button>
                  ) : null}
                  {onToggleRoutineArchived ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onToggleRoutineArchived(routine.id)}
                    >
                      {routine.archived ? "恢复归档" : "归档"}
                    </Button>
                  ) : null}
                  {onResetRoutineProgress && progressSummary?.completedCount ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onResetRoutineProgress(routine.id)}
                    >
                      重置今日进度
                    </Button>
                  ) : null}
                  {onToggleRoutine ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onToggleRoutine(routine.id)}
                    >
                      {routine.enabled ? "停用" : "启用"}
                    </Button>
                  ) : null}
                  {onDeleteRoutine ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onDeleteRoutine(routine.id)}
                    >
                      删除
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          还没有 AI 例程。可以先用模板创建晨间启动、周复盘或文件处理清单。
        </p>
      )}

      {warningDiagnostics.length > 0 ? (
        <div
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs"
          data-testid="ai-playbook-routine-diagnostics"
        >
          <p className="font-medium text-destructive">例程诊断</p>
          <div className="mt-2 space-y-1 text-muted-foreground">
            {warningDiagnostics.map(diagnostic => (
              <p key={diagnostic.routineId}>
                {diagnostic.routineLabel}：{diagnostic.message}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      {onReplaceRoutines || onMergeRoutines ? (
        <div className="grid gap-3 rounded-lg border border-border/50 bg-background/30 p-3 lg:grid-cols-2">
          <label className="grid gap-1 text-xs">
            <span className="font-medium text-muted-foreground">
              导出 AI 例程 JSON
            </span>
            <Textarea
              aria-label="导出的 AI 例程 JSON"
              readOnly
              value={exportJson}
              className="min-h-28 font-mono text-[11px]"
            />
          </label>
          <div className="space-y-2">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                导入 AI 例程 JSON
              </span>
              <Textarea
                aria-label="导入 AI 例程 JSON"
                value={importJson}
                onChange={event => setImportJson(event.currentTarget.value)}
                placeholder="粘贴从 YurriTime 导出的 AI 例程数组 JSON"
                className="min-h-28 font-mono text-[11px]"
              />
            </label>
            <p
              className={
                importPreview.status === "invalid"
                  ? "text-xs text-destructive"
                  : "text-xs text-muted-foreground"
              }
              data-testid="ai-playbook-routine-import-preview"
            >
              {importPreview.message}
            </p>
            <div className="flex flex-wrap gap-2">
              {onMergeRoutines ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canImport}
                  onClick={() => onMergeRoutines(importPreview.routines)}
                >
                  合并导入
                </Button>
              ) : null}
              {onReplaceRoutines ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canImport}
                  onClick={() => onReplaceRoutines(importPreview.routines)}
                >
                  替换导入
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
