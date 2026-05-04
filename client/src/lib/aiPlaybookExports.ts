import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  AI_PLAYBOOK_GROUPS,
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
  type AiPlaybookAction,
} from "./aiActionRegistry";
import {
  getAiPlaybookRoutineCadenceLabel,
  getAiPlaybookRoutineCategoryLabel,
  getAiPlaybookRoutineHealthItems,
  getAiPlaybookRoutineMaintenancePlans,
  getAiPlaybookRoutineMaintenanceSignals,
  getAiPlaybookRoutinePriorityLabel,
  getAiPlaybookRoutineScheduleItems,
  listAiPlaybookRoutineActions,
  type AiPlaybookRoutine,
  type AiPlaybookRoutineDiagnostic,
  type AiPlaybookRoutineMomentum,
  type AiPlaybookRoutineProgressSummary,
} from "./aiPlaybookRoutines";

type AiPlaybookActionCatalogExportInput = {
  actions: readonly AiPlaybookAction[];
  scopeLabel?: string | null;
  generatedAt?: Date | string | null;
};

type AiPlaybookRoutineOverviewExportInput = {
  routines: readonly AiPlaybookRoutine[];
  actions: readonly AiPlaybookAction[];
  progressSummaries?: readonly AiPlaybookRoutineProgressSummary[];
  momentum?: readonly AiPlaybookRoutineMomentum[];
  diagnostics?: readonly AiPlaybookRoutineDiagnostic[];
  generatedAt?: Date | string | null;
};

type AiPlaybookSingleRoutineOptimizationInput = {
  routine: AiPlaybookRoutine;
  actions: readonly AiPlaybookAction[];
  progressSummary?: AiPlaybookRoutineProgressSummary | null;
  momentum?: AiPlaybookRoutineMomentum | null;
  diagnostic?: AiPlaybookRoutineDiagnostic | null;
};

const GROUP_LABEL_BY_ID = new Map(
  AI_PLAYBOOK_GROUPS.map(group => [group.id, group.label])
);

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvLine(values: readonly unknown[]) {
  return values.map(csvEscape).join(",");
}

function formatGeneratedAt(value: Date | string | null | undefined) {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date().toISOString()
    : date.toISOString();
}

function getActionGroupLabel(action: AiPlaybookAction) {
  return GROUP_LABEL_BY_ID.get(action.groupId) ?? action.groupId;
}

function compactActionLine(action: AiPlaybookAction, index: number) {
  const mode = getAiPlaybookActionModeBadgeLabel(action);
  const hint = getAiPlaybookActionLaunchHint(action);
  return `${index + 1}. [${getActionGroupLabel(action)}] ${action.label} - ${mode} - ${
    action.description
  }${hint ? ` - ${hint}` : ""}`;
}

export function formatAiPlaybookActionCatalogMarkdown(
  input: AiPlaybookActionCatalogExportInput
) {
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const scopeLabel = input.scopeLabel?.trim() || "当前筛选";
  const lines = [
    "# YurriTime AI 行动目录",
    "",
    `- 范围：${scopeLabel}`,
    `- 动作数：${input.actions.length}`,
    `- 生成时间：${generatedAt}`,
    "",
  ];

  if (input.actions.length === 0) {
    lines.push("当前没有匹配的 AI 动作。");
    return lines.join("\n");
  }

  for (const group of AI_PLAYBOOK_GROUPS) {
    const groupActions = input.actions.filter(
      action => action.groupId === group.id
    );
    if (groupActions.length === 0) continue;
    lines.push(`## ${group.label}`, "");
    for (const action of groupActions) {
      const mode = getAiPlaybookActionModeBadgeLabel(action);
      const hint = getAiPlaybookActionLaunchHint(action);
      lines.push(`### ${action.label}`);
      lines.push(`- ID：${action.id}`);
      lines.push(`- 模式：${mode}`);
      lines.push(`- 说明：${action.description}`);
      if (hint) lines.push(`- 启动提示：${hint}`);
      lines.push(`- 路由：${action.href}`);
      if (action.keywords?.length) {
        lines.push(`- 关键词：${action.keywords.join("、")}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trimEnd();
}

export function formatAiPlaybookActionCatalogCsv(
  input: AiPlaybookActionCatalogExportInput
) {
  const rows = [
    csvLine([
      "group",
      "id",
      "label",
      "mode",
      "autoRun",
      "requiresFile",
      "launchKind",
      "href",
      "keywords",
      "description",
    ]),
    ...input.actions.map(action =>
      csvLine([
        getActionGroupLabel(action),
        action.id,
        action.label,
        getAiPlaybookActionModeBadgeLabel(action),
        action.autoRun ? "true" : "false",
        action.requiresFile ? "true" : "false",
        action.launchKind ?? "",
        action.href,
        (action.keywords ?? []).join("|"),
        action.description,
      ])
    ),
  ];

  return rows.join("\n");
}

export function buildAiPlaybookActionCatalogAiHref(
  input: AiPlaybookActionCatalogExportInput
) {
  const actionLines =
    input.actions.length > 0
      ? input.actions.slice(0, 16).map(compactActionLine).join("\n")
      : "当前没有匹配的 AI 动作。";

  const draftText = [
    "请审查 YurriTime 当前 AI 行动中心目录，目标是提升本地优先、审批优先、日常高频可用性。",
    `范围：${input.scopeLabel?.trim() || "当前筛选"}`,
    `动作数：${input.actions.length}`,
    "当前动作：",
    actionLines,
    "请输出：1）应置顶、合并或拆分的动作；2）缺失的高频入口；3）命令面板和 Dashboard 应补充的入口；4）保持 AI 写入审批优先，不要直接修改数据。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}

function buildRoutineExportState(input: AiPlaybookRoutineOverviewExportInput) {
  const progressByRoutineId = new Map(
    (input.progressSummaries ?? []).map(summary => [
      summary.routine.id,
      summary,
    ])
  );
  const momentumByRoutineId = new Map(
    (input.momentum ?? []).map(item => [item.routine.id, item])
  );
  const diagnosticsByRoutineId = new Map(
    (input.diagnostics ?? []).map(item => [item.routineId, item])
  );
  const scheduleItems = getAiPlaybookRoutineScheduleItems(
    input.progressSummaries ?? []
  );
  const scheduleByRoutineId = new Map(
    scheduleItems.map(item => [item.routine.id, item])
  );
  const maintenanceSignals = getAiPlaybookRoutineMaintenanceSignals(
    scheduleItems,
    input.momentum ?? []
  );
  const healthItems = getAiPlaybookRoutineHealthItems(
    scheduleItems,
    input.momentum ?? [],
    maintenanceSignals
  );
  const healthByRoutineId = new Map(
    healthItems.map(item => [item.routine.id, item])
  );
  const maintenancePlans = getAiPlaybookRoutineMaintenancePlans(healthItems, {
    includeStable: true,
    limit: 12,
  });
  const maintenancePlanByRoutineId = new Map(
    maintenancePlans.map(item => [item.routineId, item])
  );

  const rows = input.routines.map(routine => {
    const routineActions = listAiPlaybookRoutineActions(routine, input.actions);
    const progressSummary = progressByRoutineId.get(routine.id);
    const scheduleItem = scheduleByRoutineId.get(routine.id);
    const routineMomentum = momentumByRoutineId.get(routine.id);
    const healthItem = healthByRoutineId.get(routine.id);
    const maintenancePlan = maintenancePlanByRoutineId.get(routine.id);
    const diagnostic = diagnosticsByRoutineId.get(routine.id);

    return {
      routine,
      routineActions,
      progressSummary,
      scheduleItem,
      routineMomentum,
      healthItem,
      maintenancePlan,
      diagnostic,
    };
  });

  return {
    rows,
    scheduleItems,
    maintenanceSignals,
    healthItems,
    maintenancePlans,
  };
}

export function formatAiPlaybookRoutineOverviewMarkdown(
  input: AiPlaybookRoutineOverviewExportInput
) {
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const state = buildRoutineExportState(input);
  const dueCount = state.scheduleItems.filter(
    item => item.dueState === "due"
  ).length;
  const attentionCount = state.healthItems.filter(
    item => item.level === "attention" || item.level === "stale"
  ).length;
  const lines = [
    "# YurriTime AI 例程概览",
    "",
    `- 例程数：${input.routines.length}`,
    `- 启用：${input.routines.filter(routine => routine.enabled).length}`,
    `- 已归档：${input.routines.filter(routine => routine.archived).length}`,
    `- 今日应处理：${dueCount}`,
    `- 维护建议：${state.maintenancePlans.length}`,
    `- 需关注：${attentionCount}`,
    `- 生成时间：${generatedAt}`,
    "",
  ];

  if (input.routines.length === 0) {
    lines.push("当前还没有 AI 例程。");
    return lines.join("\n");
  }

  for (const row of state.rows) {
    const routine = row.routine;
    lines.push(`## ${routine.label}`);
    if (routine.description) lines.push(`- 说明：${routine.description}`);
    lines.push(
      `- 状态：${routine.enabled ? "启用" : "停用"}${
        routine.archived ? " / 已归档" : ""
      }`
    );
    lines.push(
      `- 元数据：${getAiPlaybookRoutineCategoryLabel(
        routine.category
      )} / ${getAiPlaybookRoutineCadenceLabel(
        routine.cadence
      )} / ${getAiPlaybookRoutinePriorityLabel(routine.priority)}`
    );
    lines.push(
      `- 动作顺序：${
        row.routineActions.length > 0
          ? row.routineActions.map(action => action.label).join(" -> ")
          : "当前没有可用动作"
      }`
    );
    lines.push(
      `- 今日状态：${
        row.scheduleItem
          ? `${row.scheduleItem.dueLabel}；${row.scheduleItem.completedCount}/${row.scheduleItem.totalCount}`
          : "未生成今日状态"
      }`
    );
    if (row.progressSummary?.nextAction) {
      lines.push(`- 下一步：${row.progressSummary.nextAction.label}`);
    }
    if (row.routineMomentum) {
      lines.push(
        `- 近 ${row.routineMomentum.days.length} 天：完成率 ${Math.round(
          row.routineMomentum.completionRate * 100
        )}%；当前连续 ${row.routineMomentum.currentStreakDays} 天；最长连续 ${
          row.routineMomentum.bestStreakDays
        } 天`
      );
    }
    if (row.healthItem) {
      lines.push(`- 健康：${row.healthItem.summary}`);
      lines.push(`- 建议：${row.healthItem.suggestions[0]}`);
    }
    if (row.maintenancePlan) {
      lines.push(
        `- 维护动作：${row.maintenancePlan.severityLabel} / ${row.maintenancePlan.actionLabel}`
      );
      lines.push(`- 维护下一步：${row.maintenancePlan.checklist[0]}`);
    }
    if (row.diagnostic?.status === "warning") {
      lines.push(`- 诊断：${row.diagnostic.message}`);
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

export function formatAiPlaybookRoutineOverviewCsv(
  input: AiPlaybookRoutineOverviewExportInput
) {
  const state = buildRoutineExportState(input);
  const rows = [
    csvLine([
      "id",
      "label",
      "enabled",
      "archived",
      "category",
      "cadence",
      "priority",
      "actions",
      "dueLabel",
      "progress",
      "nextAction",
      "completionRate",
      "currentStreakDays",
      "health",
      "maintenanceAction",
      "diagnostic",
    ]),
    ...state.rows.map(row =>
      csvLine([
        row.routine.id,
        row.routine.label,
        row.routine.enabled ? "true" : "false",
        row.routine.archived ? "true" : "false",
        getAiPlaybookRoutineCategoryLabel(row.routine.category),
        getAiPlaybookRoutineCadenceLabel(row.routine.cadence),
        getAiPlaybookRoutinePriorityLabel(row.routine.priority),
        row.routineActions.map(action => action.label).join(" -> "),
        row.scheduleItem?.dueLabel ?? "",
        row.progressSummary
          ? `${row.progressSummary.completedCount}/${row.progressSummary.totalCount}`
          : "",
        row.progressSummary?.nextAction?.label ?? "",
        row.routineMomentum
          ? `${Math.round(row.routineMomentum.completionRate * 100)}%`
          : "",
        row.routineMomentum?.currentStreakDays ?? "",
        row.healthItem?.summary ?? "",
        row.maintenancePlan
          ? `${row.maintenancePlan.severityLabel} / ${row.maintenancePlan.actionLabel}`
          : "",
        row.diagnostic?.status === "warning" ? row.diagnostic.message : "",
      ])
    ),
  ];

  return rows.join("\n");
}

export function buildAiPlaybookRoutineMaintenanceAiHref(
  input: AiPlaybookRoutineOverviewExportInput
) {
  const overview = formatAiPlaybookRoutineOverviewMarkdown(input);
  const draftText = [
    "请基于以下 YurriTime AI 例程概览，生成一份可执行的例程维护方案。",
    "要求：优先降低日常摩擦；指出应该保留、拆短、合并、归档或改成手动的例程；不要直接写入数据，只输出建议和检查清单。",
    "",
    overview,
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}

export function buildAiPlaybookSingleRoutineOptimizationAiHref(
  input: AiPlaybookSingleRoutineOptimizationInput
) {
  const draftText = [
    "请优化这个 YurriTime AI 例程，让它更适合本地优先、审批优先的日常使用。",
    "请输出：1）是否要拆短或合并；2）动作顺序是否合理；3）节奏和优先级是否需要调整；4）今天最小维护动作。",
    "",
    formatAiPlaybookRoutineOverviewMarkdown({
      routines: [input.routine],
      actions: input.actions,
      progressSummaries: input.progressSummary ? [input.progressSummary] : [],
      momentum: input.momentum ? [input.momentum] : [],
      diagnostics: input.diagnostic ? [input.diagnostic] : [],
    }),
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}
