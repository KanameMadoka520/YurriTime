import { formatBytes } from "./formatBytes";
import type { LocalBackupRetentionItem } from "./localBackupRetention";

export type LocalBackupInspectionReportBackup = {
  filename: string;
  createdAt: string;
  size: number;
};

export type LocalBackupInspectionReportCounts = {
  users: number;
  contests: number;
  problems: number;
  customRecords: number;
  dailyGoals: number;
  scheduleBlocks: number;
  pomodoroSessions: number;
  sleepRecords: number;
  userSettings: number;
  userFiles: number;
  totalStructuredRecords: number;
};

export type LocalBackupInspectionReportInspection = {
  filename: string;
  archiveType: string;
  storeVersion: number;
  counts: LocalBackupInspectionReportCounts;
  currentCounts: LocalBackupInspectionReportCounts;
  countDeltas: LocalBackupInspectionReportCounts;
  recordDiff: {
    totals: {
      addedInBackup: number;
      missingFromBackup: number;
      changed: number;
      common: number;
    };
    truncated?: boolean;
  };
  attachmentDiff: {
    supported: boolean;
    reason?: string | null;
    totals: {
      addedInBackup: number;
      missingFromBackup: number;
      changed: number;
      unchanged: number;
      missingInBackupBundle?: number;
      missingOnCurrentDisk?: number;
    };
    truncated?: boolean;
  };
  attachments: {
    mode: string;
    totalFiles: number;
    totalBytes: number;
    embeddedFiles: number;
    missingFiles: number;
  };
  warnings: readonly string[];
};

export type LocalBackupInspectionReportInput = {
  backup: LocalBackupInspectionReportBackup;
  inspection: LocalBackupInspectionReportInspection;
  retentionItem?: LocalBackupRetentionItem;
  generatedAt?: string | Date;
};

function resolveGeneratedAt(value: string | Date | undefined) {
  return value instanceof Date
    ? value.toISOString()
    : (value ?? new Date().toISOString());
}

function formatSignedDelta(value: number) {
  if (value > 0) return `+${value}`;
  return String(value);
}

function formatRecordImpact(input: LocalBackupInspectionReportInspection) {
  return [
    `结构化记录：${input.currentCounts.totalStructuredRecords ?? 0} -> ${
      input.counts.totalStructuredRecords ?? 0
    } (${formatSignedDelta(input.countDeltas.totalStructuredRecords ?? 0)})`,
    `文件记录：${input.currentCounts.userFiles ?? 0} -> ${
      input.counts.userFiles ?? 0
    } (${formatSignedDelta(input.countDeltas.userFiles ?? 0)})`,
  ];
}

function buildRecommendation(input: LocalBackupInspectionReportInput) {
  const warnings = input.inspection.warnings.length;
  const attachmentTotals = input.inspection.attachmentDiff.totals;

  if (input.inspection.attachments.missingFiles > 0) {
    return "恢复前需处理：快照创建时已有附件缺失，建议不要直接恢复到长期环境。";
  }
  if ((attachmentTotals.changed ?? 0) > 0) {
    return "恢复前需复核：部分附件二进制与当前状态不同，先确认是否需要回退这些文件。";
  }
  if ((attachmentTotals.addedInBackup ?? 0) > 0) {
    return "可用于恢复缺失附件：快照中有当前缺失的附件二进制。";
  }
  if (warnings > 0) {
    return "谨慎恢复：快照预览包含 warning，先阅读报告中的提醒。";
  }
  return "低风险预览：未发现明显阻断项，仍建议恢复前保留当前快照。";
}

export function formatLocalBackupInspectionReportJson(
  input: LocalBackupInspectionReportInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);

  return JSON.stringify(
    {
      schema: "yurritime.localBackupInspection.v1",
      generatedAt,
      backup: {
        filename: input.backup.filename,
        createdAt: input.backup.createdAt,
        size: input.backup.size,
      },
      retention: input.retentionItem
        ? {
            kind: input.retentionItem.kind,
            recommendation: input.retentionItem.recommendation,
            ageDays: input.retentionItem.ageDays,
            reason: input.retentionItem.reason,
          }
        : null,
      inspection: {
        filename: input.inspection.filename,
        archiveType: input.inspection.archiveType,
        storeVersion: input.inspection.storeVersion,
        recommendation: buildRecommendation(input),
        counts: input.inspection.counts,
        currentCounts: input.inspection.currentCounts,
        countDeltas: input.inspection.countDeltas,
        recordDiffTotals: input.inspection.recordDiff.totals,
        recordDiffTruncated: input.inspection.recordDiff.truncated ?? false,
        attachments: input.inspection.attachments,
        attachmentDiffSupported: input.inspection.attachmentDiff.supported,
        attachmentDiffReason: input.inspection.attachmentDiff.reason,
        attachmentDiffTotals: input.inspection.attachmentDiff.totals,
        attachmentDiffTruncated:
          input.inspection.attachmentDiff.truncated ?? false,
        warningCount: input.inspection.warnings.length,
        warnings: input.inspection.warnings,
      },
    },
    null,
    2
  );
}

export function formatLocalBackupInspectionReportMarkdown(
  input: LocalBackupInspectionReportInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);
  const warnings =
    input.inspection.warnings.length > 0
      ? input.inspection.warnings.map(warning => `- ${warning}`)
      : ["- 无"];

  return [
    "# YurriTime 本地快照预览报告",
    "",
    "## 基本信息",
    `- 生成时间：${generatedAt}`,
    `- 快照文件：${input.backup.filename}`,
    `- 快照时间：${input.backup.createdAt}`,
    `- 快照大小：${formatBytes(input.backup.size)}`,
    `- 快照类型：${input.inspection.archiveType}`,
    `- Store 版本：${input.inspection.storeVersion}`,
    input.retentionItem
      ? `- 保留建议：${input.retentionItem.recommendation} / ${input.retentionItem.reason}`
      : "- 保留建议：未匹配",
    "",
    "## 结论",
    `- ${buildRecommendation(input)}`,
    "",
    "## 恢复影响",
    ...formatRecordImpact(input.inspection).map(item => `- ${item}`),
    `- 用户：${input.inspection.currentCounts.users ?? 0} -> ${
      input.inspection.counts.users ?? 0
    } (${formatSignedDelta(input.inspection.countDeltas.users ?? 0)})`,
    "",
    "## 附件",
    `- 附件模式：${input.inspection.attachments.mode}`,
    `- 附件数量：${input.inspection.attachments.totalFiles}`,
    `- 附件体积：${formatBytes(input.inspection.attachments.totalBytes)}`,
    `- 已嵌入 / 缺失：${input.inspection.attachments.embeddedFiles} / ${input.inspection.attachments.missingFiles}`,
    `- 指纹差异支持：${input.inspection.attachmentDiff.supported ? "是" : "否"}`,
    `- 新增 / 缺失 / 变化 / 不变：${input.inspection.attachmentDiff.totals.addedInBackup ?? 0} / ${input.inspection.attachmentDiff.totals.missingFromBackup ?? 0} / ${input.inspection.attachmentDiff.totals.changed ?? 0} / ${input.inspection.attachmentDiff.totals.unchanged ?? 0}`,
    "",
    "## 记录差异",
    `- 快照新增：${input.inspection.recordDiff.totals.addedInBackup ?? 0}`,
    `- 快照缺失：${input.inspection.recordDiff.totals.missingFromBackup ?? 0}`,
    `- 内容变化：${input.inspection.recordDiff.totals.changed ?? 0}`,
    `- 共同记录：${input.inspection.recordDiff.totals.common ?? 0}`,
    "",
    "## 预览提醒",
    ...warnings,
    "",
  ].join("\n");
}
