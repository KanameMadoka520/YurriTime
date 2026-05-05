import {
  LocalBackupListItem,
  type LocalBackupListItemBackup,
  type LocalBackupListItemInspection,
} from "@/components/dataSafety/LocalBackupListItem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatBackupAge,
  type LocalBackupRetentionItem,
  type LocalBackupRetentionReport,
  type LocalBackupRetentionStatus,
} from "@/lib/localBackupRetention";
import { formatBytes } from "@/lib/formatBytes";
import { Archive, FileUp } from "lucide-react";
import type { ChangeEvent } from "react";

export type LocalBackupManagementSectionProps = {
  backupLabel: string;
  onBackupLabelChange: (value: string) => void;
  onCreateBackup: () => void;
  backups: readonly LocalBackupListItemBackup[];
  retentionReport: LocalBackupRetentionReport;
  retentionItemsByFilename: ReadonlyMap<string, LocalBackupRetentionItem>;
  selectedBackupPreviewFilename: string | null;
  inspection: LocalBackupListItemInspection | null;
  inspectionError?: { message: string } | null;
  isCreatingBackup: boolean;
  isImportingBackupPackage: boolean;
  isInspectingBackup: boolean;
  isRestoringBackup: boolean;
  isExportingBackupPackage: boolean;
  isDeletingBackup: boolean;
  onCopyRetentionReport?: () => void;
  onDownloadRetentionJson?: () => void;
  onImportBackupPackage: (event: ChangeEvent<HTMLInputElement>) => void;
  onInspectBackup: (filename: string) => void;
  onCopyBackupInspectionReport?: (
    backup: LocalBackupListItemBackup,
    inspection: LocalBackupListItemInspection,
    retentionItem?: LocalBackupRetentionItem
  ) => void;
  onDownloadBackupInspectionJson?: (
    backup: LocalBackupListItemBackup,
    inspection: LocalBackupListItemInspection,
    retentionItem?: LocalBackupRetentionItem
  ) => void;
  onRestoreBackup: (filename: string) => void;
  onExportBackupPackage: (filename: string) => void;
  onDeleteBackup: (filename: string) => void;
};

function formatBackupRetentionStatusTone(status: LocalBackupRetentionStatus) {
  switch (status) {
    case "ok":
      return "border-emerald-300/60 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-200";
    case "review":
      return "border-amber-300/60 bg-amber-50/70 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200";
    case "warning":
      return "border-rose-300/60 bg-rose-50/70 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-200";
    case "empty":
    default:
      return "border-border/60 bg-background/50 text-muted-foreground";
  }
}

export function LocalBackupManagementSection({
  backupLabel,
  onBackupLabelChange,
  onCreateBackup,
  backups,
  retentionReport,
  retentionItemsByFilename,
  selectedBackupPreviewFilename,
  inspection,
  inspectionError,
  isCreatingBackup,
  isImportingBackupPackage,
  isInspectingBackup,
  isRestoringBackup,
  isExportingBackupPackage,
  isDeletingBackup,
  onCopyRetentionReport,
  onDownloadRetentionJson,
  onImportBackupPackage,
  onInspectBackup,
  onCopyBackupInspectionReport,
  onDownloadBackupInspectionJson,
  onRestoreBackup,
  onExportBackupPackage,
  onDeleteBackup,
}: LocalBackupManagementSectionProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-[240px] flex-1 items-center gap-2">
          <Label htmlFor="backup-label" className="whitespace-nowrap text-sm">
            快照标签
          </Label>
          <Input
            id="backup-label"
            value={backupLabel}
            onChange={event => onBackupLabelChange(event.target.value)}
            placeholder="可选，例如 before-import 或 导入前"
            maxLength={80}
            disabled={isCreatingBackup}
            className="max-w-sm"
          />
        </div>
        <Button onClick={onCreateBackup} disabled={isCreatingBackup}>
          <Archive />
          {isCreatingBackup ? "创建中..." : "创建快照"}
        </Button>
        <span className="text-sm text-muted-foreground">
          当前共 {backups.length} 个快照，快照会同时保存本地 store 和上传附件
        </span>
      </div>

      <div className="rounded-xl border border-border/60 bg-background/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">便携备份包</p>
            <p className="mt-1 text-xs text-muted-foreground">
              可导入外部完整快照
              JSON，系统会先放入本地快照列表，预览后再决定是否恢复。
            </p>
          </div>
          <div className="flex min-w-[240px] items-center gap-2">
            <FileUp size={16} className="text-muted-foreground" />
            <Input
              aria-label="导入便携备份包"
              type="file"
              accept=".json,application/json"
              onChange={onImportBackupPackage}
              disabled={isImportingBackupPackage}
              className="max-w-sm"
            />
          </div>
        </div>
      </div>

      <div
        className={`rounded-xl border p-4 text-sm ${formatBackupRetentionStatusTone(
          retentionReport.status
        )}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-medium">快照保留建议</p>
            <p className="mt-1 text-xs">{retentionReport.summary}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{retentionReport.totalCount} 个快照</Badge>
            <Badge variant="outline">
              {formatBytes(retentionReport.totalBytes)}
            </Badge>
            <Badge variant="outline">
              自动 {retentionReport.automaticCount}
            </Badge>
            <Badge variant="outline">
              最旧 {formatBackupAge(retentionReport.oldestAgeDays)}
            </Badge>
            {onCopyRetentionReport ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onCopyRetentionReport}
              >
                复制保留报告
              </Button>
            ) : null}
            {onDownloadRetentionJson ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onDownloadRetentionJson}
              >
                下载保留 JSON
              </Button>
            ) : null}
          </div>
        </div>
        {retentionReport.deleteCandidateCount > 0 ? (
          <p className="mt-3 text-xs">
            清理建议不会自动删除文件。请先点开对应快照预览，再使用删除按钮。
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        {backups.map(backup => {
          const retentionItem = retentionItemsByFilename.get(backup.filename);
          const isSelected = selectedBackupPreviewFilename === backup.filename;
          const rowInspection =
            isSelected && inspection?.filename === backup.filename
              ? inspection
              : null;

          return (
            <LocalBackupListItem
              key={backup.filename}
              backup={backup}
              retentionItem={retentionItem}
              isSelected={isSelected}
              inspection={rowInspection}
              inspectionError={inspectionError}
              isInspecting={isInspectingBackup}
              isRestoring={isRestoringBackup}
              isExportingPackage={isExportingBackupPackage}
              isDeleting={isDeletingBackup}
              onInspect={onInspectBackup}
              onCopyInspectionReport={onCopyBackupInspectionReport}
              onDownloadInspectionJson={onDownloadBackupInspectionJson}
              onRestore={onRestoreBackup}
              onExportPackage={onExportBackupPackage}
              onDelete={onDeleteBackup}
            />
          );
        })}
        {backups.length === 0 ? (
          <p className="text-sm text-muted-foreground">还没有本地快照。</p>
        ) : null}
      </div>
    </>
  );
}
