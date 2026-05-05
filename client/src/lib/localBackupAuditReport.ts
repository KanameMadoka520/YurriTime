import { formatBytes } from "./formatBytes";

export type LocalBackupAuditReportItem = {
  filename: string;
  createdAt?: string | null;
  size?: number | null;
  status: "ok" | "warning" | "failed";
  statusLabel: string;
  archiveType: string | null;
  storeVersion?: number | null;
  structuredRecords: number | null;
  userFiles: number | null;
  attachmentMode?: string | null;
  warningCount: number;
  error: string | null;
};

export type LocalBackupAuditReport = {
  generatedAt: string;
  total: number;
  okCount: number;
  warningCount: number;
  failedCount: number;
  items: readonly LocalBackupAuditReportItem[];
};

function resolveGeneratedAt(value: string | Date | undefined) {
  return value instanceof Date
    ? value.toISOString()
    : (value ?? new Date().toISOString());
}

function formatNullableNumber(value: number | null | undefined) {
  return value == null ? "未知" : String(value);
}

function buildRecommendation(report: LocalBackupAuditReport) {
  if (report.failedCount > 0) {
    return "有快照审计失败：先单独预览失败快照或移出损坏文件，不要把批量审计当作恢复授权。";
  }
  if (report.warningCount > 0) {
    return "有快照需要复核：恢复、下载或删除前仍需打开单个快照预览。";
  }
  if (report.total === 0) {
    return "当前没有可审计快照。";
  }
  return "批量审计未发现明显问题；破坏性操作仍需逐个快照预览确认。";
}

export function formatLocalBackupAuditReportJson(
  report: LocalBackupAuditReport,
  generatedAt?: string | Date
) {
  const reportGeneratedAt = resolveGeneratedAt(
    generatedAt ?? report.generatedAt
  );

  return JSON.stringify(
    {
      schema: "yurritime.localBackupAudit.v1",
      generatedAt: reportGeneratedAt,
      audit: {
        generatedAt: report.generatedAt,
        recommendation: buildRecommendation(report),
        total: report.total,
        okCount: report.okCount,
        warningCount: report.warningCount,
        failedCount: report.failedCount,
        items: report.items.map(item => ({
          filename: item.filename,
          createdAt: item.createdAt ?? null,
          size: item.size ?? null,
          status: item.status,
          statusLabel: item.statusLabel,
          archiveType: item.archiveType,
          storeVersion: item.storeVersion ?? null,
          structuredRecords: item.structuredRecords,
          userFiles: item.userFiles,
          attachmentMode: item.attachmentMode ?? null,
          warningCount: item.warningCount,
          error: item.error,
        })),
      },
    },
    null,
    2
  );
}

export function formatLocalBackupAuditReportMarkdown(
  report: LocalBackupAuditReport,
  generatedAt?: string | Date
) {
  const reportGeneratedAt = resolveGeneratedAt(
    generatedAt ?? report.generatedAt
  );
  const lines = [
    "# YurriTime 本地快照批量审计报告",
    "",
    `- 报告生成时间：${reportGeneratedAt}`,
    `- 审计完成时间：${report.generatedAt}`,
    `- 审计结果：总计 ${report.total}，通过 ${report.okCount}，需复核 ${report.warningCount}，失败 ${report.failedCount}`,
    `- 建议：${buildRecommendation(report)}`,
    "- 操作边界：批量审计是只读摘要，不会恢复、下载或删除快照；破坏性操作仍需逐个快照预览确认。",
    "",
    "## 快照明细",
  ];

  if (report.items.length === 0) {
    lines.push("", "暂无快照。");
    return lines.join("\n");
  }

  for (const item of report.items) {
    lines.push(
      "",
      `### ${item.filename}`,
      "",
      `- 状态：${item.statusLabel} (${item.status})`,
      `- 创建时间：${item.createdAt ?? "未知"}`,
      `- 文件大小：${item.size == null ? "未知" : formatBytes(item.size)}`,
      `- 快照类型：${item.archiveType ?? "unknown"}`,
      `- Store 版本：${item.storeVersion ?? "未知"}`,
      `- 结构化记录：${formatNullableNumber(item.structuredRecords)}`,
      `- 文件记录：${formatNullableNumber(item.userFiles)}`,
      `- 附件模式：${item.attachmentMode ?? "未知"}`,
      `- 提醒数量：${item.warningCount}`,
      `- 错误：${item.error ?? "无"}`
    );
  }

  return lines.join("\n");
}
