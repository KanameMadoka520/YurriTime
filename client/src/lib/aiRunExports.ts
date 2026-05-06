import type { AiRunRecord } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  describeOperation,
  formatFeatureLabel,
  formatOperationKindLabel,
  formatRunStatus,
} from "./aiDisplay";
import { evaluateAiApprovalRisk } from "./aiApprovalRisk";
import { parseAiRunSourceFile } from "./aiRunSources";

type AiRunExportInput = {
  runs: readonly AiRunRecord[];
  scopeLabel?: string | null;
  generatedAt?: Date | string | null;
  sourceFileNamesByRunId?: ReadonlyMap<string, string> | Record<string, string>;
};

type AiApprovalQueueExportInput = AiRunExportInput & {
  selectedRunIds?: readonly string[];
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

function truncateText(value: string | null | undefined, maxLength = 180) {
  const text = (value ?? "").trim().replace(/\s+/g, " ");
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1)}…`;
}

function summarizeOperations(run: AiRunRecord) {
  return run.operations
    .map(
      operation =>
        `${formatOperationKindLabel(operation.kind)}:${describeOperation(operation)}`
    )
    .join("；");
}

function getSourceFileName(
  input: AiRunExportInput,
  run: AiRunRecord
): string | null {
  const names = input.sourceFileNamesByRunId;
  if (!names) return null;
  if (typeof (names as ReadonlyMap<string, string>).get === "function") {
    return (names as ReadonlyMap<string, string>).get(run.id) ?? null;
  }
  return (names as Record<string, string>)[run.id] ?? null;
}

function formatSourceFileExportLabel(input: AiRunExportInput, run: AiRunRecord) {
  const sourceFile = parseAiRunSourceFile(run);
  if (!sourceFile) return "";
  const filename = getSourceFileName(input, run);
  return `文件 #${sourceFile.fileId}${filename ? ` ${filename}` : ""}`;
}

function compactRunLine(input: AiRunExportInput, run: AiRunRecord, index: number) {
  const sourceLabel = formatSourceFileExportLabel(input, run);
  return `${index + 1}. ${run.id} / ${formatFeatureLabel(run.feature)} / ${formatRunStatus(
    run.status
  )} / ${sourceLabel ? `${sourceLabel} / ` : ""}${run.provider.providerLabel} ${run.provider.model} / ${truncateText(
    run.summary || run.inputText || run.error,
    120
  )}`;
}

function getSelectedApprovalRuns(input: AiApprovalQueueExportInput) {
  const selectedSet =
    input.selectedRunIds != null ? new Set(input.selectedRunIds) : null;
  const pendingRuns = input.runs.filter(run => run.status === "preview_ready");
  return selectedSet
    ? pendingRuns.filter(run => selectedSet.has(run.id))
    : pendingRuns;
}

export function formatAiRunLogMarkdown(input: AiRunExportInput) {
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const scopeLabel = input.scopeLabel?.trim() || "当前筛选";
  const statusCounts = new Map<string, number>();
  const featureCounts = new Map<string, number>();
  for (const run of input.runs) {
    statusCounts.set(run.status, (statusCounts.get(run.status) ?? 0) + 1);
    featureCounts.set(run.feature, (featureCounts.get(run.feature) ?? 0) + 1);
  }

  const lines = [
    "# YurriTime AI 运行日志",
    "",
    `- 范围：${scopeLabel}`,
    `- 运行数：${input.runs.length}`,
    `- 状态：${
      Array.from(statusCounts.entries())
        .map(([status, count]) => `${formatRunStatus(status)} ${count}`)
        .join("、") || "无"
    }`,
    `- 功能：${
      Array.from(featureCounts.entries())
        .map(([feature, count]) => `${formatFeatureLabel(feature)} ${count}`)
        .join("、") || "无"
    }`,
    `- 生成时间：${generatedAt}`,
    "",
  ];

  if (input.runs.length === 0) {
    lines.push("当前没有匹配的 AI 运行记录。");
    return lines.join("\n");
  }

  for (const run of input.runs) {
    lines.push(`## ${formatFeatureLabel(run.feature)} · ${run.id}`);
    lines.push(`- 状态：${formatRunStatus(run.status)}`);
    lines.push(
      `- Provider：${run.provider.providerLabel} / ${run.provider.model}`
    );
    lines.push(`- 创建：${run.createdAt}`);
    lines.push(`- 更新：${run.updatedAt}`);
    const sourceFile = parseAiRunSourceFile(run);
    if (sourceFile) {
      const sourceFileName = getSourceFileName(input, run);
      lines.push(
        `- 来源文件：#${sourceFile.fileId}${sourceFileName ? ` · ${sourceFileName}` : ""}${sourceFile.prompt ? ` · ${truncateText(sourceFile.prompt, 240)}` : ""}`
      );
    }
    if (run.summary) lines.push(`- 摘要：${truncateText(run.summary, 500)}`);
    if (run.inputText)
      lines.push(`- 输入：${truncateText(run.inputText, 500)}`);
    if (run.responseText) {
      lines.push(`- 输出：${truncateText(run.responseText, 500)}`);
    }
    if (run.error) lines.push(`- 错误：${truncateText(run.error, 500)}`);
    if (run.warnings.length > 0) {
      lines.push(`- 警告：${run.warnings.join("；")}`);
    }
    if (run.followUpQuestions.length > 0) {
      lines.push(`- 追问：${run.followUpQuestions.join("；")}`);
    }
    lines.push(`- 操作数：${run.operations.length}`);
    if (run.operations.length > 0) {
      lines.push(`- 操作：${summarizeOperations(run)}`);
    }
    lines.push(`- 已应用：${run.appliedOperations.length}`);
    lines.push(`- 步骤轨迹：${run.artifacts.length}`);
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

export function formatAiRunLogCsv(input: AiRunExportInput) {
  return [
    csvLine([
      "id",
      "feature",
      "featureLabel",
      "status",
      "statusLabel",
      "provider",
      "model",
      "createdAt",
      "updatedAt",
      "operations",
      "appliedOperations",
      "artifacts",
      "warnings",
      "followUpQuestions",
      "summary",
      "error",
      "sourceFileId",
      "sourceFileName",
      "sourceFilePrompt",
    ]),
    ...input.runs.map(run => {
      const sourceFile = parseAiRunSourceFile(run);
      return csvLine([
        run.id,
        run.feature,
        formatFeatureLabel(run.feature),
        run.status,
        formatRunStatus(run.status),
        run.provider.providerLabel,
        run.provider.model,
        run.createdAt,
        run.updatedAt,
        run.operations.length,
        run.appliedOperations.length,
        run.artifacts.length,
        run.warnings.length,
        run.followUpQuestions.length,
        truncateText(run.summary, 240),
        truncateText(run.error, 240),
        sourceFile?.fileId ?? "",
        getSourceFileName(input, run) ?? "",
        truncateText(sourceFile?.prompt, 240),
      ]);
    }),
  ].join("\n");
}

export function buildAiRunLogReviewHref(input: AiRunExportInput) {
  const draftText = [
    "请复盘 YurriTime 当前 AI 运行日志，目标是找出成功路径、失败原因、可复用配方和需要人工审批的风险。",
    `范围：${input.scopeLabel?.trim() || "当前筛选"}`,
    `运行数：${input.runs.length}`,
    "运行摘要：",
    input.runs.length > 0
      ? input.runs
          .slice(0, 20)
          .map((run, index) => compactRunLine(input, run, index))
          .join("\n")
      : "当前没有匹配的运行记录。",
    "请输出：1）最值得复用的运行；2）失败/警告聚类；3）哪些运行应保存成记忆或配方；4）哪些写入需要继续保持人工审批。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}

export function buildSingleAiRunReviewHref(run: AiRunRecord) {
  const draftText = [
    "请复盘这一条 YurriTime AI 运行记录，判断它是否值得复用、保存配方、保存记忆或沉淀为结构化记录。",
    compactRunLine({ runs: [run] }, run, 0),
    run.inputText ? `输入：${truncateText(run.inputText, 800)}` : null,
    run.summary ? `摘要：${truncateText(run.summary, 800)}` : null,
    run.responseText ? `输出：${truncateText(run.responseText, 800)}` : null,
    run.error ? `错误：${truncateText(run.error, 800)}` : null,
    run.operations.length > 0 ? `操作：${summarizeOperations(run)}` : null,
    "请输出：1）这次运行是否成功；2）下次重跑要改什么输入；3）是否应该保存为配方/记忆/结构化记录；4）是否有审批风险。",
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}

export function formatAiApprovalQueueMarkdown(
  input: AiApprovalQueueExportInput
) {
  const selectedRuns = getSelectedApprovalRuns(input);
  const generatedAt = formatGeneratedAt(input.generatedAt);
  const lines = [
    "# YurriTime AI 待审批队列",
    "",
    `- 范围：${input.scopeLabel?.trim() || "待审批草稿"}`,
    `- 待审批总数：${input.runs.filter(run => run.status === "preview_ready").length}`,
    `- 当前导出：${selectedRuns.length}`,
    `- 选中：${input.selectedRunIds?.length ?? 0}`,
    `- 生成时间：${generatedAt}`,
    "",
  ];

  if (selectedRuns.length === 0) {
    lines.push("当前没有可导出的待审批草稿。");
    return lines.join("\n");
  }

  for (const run of selectedRuns) {
    const risk = evaluateAiApprovalRisk(run);
    lines.push(`## ${formatFeatureLabel(run.feature)} · ${run.id}`);
    lines.push(
      `- Provider：${run.provider.providerLabel} / ${run.provider.model}`
    );
    lines.push(`- 更新：${run.updatedAt}`);
    lines.push(`- 风险：${risk.label}（${risk.score}）`);
    if (risk.reasons.length > 0) {
      lines.push(
        `- 风险原因：${risk.reasons.map(reason => reason.label).join("；")}`
      );
    }
    lines.push(`- 操作数：${run.operations.length}`);
    if (run.summary) lines.push(`- 摘要：${truncateText(run.summary, 500)}`);
    if (run.operations.length > 0)
      lines.push(`- 操作：${summarizeOperations(run)}`);
    if (run.warnings.length > 0)
      lines.push(`- 警告：${run.warnings.join("；")}`);
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

export function formatAiApprovalQueueCsv(input: AiApprovalQueueExportInput) {
  const selectedRuns = getSelectedApprovalRuns(input);
  return [
    csvLine([
      "id",
      "feature",
      "featureLabel",
      "provider",
      "model",
      "updatedAt",
      "riskLevel",
      "riskLabel",
      "riskScore",
      "riskReasons",
      "operations",
      "warnings",
      "summary",
    ]),
    ...selectedRuns.map(run => {
      const risk = evaluateAiApprovalRisk(run);
      return csvLine([
        run.id,
        run.feature,
        formatFeatureLabel(run.feature),
        run.provider.providerLabel,
        run.provider.model,
        run.updatedAt,
        risk.level,
        risk.label,
        risk.score,
        risk.reasons.map(reason => reason.label).join("；"),
        run.operations.length,
        run.warnings.length,
        truncateText(run.summary, 240),
      ]);
    }),
  ].join("\n");
}

export function buildAiApprovalQueueReviewHref(
  input: AiApprovalQueueExportInput
) {
  const selectedRuns = getSelectedApprovalRuns(input);
  const draftText = [
    "请把 YurriTime 当前 AI 待审批草稿整理成审批清单。",
    `范围：${input.scopeLabel?.trim() || "待审批草稿"}`,
    `待审批总数：${input.runs.filter(run => run.status === "preview_ready").length}`,
    `当前导出：${selectedRuns.length}`,
    "待审批草稿：",
    selectedRuns.length > 0
      ? selectedRuns
          .slice(0, 20)
          .map((run, index) => {
            const risk = evaluateAiApprovalRisk(run);
            return `${compactRunLine(input, run, index)} / ${risk.label} ${risk.score} / ${risk.reasons
              .slice(0, 3)
              .map(reason => reason.label)
              .join("；")}`;
          })
          .join("\n")
      : "当前没有可审查的待审批草稿。",
    "请输出：1）建议先审批哪几条；2）每条审批前要确认什么；3）哪些应该保存为记录或配方；4）哪些需要暂缓，不要直接写入数据。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}
