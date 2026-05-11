import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
  type AiPlaybookAction,
  type AiPlaybookRecommendation,
  type AiPlaybookRecommendationScoreBreakdownItem,
} from "./aiActionRegistry";
import {
  buildAiPlaybookActionCatalogAiHref,
  formatAiPlaybookActionCatalogCsv,
  formatAiPlaybookActionCatalogMarkdown,
  formatAiPlaybookRoutineOverviewCsv,
  formatAiPlaybookRoutineOverviewMarkdown,
  buildAiPlaybookRoutineMaintenanceAiHref,
} from "./aiPlaybookExports";
import type {
  AiPlaybookRoutineMomentum,
  AiPlaybookRoutineProgressSummary,
  AiPlaybookRoutineWithActions,
} from "./aiPlaybookRoutines";

type DashboardAiFavoritesExportInput = {
  actions: readonly AiPlaybookAction[];
  generatedAt?: Date | string | null;
};

type DashboardAiRecommendationsExportInput = {
  recommendations: readonly AiPlaybookRecommendation[];
  hiddenRecommendationCount?: number;
  recommendationFeedbackCount?: number;
  customRecommendationRuleCount?: number;
  activeCustomRecommendationRuleCount?: number;
  generatedAt?: Date | string | null;
};

type DashboardAiRoutinesExportInput = {
  routines: readonly AiPlaybookRoutineWithActions[];
  routineProgressSummaries?: readonly AiPlaybookRoutineProgressSummary[];
  routineMomentum?: readonly AiPlaybookRoutineMomentum[];
  generatedAt?: Date | string | null;
};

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

function compactActionForDraft(action: AiPlaybookAction, index: number) {
  const mode = getAiPlaybookActionModeBadgeLabel(action);
  const hint = getAiPlaybookActionLaunchHint(action);
  return `${index + 1}. ${action.label} - ${mode} - ${action.description}${
    hint ? ` - ${hint}` : ""
  }`;
}

function getRecommendationSourceEntries(
  recommendation: AiPlaybookRecommendation
) {
  const entries = recommendation.scoreBreakdown
    .map(item => ({
      label: item.sourceLabel?.trim() || "",
      id: item.sourceId?.trim() || "",
    }))
    .filter(item => item.label || item.id);

  return Array.from(
    new Map(
      entries.map(item => [`${item.label}::${item.id}`, item] as const)
    ).values()
  );
}

function formatRecommendationSourceSummary(
  recommendation: AiPlaybookRecommendation,
  options: { includeIds?: boolean } = {}
) {
  const entries = getRecommendationSourceEntries(recommendation);
  if (entries.length === 0) return "";

  return entries
    .map(entry => {
      if (options.includeIds && entry.label && entry.id) {
        return `${entry.label}（${entry.id}）`;
      }
      return entry.label || entry.id;
    })
    .filter(Boolean)
    .join("；");
}

function formatRecommendationSourceLabelsCsv(
  recommendation: AiPlaybookRecommendation
) {
  return getRecommendationSourceEntries(recommendation)
    .map(entry => entry.label || entry.id)
    .filter(Boolean)
    .join("|");
}

function formatRecommendationSourceIdsCsv(
  recommendation: AiPlaybookRecommendation
) {
  return getRecommendationSourceEntries(recommendation)
    .map(entry => entry.id)
    .filter(Boolean)
    .join("|");
}

function formatRecommendationScoreBreakdownItem(
  item: AiPlaybookRecommendationScoreBreakdownItem,
  options: { includeSourceIds?: boolean } = {}
) {
  const sourceLabel =
    item.sourceLabel?.trim() ||
    (options.includeSourceIds ? item.sourceId?.trim() || "" : "");
  const sourceWithId =
    options.includeSourceIds && item.sourceLabel?.trim() && item.sourceId?.trim()
      ? `${item.sourceLabel.trim()}/${item.sourceId.trim()}`
      : sourceLabel;
  const metadata = [
    sourceWithId,
    item.weightLabel?.trim() || "",
    typeof item.sourceScore === "number" ? `原始分 ${item.sourceScore}` : "",
  ].filter(Boolean);

  return `${item.label} +${item.score}${
    metadata.length > 0 ? `（${metadata.join("；")}）` : ""
  }`;
}

function formatRecommendationScoreBreakdownSummary(
  recommendation: AiPlaybookRecommendation,
  options: { includeSourceIds?: boolean } = {}
) {
  if (recommendation.scoreBreakdown.length === 0) return "";
  return recommendation.scoreBreakdown
    .map(item =>
      formatRecommendationScoreBreakdownItem(item, {
        includeSourceIds: options.includeSourceIds,
      })
    )
    .join("；");
}

function formatRecommendationForDraft(
  recommendation: AiPlaybookRecommendation,
  index: number
) {
  const sourceSummary = formatRecommendationSourceSummary(recommendation);
  const scoreBreakdown = formatRecommendationScoreBreakdownSummary(
    recommendation
  );

  return [
    `${index + 1}. ${recommendation.action.label} - ${recommendation.score} 分 - ${
      recommendation.reason
    }`,
    sourceSummary ? `   来源：${sourceSummary}` : "",
    scoreBreakdown ? `   评分拆解：${scoreBreakdown}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function collectDashboardRoutineActions(
  routines: readonly AiPlaybookRoutineWithActions[]
) {
  const actionById = new Map<string, AiPlaybookAction>();
  for (const routine of routines) {
    for (const action of routine.actions) {
      actionById.set(action.id, action);
    }
  }
  return Array.from(actionById.values());
}

export function formatDashboardAiFavoritesMarkdown(
  input: DashboardAiFavoritesExportInput
) {
  return formatAiPlaybookActionCatalogMarkdown({
    actions: input.actions,
    scopeLabel: "Dashboard AI 常用动作",
    generatedAt: input.generatedAt,
  }).replace("# YurriTime AI 行动目录", "# YurriTime Dashboard AI 常用动作");
}

export function formatDashboardAiFavoritesCsv(
  input: DashboardAiFavoritesExportInput
) {
  return formatAiPlaybookActionCatalogCsv({
    actions: input.actions,
    scopeLabel: "Dashboard AI 常用动作",
  });
}

export function buildDashboardAiFavoritesAiHref(
  input: DashboardAiFavoritesExportInput
) {
  const baseHref = buildAiPlaybookActionCatalogAiHref({
    actions: input.actions,
    scopeLabel: "Dashboard AI 常用动作",
  });
  const url = new URL(baseHref, "https://yurritime.local");
  const draftText = [
    "请优化 YurriTime Dashboard 上的 AI 常用动作区，让它更适合每天打开首页后立即使用。",
    `当前收藏数：${input.actions.length}`,
    input.actions.length > 0
      ? input.actions.slice(0, 12).map(compactActionForDraft).join("\n")
      : "当前没有收藏动作。",
    "请输出：1）建议保留的首页常用动作；2）应该取消收藏或移动到例程的动作；3）缺失的高频入口；4）保持审批优先，不要直接写入数据。",
  ].join("\n");
  url.searchParams.set("draftText", draftText);
  return `${url.pathname}?${url.searchParams.toString()}`;
}

export function formatDashboardAiRecommendationsMarkdown(
  input: DashboardAiRecommendationsExportInput
) {
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const lines = [
    "# YurriTime Dashboard AI 推荐动作",
    "",
    `- 推荐数：${input.recommendations.length}`,
    `- 已隐藏：${input.hiddenRecommendationCount ?? 0}`,
    `- 已反馈：${input.recommendationFeedbackCount ?? 0}`,
    `- 自定义规则：${input.activeCustomRecommendationRuleCount ?? 0}/${input.customRecommendationRuleCount ?? 0} 生效`,
    `- 生成时间：${generatedAt}`,
    "",
  ];

  if (input.recommendations.length === 0) {
    lines.push("当前没有推荐动作。");
    return lines.join("\n");
  }

  for (const recommendation of input.recommendations) {
    const action = recommendation.action;
    const sourceSummary = formatRecommendationSourceSummary(recommendation, {
      includeIds: true,
    });
    const scoreBreakdown = formatRecommendationScoreBreakdownSummary(
      recommendation,
      { includeSourceIds: true }
    );
    lines.push(`## ${action.label}`);
    lines.push(`- ID：${action.id}`);
    lines.push(`- 分数：${recommendation.score}`);
    lines.push(`- 模式：${getAiPlaybookActionModeBadgeLabel(action)}`);
    lines.push(`- 推荐理由：${recommendation.reason}`);
    if (recommendation.details.length > 0) {
      lines.push(`- 细节：${recommendation.details.join("；")}`);
    }
    if (sourceSummary) {
      lines.push(`- 来源：${sourceSummary}`);
    }
    if (scoreBreakdown) {
      lines.push(`- 评分拆解：${scoreBreakdown}`);
    }
    lines.push(`- 路由：${action.href}`);
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

export function formatDashboardAiRecommendationsCsv(
  input: DashboardAiRecommendationsExportInput
) {
  return [
    csvLine([
      "id",
      "label",
      "score",
      "mode",
      "reason",
      "details",
      "source_labels",
      "source_ids",
      "score_breakdown",
      "href",
    ]),
    ...input.recommendations.map(recommendation =>
      csvLine([
        recommendation.action.id,
        recommendation.action.label,
        recommendation.score,
        getAiPlaybookActionModeBadgeLabel(recommendation.action),
        recommendation.reason,
        recommendation.details.join(" | "),
        formatRecommendationSourceLabelsCsv(recommendation),
        formatRecommendationSourceIdsCsv(recommendation),
        formatRecommendationScoreBreakdownSummary(recommendation, {
          includeSourceIds: true,
        }),
        recommendation.action.href,
      ])
    ),
  ].join("\n");
}

export function buildDashboardAiRecommendationsAiHref(
  input: DashboardAiRecommendationsExportInput
) {
  const recommendationLines =
    input.recommendations.length > 0
      ? input.recommendations
          .slice(0, 8)
          .map((recommendation, index) =>
            formatRecommendationForDraft(recommendation, index)
          )
          .join("\n")
      : "当前没有推荐动作。";
  const draftText = [
    "请把 YurriTime Dashboard 当前 AI 推荐动作整理成今天的执行清单。",
    `推荐数：${input.recommendations.length}`,
    `已隐藏：${input.hiddenRecommendationCount ?? 0}；已反馈：${
      input.recommendationFeedbackCount ?? 0
    }；自定义规则：${input.activeCustomRecommendationRuleCount ?? 0}/${
      input.customRecommendationRuleCount ?? 0
    } 生效。`,
    "当前推荐：",
    recommendationLines,
    "请输出：1）今天先运行哪 1-3 个；2）每个动作的目标；3）哪些推荐应该隐藏或反馈；4）哪些结果需要进 Inbox 审批，不能直接写入数据。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}

export function formatDashboardAiRoutinesMarkdown(
  input: DashboardAiRoutinesExportInput
) {
  return formatAiPlaybookRoutineOverviewMarkdown({
    routines: input.routines,
    actions: collectDashboardRoutineActions(input.routines),
    progressSummaries: input.routineProgressSummaries,
    momentum: input.routineMomentum,
    generatedAt: input.generatedAt,
  }).replace("# YurriTime AI 例程概览", "# YurriTime Dashboard AI 例程概览");
}

export function formatDashboardAiRoutinesCsv(
  input: DashboardAiRoutinesExportInput
) {
  return formatAiPlaybookRoutineOverviewCsv({
    routines: input.routines,
    actions: collectDashboardRoutineActions(input.routines),
    progressSummaries: input.routineProgressSummaries,
    momentum: input.routineMomentum,
    generatedAt: input.generatedAt,
  });
}

export function buildDashboardAiRoutinesAiHref(
  input: DashboardAiRoutinesExportInput
) {
  const baseHref = buildAiPlaybookRoutineMaintenanceAiHref({
    routines: input.routines,
    actions: collectDashboardRoutineActions(input.routines),
    progressSummaries: input.routineProgressSummaries,
    momentum: input.routineMomentum,
    generatedAt: input.generatedAt,
  });
  const url = new URL(baseHref, "https://yurritime.local");
  const existingDraft = url.searchParams.get("draftText") ?? "";
  url.searchParams.set(
    "draftText",
    [
      "请优先从 Dashboard 日常使用角度维护 YurriTime AI 例程。",
      "要求：减少首页负担、保留真正高频入口、把低频动作放回智能行动中心，所有写入仍走 Inbox 审批。",
      "",
      existingDraft,
    ].join("\n")
  );
  return `${url.pathname}?${url.searchParams.toString()}`;
}
