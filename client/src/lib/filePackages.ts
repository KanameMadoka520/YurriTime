import { z } from "zod";
import {
  formatAiArtifactSourceNote,
  parseAiArtifactFileSource,
  type AiArtifactFileSource,
} from "./fileSources";

const aiArtifactPackageSourceSchema = z.object({
  kind: z.literal("ai-artifact"),
  runId: z.string().min(1).max(128),
  feature: z.string().max(64).nullable().default(null),
  step: z.number().int().positive().nullable().default(null),
  title: z.string().max(256).nullable().default(null),
});

const filePackageSha256Schema = z
  .string()
  .regex(/^[a-f0-9]{64}$/, "sha256 must be 64 lowercase hex characters");

export type UserFilePackageSource = z.infer<
  typeof aiArtifactPackageSourceSchema
>;

const userFilePackageEntrySchema = z.object({
  filename: z.string().min(1).max(256),
  mimeType: z.string().max(256).nullable().default(null),
  size: z.number().int().min(0),
  category: z.string().max(64).nullable().default(null),
  notes: z.string().max(4000).nullable().default(null),
  createdAt: z.string().min(1).max(64).nullable().default(null),
  source: aiArtifactPackageSourceSchema.nullable().optional(),
  sha256: filePackageSha256Schema.nullable().optional(),
  contentBase64: z.string().min(1),
});

const userFilePackageSchema = z.object({
  type: z.literal("yurritime-user-file"),
  version: z.literal(1),
  exportedAt: z.string().min(1).max(64),
  file: z.object({
    filename: z.string().min(1).max(256),
    mimeType: z.string().max(256).nullable().default(null),
    size: z.number().int().min(0),
    category: z.string().max(64).nullable().default(null),
    notes: z.string().max(4000).nullable().default(null),
    createdAt: z.string().min(1).max(64).nullable().default(null),
    source: aiArtifactPackageSourceSchema.nullable().optional(),
  }),
  attachment: z.object({
    contentBase64: z.string().min(1),
    sha256: filePackageSha256Schema.nullable().optional(),
  }),
});

const userFilesPackageSchema = z.object({
  type: z.literal("yurritime-user-files"),
  version: z.literal(1),
  exportedAt: z.string().min(1).max(64),
  files: z.array(userFilePackageEntrySchema).min(1).max(200),
});

export type UserFilePackage = z.infer<typeof userFilePackageSchema>;
export type UserFilePackageEntry = z.infer<typeof userFilePackageEntrySchema>;
export type UserFilesPackage = z.infer<typeof userFilesPackageSchema>;
export type UserFileImportPackage = {
  source: "single" | "bundle";
  exportedAt: string;
  files: UserFilePackageEntry[];
};
export type UserFileImportCategoryOption = {
  key: string;
  label: string;
  count: number;
};
export type UserFileImportPlan = {
  conflictStrategy: UserFileImportConflictStrategy;
  total: number;
  duplicateCount: number;
  importCount: number;
  blockedCount: number;
  items: Array<
    UserFilePackageEntry & {
      selectionKey: string;
      fingerprint: string;
      replayFingerprint: string;
      duplicate: boolean;
      resolution: "import" | "skip" | "blocked";
    }
  >;
};
export type UserFileImportConflictStrategy =
  | "skip_duplicates"
  | "import_all"
  | "abort_on_conflict";
export type UserFileImportPlanSummary = {
  status: "ok" | "warning" | "action" | "blocked";
  statusLabel: string;
  statusDescription: string;
  totalBytes: number;
  importBytes: number;
  duplicateBytes: number;
  categoryCount: number;
  uncategorizedCount: number;
  duplicateRatio: number;
  estimatedRestoreSeconds: number;
  estimatedRestoreLabel: string;
  largestFile: {
    filename: string;
    size: number;
  } | null;
  advice: string[];
};
export type UserFileImportDuplicateNameGroup = {
  filename: string;
  count: number;
  importCount: number;
  duplicateCount: number;
  totalBytes: number;
  selectionKeys: string[];
};

export type UserFileImportSelectionSummary = {
  selectedCount: number;
  selectedBytes: number;
  duplicateSelectedCount: number;
  blockedSelectedCount: number;
  estimatedRestoreSeconds: number;
  estimatedRestoreLabel: string;
  advice: string[];
};

export const USER_FILE_IMPORT_UNCATEGORIZED_KEY = "__uncategorized__";

function createUserFilePackageSource(input: {
  notes?: string | null;
  source?: UserFilePackageSource | AiArtifactFileSource | null;
}): UserFilePackageSource | null {
  if (input.source) {
    return aiArtifactPackageSourceSchema.parse({
      kind: "ai-artifact",
      ...input.source,
    });
  }

  const parsedSource = parseAiArtifactFileSource(input.notes);
  return parsedSource
    ? aiArtifactPackageSourceSchema.parse({
        kind: "ai-artifact",
        ...parsedSource,
      })
    : null;
}

export function buildUserFilePackageRestoreNotes(input: {
  notes?: string | null;
  source?: UserFilePackageSource | null;
}) {
  if (input.notes?.trim()) return input.notes;
  if (!input.source) return input.notes ?? null;

  if (
    !input.source.feature ||
    !input.source.step ||
    !input.source.title?.trim()
  ) {
    return input.notes ?? null;
  }

  return formatAiArtifactSourceNote({
    runId: input.source.runId,
    feature: input.source.feature,
    step: input.source.step,
    title: input.source.title,
  });
}

export function createUserFilePackage(input: {
  filename: string;
  mimeType?: string | null;
  size: number;
  category?: string | null;
  notes?: string | null;
  createdAt?: string | null;
  source?: UserFilePackageSource | AiArtifactFileSource | null;
  sha256?: string | null;
  contentBase64: string;
  exportedAt?: string | Date;
}) {
  const source = createUserFilePackageSource({
    notes: input.notes,
    source: input.source,
  });

  return userFilePackageSchema.parse({
    type: "yurritime-user-file",
    version: 1,
    exportedAt:
      (input.exportedAt instanceof Date
        ? input.exportedAt.toISOString()
        : input.exportedAt) ?? new Date().toISOString(),
    file: {
      filename: input.filename,
      mimeType: input.mimeType ?? null,
      size: input.size,
      category: input.category ?? null,
      notes: input.notes ?? null,
      createdAt: input.createdAt ?? null,
      source,
    },
    attachment: {
      contentBase64: input.contentBase64,
      sha256: input.sha256 ?? null,
    },
  });
}

export function serializeUserFilePackage(input: {
  filename: string;
  mimeType?: string | null;
  size: number;
  category?: string | null;
  notes?: string | null;
  createdAt?: string | null;
  source?: UserFilePackageSource | AiArtifactFileSource | null;
  sha256?: string | null;
  contentBase64: string;
  exportedAt?: string | Date;
}) {
  return JSON.stringify(createUserFilePackage(input), null, 2);
}

export function parseUserFilePackage(value: string | unknown) {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  return userFilePackageSchema.parse(parsed);
}

export function createUserFilesPackage(input: {
  files: UserFilePackageEntry[];
  exportedAt?: string | Date;
}) {
  return userFilesPackageSchema.parse({
    type: "yurritime-user-files",
    version: 1,
    exportedAt:
      (input.exportedAt instanceof Date
        ? input.exportedAt.toISOString()
        : input.exportedAt) ?? new Date().toISOString(),
    files: input.files.map(file => ({
      ...file,
      source: createUserFilePackageSource(file),
    })),
  });
}

export function serializeUserFilesPackage(input: {
  files: UserFilePackageEntry[];
  exportedAt?: string | Date;
}) {
  return JSON.stringify(createUserFilesPackage(input), null, 2);
}

export function parseUserFileImportPackage(
  value: string | unknown
): UserFileImportPackage {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  const single = userFilePackageSchema.safeParse(parsed);
  if (single.success) {
    return {
      source: "single",
      exportedAt: single.data.exportedAt,
      files: [
        userFilePackageEntrySchema.parse({
          ...single.data.file,
          notes: buildUserFilePackageRestoreNotes(single.data.file),
          contentBase64: single.data.attachment.contentBase64,
          sha256: single.data.attachment.sha256 ?? null,
        }),
      ],
    };
  }

  const bundle = userFilesPackageSchema.parse(parsed);
  return {
    source: "bundle",
    exportedAt: bundle.exportedAt,
    files: bundle.files.map(file =>
      userFilePackageEntrySchema.parse({
        ...file,
        notes: buildUserFilePackageRestoreNotes(file),
      })
    ),
  };
}

export function getUserFilePackageFingerprint(input: {
  filename: string;
  mimeType?: string | null;
  size: number;
  category?: string | null;
  notes?: string | null;
}) {
  return [
    input.filename.trim().toLowerCase(),
    (input.mimeType ?? "").trim().toLowerCase(),
    String(input.size),
    (input.category ?? "").trim().toLowerCase(),
    (input.notes ?? "").trim().toLowerCase(),
  ].join("::");
}

function createStableStringDigest(value: string) {
  let hashA = 0x811c9dc5;
  let hashB = 5381;

  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    hashA ^= code;
    hashA = Math.imul(hashA, 0x01000193);
    hashB = Math.imul(hashB, 33) ^ code;
  }

  const normalizedHashA = (hashA >>> 0).toString(16).padStart(8, "0");
  const normalizedHashB = (hashB >>> 0).toString(16).padStart(8, "0");
  return `${normalizedHashA}${normalizedHashB}`;
}

export function getUserFilePackageReplayFingerprint(input: {
  filename: string;
  mimeType?: string | null;
  size: number;
  category?: string | null;
  notes?: string | null;
  contentBase64: string;
}) {
  return [
    getUserFilePackageFingerprint(input),
    createStableStringDigest(input.contentBase64),
  ].join("::");
}

export function getUserFileImportCategoryKey(category?: string | null) {
  const normalized = category?.trim();
  return normalized ? normalized : USER_FILE_IMPORT_UNCATEGORIZED_KEY;
}

export function formatUserFileImportCategoryLabel(categoryKey: string) {
  return categoryKey === USER_FILE_IMPORT_UNCATEGORIZED_KEY
    ? "未分类"
    : categoryKey;
}

export function listUserFileImportCategories(
  files: UserFilePackageEntry[]
): UserFileImportCategoryOption[] {
  const counts = new Map<string, number>();

  for (const file of files) {
    const key = getUserFileImportCategoryKey(file.category);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([key, count]) => ({
      key,
      label: formatUserFileImportCategoryLabel(key),
      count,
    }))
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label)
    );
}

export function filterUserFilePackageEntriesByCategories(
  files: UserFilePackageEntry[],
  selectedCategoryKeys: string[]
) {
  if (selectedCategoryKeys.length === 0) return files;

  const allowed = new Set(selectedCategoryKeys);
  return files.filter(file =>
    allowed.has(getUserFileImportCategoryKey(file.category))
  );
}

export function planUserFilePackageImport(input: {
  existingFiles: Array<{
    filename: string;
    mimeType?: string | null;
    size: number;
    category?: string | null;
    notes?: string | null;
  }>;
  importedFiles: UserFilePackageEntry[];
  deduplicate?: boolean;
  conflictStrategy?: UserFileImportConflictStrategy;
}): UserFileImportPlan {
  const conflictStrategy =
    input.conflictStrategy ??
    (input.deduplicate === false ? "import_all" : "skip_duplicates");
  const existingFingerprints = new Set(
    input.existingFiles.map(getUserFilePackageFingerprint)
  );
  const importedFingerprints = new Set<string>();
  const items = input.importedFiles.map((file, index) => {
    const fingerprint = getUserFilePackageFingerprint(file);
    const replayFingerprint = getUserFilePackageReplayFingerprint(file);
    const duplicate =
      existingFingerprints.has(fingerprint) ||
      importedFingerprints.has(fingerprint);
    importedFingerprints.add(fingerprint);
    const resolution: "import" | "skip" | "blocked" =
      duplicate && conflictStrategy === "abort_on_conflict"
        ? "blocked"
        : duplicate && conflictStrategy === "skip_duplicates"
          ? "skip"
          : "import";

    return {
      ...file,
      selectionKey: `${fingerprint}::${index}`,
      fingerprint,
      replayFingerprint,
      duplicate,
      resolution,
    };
  });

  return {
    conflictStrategy,
    total: items.length,
    duplicateCount: items.filter(item => item.duplicate).length,
    importCount: items.filter(item => item.resolution === "import").length,
    blockedCount: items.filter(item => item.resolution === "blocked").length,
    items,
  };
}

export function summarizeUserFileImportPlan(
  plan: Pick<
    UserFileImportPlan,
    | "conflictStrategy"
    | "total"
    | "duplicateCount"
    | "importCount"
    | "blockedCount"
    | "items"
  >
): UserFileImportPlanSummary {
  const totalBytes = plan.items.reduce((sum, item) => sum + item.size, 0);
  const importBytes = plan.items
    .filter(item => item.resolution === "import")
    .reduce((sum, item) => sum + item.size, 0);
  const duplicateBytes = totalBytes - importBytes;
  const categoryKeys = new Set(
    plan.items.map(item => getUserFileImportCategoryKey(item.category))
  );
  const uncategorizedCount = plan.items.filter(
    item =>
      getUserFileImportCategoryKey(item.category) ===
      USER_FILE_IMPORT_UNCATEGORIZED_KEY
  ).length;
  const duplicateRatio =
    plan.total === 0 ? 0 : (plan.duplicateCount / plan.total) * 100;
  const estimatedRestoreSeconds =
    plan.importCount === 0
      ? 0
      : Math.ceil(plan.importCount * 0.4 + importBytes / (5 * 1024 * 1024));
  const estimatedRestoreLabel =
    estimatedRestoreSeconds === 0
      ? "无需恢复"
      : estimatedRestoreSeconds < 60
        ? `约 ${estimatedRestoreSeconds} 秒`
        : `约 ${Math.ceil(estimatedRestoreSeconds / 60)} 分钟`;
  const largestFile =
    [...plan.items].sort(
      (left, right) =>
        right.size - left.size || left.filename.localeCompare(right.filename)
    )[0] ?? null;
  const status =
    plan.blockedCount > 0
      ? "blocked"
      : plan.importCount === 0
      ? "action"
      : plan.duplicateCount > 0 || uncategorizedCount > 0
        ? "warning"
        : "ok";
  const advice: string[] = [];

  if (plan.blockedCount > 0) {
    advice.push(
      `当前策略要求发现重复附件就停止恢复，现有 ${plan.duplicateCount} 个重复项需要先改策略或调整选择。`
    );
  } else if (plan.importCount === 0) {
    advice.push("当前备份包没有可恢复附件，建议保持跳过重复或重新选择备份包。");
  } else if (
    plan.duplicateCount > 0 &&
    plan.conflictStrategy === "import_all"
  ) {
    advice.push(
      `当前会连同 ${plan.duplicateCount} 个重复附件一起导入，适合补齐缺失文件，但会增加重复附件数量。`
    );
  } else if (plan.duplicateCount > 0) {
    advice.push(
      `检测到 ${plan.duplicateCount} 个重复附件，默认跳过可以避免重复导入。`
    );
  } else {
    advice.push("未发现重复附件，可以直接恢复当前可导入项。");
  }

  if (uncategorizedCount > 0) {
    advice.push(
      `${uncategorizedCount} 个附件没有分类，恢复后建议在文件页补充分类，方便后续筛选和备份回放。`
    );
  }

  if (largestFile && largestFile.size >= 25 * 1024 * 1024) {
    advice.push(
      `最大附件 ${largestFile.filename} 约 ${Math.round(largestFile.size / 1024 / 1024)} MB，恢复前建议确认本地附件目录空间。`
    );
  }

  if (estimatedRestoreSeconds >= 60) {
    advice.push(
      `预计恢复耗时 ${estimatedRestoreLabel}，建议保持页面打开并避免同时导入其他大文件。`
    );
  }

  return {
    status,
    statusLabel:
      status === "blocked"
        ? "发现冲突"
        : status === "action"
        ? "无可恢复项"
        : status === "warning"
          ? "建议复核"
          : "可安全恢复",
    statusDescription:
      status === "blocked"
        ? "当前冲突策略要求先处理重复附件，恢复流程已阻断。"
        : status === "action"
        ? "备份包内容与现有附件重复或没有可导入文件。"
        : status === "warning"
          ? "备份包可以恢复，但存在重复、未分类或大文件等需要复核的情况。"
          : "备份包可恢复项清晰，未发现重复或分类风险。",
    totalBytes,
    importBytes,
    duplicateBytes,
    categoryCount: categoryKeys.size,
    uncategorizedCount,
    duplicateRatio,
    estimatedRestoreSeconds,
    estimatedRestoreLabel,
    largestFile: largestFile
      ? {
          filename: largestFile.filename,
          size: largestFile.size,
        }
      : null,
    advice,
  };
}

export function listUserFileImportDuplicateNameGroups(
  plan: Pick<UserFileImportPlan, "items">,
  limit = 6
): UserFileImportDuplicateNameGroup[] {
  const groups = new Map<string, UserFileImportPlan["items"]>();

  for (const item of plan.items) {
    const key = item.filename.trim().toLocaleLowerCase();
    const current = groups.get(key) ?? [];
    current.push(item);
    groups.set(key, current);
  }

  return Array.from(groups.values())
    .filter(items => items.length > 1)
    .map(items => ({
      filename: items[0]?.filename ?? "未命名附件",
      count: items.length,
      importCount: items.filter(item => item.resolution === "import").length,
      duplicateCount: items.filter(item => item.duplicate).length,
      totalBytes: items.reduce((sum, item) => sum + item.size, 0),
      selectionKeys: items.map(item => item.selectionKey),
    }))
    .sort((left, right) => {
      if (right.count !== left.count) return right.count - left.count;
      if (right.totalBytes !== left.totalBytes) {
        return right.totalBytes - left.totalBytes;
      }
      return left.filename.localeCompare(right.filename);
    })
    .slice(0, Math.max(0, limit));
}

export function summarizeUserFileImportSelection(input: {
  plan: Pick<UserFileImportPlan, "items">;
  selectedSelectionKeys: readonly string[];
}): UserFileImportSelectionSummary {
  const selected = new Set(input.selectedSelectionKeys);
  const selectedItems = input.plan.items.filter(item =>
    selected.has(item.selectionKey)
  );

  const selectedImportItems = selectedItems.filter(
    item => item.resolution === "import"
  );
  const selectedImportBytes = selectedImportItems.reduce(
    (sum, item) => sum + item.size,
    0
  );
  const estimatedRestoreSeconds =
    selectedImportItems.length === 0
      ? 0
      : Math.ceil(
          selectedImportItems.length * 0.4 +
            selectedImportBytes / (5 * 1024 * 1024)
        );
  const estimatedRestoreLabel =
    estimatedRestoreSeconds === 0
      ? "无需恢复"
      : estimatedRestoreSeconds < 60
        ? `约 ${estimatedRestoreSeconds} 秒`
        : `约 ${Math.ceil(estimatedRestoreSeconds / 60)} 分钟`;
  const advice: string[] = [];

  if (selectedImportItems.length === 0) {
    advice.push("当前没有可实际写入的附件，请调整勾选或冲突策略。");
  } else if (selectedItems.some(item => item.duplicate)) {
    advice.push("当前勾选中包含重复附件，恢复前建议再次确认是否需要保留重复内容。");
  } else {
    advice.push("当前勾选项可以直接执行恢复。");
  }

  if (estimatedRestoreSeconds >= 60) {
    advice.push(
      `当前勾选预计耗时 ${estimatedRestoreLabel}，建议保持页面打开并避免同时导入其他大文件。`
    );
  }

  return {
    selectedCount: selectedItems.length,
    selectedBytes: selectedItems.reduce((sum, item) => sum + item.size, 0),
    duplicateSelectedCount: selectedItems.filter(item => item.duplicate).length,
    blockedSelectedCount: selectedItems.filter(
      item => item.resolution === "blocked"
    ).length,
    estimatedRestoreSeconds,
    estimatedRestoreLabel,
    advice,
  };
}

export function findUserFileImportSelectionKeysByFilenames(
  plan: Pick<UserFileImportPlan, "items">,
  filenames: string[]
) {
  if (filenames.length === 0) return [];

  const remainingCounts = new Map<string, number>();
  for (const filename of filenames) {
    remainingCounts.set(filename, (remainingCounts.get(filename) ?? 0) + 1);
  }

  const selectionKeys: string[] = [];
  for (const item of plan.items) {
    const remaining = remainingCounts.get(item.filename) ?? 0;
    if (remaining <= 0) {
      continue;
    }

    selectionKeys.push(item.selectionKey);
    if (remaining === 1) {
      remainingCounts.delete(item.filename);
    } else {
      remainingCounts.set(item.filename, remaining - 1);
    }
  }

  return selectionKeys;
}

export function findUserFileImportSelectionKeysByFingerprints(
  plan: Pick<UserFileImportPlan, "items">,
  fingerprints: string[]
) {
  if (fingerprints.length === 0) return [];

  const remainingCounts = new Map<string, number>();
  for (const fingerprint of fingerprints) {
    remainingCounts.set(
      fingerprint,
      (remainingCounts.get(fingerprint) ?? 0) + 1
    );
  }

  const selectionKeys: string[] = [];
  for (const item of plan.items) {
    const remaining = remainingCounts.get(item.replayFingerprint) ?? 0;
    if (remaining <= 0) {
      continue;
    }

    selectionKeys.push(item.selectionKey);
    if (remaining === 1) {
      remainingCounts.delete(item.replayFingerprint);
    } else {
      remainingCounts.set(item.replayFingerprint, remaining - 1);
    }
  }

  return selectionKeys;
}

export function buildUserFilePackageDownloadName(
  filename: string,
  exportedAt?: string | Date
) {
  const iso =
    exportedAt instanceof Date
      ? exportedAt.toISOString()
      : (exportedAt ?? new Date().toISOString());
  const datePart = iso.slice(0, 10);
  const dotIndex = filename.lastIndexOf(".");
  const basename =
    dotIndex > 0 ? filename.slice(0, dotIndex) : filename || "attachment";
  const safeBasename = basename
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .slice(0, 48);

  return `yurritime-file-${datePart}-${safeBasename || "attachment"}.json`;
}

export function buildUserFilesPackageDownloadName(
  count: number,
  exportedAt?: string | Date
) {
  const iso =
    exportedAt instanceof Date
      ? exportedAt.toISOString()
      : (exportedAt ?? new Date().toISOString());
  const datePart = iso.slice(0, 10);
  return `yurritime-files-${datePart}-${count}.json`;
}
