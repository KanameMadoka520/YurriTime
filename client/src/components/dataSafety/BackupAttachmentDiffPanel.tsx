import { Badge } from "@/components/ui/badge";
import { formatBytes } from "@/lib/formatBytes";

export type BackupAttachmentDiffTotals = {
  addedInBackup: number;
  missingFromBackup: number;
  changed: number;
  unchanged: number;
  missingInBackupBundle: number;
  missingOnCurrentDisk: number;
};

export type BackupAttachmentDiffExample = {
  fileKey: string;
  filename: string;
  backupSize?: number;
  currentSize?: number;
  backupSha256?: string;
  currentSha256?: string;
};

export type BackupAttachmentDiff = {
  supported: boolean;
  reason?: string | null;
  totals: BackupAttachmentDiffTotals;
  examples: {
    addedInBackup: readonly BackupAttachmentDiffExample[];
    missingFromBackup: readonly BackupAttachmentDiffExample[];
    changed: readonly BackupAttachmentDiffExample[];
    missingInBackupBundle: readonly BackupAttachmentDiffExample[];
    missingOnCurrentDisk: readonly BackupAttachmentDiffExample[];
  };
  exampleLimit?: number;
  truncated?: boolean;
};

export type BackupAttachmentDiffPanelProps = {
  diff: BackupAttachmentDiff;
};

function hasBackupAttachmentDiffChanges(diff: BackupAttachmentDiff) {
  return (
    diff.totals.addedInBackup > 0 ||
    diff.totals.missingFromBackup > 0 ||
    diff.totals.changed > 0 ||
    diff.totals.missingInBackupBundle > 0 ||
    diff.totals.missingOnCurrentDisk > 0
  );
}

function formatShortFingerprint(value?: string) {
  return value ? value.slice(0, 12) : "无";
}

function formatAttachmentDiffExample(
  example: BackupAttachmentDiffExample,
  mode: "backup" | "current" | "changed"
) {
  const base = `${example.filename} · ${example.fileKey}`;
  if (mode === "changed") {
    return `${base} · 当前 ${formatBytes(
      example.currentSize ?? 0
    )}/${formatShortFingerprint(example.currentSha256)} -> 快照 ${formatBytes(
      example.backupSize ?? 0
    )}/${formatShortFingerprint(example.backupSha256)}`;
  }

  if (mode === "current") {
    return `${base} · 当前 ${formatBytes(
      example.currentSize ?? 0
    )}/${formatShortFingerprint(example.currentSha256)}`;
  }

  return `${base} · 快照 ${formatBytes(
    example.backupSize ?? 0
  )}/${formatShortFingerprint(example.backupSha256)}`;
}

function summarizeAttachmentRestoreRisk(diff: BackupAttachmentDiff) {
  if (!diff.supported) {
    return "附件不可验证，请查看下方原因后再决定是否恢复。";
  }

  if (diff.totals.missingInBackupBundle > 0) {
    return `高风险：快照包内缺失 ${diff.totals.missingInBackupBundle} 个附件二进制，恢复前应先确认文件是否还能重新上传或从其他备份找回。`;
  }

  if (diff.totals.missingOnCurrentDisk > 0 && diff.totals.addedInBackup > 0) {
    return `可修复：当前磁盘缺失 ${diff.totals.missingOnCurrentDisk} 个附件，快照会带回 ${diff.totals.addedInBackup} 个附件；恢复前仍建议下载便携备份包。`;
  }

  if (diff.totals.missingOnCurrentDisk > 0) {
    return `需确认：当前磁盘缺失 ${diff.totals.missingOnCurrentDisk} 个附件，快照未显示可带回的同类附件。`;
  }

  if (diff.totals.missingFromBackup > 0 || diff.totals.changed > 0) {
    return `需确认：恢复会移除 ${diff.totals.missingFromBackup} 个当前附件并覆盖 ${diff.totals.changed} 个附件，建议先下载便携备份包再恢复。`;
  }

  if (diff.totals.addedInBackup > 0) {
    return `低风险：恢复会从快照带回 ${diff.totals.addedInBackup} 个附件，当前未发现会被移除或覆盖的附件。`;
  }

  return "低风险：附件二进制指纹未发现新增、丢失或覆盖风险。";
}

export function BackupAttachmentDiffPanel({
  diff,
}: BackupAttachmentDiffPanelProps) {
  return (
    <div className="mt-4 rounded-lg border border-border/60 bg-background/70 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-foreground">
            附件二进制指纹差异
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            对快照内嵌附件和当前本地上传文件计算
            SHA-256；只读预览，不代表可局部恢复文件。
          </p>
        </div>
        <Badge variant="outline">{diff.supported ? "已计算" : "不可用"}</Badge>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        恢复风险：{summarizeAttachmentRestoreRisk(diff)}
      </p>
      {!diff.supported ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {diff.reason ?? "当前快照不支持附件二进制指纹对比。"}
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline">
              快照会带回 {diff.totals.addedInBackup}
            </Badge>
            <Badge variant="outline">
              当前会丢失 {diff.totals.missingFromBackup}
            </Badge>
            <Badge variant="outline">内容会覆盖 {diff.totals.changed}</Badge>
            <Badge variant="outline">一致 {diff.totals.unchanged}</Badge>
            <Badge variant="outline">
              快照缺失 {diff.totals.missingInBackupBundle}
            </Badge>
            <Badge variant="outline">
              当前缺失 {diff.totals.missingOnCurrentDisk}
            </Badge>
          </div>
          {!hasBackupAttachmentDiffChanges(diff) ? (
            <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">
              附件二进制指纹未发现新增、丢失或覆盖风险。
            </p>
          ) : (
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              {(
                [
                  {
                    key: "addedInBackup",
                    label: "恢复会从快照带回：",
                    tone: "text-emerald-700 dark:text-emerald-300",
                    mode: "backup" as const,
                    examples: diff.examples.addedInBackup,
                  },
                  {
                    key: "missingFromBackup",
                    label: "恢复会移除当前二进制：",
                    tone: "text-amber-700 dark:text-amber-300",
                    mode: "current" as const,
                    examples: diff.examples.missingFromBackup,
                  },
                  {
                    key: "changed",
                    label: "恢复会用快照内容覆盖：",
                    tone: "text-sky-700 dark:text-sky-300",
                    mode: "changed" as const,
                    examples: diff.examples.changed,
                  },
                  {
                    key: "missingInBackupBundle",
                    label: "创建快照时二进制已缺失：",
                    tone: "text-rose-700 dark:text-rose-300",
                    mode: "backup" as const,
                    examples: diff.examples.missingInBackupBundle,
                  },
                  {
                    key: "missingOnCurrentDisk",
                    label: "当前文件记录找不到二进制：",
                    tone: "text-rose-700 dark:text-rose-300",
                    mode: "current" as const,
                    examples: diff.examples.missingOnCurrentDisk,
                  },
                ] satisfies Array<{
                  key: string;
                  label: string;
                  tone: string;
                  mode: "backup" | "current" | "changed";
                  examples: readonly BackupAttachmentDiffExample[];
                }>
              )
                .filter(section => section.examples.length > 0)
                .map(section => (
                  <div
                    key={section.key}
                    className="rounded-lg border border-border/60 bg-background/80 p-3"
                  >
                    <p className={`text-xs ${section.tone}`}>{section.label}</p>
                    <div className="mt-2 space-y-1">
                      {section.examples.map(example => (
                        <p
                          key={`${section.key}-${example.fileKey}`}
                          className="break-all text-xs text-muted-foreground"
                        >
                          - {formatAttachmentDiffExample(example, section.mode)}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
          {diff.truncated ? (
            <p className="mt-3 text-xs text-muted-foreground">
              附件指纹差异示例已截断；如需完整核查，请下载便携备份包后离线对比。
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
