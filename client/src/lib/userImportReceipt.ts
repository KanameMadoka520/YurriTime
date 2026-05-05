import { formatBytes } from "./formatBytes";
import type {
  UserImportMode,
  UserImportPreview,
  UserImportPreviewCounts,
} from "./userImportPreview";

export type UserImportReceiptBackup = {
  filename: string;
  createdAt: string;
  size: number;
};

export type UserImportReceiptImportedCounts = Omit<
  UserImportPreviewCounts,
  "totalStructuredRecords"
>;

export type UserImportReceiptPreview = Pick<
  UserImportPreview,
  | "valid"
  | "riskLevel"
  | "summary"
  | "decisionHint"
  | "modeWarning"
  | "counts"
  | "attachments"
  | "attachmentCoveragePercent"
  | "issues"
  | "warnings"
>;

export type UserImportReceipt = {
  filename: string | null;
  mode: UserImportMode;
  importedAt: string;
  preImportBackup: UserImportReceiptBackup;
  imported: UserImportReceiptImportedCounts;
  warnings: string[];
  preview: UserImportReceiptPreview;
};

function normalizeReportValue(value: unknown) {
  if (value == null || value === "") return "无";
  return String(value).replace(/\s+/g, " ").trim();
}

function formatImportModeLabel(mode: UserImportMode) {
  return mode === "replace" ? "替换导入" : "合并导入";
}

function formatCoverage(value: number | null) {
  return value == null ? "无文件记录" : `${value.toFixed(0)}%`;
}

export function getUserImportReceiptImportedTotal(
  counts: UserImportReceiptImportedCounts
) {
  return (
    counts.contests +
    counts.problems +
    counts.customRecords +
    counts.dailyGoals +
    counts.scheduleBlocks +
    counts.pomodoroSessions +
    counts.sleepRecords
  );
}

export function formatUserImportReceiptMarkdown(receipt: UserImportReceipt) {
  const importedTotal = getUserImportReceiptImportedTotal(receipt.imported);
  const serverWarnings =
    receipt.warnings.length > 0
      ? receipt.warnings.map(warning => `- ${normalizeReportValue(warning)}`)
      : ["- 无"];
  const previewWarnings =
    receipt.preview.warnings.length > 0
      ? receipt.preview.warnings.map(
          warning => `- ${normalizeReportValue(warning)}`
        )
      : ["- 无"];
  const issues =
    receipt.preview.issues.length > 0
      ? receipt.preview.issues.flatMap(issue => {
          const samples =
            issue.sampleKeys.length > 0
              ? ` 样例：${issue.sampleKeys.join("、")}`
              : "";
          return [
            `- [${issue.severity}] ${normalizeReportValue(
              issue.message
            )}（数量：${issue.count}）${samples}`,
            `  建议：${normalizeReportValue(issue.suggestedAction)}`,
          ];
        })
      : ["- 无"];

  return [
    "# YurriTime 用户导入回执",
    "",
    "## 导入结果",
    `- 文件名：${normalizeReportValue(receipt.filename)}`,
    `- 导入时间：${normalizeReportValue(receipt.importedAt)}`,
    `- 导入模式：${formatImportModeLabel(receipt.mode)}`,
    `- 服务端提醒数：${receipt.warnings.length}`,
    "",
    "## 自动保护快照",
    `- 快照文件：${normalizeReportValue(receipt.preImportBackup.filename)}`,
    `- 创建时间：${normalizeReportValue(receipt.preImportBackup.createdAt)}`,
    `- 快照大小：${formatBytes(receipt.preImportBackup.size)}`,
    "",
    "## 已写入数据",
    `- 结构化记录：${importedTotal}`,
    `- 算法记录：${receipt.imported.contests} 场 / ${receipt.imported.problems} 题`,
    `- 自定义记录：${receipt.imported.customRecords}`,
    `- 目标 / 日程 / 番茄 / 睡眠：${receipt.imported.dailyGoals} / ${receipt.imported.scheduleBlocks} / ${receipt.imported.pomodoroSessions} / ${receipt.imported.sleepRecords}`,
    `- 设置项：${receipt.imported.userSettings}`,
    `- 文件记录：${receipt.imported.userFiles}`,
    "",
    "## 导入前预检快照",
    `- 风险等级：${receipt.preview.riskLevel}`,
    `- 预检结论：${normalizeReportValue(receipt.preview.summary)}`,
    `- 导入建议：${normalizeReportValue(receipt.preview.decisionHint)}`,
    `- 模式提醒：${normalizeReportValue(receipt.preview.modeWarning)}`,
    `- 附件模式：${receipt.preview.attachments.mode}`,
    `- 附件覆盖：${formatCoverage(receipt.preview.attachmentCoveragePercent)}`,
    `- 预检结构化记录：${receipt.preview.counts.totalStructuredRecords}`,
    `- 预检文件记录：${receipt.preview.counts.userFiles}`,
    "",
    "## 结构化问题",
    ...issues,
    "",
    "## 服务端提醒",
    ...serverWarnings,
    "",
    "## 预检提醒",
    ...previewWarnings,
    "",
  ].join("\n");
}

export function formatUserImportReceiptJson(receipt: UserImportReceipt) {
  return JSON.stringify(
    {
      schema: "yurritime.userImportReceipt.v1",
      file: {
        filename: receipt.filename,
        importedAt: receipt.importedAt,
        importMode: receipt.mode,
      },
      safety: {
        preImportBackup: receipt.preImportBackup,
      },
      imported: {
        ...receipt.imported,
        totalStructuredRecords: getUserImportReceiptImportedTotal(
          receipt.imported
        ),
      },
      serverWarnings: receipt.warnings,
      preview: {
        valid: receipt.preview.valid,
        riskLevel: receipt.preview.riskLevel,
        summary: receipt.preview.summary,
        decisionHint: receipt.preview.decisionHint,
        modeWarning: receipt.preview.modeWarning,
        counts: receipt.preview.counts,
        attachments: {
          ...receipt.preview.attachments,
          coveragePercent: receipt.preview.attachmentCoveragePercent,
        },
        issues: receipt.preview.issues,
        warnings: receipt.preview.warnings,
      },
    },
    null,
    2
  );
}
