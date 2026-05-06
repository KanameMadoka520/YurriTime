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

export type AiRunIssueCluster = {
  key: string;
  label: string;
  searchText: string;
  primaryAction: "open-preview" | "open-run" | "apply-search";
  primaryActionLabel: string;
  primaryRunId: string | null;
  count: number;
  failedCount: number;
  warningCount: number;
  latestUpdatedAt: string | null;
  sampleRunIds: string[];
  features: string[];
  providers: string[];
};

export type AiRunLogInsights = {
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
  issueClusters: AiRunIssueCluster[];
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

function normalizeIssueCluster(issueText: string) {
  const normalized = issueText.trim().replace(/\s+/g, " ");
  const lower = normalized.toLowerCase();

  if (/json|parse|解析/.test(lower)) {
    return {
      key: "json-parse",
      label: "JSON 解析失败",
      searchText: "json|parse|解析",
    };
  }
  if (/timeout|timed out|超时|etimedout/.test(lower)) {
    return {
      key: "provider-timeout",
      label: "供应商超时",
      searchText: "timeout|超时",
    };
  }
  if (/rate limit|quota|429|限流|配额/.test(lower)) {
    return {
      key: "rate-limit",
      label: "限流/配额",
      searchText: "rate|quota|429|限流|配额",
    };
  }
  if (/approval|审批|确认|写入范围|请确认/.test(lower)) {
    return {
      key: "approval-warning",
      label: "审批警告",
      searchText: "approval|审批|确认",
    };
  }
  if (/empty|空响应|返回为空|no content/.test(lower)) {
    return {
      key: "empty-response",
      label: "空响应",
      searchText: "empty|空|返回为空",
    };
  }
  if (/network|fetch|连接|connect|econn|dns/.test(lower)) {
    return {
      key: "network-error",
      label: "网络连接失败",
      searchText: "network|connect|连接",
    };
  }

  const label =
    normalized.length > 80 ? `${normalized.slice(0, 80)}...` : normalized;
  return {
    key: `custom:${label.toLowerCase()}`,
    label,
    searchText: label,
  };
}

function buildIssueClusters(runs: readonly AiRunRecord[]) {
  const clusters = new Map<string, AiRunIssueCluster>();
  const issueRuns = [...runs]
    .filter(
      run => run.status === "failed" || run.error || run.warnings.length > 0
    )
    .sort((left, right) => toTime(right.updatedAt) - toTime(left.updatedAt));

  for (const run of issueRuns) {
    const issueText =
      run.error?.trim() ||
      run.warnings.find(warning => warning.trim().length > 0)?.trim() ||
      (run.status === "failed" ? "运行失败" : "");
    if (!issueText) continue;

    const normalized = normalizeIssueCluster(issueText);
    const providerLabel = `${run.provider.providerLabel} / ${run.provider.model}`;
    const featureLabel = formatFeatureLabel(run.feature);
    const current = clusters.get(normalized.key) ?? {
      key: normalized.key,
      label: normalized.label,
      searchText: normalized.searchText,
      primaryAction:
        normalized.key === "approval-warning" ? "apply-search" : "open-run",
      primaryActionLabel:
        normalized.key === "approval-warning" ? "筛选" : "打开运行",
      primaryRunId: null,
      count: 0,
      failedCount: 0,
      warningCount: 0,
      latestUpdatedAt: null,
      sampleRunIds: [],
      features: [],
      providers: [],
    };

    current.count += 1;
    if (run.status === "failed" || run.error) current.failedCount += 1;
    if (run.warnings.length > 0) current.warningCount += 1;
    if (
      !current.latestUpdatedAt ||
      toTime(run.updatedAt) > toTime(current.latestUpdatedAt)
    ) {
      current.latestUpdatedAt = run.updatedAt;
    }
    if (current.sampleRunIds.length < 3) {
      current.sampleRunIds.push(run.id);
    }
    if (
      normalized.key === "approval-warning" &&
      run.status === "preview_ready" &&
      !current.primaryRunId
    ) {
      current.primaryAction = "open-preview";
      current.primaryActionLabel = "打开预览";
      current.primaryRunId = run.id;
    } else if (!current.primaryRunId) {
      current.primaryAction = "open-run";
      current.primaryActionLabel = "打开运行";
      current.primaryRunId = run.id;
    }
    if (!current.features.includes(featureLabel)) {
      current.features.push(featureLabel);
    }
    if (!current.providers.includes(providerLabel)) {
      current.providers.push(providerLabel);
    }

    clusters.set(normalized.key, current);
  }

  return Array.from(clusters.values()).sort(
    (left, right) =>
      right.count - left.count ||
      right.failedCount - left.failedCount ||
      toTime(right.latestUpdatedAt) - toTime(left.latestUpdatedAt) ||
      left.label.localeCompare(right.label)
  );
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
  const issueClusterLines = insights.issueClusters.slice(0, 8).map(cluster => {
    const providers = cluster.providers.slice(0, 3).join(", ") || "无";
    const features = cluster.features.slice(0, 3).join(", ") || "无";
    const samples = cluster.sampleRunIds.join(", ") || "无";
    return `- ${cluster.label} ${cluster.count} 次（失败 ${cluster.failedCount} / 警告 ${cluster.warningCount}），样例 ${samples}，Provider ${providers}，功能 ${features}`;
  });

  lines.push(
    "## 功能分布",
    ...(topFeatureLines.length > 0 ? topFeatureLines : ["- 无"]),
    "",
    "## Provider 分布",
    ...(topProviderLines.length > 0 ? topProviderLines : ["- 无"]),
    "",
    "## 问题簇",
    ...(issueClusterLines.length > 0 ? issueClusterLines : ["- 无问题簇"]),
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
  const issueClusters = buildIssueClusters(input);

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
    issueClusters,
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
    csvLine(["issueClusterCount", insights.issueClusters.length]),
    ...insights.issueClusters
      .slice(0, 8)
      .map((cluster, index) =>
        csvLine([
          `issueCluster.${index + 1}`,
          `${cluster.label} | count=${cluster.count} | failed=${cluster.failedCount} | warning=${cluster.warningCount} | samples=${cluster.sampleRunIds.join(" ")}`,
        ])
      ),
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
    "问题簇：",
    insights.issueClusters.length > 0
      ? insights.issueClusters
          .slice(0, 8)
          .map(
            cluster =>
              `- ${cluster.label} ${cluster.count} 次，失败 ${cluster.failedCount}，警告 ${cluster.warningCount}，样例 ${cluster.sampleRunIds.join(", ")}`
          )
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
