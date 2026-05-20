import { z } from "zod";
import {
  findUserFileImportSelectionKeysByFingerprints,
  findUserFileImportSelectionKeysByFilenames,
  type UserFileImportPlan,
} from "./filePackages";

export const DATA_SAFETY_ATTACHMENT_RESTORE_HISTORY_KEY =
  "data-safety-attachment-restore-history-v1";

const dataSafetyAttachmentRestoreRecordSchema = z.object({
  id: z.string().min(1).max(64),
  sourceFileName: z.string().trim().min(1).max(256),
  packageSource: z.enum(["single", "bundle"]),
  restoredCount: z.number().int().min(0).max(999),
  skippedCount: z.number().int().min(0).max(999),
  failedCount: z.number().int().min(0).max(999).default(0),
  selectedCategories: z.array(z.string().min(1).max(64)).max(32).default([]),
  restoredFiles: z.array(z.string().min(1).max(256)).max(24).default([]),
  restoredFingerprints: z
    .array(z.string().min(1).max(5000))
    .max(200)
    .default([]),
  restoredAiArtifactSources: z
    .array(
      z.object({
        filename: z.string().min(1).max(256),
        runId: z.string().min(1).max(128),
        step: z.number().int().min(1).max(999).nullable().default(null),
        title: z.string().min(1).max(256).nullable().default(null),
      })
    )
    .max(24)
    .default([]),
  createdAt: z.string().min(1).max(64),
});

const dataSafetyAttachmentRestoreHistorySchema = z
  .array(dataSafetyAttachmentRestoreRecordSchema)
  .max(20)
  .default([]);

export type DataSafetyAttachmentRestoreRecord = z.infer<
  typeof dataSafetyAttachmentRestoreRecordSchema
>;
export type AttachmentRestoreReplaySelection = {
  selectedSelectionKeys: string[];
  duplicateBlockedCount: number;
  missingCount: number;
  sourceMismatch: boolean;
  matchMode: "fingerprint" | "filename";
};
export type AttachmentRestoreReplayCategorySelection = {
  selectedCategories: string[];
  hasExplicitCategoryFilter: boolean;
  hasAnyMatchedCategory: boolean;
  missingCount: number;
};
export type AttachmentRestoreHistoryRecordSummary = {
  replayMode: "fingerprint" | "filename";
  replayModeLabel: string;
  riskLevel: "ok" | "warning" | "action";
  riskLabel: string;
  advice: string[];
  statusLabel: string;
  statusDescription: string;
  restoredFileLabel: string;
  totalAttempted: number;
};

function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function parseAttachmentRestoreHistory(raw: string | null | undefined) {
  if (!raw) return dataSafetyAttachmentRestoreHistorySchema.parse([]);
  try {
    return dataSafetyAttachmentRestoreHistorySchema.parse(JSON.parse(raw));
  } catch {
    return dataSafetyAttachmentRestoreHistorySchema.parse([]);
  }
}

export function serializeAttachmentRestoreHistory(
  value: DataSafetyAttachmentRestoreRecord[]
) {
  return JSON.stringify(dataSafetyAttachmentRestoreHistorySchema.parse(value));
}

export function appendAttachmentRestoreHistoryRecord(
  current: DataSafetyAttachmentRestoreRecord[],
  input: Omit<DataSafetyAttachmentRestoreRecord, "id" | "createdAt"> & {
    createdAt?: string | Date;
  }
) {
  const createdAt =
    input.createdAt instanceof Date
      ? input.createdAt.toISOString()
      : (input.createdAt ?? new Date().toISOString());

  return dataSafetyAttachmentRestoreHistorySchema.parse(
    [
      {
        id: createId("attachment_restore"),
        sourceFileName: input.sourceFileName,
        packageSource: input.packageSource,
        restoredCount: input.restoredCount,
        skippedCount: input.skippedCount,
        failedCount: input.failedCount,
        selectedCategories: input.selectedCategories,
        restoredFiles: input.restoredFiles,
        restoredFingerprints: input.restoredFingerprints,
        restoredAiArtifactSources: input.restoredAiArtifactSources,
        createdAt,
      },
      ...current,
    ].slice(0, 20)
  );
}

export function trimAttachmentRestoreHistory(
  current: DataSafetyAttachmentRestoreRecord[],
  limit: number
) {
  return dataSafetyAttachmentRestoreHistorySchema.parse(
    current.slice(0, Math.max(0, limit))
  );
}

export function clearAttachmentRestoreHistory() {
  return dataSafetyAttachmentRestoreHistorySchema.parse([]);
}

export function formatAttachmentRestoreSourceLabel(
  source: DataSafetyAttachmentRestoreRecord["packageSource"]
) {
  return source === "bundle" ? "多文件备份包" : "单文件备份包";
}

export function resolveAttachmentRestoreReplayCategories(input: {
  selectedCategories: string[];
  availableCategoryKeys: string[];
}): AttachmentRestoreReplayCategorySelection {
  const availableCategoryKeySet = new Set(input.availableCategoryKeys);
  const selectedCategories = input.selectedCategories.filter(key =>
    availableCategoryKeySet.has(key)
  );

  return {
    selectedCategories,
    hasExplicitCategoryFilter: input.selectedCategories.length > 0,
    hasAnyMatchedCategory: selectedCategories.length > 0,
    missingCount: input.selectedCategories.length - selectedCategories.length,
  };
}

function isContentAwareReplayFingerprint(value: string) {
  const match = value.match(/::([0-9a-f]{16})$/i);
  if (!match) return false;

  const metadataFingerprint = value.slice(0, -match[0].length);
  const metadataFieldSeparators = metadataFingerprint.match(/::/g)?.length ?? 0;
  return metadataFieldSeparators >= 4;
}

export function summarizeAttachmentRestoreHistoryRecord(
  record: DataSafetyAttachmentRestoreRecord
): AttachmentRestoreHistoryRecordSummary {
  const canReplayByFingerprint =
    record.restoredFingerprints.length > 0 &&
    record.restoredFingerprints.every(isContentAwareReplayFingerprint);
  const totalAttempted =
    record.restoredCount + record.skippedCount + record.failedCount;
  const statusLabel =
    record.failedCount > 0
      ? record.restoredCount > 0
        ? "部分失败"
        : "恢复失败"
      : record.restoredCount === 0
        ? "没有恢复"
        : record.skippedCount > 0
          ? "部分跳过"
          : "全部恢复";
  const restoredFileLabel =
    record.restoredFiles.length === 0
      ? "未保存文件名"
      : record.restoredFiles.length === 1
        ? record.restoredFiles[0]!
        : `${record.restoredFiles[0]} 等 ${record.restoredFiles.length} 个文件`;
  const advice = [
    canReplayByFingerprint
      ? "可优先使用内容指纹回放，能降低重名文件误选风险。"
      : "只能按文件名回放，遇到重名文件或旧备份包时需要人工复核。",
    record.failedCount > 0
      ? "存在恢复失败项，建议重新检查备份包、附件目录权限和浏览器下载限制。"
      : null,
    record.skippedCount > 0
      ? "存在跳过项，回放前确认是否因为重复文件、分类筛选或手动取消造成。"
      : null,
    totalAttempted === 0
      ? "这条历史没有处理任何文件，建议不要作为后续恢复依据。"
      : null,
  ].filter((item): item is string => Boolean(item));
  const riskLevel: AttachmentRestoreHistoryRecordSummary["riskLevel"] =
    record.failedCount > 0 || totalAttempted === 0
      ? "action"
      : !canReplayByFingerprint || record.skippedCount > 0
        ? "warning"
        : "ok";
  const riskLabel =
    riskLevel === "ok"
      ? "低风险"
      : riskLevel === "warning"
        ? "需复核"
        : "需处理";

  return {
    replayMode: canReplayByFingerprint ? "fingerprint" : "filename",
    replayModeLabel: canReplayByFingerprint ? "内容指纹回放" : "文件名回放",
    riskLevel,
    riskLabel,
    advice,
    statusLabel,
    statusDescription: `共处理 ${totalAttempted} 个，恢复 ${record.restoredCount} 个，跳过 ${record.skippedCount} 个，失败 ${record.failedCount} 个。`,
    restoredFileLabel,
    totalAttempted,
  };
}

export function resolveAttachmentRestoreReplaySelection(input: {
  plan: Pick<UserFileImportPlan, "items">;
  replay: Pick<
    DataSafetyAttachmentRestoreRecord,
    "sourceFileName" | "restoredFiles" | "restoredFingerprints"
  >;
  skipDuplicateImports: boolean;
  currentSourceFileName?: string | null;
}): AttachmentRestoreReplaySelection {
  const useFingerprintMatch =
    input.replay.restoredFingerprints.length > 0 &&
    input.replay.restoredFingerprints.every(isContentAwareReplayFingerprint);
  const replayTargets = useFingerprintMatch
    ? input.replay.restoredFingerprints
    : input.replay.restoredFiles;
  const matchedSelectionKeys = useFingerprintMatch
    ? findUserFileImportSelectionKeysByFingerprints(
        input.plan,
        input.replay.restoredFingerprints
      )
    : findUserFileImportSelectionKeysByFilenames(
        input.plan,
        input.replay.restoredFiles
      );
  const selectableSelectionKeys = new Set(
    input.plan.items
      .filter(
        item =>
          useFingerprintMatch ||
          !item.duplicate ||
          !input.skipDuplicateImports
      )
      .map(item => item.selectionKey)
  );
  const selectedSelectionKeys = matchedSelectionKeys.filter(selectionKey =>
    selectableSelectionKeys.has(selectionKey)
  );

  return {
    selectedSelectionKeys,
    duplicateBlockedCount:
      matchedSelectionKeys.length - selectedSelectionKeys.length,
    missingCount: replayTargets.length - matchedSelectionKeys.length,
    sourceMismatch:
      Boolean(input.currentSourceFileName) &&
      input.currentSourceFileName !== input.replay.sourceFileName,
    matchMode: useFingerprintMatch ? "fingerprint" : "filename",
  };
}
