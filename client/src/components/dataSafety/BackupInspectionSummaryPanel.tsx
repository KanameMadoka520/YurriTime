import { Badge } from "@/components/ui/badge";
import { formatBytes } from "@/lib/formatBytes";

export type BackupInspectionSummaryCounts = {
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

export type BackupInspectionSummaryAttachments = {
  mode: string;
  totalFiles: number;
  totalBytes: number;
  embeddedFiles: number;
  missingFiles: number;
};

export type BackupInspectionSummaryPanelProps = {
  archiveType: string;
  storeVersion: number;
  counts: BackupInspectionSummaryCounts;
  attachments: BackupInspectionSummaryAttachments;
  warnings: readonly string[];
  retentionReason?: string | null;
};

function formatBackupArchiveTypeLabel(value: string) {
  return value === "archive" ? "完整快照包" : "旧版 JSON 快照";
}

function formatBackupAttachmentModeLabel(value: string) {
  switch (value) {
    case "embedded":
      return "已嵌入附件";
    case "omitted":
      return "未嵌入附件";
    case "legacy":
    default:
      return "旧版无附件包";
  }
}

function formatBackupAttachmentIntegrityLabel(
  attachments: BackupInspectionSummaryAttachments
) {
  if (attachments.mode === "legacy") return "附件完整性不可验证";
  if (attachments.totalFiles === 0) return "无附件";
  if (attachments.missingFiles > 0) {
    return `附件缺失 ${attachments.missingFiles} 个`;
  }
  if (attachments.embeddedFiles >= attachments.totalFiles) {
    return "附件完整";
  }
  return "附件未完整嵌入";
}

export function BackupInspectionSummaryPanel({
  archiveType,
  storeVersion,
  counts,
  attachments,
  warnings,
  retentionReason,
}: BackupInspectionSummaryPanelProps) {
  return (
    <div className="space-y-3">
      {retentionReason ? (
        <p className="text-xs text-muted-foreground">
          保留建议：{retentionReason}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">
          {formatBackupArchiveTypeLabel(archiveType)}
        </Badge>
        <Badge variant="outline">store v{storeVersion}</Badge>
        <Badge variant="outline">
          {formatBackupAttachmentModeLabel(attachments.mode)}
        </Badge>
        <Badge variant="outline">
          {formatBackupAttachmentIntegrityLabel(attachments)}
        </Badge>
      </div>
      <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
        <p>用户：{counts.users}</p>
        <p>结构化记录：{counts.totalStructuredRecords}</p>
        <p>设置：{counts.userSettings}</p>
        <p>文件记录：{counts.userFiles}</p>
        <p>
          算法：{counts.contests} 场 / {counts.problems} 题
        </p>
        <p>自定义记录：{counts.customRecords}</p>
        <p>每日目标：{counts.dailyGoals}</p>
        <p>
          日程/番茄/睡眠：{counts.scheduleBlocks} / {counts.pomodoroSessions} /{" "}
          {counts.sleepRecords}
        </p>
        <p>
          附件：{attachments.embeddedFiles} / {attachments.totalFiles}，约{" "}
          {formatBytes(attachments.totalBytes)}
        </p>
      </div>
      {attachments.missingFiles > 0 ? (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          有 {attachments.missingFiles} 个附件在创建快照时缺失二进制内容。
        </p>
      ) : null}
      {warnings.length > 0 ? (
        <div className="space-y-1 text-xs text-muted-foreground">
          {warnings.slice(0, 5).map((warning, index) => (
            <p key={`${index}-${warning}`}>- {warning}</p>
          ))}
          {warnings.length > 5 ? (
            <p>另有 {warnings.length - 5} 条警告未显示。</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
