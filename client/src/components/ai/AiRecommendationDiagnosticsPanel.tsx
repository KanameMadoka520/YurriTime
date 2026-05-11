import * as React from "react";
import {
  summarizeAiPlaybookRecommendationDiagnostics,
  type AiPlaybookRecommendationDiagnosticRow,
} from "@/lib/aiRecommendationDiagnostics";
import { getAiPlaybookRecommendationSignalTypeLabel } from "@/lib/aiRecommendationSignals";
import {
  formatAiRecommendationScoreBreakdownSource,
  formatAiRecommendationScoreBreakdownSummary,
  hasAiRecommendationScoreBreakdownSource,
} from "@/lib/aiRecommendationPresentation";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export type AiRecommendationDiagnosticsPanelProps = {
  rows: readonly AiPlaybookRecommendationDiagnosticRow[];
  testId?: string;
};

type AiRecommendationDiagnosticsStatusFilter =
  | "all"
  | AiPlaybookRecommendationDiagnosticRow["status"];

const STATUS_FILTER_OPTIONS: Array<{
  value: AiRecommendationDiagnosticsStatusFilter;
  label: string;
}> = [
  { value: "all", label: "全部状态" },
  { value: "visible", label: "展示中" },
  { value: "hidden", label: "已隐藏" },
  { value: "not_selected", label: "未入选" },
];

function normalizeFilterText(value: string | number | null | undefined) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase();
}

function hasSignalWeightDetails(
  item: AiPlaybookRecommendationDiagnosticRow["scoreBreakdown"][number]
) {
  return Boolean(
    item.signalType || item.weightLabel || typeof item.sourceScore === "number"
  );
}

function formatSignalWeightDetails(
  item: AiPlaybookRecommendationDiagnosticRow["scoreBreakdown"][number]
) {
  const signalType = item.signalType
    ? getAiPlaybookRecommendationSignalTypeLabel(item.signalType)
    : "未标注";
  const weightLabel = item.weightLabel ?? "权重未标注";
  const sourceScore =
    typeof item.sourceScore === "number" ? `，原始 +${item.sourceScore}` : "";
  return `${item.label}：${signalType} / ${weightLabel}${sourceScore}`;
}

function hasCandidateSourceDetails(
  item: AiPlaybookRecommendationDiagnosticRow["scoreBreakdown"][number]
) {
  return hasAiRecommendationScoreBreakdownSource(item);
}

function formatCandidateSourceDetails(
  item: AiPlaybookRecommendationDiagnosticRow["scoreBreakdown"][number]
) {
  return `${item.label}：${
    formatAiRecommendationScoreBreakdownSource(item) || "未标注"
  }`;
}

function getDiagnosticRowSearchText(
  row: AiPlaybookRecommendationDiagnosticRow
) {
  return normalizeFilterText(
    [
      row.actionId,
      row.label,
      row.href,
      row.reason,
      row.status,
      row.statusLabel,
      row.baseScore,
      row.feedbackPenalty,
      row.finalScore,
      row.rank,
      row.visibleRank,
      row.selectionNote,
      row.feedbackLabel,
      row.feedbackCount,
      row.dismissedUntil,
      ...row.scoreBreakdown.flatMap(item => [
        item.label,
        item.score,
        item.signalType,
        item.weightLabel,
        item.sourceScore,
        item.sourceId,
        item.sourceLabel,
      ]),
    ].join(" ")
  );
}

export function AiRecommendationDiagnosticsPanel({
  rows,
  testId = "ai-recommendation-diagnostics",
}: AiRecommendationDiagnosticsPanelProps) {
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] =
    React.useState<AiRecommendationDiagnosticsStatusFilter>("all");

  if (rows.length === 0) return null;

  const statusCounts = rows.reduce(
    (counts, row) => ({
      ...counts,
      [row.status]: counts[row.status] + 1,
    }),
    {
      visible: 0,
      hidden: 0,
      not_selected: 0,
    }
  );
  const diagnosticSummary = summarizeAiPlaybookRecommendationDiagnostics(rows);
  const normalizedQuery = normalizeFilterText(query);
  const filteredRows = rows.filter(row => {
    if (statusFilter !== "all" && row.status !== statusFilter) return false;
    if (!normalizedQuery) return true;
    return getDiagnosticRowSearchText(row).includes(normalizedQuery);
  });
  const statusSections = [
    { status: "visible" as const, label: "展示中" },
    { status: "hidden" as const, label: "已隐藏" },
    { status: "not_selected" as const, label: "未入选" },
  ]
    .map(section => ({
      ...section,
      rows: filteredRows.filter(row => row.status === section.status),
    }))
    .filter(section => section.rows.length > 0);

  return (
    <details
      className="rounded-xl border border-dashed border-border/70 bg-background/30 p-3 text-xs"
      data-testid={testId}
    >
      <summary className="cursor-pointer text-sm font-medium text-foreground">
        <span>推荐调试</span>
        <span
          className="ml-2 text-xs font-normal text-muted-foreground"
          data-testid={`${testId}-status-summary`}
        >
          展示中 {statusCounts.visible} / 已隐藏 {statusCounts.hidden} / 未入选{" "}
          {statusCounts.not_selected}
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        <div
          className="grid gap-2 rounded-lg border border-border/50 bg-background/30 p-2 md:grid-cols-4"
          data-testid={`${testId}-diagnostic-summary`}
        >
          <div className="md:col-span-4 text-[11px] text-muted-foreground">
            {diagnosticSummary.headline}
          </div>
          <div>
            <span className="font-medium text-foreground">
              {diagnosticSummary.averageVisibleScore.toFixed(0)}
            </span>
            <span className="ml-1 text-muted-foreground">展示均分</span>
          </div>
          <div>
            <span className="font-medium text-foreground">
              {diagnosticSummary.feedbackAdjustedCount}
            </span>
            <span className="ml-1 text-muted-foreground">反馈降权</span>
          </div>
          <div>
            <span className="font-medium text-foreground">
              {diagnosticSummary.dismissedCount}
            </span>
            <span className="ml-1 text-muted-foreground">临时隐藏</span>
          </div>
          <div>
            <span className="font-medium text-foreground">
              {diagnosticSummary.topVisibleLabel ?? "暂无"}
            </span>
            <span className="ml-1 text-muted-foreground">首位展示</span>
          </div>
        </div>
        <div className="grid gap-2 rounded-lg border border-border/50 bg-background/30 p-2 md:grid-cols-[minmax(0,1fr)_12rem]">
          <label className="grid gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              搜索
            </span>
            <Input
              aria-label="筛选推荐调试"
              className="h-8 text-xs"
              placeholder="按动作、原因、信号、分数或反馈筛选"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
          <label className="grid gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              状态
            </span>
            <select
              aria-label="推荐状态筛选"
              className="h-8 rounded-md border border-input bg-transparent px-2 text-xs text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              value={statusFilter}
              onChange={event =>
                setStatusFilter(
                  event.target.value as AiRecommendationDiagnosticsStatusFilter
                )
              }
            >
              {STATUS_FILTER_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="text-[11px] text-muted-foreground md:col-span-2"
            data-testid={`${testId}-filter-summary`}
          >
            当前显示 {filteredRows.length} / 共 {rows.length}
          </div>
        </div>
        {filteredRows.length === 0 ? (
          <p
            className="rounded-lg border border-dashed border-border/70 bg-background/30 p-3 text-muted-foreground"
            data-testid={`${testId}-empty-filter`}
          >
            没有匹配的推荐调试行。请调整关键词或状态筛选。
          </p>
        ) : null}
        {statusSections.map(section => (
          <details
            key={section.status}
            className="rounded-lg border border-border/50 bg-background/30 p-2"
            data-testid={`${testId}-section-${section.status}`}
            open
          >
            <summary className="cursor-pointer text-xs font-medium text-foreground">
              <span>{section.label}</span>
              <Badge className="ml-2" variant="secondary">
                {section.rows.length}
              </Badge>
            </summary>
            <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {section.rows.map(row => (
                <div
                  key={row.actionId}
                  className="rounded-lg border border-border/60 bg-background/50 p-3"
                  data-testid={`${testId}-${row.actionId}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">
                      {row.label}
                    </span>
                    <Badge
                      variant={
                        row.status === "visible" ? "outline" : "secondary"
                      }
                    >
                      {row.statusLabel}
                    </Badge>
                  </div>
                  <div className="mt-2 grid gap-1 text-muted-foreground">
                    <span>基础分：{row.baseScore}</span>
                    {row.selectionNote ? (
                      <span>入选解释：{row.selectionNote}</span>
                    ) : null}
                    <span>
                      分数组成：
                      {row.scoreBreakdown.length > 0
                        ? formatAiRecommendationScoreBreakdownSummary(
                            row.scoreBreakdown
                          )
                        : "无入选信号"}
                    </span>
                    {row.scoreBreakdown.some(hasSignalWeightDetails) ? (
                      <span>
                        信号权重：
                        {row.scoreBreakdown
                          .filter(hasSignalWeightDetails)
                          .map(formatSignalWeightDetails)
                          .join("；")}
                      </span>
                    ) : null}
                    {row.scoreBreakdown.some(hasCandidateSourceDetails) ? (
                      <span>
                        候选来源：
                        {row.scoreBreakdown
                          .filter(hasCandidateSourceDetails)
                          .map(formatCandidateSourceDetails)
                          .join("；")}
                      </span>
                    ) : null}
                    <span>反馈降权：-{row.feedbackPenalty}</span>
                    <span>最终分：{row.finalScore}</span>
                    {row.feedbackLabel ? (
                      <span>
                        反馈：{row.feedbackLabel}
                        {row.feedbackCount ? ` x${row.feedbackCount}` : ""}
                      </span>
                    ) : null}
                    {row.dismissedUntil ? (
                      <span>隐藏到：{row.dismissedUntil}</span>
                    ) : null}
                  </div>
                  <p className="mt-2 line-clamp-2 text-muted-foreground">
                    {row.reason}
                  </p>
                  {row.details.length > 0 ? (
                    <div className="mt-2 grid gap-1 text-muted-foreground">
                      {row.details.slice(0, 4).map(detail => (
                        <p key={detail}>{detail}</p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}
