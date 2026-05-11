import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  summarizeAiPlaybookRecommendationDiagnostics,
  type AiPlaybookRecommendationDiagnosticRow,
} from "./aiRecommendationDiagnostics";
import {
  formatAiRecommendationScoreBreakdownSummary,
  formatAiRecommendationSourceSummary,
  listAiRecommendationSourceEntries,
} from "./aiRecommendationPresentation";

type AiPlaybookRecommendationDiagnosticsExportInput = {
  rows: readonly AiPlaybookRecommendationDiagnosticRow[];
  scopeLabel?: string | null;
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

function formatRecommendationDiagnosticSourceLabelsCsv(
  row: AiPlaybookRecommendationDiagnosticRow
) {
  return listAiRecommendationSourceEntries(row.scoreBreakdown)
    .map(entry => entry.label || entry.id)
    .filter(Boolean)
    .join("|");
}

function formatRecommendationDiagnosticSourceIdsCsv(
  row: AiPlaybookRecommendationDiagnosticRow
) {
  return listAiRecommendationSourceEntries(row.scoreBreakdown)
    .map(entry => entry.id)
    .filter(Boolean)
    .join("|");
}

function formatRecommendationDiagnosticScoreBreakdown(
  row: AiPlaybookRecommendationDiagnosticRow
) {
  if (row.scoreBreakdown.length === 0) return "无入选信号";

  return formatAiRecommendationScoreBreakdownSummary(row.scoreBreakdown, {
    includeSourceLabel: true,
    includeSourceIds: true,
    includeWeightLabel: true,
    includeSourceScore: true,
  });
}

function formatRecommendationDiagnosticDraftLine(
  row: AiPlaybookRecommendationDiagnosticRow,
  index: number
) {
  const sourceSummary = formatAiRecommendationSourceSummary(row.scoreBreakdown);
  const scoreBreakdown =
    row.scoreBreakdown.length > 0
      ? formatAiRecommendationScoreBreakdownSummary(row.scoreBreakdown, {
          includeSourceLabel: true,
          includeWeightLabel: true,
          includeSourceScore: true,
        })
      : "无入选信号";

  return [
    `${index + 1}. [${row.statusLabel}] ${row.label} - 最终分 ${row.finalScore} / 基础分 ${
      row.baseScore
    } - ${row.reason}`,
    `   分数组成：${scoreBreakdown}`,
    sourceSummary ? `   来源：${sourceSummary}` : "",
    row.selectionNote ? `   入选解释：${row.selectionNote}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatAiPlaybookRecommendationDiagnosticsMarkdown(
  input: AiPlaybookRecommendationDiagnosticsExportInput
) {
  const summary = summarizeAiPlaybookRecommendationDiagnostics(input.rows);
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const scopeLabel = input.scopeLabel?.trim() || "当前推荐调试范围";
  const lines = [
    "# YurriTime AI 推荐诊断",
    "",
    `- 范围：${scopeLabel}`,
    `- 总数：${summary.totalCount}`,
    `- 展示中：${summary.visibleCount}`,
    `- 已隐藏：${summary.hiddenCount}`,
    `- 未入选：${summary.notSelectedCount}`,
    `- 反馈降权：${summary.feedbackAdjustedCount}`,
    `- 临时隐藏：${summary.dismissedCount}`,
    `- 首位展示：${summary.topVisibleLabel ?? "暂无"}`,
    `- 生成时间：${generatedAt}`,
    "",
    summary.headline,
    "",
  ];

  if (input.rows.length === 0) {
    lines.push("当前没有推荐诊断数据。");
    return lines.join("\n");
  }

  for (const row of input.rows) {
    const sourceSummary = formatAiRecommendationSourceSummary(
      row.scoreBreakdown,
      {
        includeIds: true,
      }
    );

    lines.push(`## ${row.label}`);
    lines.push(`- 动作 ID：${row.actionId}`);
    lines.push(`- 状态：${row.statusLabel}`);
    lines.push(`- 基础分：${row.baseScore}`);
    lines.push(`- 反馈降权：-${row.feedbackPenalty}`);
    lines.push(`- 最终分：${row.finalScore}`);
    lines.push(`- 推荐理由：${row.reason}`);
    if (row.selectionNote) {
      lines.push(`- 入选解释：${row.selectionNote}`);
    }
    lines.push(`- 分数组成：${formatRecommendationDiagnosticScoreBreakdown(row)}`);
    if (sourceSummary) {
      lines.push(`- 来源：${sourceSummary}`);
    }
    if (row.feedbackLabel) {
      lines.push(
        `- 反馈：${row.feedbackLabel}${
          row.feedbackCount ? ` x${row.feedbackCount}` : ""
        }`
      );
    }
    if (row.dismissedUntil) {
      lines.push(`- 隐藏到：${row.dismissedUntil}`);
    }
    if (row.details.length > 0) {
      lines.push(`- 细节：${row.details.join("；")}`);
    }
    lines.push(`- 路由：${row.href}`);
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

export function formatAiPlaybookRecommendationDiagnosticsCsv(
  input: AiPlaybookRecommendationDiagnosticsExportInput
) {
  return [
    csvLine([
      "action_id",
      "label",
      "status",
      "status_label",
      "rank",
      "visible_rank",
      "base_score",
      "feedback_penalty",
      "final_score",
      "reason",
      "selection_note",
      "feedback_label",
      "feedback_count",
      "dismissed_until",
      "source_labels",
      "source_ids",
      "score_breakdown",
      "details",
      "href",
    ]),
    ...input.rows.map(row =>
      csvLine([
        row.actionId,
        row.label,
        row.status,
        row.statusLabel,
        row.rank ?? "",
        row.visibleRank ?? "",
        row.baseScore,
        row.feedbackPenalty,
        row.finalScore,
        row.reason,
        row.selectionNote ?? "",
        row.feedbackLabel ?? "",
        row.feedbackCount ?? "",
        row.dismissedUntil ?? "",
        formatRecommendationDiagnosticSourceLabelsCsv(row),
        formatRecommendationDiagnosticSourceIdsCsv(row),
        formatRecommendationDiagnosticScoreBreakdown(row),
        row.details.join(" | "),
        row.href,
      ])
    ),
  ].join("\n");
}

export function buildAiPlaybookRecommendationDiagnosticsAiHref(
  input: AiPlaybookRecommendationDiagnosticsExportInput
) {
  const summary = summarizeAiPlaybookRecommendationDiagnostics(input.rows);
  const scopeLabel = input.scopeLabel?.trim() || "当前推荐调试范围";
  const diagnosticLines =
    input.rows.length > 0
      ? input.rows
          .slice(0, 12)
          .map((row, index) =>
            formatRecommendationDiagnosticDraftLine(row, index)
          )
          .join("\n")
      : "当前没有推荐诊断数据。";

  const draftText = [
    "请审查 YurriTime 智能行动中心当前的 AI 推荐诊断，目标是减少噪声推荐并保留真正高价值入口。",
    `范围：${scopeLabel}`,
    `统计：展示中 ${summary.visibleCount}；已隐藏 ${summary.hiddenCount}；未入选 ${summary.notSelectedCount}；反馈降权 ${summary.feedbackAdjustedCount}；临时隐藏 ${summary.dismissedCount}。`,
    `当前判断：${summary.headline}`,
    "诊断明细：",
    diagnosticLines,
    "请输出：1）哪些推荐应继续展示；2）哪些推荐该降权、隐藏或合并；3）哪些权重或来源信号失真；4）哪些动作更适合改成例程或常用入口；5）保持审批优先，不要直接修改数据。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}
