import type { AiRunRecord } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import { formatFeatureLabel, formatRunStatus } from "./aiDisplay";

type AiRunLogInsightsInput = {
  runs: readonly AiRunRecord[];
  scopeLabel?: string | null;
  generatedAt?: Date | string | null;
  now?: Date | string | null;
  staleMs?: number | null;
};

type BreakdownRow = {
  key: string;
  label: string;
  count: number;
};

type AiRunLogInsights = {
  totalCount: number;
  previewReadyCount: number;
  failedCount: number;
  appliedCount: number;
  completedCount: number;
  testedCount: number;
  undoneCount: number;
  stalePreviewCount: number;
  successRate: number;
  newestUpdatedAt: string | null;
  oldestUpdatedAt: string | null;
  topFeatures: BreakdownRow[];
  topProviders: BreakdownRow[];
  topFailureRuns: AiRunRecord[];
  topWarningRuns: AiRunRecord[];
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

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function buildBreakdown<T extends string>(
  runs: readonly AiRunRecord[],
  keySelector: (run: AiRunRecord) => T,
  labelSelector: (key: T) => string
) {
  const map = new Map<T, BreakdownRow>();
  for (const run of runs) {
    const key = keySelector(run);
    const current = map.get(key) ?? {
      key,
      label: labelSelector(key),
      count: 0,
    };
    current.count += 1;
    map.set(key, current);
  }

  return Array.from(map.values()).sort(
    (left, right) =>
      right.count - left.count || left.label.localeCompare(right.label)
  );
}

function summarizeRunLine(run: AiRunRecord, index: number) {
  const issueText = run.error || run.warnings[0] || "";
  return `${index + 1}. ${run.id} / ${formatFeatureLabel(run.feature)} / ${formatRunStatus(
    run.status
  )} / ${run.provider.providerLabel} ${run.provider.model}${
    issueText ? ` / ${issueText.slice(0, 120)}` : ""
  }`;
}

function formatInsights(input: AiRunLogInsightsInput) {
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const insights = buildAiRunLogInsights(input.runs, input);
  const lines = [
    "# YurriTime AI 运行洞察",
    "",
    `- 范围：${input.scopeLabel?.trim() || "当前运行"}`,
    `- 生成时间：${generatedAt}`,
    `- 总运行数：${insights.totalCount}`,
    `- 待确认：${insights.previewReadyCount}`,
    `- 失败：${insights.failedCount}`,
    `- 已写入：${insights.appliedCount}`,
    `- 已完成：${insights.completedCount}`,
    `- 连接测试：${insights.testedCount}`,
    `- 已撤销：${insights.undoneCount}`,
    `- 成功率：${Math.round(insights.successRate * 100)}%`,
    `- 待确认积压：${insights.stalePreviewCount}`,
    `- 最新更新时间：${insights.newestUpdatedAt ?? "无"}`,
    `- 最早更新时间：${insights.oldestUpdatedAt ?? "无"}`,
    "",
  ];

  const topFeatureLines = insights.topFeatures
    .slice(0, 5)
    .map(row => `- ${row.label} ${row.count}`);
  const topProviderLines = insights.topProviders
    .slice(0, 5)
    .map(row => `- ${row.label} ${row.count}`);
  const failureLines = insights.topFailureRuns
    .slice(0, 8)
    .map((run, index) => `- ${summarizeRunLine(run, index)}`);
  const warningLines = insights.topWarningRuns
    .slice(0, 8)
    .map((run, index) => `- ${summarizeRunLine(run, index)}`);

  lines.push(
    "## 功能分布",
    ...(topFeatureLines.length > 0 ? topFeatureLines : ["- 无"]),
    "",
    "## Provider 分布",
    ...(topProviderLines.length > 0 ? topProviderLines : ["- 无"]),
    "",
    "## 失败/警告优先项",
    ...(failureLines.length > 0 ? failureLines : ["- 无失败运行"]),
    ...(warningLines.length > 0 ? ["", "## 有警告的运行", ...warningLines] : [])
  );

  return lines.join("\n");
}

export function buildAiRunLogInsights(
  input: readonly AiRunRecord[],
  options: Pick<AiRunLogInsightsInput, "now" | "staleMs"> = {}
) {
  const totalCount = input.length;
  const previewRuns = input.filter(run => run.status === "preview_ready");
  const now = toTime(options.now ?? new Date());
  const staleMs = options.staleMs ?? 24 * 60 * 60 * 1000;
  const stalePreviewCount = previewRuns.filter(
    run => now - toTime(run.updatedAt) >= staleMs
  ).length;
  const featureBreakdown = buildBreakdown(
    input,
    run => run.feature,
    feature => formatFeatureLabel(feature)
  );
  const providerBreakdown = buildBreakdown(
    input,
    run => `${run.provider.providerLabel}::${run.provider.model}`,
    key => {
      const [label, model] = key.split("::");
      return `${label} / ${model}`;
    }
  );

  const statusCounts = new Map<string, number>();
  for (const run of input) {
    statusCounts.set(run.status, (statusCounts.get(run.status) ?? 0) + 1);
  }

  const successCount =
    (statusCounts.get("completed") ?? 0) + (statusCounts.get("applied") ?? 0);
  const failureRuns = [...input]
    .filter(
      run => run.status === "failed" || run.error || run.warnings.length > 0
    )
    .sort((left, right) => toTime(right.updatedAt) - toTime(left.updatedAt));
  const warningRuns = [...input]
    .filter(run => run.warnings.length > 0)
    .sort((left, right) => toTime(right.updatedAt) - toTime(left.updatedAt));

  const timestamps = input.map(run => toTime(run.updatedAt)).filter(Boolean);
  const newestUpdatedAt =
    timestamps.length > 0
      ? new Date(Math.max(...timestamps)).toISOString()
      : null;
  const oldestUpdatedAt =
    timestamps.length > 0
      ? new Date(Math.min(...timestamps)).toISOString()
      : null;

  return {
    totalCount,
    previewReadyCount: previewRuns.length,
    failedCount: statusCounts.get("failed") ?? 0,
    appliedCount: statusCounts.get("applied") ?? 0,
    completedCount: statusCounts.get("completed") ?? 0,
    testedCount: statusCounts.get("tested") ?? 0,
    undoneCount: statusCounts.get("undone") ?? 0,
    stalePreviewCount,
    successRate: totalCount > 0 ? successCount / totalCount : 0,
    newestUpdatedAt,
    oldestUpdatedAt,
    topFeatures: featureBreakdown,
    topProviders: providerBreakdown,
    topFailureRuns: failureRuns,
    topWarningRuns: warningRuns,
  } satisfies AiRunLogInsights;
}

export function formatAiRunLogInsightsMarkdown(input: AiRunLogInsightsInput) {
  return formatInsights(input);
}

export function formatAiRunLogInsightsCsv(input: AiRunLogInsightsInput) {
  const insights = buildAiRunLogInsights(input.runs, input);
  return [
    csvLine(["metric", "value"]),
    csvLine(["scope", input.scopeLabel?.trim() || "当前运行"]),
    csvLine(["generatedAt", formatGeneratedAt(input.generatedAt)]),
    csvLine(["totalCount", insights.totalCount]),
    csvLine(["previewReadyCount", insights.previewReadyCount]),
    csvLine(["failedCount", insights.failedCount]),
    csvLine(["appliedCount", insights.appliedCount]),
    csvLine(["completedCount", insights.completedCount]),
    csvLine(["testedCount", insights.testedCount]),
    csvLine(["undoneCount", insights.undoneCount]),
    csvLine(["stalePreviewCount", insights.stalePreviewCount]),
    csvLine(["successRate", insights.successRate]),
    csvLine(["newestUpdatedAt", insights.newestUpdatedAt ?? ""]),
    csvLine(["oldestUpdatedAt", insights.oldestUpdatedAt ?? ""]),
  ].join("\n");
}

export function buildAiRunLogInsightsReviewHref(input: AiRunLogInsightsInput) {
  const insights = buildAiRunLogInsights(input.runs, input);
  const draftText = [
    "请复盘 YurriTime AI 运行洞察，找出最需要优先处理的失败模式、长期积压和可复用成功路径。",
    `范围：${input.scopeLabel?.trim() || "当前运行"}`,
    `总运行数：${insights.totalCount}`,
    `待确认：${insights.previewReadyCount}`,
    `失败：${insights.failedCount}`,
    `已写入：${insights.appliedCount}`,
    `待确认积压：${insights.stalePreviewCount}`,
    "功能分布：",
    insights.topFeatures.length > 0
      ? insights.topFeatures
          .slice(0, 8)
          .map(row => `- ${row.label} ${row.count}`)
          .join("\n")
      : "- 无",
    "Provider 分布：",
    insights.topProviders.length > 0
      ? insights.topProviders
          .slice(0, 8)
          .map(row => `- ${row.label} ${row.count}`)
          .join("\n")
      : "- 无",
    "重点运行：",
    insights.topFailureRuns.length > 0
      ? insights.topFailureRuns.slice(0, 10).map(summarizeRunLine).join("\n")
      : "当前没有失败运行。",
    "请输出：1）最优先修复的失败模式；2）哪些 provider 或 feature 更不稳定；3）哪些草稿需要先审批；4）哪些运行应该沉淀为配方或记忆。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}
