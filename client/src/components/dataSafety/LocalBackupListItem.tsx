import { useEffect, useRef } from "react";
import {
  BackupAttachmentDiffPanel,
  type BackupAttachmentDiff,
} from "@/components/dataSafety/BackupAttachmentDiffPanel";
import {
  BackupInspectionSummaryPanel,
  type BackupInspectionSummaryAttachments,
  type BackupInspectionSummaryCounts,
} from "@/components/dataSafety/BackupInspectionSummaryPanel";
import {
  BackupRecordDiffPanel,
  type BackupRecordDiff,
} from "@/components/dataSafety/BackupRecordDiffPanel";
import { BackupRestoreImpactPanel } from "@/components/dataSafety/BackupRestoreImpactPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatBackupAge,
  formatBackupRecommendationLabel,
  type LocalBackupKind,
  type LocalBackupRecommendation,
  type LocalBackupRetentionItem,
} from "@/lib/localBackupRetention";
import { formatBytes } from "@/lib/formatBytes";
import { Copy, FileDown, FileSearch, RotateCcw, Trash2 } from "lucide-react";

export type LocalBackupListItemBackup = {
  filename: string;
  createdAt: string;
  size: number;
};

export type LocalBackupListItemInspection = {
  filename: string;
  archiveType: string;
  storeVersion: number;
  counts: BackupInspectionSummaryCounts;
  currentCounts: BackupInspectionSummaryCounts;
  countDeltas: BackupInspectionSummaryCounts;
  recordDiff: BackupRecordDiff;
  attachmentDiff: BackupAttachmentDiff;
  attachments: BackupInspectionSummaryAttachments;
  warnings: readonly string[];
};

export type LocalBackupListItemProps = {
  backup: LocalBackupListItemBackup;
  retentionItem?: LocalBackupRetentionItem;
  isSelected: boolean;
  inspection: LocalBackupListItemInspection | null;
  inspectionError?: { message: string } | null;
  isInspecting: boolean;
  isRestoring: boolean;
  isExportingPackage: boolean;
  isDeleting: boolean;
  onInspect: (filename: string) => void;
  onCopyInspectionReport?: (
    backup: LocalBackupListItemBackup,
    inspection: LocalBackupListItemInspection,
    retentionItem?: LocalBackupRetentionItem
  ) => void;
  onDownloadInspectionJson?: (
    backup: LocalBackupListItemBackup,
    inspection: LocalBackupListItemInspection,
    retentionItem?: LocalBackupRetentionItem
  ) => void;
  onRestore: (filename: string) => void;
  onExportPackage: (filename: string) => void;
  onDelete: (filename: string) => void;
};

function formatBackupKindLabel(kind: LocalBackupKind) {
  switch (kind) {
    case "automatic":
      return "自动快照";
    case "manual":
      return "手动快照";
    case "unknown":
    default:
      return "类型未知";
  }
}

function formatBackupRecommendationTone(
  recommendation: LocalBackupRecommendation
) {
  switch (recommendation) {
    case "delete-candidate":
      return "border-rose-300/60 text-rose-700 dark:border-rose-900/60 dark:text-rose-300";
    case "review":
      return "border-amber-300/60 text-amber-700 dark:border-amber-900/60 dark:text-amber-300";
    case "keep":
    default:
      return "border-emerald-300/60 text-emerald-700 dark:border-emerald-900/60 dark:text-emerald-300";
  }
}

function formatAttachmentRestoreRiskBadge(diff: BackupAttachmentDiff) {
  if (!diff.supported) return "附件不可验证";
  if (diff.totals.missingInBackupBundle > 0) {
    return "附件高风险";
  }
  if (diff.totals.missingOnCurrentDisk > 0 && diff.totals.addedInBackup > 0) {
    return "可修复附件";
  }
  if (diff.totals.missingFromBackup > 0 || diff.totals.changed > 0) {
    return "附件需确认";
  }
  if (diff.totals.missingOnCurrentDisk > 0) return "附件需确认";
  if (diff.totals.addedInBackup > 0) return "会带回附件";
  return "附件低风险";
}

export function LocalBackupListItem({
  backup,
  retentionItem,
  isSelected,
  inspection,
  inspectionError,
  isInspecting,
  isRestoring,
  isExportingPackage,
  isDeleting,
  onInspect,
  onRestore,
  onExportPackage,
  onDelete,
  onCopyInspectionReport,
  onDownloadInspectionJson,
}: LocalBackupListItemProps) {
  const matchingInspection =
    inspection?.filename === backup.filename ? inspection : null;
  const hasInspection = matchingInspection != null;
  const itemRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isSelected) return;
    itemRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [isSelected]);

  return (
    <div
      ref={itemRef}
      data-backup-filename={backup.filename}
      data-selected-backup={isSelected ? "true" : "false"}
      className={`rounded-xl border p-4 ${
        isSelected
          ? "border-cyan-300/70 bg-cyan-50/60 dark:border-cyan-800/60 dark:bg-cyan-950/20"
          : "border-border/60 bg-background/50"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{backup.filename}</p>
          <p className="text-xs text-muted-foreground">
            {backup.createdAt} · {formatBytes(backup.size)}
          </p>
          {retentionItem ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="outline">{retentionItem.label}</Badge>
              <Badge variant="outline">
                {formatBackupKindLabel(retentionItem.kind)}
              </Badge>
              <Badge variant="outline">
                {formatBackupAge(retentionItem.ageDays)}
              </Badge>
              <Badge
                variant="outline"
                className={formatBackupRecommendationTone(
                  retentionItem.recommendation
                )}
              >
                {formatBackupRecommendationLabel(retentionItem.recommendation)}
              </Badge>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {matchingInspection ? (
            <Badge variant="outline">
              {formatAttachmentRestoreRiskBadge(
                matchingInspection.attachmentDiff
              )}
            </Badge>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={() => onInspect(backup.filename)}
            disabled={isInspecting && isSelected}
          >
            <FileSearch size={14} />
            {isInspecting && isSelected ? "预览中..." : "预览"}
          </Button>
          {matchingInspection && onCopyInspectionReport ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onCopyInspectionReport(
                  backup,
                  matchingInspection,
                  retentionItem
                )
              }
            >
              <Copy />
              复制报告
            </Button>
          ) : null}
          {matchingInspection && onDownloadInspectionJson ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onDownloadInspectionJson(
                  backup,
                  matchingInspection,
                  retentionItem
                )
              }
            >
              <FileDown />
              下载报告
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={() => onRestore(backup.filename)}
            disabled={isRestoring || !hasInspection}
          >
            <RotateCcw />
            {hasInspection ? "恢复" : "先预览"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onExportPackage(backup.filename)}
            disabled={isExportingPackage || !hasInspection}
          >
            <FileDown />
            {isExportingPackage
              ? "下载中..."
              : hasInspection
                ? "下载"
                : "先预览"}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onDelete(backup.filename)}
            disabled={isDeleting || !hasInspection}
          >
            <Trash2 />
            {isDeleting ? "删除中..." : hasInspection ? "删除" : "先预览"}
          </Button>
        </div>
      </div>

      {isSelected && inspectionError ? (
        <div className="mt-3 rounded-xl border border-rose-300/60 bg-rose-50/70 p-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-100">
          {inspectionError.message}
        </div>
      ) : null}

      {matchingInspection ? (
        <div className="mt-3 rounded-xl border border-border/60 bg-background/50 p-4 text-sm">
          <BackupInspectionSummaryPanel
            archiveType={matchingInspection.archiveType}
            storeVersion={matchingInspection.storeVersion}
            counts={matchingInspection.counts}
            attachments={matchingInspection.attachments}
            warnings={matchingInspection.warnings}
            retentionReason={retentionItem?.reason}
          />
          <BackupRestoreImpactPanel
            currentCounts={matchingInspection.currentCounts}
            backupCounts={matchingInspection.counts}
            countDeltas={matchingInspection.countDeltas}
          />
          <BackupRecordDiffPanel diff={matchingInspection.recordDiff} />
          <BackupAttachmentDiffPanel diff={matchingInspection.attachmentDiff} />
        </div>
      ) : null}
    </div>
  );
}
