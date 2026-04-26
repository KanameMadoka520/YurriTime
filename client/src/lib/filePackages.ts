import { z } from "zod";

const userFilePackageEntrySchema = z.object({
  filename: z.string().min(1).max(256),
  mimeType: z.string().max(256).nullable().default(null),
  size: z.number().int().min(0),
  category: z.string().max(64).nullable().default(null),
  notes: z.string().max(4000).nullable().default(null),
  createdAt: z.string().min(1).max(64).nullable().default(null),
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
  }),
  attachment: z.object({
    contentBase64: z.string().min(1),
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
  total: number;
  duplicateCount: number;
  importCount: number;
  items: Array<
    UserFilePackageEntry & {
      selectionKey: string;
      fingerprint: string;
      replayFingerprint: string;
      duplicate: boolean;
    }
  >;
};

export const USER_FILE_IMPORT_UNCATEGORIZED_KEY = "__uncategorized__";

export function createUserFilePackage(input: {
  filename: string;
  mimeType?: string | null;
  size: number;
  category?: string | null;
  notes?: string | null;
  createdAt?: string | null;
  contentBase64: string;
  exportedAt?: string | Date;
}) {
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
    },
    attachment: {
      contentBase64: input.contentBase64,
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
    files: input.files,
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
          contentBase64: single.data.attachment.contentBase64,
        }),
      ],
    };
  }

  const bundle = userFilesPackageSchema.parse(parsed);
  return {
    source: "bundle",
    exportedAt: bundle.exportedAt,
    files: bundle.files,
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
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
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
}): UserFileImportPlan {
  const deduplicate = input.deduplicate ?? true;
  const existingFingerprints = new Set(
    input.existingFiles.map(getUserFilePackageFingerprint)
  );
  const importedFingerprints = new Set<string>();
  const items = input.importedFiles.map((file, index) => {
    const fingerprint = getUserFilePackageFingerprint(file);
    const replayFingerprint = getUserFilePackageReplayFingerprint(file);
    const duplicate =
      deduplicate &&
      (existingFingerprints.has(fingerprint) ||
        importedFingerprints.has(fingerprint));

    if (!duplicate) {
      importedFingerprints.add(fingerprint);
    }

    return {
      ...file,
      selectionKey: `${fingerprint}::${index}`,
      fingerprint,
      replayFingerprint,
      duplicate,
    };
  });

  return {
    total: items.length,
    duplicateCount: items.filter(item => item.duplicate).length,
    importCount: items.filter(item => !item.duplicate).length,
    items,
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
      : exportedAt ?? new Date().toISOString();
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
      : exportedAt ?? new Date().toISOString();
  const datePart = iso.slice(0, 10);
  return `yurritime-files-${datePart}-${count}.json`;
}
