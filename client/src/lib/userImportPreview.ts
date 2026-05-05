import { z } from "zod";
import { formatBytes } from "./formatBytes";

export type UserImportMode = "merge" | "replace";
export type UserImportPreviewRisk = "safe" | "caution" | "danger";

export type UserImportPreviewCounts = {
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

export type UserImportPreviewAttachments = {
  supported: boolean;
  mode: "embedded" | "omitted" | "unknown";
  totalFiles: number;
  totalBytes: number;
  embeddedFiles: number;
  missingFiles: number;
};

export type UserImportPreviewIssueCode =
  | "unsupported-format"
  | "unsafe-user-file-key"
  | "unsafe-attachment-key"
  | "duplicate-user-file-key"
  | "duplicate-attachment-key"
  | "malformed-attachment-content"
  | "malformed-attachment-fingerprint"
  | "malformed-attachment-missing-flag"
  | "malformed-attachment-size"
  | "missing-attachment-binary"
  | "omitted-attachment-bundle"
  | "legacy-export"
  | "replace-mode";

export type UserImportPreviewIssueSeverity = "warning" | "danger";

export type UserImportPreviewIssue = {
  code: UserImportPreviewIssueCode;
  severity: UserImportPreviewIssueSeverity;
  message: string;
  count: number;
  sampleKeys: string[];
  suggestedAction: string;
  blocking: boolean;
};

export type UserImportPreview = {
  valid: boolean;
  version: number | null;
  exportedAt: string | null;
  sourceUser: {
    openId: string | null;
    name: string | null;
    email: string | null;
    role: string | null;
  };
  counts: UserImportPreviewCounts;
  settingKeys: string[];
  attachments: UserImportPreviewAttachments;
  attachmentCoveragePercent: number | null;
  issues: UserImportPreviewIssue[];
  warnings: string[];
  riskLevel: UserImportPreviewRisk;
  summary: string;
  decisionHint: string;
  modeWarning: string;
  error: string | null;
};

export type UserImportPreviewMarkdownOptions = {
  filename?: string | null;
  mode?: UserImportMode;
  generatedAt?: string | Date;
};

const stringOrNullSchema = z.string().nullable().optional();

const userImportExportSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  exportedAt: z.string().min(1).optional(),
  user: z
    .object({
      openId: z.string().optional(),
      name: stringOrNullSchema,
      email: stringOrNullSchema,
      role: z.string().optional(),
    })
    .optional(),
  data: z
    .object({
      contests: z.array(z.unknown()).optional(),
      problems: z.array(z.unknown()).optional(),
      customRecords: z.array(z.unknown()).optional(),
      dailyGoals: z.array(z.unknown()).optional(),
      scheduleBlocks: z.array(z.unknown()).optional(),
      pomodoroSessions: z.array(z.unknown()).optional(),
      sleepRecords: z.array(z.unknown()).optional(),
      userSettings: z.array(z.unknown()).optional(),
      userFiles: z.array(z.unknown()).optional(),
    })
    .passthrough(),
  attachments: z
    .object({
      mode: z.enum(["embedded", "omitted"]).optional(),
      totalFiles: z.number().optional(),
      totalBytes: z.number().optional(),
      files: z.array(z.unknown()).optional(),
    })
    .optional(),
  warnings: z.array(z.string()).optional(),
});

const emptyCounts: UserImportPreviewCounts = {
  contests: 0,
  problems: 0,
  customRecords: 0,
  dailyGoals: 0,
  scheduleBlocks: 0,
  pomodoroSessions: 0,
  sleepRecords: 0,
  userSettings: 0,
  userFiles: 0,
  totalStructuredRecords: 0,
};

const ISSUE_SAMPLE_LIMIT = 5;
const ISSUE_SAMPLE_MAX_LENGTH = 96;

function countArray(value: unknown[] | undefined) {
  return Array.isArray(value) ? value.length : 0;
}

function getPreviewSettingKeys(value: unknown[] | undefined) {
  if (!Array.isArray(value)) return [];

  return Array.from(
    new Set(
      value
        .map(item =>
          item && typeof item === "object" && "key" in item
            ? (item as { key?: unknown }).key
            : null
        )
        .filter((key): key is string => typeof key === "string")
        .map(key => key.trim())
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right));
}

function sanitizeIssueSampleKey(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;

  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) return fallback;

  return normalized.length > ISSUE_SAMPLE_MAX_LENGTH
    ? `${normalized.slice(0, ISSUE_SAMPLE_MAX_LENGTH)}...`
    : normalized;
}

function pushIssueSample(target: string[], value: unknown, fallback = "未知") {
  if (target.length >= ISSUE_SAMPLE_LIMIT) return;

  const sample = sanitizeIssueSampleKey(value, fallback);
  if (!target.includes(sample)) {
    target.push(sample);
  }
}

function buildPreviewIssue(input: {
  code: UserImportPreviewIssueCode;
  severity: UserImportPreviewIssueSeverity;
  message: string;
  count: number;
  sampleKeys?: string[];
  suggestedAction: string;
  blocking?: boolean;
}): UserImportPreviewIssue {
  return {
    code: input.code,
    severity: input.severity,
    message: input.message,
    count: input.count,
    sampleKeys: input.sampleKeys ?? [],
    suggestedAction: input.suggestedAction,
    blocking: input.blocking ?? input.severity === "danger",
  };
}

function buildInvalidPreview(error: string): UserImportPreview {
  const issue = buildPreviewIssue({
    code: "unsupported-format",
    severity: "danger",
    message: error,
    count: 1,
    suggestedAction: "重新选择从 YurriTime 数据安全页导出的用户 JSON 文件。",
  });

  return {
    valid: false,
    version: null,
    exportedAt: null,
    sourceUser: {
      openId: null,
      name: null,
      email: null,
      role: null,
    },
    counts: emptyCounts,
    settingKeys: [],
    attachments: {
      supported: false,
      mode: "unknown",
      totalFiles: 0,
      totalBytes: 0,
      embeddedFiles: 0,
      missingFiles: 0,
    },
    attachmentCoveragePercent: null,
    issues: [issue],
    warnings: [error],
    riskLevel: "danger",
    summary: "这不是受支持的 YurriTime 用户导出文件。",
    decisionHint:
      "无法导入：文件结构不受支持，请重新选择 YurriTime 导出的用户 JSON。",
    modeWarning: "请重新选择从 YurriTime 数据安全页导出的用户 JSON。",
    error,
  };
}

function buildModeWarning(
  mode: UserImportMode,
  counts: UserImportPreviewCounts
) {
  if (mode === "replace") {
    return `替换导入会先清空当前用户的结构化数据和文件记录，再写入此包中的 ${counts.totalStructuredRecords} 条结构化记录。执行前建议先创建本地快照。`;
  }

  return `合并导入会在现有数据上追加此包中的 ${counts.totalStructuredRecords} 条结构化记录；如果重复导入同一文件，可能出现重复记录。`;
}

function formatImportModeLabel(mode: UserImportMode) {
  return mode === "replace" ? "替换导入" : "合并导入";
}

function formatImportRiskLabel(risk: UserImportPreviewRisk) {
  switch (risk) {
    case "safe":
      return "风险较低";
    case "caution":
      return "需要谨慎";
    case "danger":
    default:
      return "高风险";
  }
}

function buildSummary(
  counts: UserImportPreviewCounts,
  attachments: UserImportPreviewAttachments
) {
  const parts = [
    `${counts.totalStructuredRecords} 条结构化记录`,
    `${counts.userSettings} 项设置`,
    `${counts.userFiles} 个文件记录`,
  ];

  if (attachments.mode === "embedded") {
    parts.push(
      `${attachments.embeddedFiles} 个附件二进制，约 ${formatBytes(attachments.totalBytes)}`
    );
  } else if (attachments.mode === "omitted") {
    parts.push("附件二进制未嵌入");
  }

  return parts.join(" · ");
}

function buildDecisionHint(input: {
  mode: UserImportMode;
  version: number;
  counts: UserImportPreviewCounts;
  attachments: UserImportPreviewAttachments;
  invalidUserFileKeys: number;
  invalidAttachmentEntries: number;
  duplicateUserFileKeys: number;
  duplicateAttachmentKeys: number;
}) {
  if (
    input.invalidUserFileKeys > 0 ||
    input.invalidAttachmentEntries > 0 ||
    input.duplicateUserFileKeys > 0 ||
    input.duplicateAttachmentKeys > 0
  ) {
    return "不要直接导入：导出包中的文件记录或附件条目结构异常或存在重复 fileKey，可能导致文件内容无法可靠恢复。请从原设备重新导出完整包。";
  }

  if (input.counts.userFiles > 0 && input.attachments.mode !== "embedded") {
    return `不要直接导入：导出包包含 ${input.counts.userFiles} 个文件记录，但没有嵌入附件二进制；请重新导出包含附件的完整包。`;
  }

  if (input.attachments.missingFiles > 0) {
    return `不要直接导入：导出包有 ${input.attachments.missingFiles} 个文件记录找不到可恢复的附件二进制，请从原设备重新导出完整包，或改用便携备份包恢复。`;
  }

  if (input.version === 1) {
    return "谨慎导入：这是旧版导出包，不会恢复附件二进制；如需要文件内容，请优先寻找 V2 完整导出。";
  }

  if (input.mode === "replace") {
    return `谨慎导入：替换模式会覆盖当前用户数据。建议先创建本地快照，再导入 ${input.counts.totalStructuredRecords} 条结构化记录。`;
  }

  if (
    input.counts.totalStructuredRecords === 0 &&
    input.counts.userFiles === 0
  ) {
    return "可导入但内容很少：导出包没有结构化记录或文件记录，请确认是否选错文件。";
  }

  return `可合并导入：将追加 ${input.counts.totalStructuredRecords} 条结构化记录和 ${input.counts.userFiles} 个文件记录；重复导入同一文件可能产生重复记录。`;
}

function normalizePreviewFileKey(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return null;
  }

  const normalizedSeparators = value.trim().replace(/\\/g, "/");
  if (normalizedSeparators.startsWith("/")) {
    return null;
  }

  const segments = normalizedSeparators
    .split("/")
    .filter(segment => segment.length > 0 && segment !== ".");
  if (segments.length === 0 || segments.some(segment => segment === "..")) {
    return null;
  }

  return segments.join("/");
}

function getPreviewUserFileKeys(userFiles: unknown[] | undefined) {
  const keys: string[] = [];
  let invalidKeys = 0;
  const seenKeys = new Set<string>();
  const duplicateKeys = new Set<string>();
  const invalidKeySamples: string[] = [];
  const duplicateKeySamples: string[] = [];

  for (const file of userFiles ?? []) {
    if (!file || typeof file !== "object") {
      invalidKeys += 1;
      pushIssueSample(invalidKeySamples, null, "非对象文件记录");
      continue;
    }

    const key = normalizePreviewFileKey(
      (file as { fileKey?: unknown }).fileKey
    );
    if (!key) {
      invalidKeys += 1;
      pushIssueSample(
        invalidKeySamples,
        (file as { fileKey?: unknown }).fileKey,
        "缺少 fileKey"
      );
      continue;
    }

    if (seenKeys.has(key)) {
      duplicateKeys.add(key);
      pushIssueSample(duplicateKeySamples, key);
    } else {
      seenKeys.add(key);
    }
    keys.push(key);
  }

  return {
    keys,
    invalidKeys,
    invalidKeySamples,
    duplicateKeys: duplicateKeys.size,
    duplicateKeySamples,
  };
}

function readNonNegativeFiniteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function readNonNegativeInteger(value: unknown) {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    Number.isFinite(value) &&
    value >= 0
    ? value
    : null;
}

function decodePreviewBase64Strict(value: string) {
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    return null;
  }

  try {
    const decoded = atob(value);
    if (btoa(decoded) !== value) {
      return null;
    }
    return decoded.length;
  } catch {
    return null;
  }
}

function isValidPreviewSha256(value: unknown) {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
}

function summarizePreviewAttachments(input: {
  version: number;
  userFileKeys: string[];
  invalidUserFileKeys: number;
  duplicateUserFileKeys: number;
  attachments?: {
    mode?: "embedded" | "omitted";
    totalFiles?: number;
    totalBytes?: number;
    files?: unknown[];
  };
}) {
  const safetyWarnings: string[] = [];

  if (input.version !== 2) {
    return {
      attachments: {
        supported: false,
        mode: "omitted" as const,
        totalFiles: 0,
        totalBytes: 0,
        embeddedFiles: 0,
        missingFiles: 0,
      },
      attachmentCoveragePercent: null,
      safetyWarnings,
      invalidAttachmentEntries: 0,
      duplicateAttachmentKeys: 0,
      invalidAttachmentKeys: 0,
      invalidAttachmentKeySamples: [] as string[],
      malformedAttachmentContentCount: 0,
      malformedAttachmentContentSamples: [] as string[],
      malformedAttachmentFingerprintCount: 0,
      malformedAttachmentFingerprintSamples: [] as string[],
      malformedAttachmentMissingFlagCount: 0,
      malformedAttachmentMissingFlagSamples: [] as string[],
      malformedAttachmentSizeCount: 0,
      malformedAttachmentSizeSamples: [] as string[],
      duplicateAttachmentKeySamples: [] as string[],
      missingAttachmentEntries: 0,
      missingAttachmentEntrySamples: [] as string[],
      missingUserFileKeySamples: [] as string[],
      hasAttachmentIntegrityRisk:
        input.invalidUserFileKeys > 0 || input.duplicateUserFileKeys > 0,
    };
  }

  const attachmentFiles = input.attachments?.files ?? [];
  const usableAttachmentByKey = new Map<string, true>();
  let missingAttachmentEntries = 0;
  let invalidAttachmentEntries = 0;
  let invalidAttachmentKeys = 0;
  let malformedAttachmentContentCount = 0;
  let malformedAttachmentFingerprintCount = 0;
  let malformedAttachmentMissingFlagCount = 0;
  let malformedAttachmentSizeCount = 0;
  const seenAttachmentKeys = new Set<string>();
  const duplicateAttachmentKeys = new Set<string>();
  const invalidAttachmentKeySamples: string[] = [];
  const malformedAttachmentContentSamples: string[] = [];
  const malformedAttachmentFingerprintSamples: string[] = [];
  const malformedAttachmentMissingFlagSamples: string[] = [];
  const malformedAttachmentSizeSamples: string[] = [];
  const duplicateAttachmentKeySamples: string[] = [];
  const missingAttachmentEntrySamples: string[] = [];

  for (const file of attachmentFiles) {
    if (!file || typeof file !== "object") {
      invalidAttachmentEntries += 1;
      invalidAttachmentKeys += 1;
      pushIssueSample(invalidAttachmentKeySamples, null, "非对象附件条目");
      continue;
    }

    const candidate = file as {
      fileKey?: unknown;
      contentBase64?: unknown;
      missing?: unknown;
      sha256?: unknown;
      size?: unknown;
    };
    const fileKey = normalizePreviewFileKey(candidate.fileKey);

    if (!fileKey) {
      invalidAttachmentEntries += 1;
      invalidAttachmentKeys += 1;
      pushIssueSample(
        invalidAttachmentKeySamples,
        candidate.fileKey,
        "缺少 fileKey"
      );
      continue;
    }

    if (seenAttachmentKeys.has(fileKey)) {
      duplicateAttachmentKeys.add(fileKey);
      pushIssueSample(duplicateAttachmentKeySamples, fileKey);
    } else {
      seenAttachmentKeys.add(fileKey);
    }

    if (typeof candidate.missing !== "boolean") {
      invalidAttachmentEntries += 1;
      malformedAttachmentMissingFlagCount += 1;
      pushIssueSample(malformedAttachmentMissingFlagSamples, fileKey);
      continue;
    }

    const declaredSize = readNonNegativeInteger(candidate.size);
    if (declaredSize == null) {
      invalidAttachmentEntries += 1;
      malformedAttachmentSizeCount += 1;
      pushIssueSample(malformedAttachmentSizeSamples, fileKey);
      continue;
    }

    if (candidate.missing === true || candidate.contentBase64 == null) {
      missingAttachmentEntries += 1;
      pushIssueSample(missingAttachmentEntrySamples, fileKey);
      continue;
    }

    if (typeof candidate.contentBase64 !== "string") {
      invalidAttachmentEntries += 1;
      malformedAttachmentContentCount += 1;
      pushIssueSample(malformedAttachmentContentSamples, fileKey);
      continue;
    }
    const decodedSize = decodePreviewBase64Strict(candidate.contentBase64);
    if (decodedSize == null) {
      invalidAttachmentEntries += 1;
      malformedAttachmentContentCount += 1;
      pushIssueSample(malformedAttachmentContentSamples, fileKey);
      continue;
    }
    if (decodedSize !== declaredSize) {
      invalidAttachmentEntries += 1;
      malformedAttachmentSizeCount += 1;
      pushIssueSample(malformedAttachmentSizeSamples, fileKey);
      continue;
    }
    if (candidate.sha256 != null && !isValidPreviewSha256(candidate.sha256)) {
      invalidAttachmentEntries += 1;
      malformedAttachmentFingerprintCount += 1;
      pushIssueSample(malformedAttachmentFingerprintSamples, fileKey);
      continue;
    }

    usableAttachmentByKey.set(fileKey, true);
  }

  const matchedUserFileRecords = input.userFileKeys.filter(key =>
    usableAttachmentByKey.has(key)
  ).length;
  const missingFiles =
    input.userFileKeys.length -
    matchedUserFileRecords +
    input.invalidUserFileKeys;
  const declaredTotalFiles = readNonNegativeFiniteNumber(
    input.attachments?.totalFiles
  );
  const totalFiles =
    declaredTotalFiles ??
    Math.max(input.userFileKeys.length, attachmentFiles.length);
  const declaredTotalBytes = readNonNegativeFiniteNumber(
    input.attachments?.totalBytes
  );
  const attachments: UserImportPreviewAttachments = {
    supported: true,
    mode: input.attachments?.mode ?? "omitted",
    totalFiles,
    totalBytes: declaredTotalBytes ?? 0,
    embeddedFiles: matchedUserFileRecords,
    missingFiles,
  };
  const attachmentCoveragePercent =
    input.userFileKeys.length + input.invalidUserFileKeys === 0
      ? null
      : Math.min(
          100,
          Math.max(
            0,
            (matchedUserFileRecords /
              (input.userFileKeys.length + input.invalidUserFileKeys)) *
              100
          )
        );

  if (input.invalidUserFileKeys > 0) {
    safetyWarnings.push(
      `有 ${input.invalidUserFileKeys} 个文件记录缺少有效或安全 fileKey，导入时无法可靠恢复文件内容。`
    );
  }
  if (input.duplicateUserFileKeys > 0) {
    safetyWarnings.push(
      `有 ${input.duplicateUserFileKeys} 个文件记录 fileKey 重复，导入后可能指向错误附件或产生重复文件。`
    );
  }
  if (invalidAttachmentEntries > 0) {
    safetyWarnings.push(
      `有 ${invalidAttachmentEntries} 个附件条目结构异常，已按缺失二进制处理。`
    );
  }
  if (duplicateAttachmentKeys.size > 0) {
    safetyWarnings.push(
      `有 ${duplicateAttachmentKeys.size} 个附件 fileKey 重复，系统无法可靠判断应恢复哪一个二进制。`
    );
  }
  if (missingAttachmentEntries > 0) {
    safetyWarnings.push(
      `导出包内有 ${missingAttachmentEntries} 个附件条目标记为缺失或没有二进制内容。`
    );
  }
  if (
    declaredTotalFiles != null &&
    declaredTotalFiles !== attachmentFiles.length
  ) {
    safetyWarnings.push(
      `附件声明数量为 ${declaredTotalFiles}，实际附件条目为 ${attachmentFiles.length}，覆盖率已改按文件记录匹配计算。`
    );
  }
  if (declaredTotalFiles == null && input.attachments?.totalFiles != null) {
    safetyWarnings.push("附件声明数量无效，已忽略该字段并按文件记录重新计算。");
  }
  if (declaredTotalBytes == null && input.attachments?.totalBytes != null) {
    safetyWarnings.push("附件声明体积无效，已忽略该字段。");
  }
  if (missingFiles > 0) {
    safetyWarnings.push(
      `有 ${missingFiles} 个文件记录找不到匹配的可恢复附件二进制。`
    );
  }
  const missingUserFileKeySamples: string[] = [];
  for (const key of input.userFileKeys) {
    if (usableAttachmentByKey.has(key)) continue;
    pushIssueSample(missingUserFileKeySamples, key);
  }

  return {
    attachments,
    attachmentCoveragePercent,
    safetyWarnings,
    invalidAttachmentEntries,
    invalidAttachmentKeys,
    invalidAttachmentKeySamples,
    malformedAttachmentContentCount,
    malformedAttachmentContentSamples,
    malformedAttachmentFingerprintCount,
    malformedAttachmentFingerprintSamples,
    malformedAttachmentMissingFlagCount,
    malformedAttachmentMissingFlagSamples,
    malformedAttachmentSizeCount,
    malformedAttachmentSizeSamples,
    duplicateAttachmentKeySamples,
    missingAttachmentEntries,
    missingAttachmentEntrySamples,
    missingUserFileKeySamples,
    hasAttachmentIntegrityRisk:
      input.invalidUserFileKeys > 0 ||
      invalidAttachmentEntries > 0 ||
      input.duplicateUserFileKeys > 0 ||
      duplicateAttachmentKeys.size > 0 ||
      missingFiles > 0,
    duplicateAttachmentKeys: duplicateAttachmentKeys.size,
  };
}

function buildUserImportPreviewIssues(input: {
  mode: UserImportMode;
  version: number;
  counts: UserImportPreviewCounts;
  attachments: UserImportPreviewAttachments;
  userFileKeySummary: ReturnType<typeof getPreviewUserFileKeys>;
  attachmentSummary: ReturnType<typeof summarizePreviewAttachments>;
}) {
  const issues: UserImportPreviewIssue[] = [];

  if (input.userFileKeySummary.invalidKeys > 0) {
    issues.push(
      buildPreviewIssue({
        code: "unsafe-user-file-key",
        severity: "danger",
        message: `有 ${input.userFileKeySummary.invalidKeys} 个文件记录缺少有效或安全 fileKey，导入时无法可靠恢复文件内容。`,
        count: input.userFileKeySummary.invalidKeys,
        sampleKeys: input.userFileKeySummary.invalidKeySamples,
        suggestedAction:
          "不要导入这个包；请从原设备重新导出完整用户包，并避免手工修改 fileKey。",
      })
    );
  }

  if (input.userFileKeySummary.duplicateKeys > 0) {
    issues.push(
      buildPreviewIssue({
        code: "duplicate-user-file-key",
        severity: "danger",
        message: `有 ${input.userFileKeySummary.duplicateKeys} 个文件记录 fileKey 重复，导入后可能指向错误附件或产生重复文件。`,
        count: input.userFileKeySummary.duplicateKeys,
        sampleKeys: input.userFileKeySummary.duplicateKeySamples,
        suggestedAction:
          "不要导入这个包；请从原设备重新导出，确认导出包没有重复文件记录。",
      })
    );
  }

  if (input.attachmentSummary.invalidAttachmentKeys > 0) {
    issues.push(
      buildPreviewIssue({
        code: "unsafe-attachment-key",
        severity: "danger",
        message: `有 ${input.attachmentSummary.invalidAttachmentKeys} 个附件条目的 fileKey 不安全或无效。`,
        count: input.attachmentSummary.invalidAttachmentKeys,
        sampleKeys: input.attachmentSummary.invalidAttachmentKeySamples,
        suggestedAction:
          "不要导入这个包；请重新导出完整包，避免附件路径穿越或绝对路径进入导入流程。",
      })
    );
  }

  if (input.attachmentSummary.malformedAttachmentContentCount > 0) {
    issues.push(
      buildPreviewIssue({
        code: "malformed-attachment-content",
        severity: "danger",
        message: `有 ${input.attachmentSummary.malformedAttachmentContentCount} 个附件二进制内容不是合法 base64。`,
        count: input.attachmentSummary.malformedAttachmentContentCount,
        sampleKeys: input.attachmentSummary.malformedAttachmentContentSamples,
        suggestedAction:
          "不要导入这个包；请从原设备重新导出包含附件的 V2 完整包。",
      })
    );
  }

  if (input.attachmentSummary.malformedAttachmentFingerprintCount > 0) {
    issues.push(
      buildPreviewIssue({
        code: "malformed-attachment-fingerprint",
        severity: "danger",
        message: `有 ${input.attachmentSummary.malformedAttachmentFingerprintCount} 个附件 sha256 指纹格式无效。`,
        count: input.attachmentSummary.malformedAttachmentFingerprintCount,
        sampleKeys:
          input.attachmentSummary.malformedAttachmentFingerprintSamples,
        suggestedAction:
          "不要导入这个包；请重新导出，或改用可信的本地快照/便携备份包恢复。",
      })
    );
  }

  if (input.attachmentSummary.malformedAttachmentMissingFlagCount > 0) {
    issues.push(
      buildPreviewIssue({
        code: "malformed-attachment-missing-flag",
        severity: "danger",
        message: `有 ${input.attachmentSummary.malformedAttachmentMissingFlagCount} 个附件 missing 标记不是布尔值。`,
        count: input.attachmentSummary.malformedAttachmentMissingFlagCount,
        sampleKeys:
          input.attachmentSummary.malformedAttachmentMissingFlagSamples,
        suggestedAction:
          "不要导入这个包；请重新导出完整包，避免手工修改附件缺失标记。",
      })
    );
  }

  if (input.attachmentSummary.malformedAttachmentSizeCount > 0) {
    issues.push(
      buildPreviewIssue({
        code: "malformed-attachment-size",
        severity: "danger",
        message: `有 ${input.attachmentSummary.malformedAttachmentSizeCount} 个附件声明大小无效或与二进制内容不一致。`,
        count: input.attachmentSummary.malformedAttachmentSizeCount,
        sampleKeys: input.attachmentSummary.malformedAttachmentSizeSamples,
        suggestedAction:
          "不要导入这个包；请从原设备重新导出，让 size 与真实附件字节数保持一致。",
      })
    );
  }

  if (input.attachmentSummary.duplicateAttachmentKeys > 0) {
    issues.push(
      buildPreviewIssue({
        code: "duplicate-attachment-key",
        severity: "danger",
        message: `有 ${input.attachmentSummary.duplicateAttachmentKeys} 个附件 fileKey 重复，系统无法可靠判断应恢复哪一个二进制。`,
        count: input.attachmentSummary.duplicateAttachmentKeys,
        sampleKeys: input.attachmentSummary.duplicateAttachmentKeySamples,
        suggestedAction:
          "不要导入这个包；请重新导出完整包，确认同一个 fileKey 只对应一个附件二进制。",
      })
    );
  }

  if (input.counts.userFiles > 0 && input.attachments.mode !== "embedded") {
    issues.push(
      buildPreviewIssue({
        code: "omitted-attachment-bundle",
        severity: "danger",
        message: "导出包包含文件记录，但没有嵌入附件二进制。",
        count: input.counts.userFiles,
        suggestedAction:
          "请重新导出包含附件的 V2 完整用户包，或改用便携备份包恢复文件内容。",
      })
    );
  }

  if (input.attachments.missingFiles > 0) {
    issues.push(
      buildPreviewIssue({
        code: "missing-attachment-binary",
        severity: "danger",
        message: `有 ${input.attachments.missingFiles} 个文件记录缺少可恢复附件二进制。`,
        count: input.attachments.missingFiles,
        sampleKeys: [
          ...input.attachmentSummary.missingUserFileKeySamples,
          ...input.attachmentSummary.missingAttachmentEntrySamples,
        ].slice(0, ISSUE_SAMPLE_LIMIT),
        suggestedAction:
          "不要直接导入；请从原设备重新导出完整包，或先确认这些文件内容不需要恢复。",
      })
    );
  }

  if (input.version === 1) {
    issues.push(
      buildPreviewIssue({
        code: "legacy-export",
        severity: "warning",
        message: "这是旧版 V1 导出，文件附件不会随用户导入恢复。",
        count: 1,
        suggestedAction:
          "如需要恢复附件，请优先寻找 V2 完整用户包或便携备份包。",
        blocking: false,
      })
    );
  }

  if (input.mode === "replace") {
    issues.push(
      buildPreviewIssue({
        code: "replace-mode",
        severity: "warning",
        message: "替换导入会覆盖当前用户数据，建议先创建本地快照。",
        count: 1,
        suggestedAction: "继续前先创建本地快照；确认无误后再使用替换导入。",
        blocking: false,
      })
    );
  }

  return issues;
}

export function buildUserImportPreview(
  payload: unknown,
  mode: UserImportMode
): UserImportPreview {
  const parsed = userImportExportSchema.safeParse(payload);

  if (!parsed.success) {
    return buildInvalidPreview("文件结构不符合 YurriTime 用户导出格式。");
  }

  const data = parsed.data.data;
  const settingKeys = getPreviewSettingKeys(data.userSettings);
  const counts: UserImportPreviewCounts = {
    contests: countArray(data.contests),
    problems: countArray(data.problems),
    customRecords: countArray(data.customRecords),
    dailyGoals: countArray(data.dailyGoals),
    scheduleBlocks: countArray(data.scheduleBlocks),
    pomodoroSessions: countArray(data.pomodoroSessions),
    sleepRecords: countArray(data.sleepRecords),
    userSettings: countArray(data.userSettings),
    userFiles: countArray(data.userFiles),
    totalStructuredRecords:
      countArray(data.contests) +
      countArray(data.problems) +
      countArray(data.customRecords) +
      countArray(data.dailyGoals) +
      countArray(data.scheduleBlocks) +
      countArray(data.pomodoroSessions) +
      countArray(data.sleepRecords),
  };
  const userFileKeySummary = getPreviewUserFileKeys(data.userFiles);
  const attachmentSummary = summarizePreviewAttachments({
    version: parsed.data.version,
    userFileKeys: userFileKeySummary.keys,
    invalidUserFileKeys: userFileKeySummary.invalidKeys,
    duplicateUserFileKeys: userFileKeySummary.duplicateKeys,
    attachments: parsed.data.attachments,
  });
  const { attachments, attachmentCoveragePercent } = attachmentSummary;
  const warnings = [
    ...attachmentSummary.safetyWarnings,
    ...(parsed.data.warnings ?? []),
  ];
  const issues = buildUserImportPreviewIssues({
    mode,
    version: parsed.data.version,
    counts,
    attachments,
    userFileKeySummary,
    attachmentSummary,
  });

  if (parsed.data.version === 1) {
    warnings.push("这是旧版 V1 导出，文件附件不会随用户导入恢复。");
  }
  if (counts.userFiles > 0 && attachments.mode !== "embedded") {
    warnings.push("导出包包含文件记录，但没有嵌入附件二进制。");
  }
  if (attachments.missingFiles > 0) {
    warnings.push(
      `有 ${attachments.missingFiles} 个文件记录缺少可恢复附件二进制。`
    );
  }
  if (mode === "replace") {
    warnings.push("替换导入会覆盖当前用户数据，建议先创建本地快照。");
  }

  let riskLevel: UserImportPreviewRisk = "safe";
  if (mode === "replace" || parsed.data.version === 1) {
    riskLevel = "caution";
  }
  if (
    (counts.userFiles > 0 && attachments.mode !== "embedded") ||
    attachmentSummary.hasAttachmentIntegrityRisk ||
    hasBlockingUserImportPreviewIssues({ issues })
  ) {
    riskLevel = "danger";
  }

  return {
    valid: true,
    version: parsed.data.version,
    exportedAt: parsed.data.exportedAt ?? null,
    sourceUser: {
      openId: parsed.data.user?.openId ?? null,
      name: parsed.data.user?.name ?? null,
      email: parsed.data.user?.email ?? null,
      role: parsed.data.user?.role ?? null,
    },
    counts,
    settingKeys,
    attachments,
    attachmentCoveragePercent,
    issues,
    warnings,
    riskLevel,
    summary: buildSummary(counts, attachments),
    decisionHint: buildDecisionHint({
      mode,
      version: parsed.data.version,
      counts,
      attachments,
      invalidUserFileKeys: userFileKeySummary.invalidKeys,
      invalidAttachmentEntries: attachmentSummary.invalidAttachmentEntries,
      duplicateUserFileKeys: userFileKeySummary.duplicateKeys,
      duplicateAttachmentKeys: attachmentSummary.duplicateAttachmentKeys,
    }),
    modeWarning: buildModeWarning(mode, counts),
    error: null,
  };
}

export function hasBlockingUserImportPreviewIssues(
  preview: Pick<UserImportPreview, "issues">
) {
  return preview.issues.some(
    issue => issue.blocking || issue.severity === "danger"
  );
}

export function parseUserImportPreviewPayload(text: string) {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("JSON 解析失败，请确认选择的是有效 JSON 文件。");
  }
}

function normalizeMarkdownValue(value: string | number | null | undefined) {
  if (value == null || value === "") {
    return "未知";
  }

  return String(value).replace(/\s+/g, " ").trim();
}

function formatPreviewCoverage(value: number | null) {
  return value == null ? "无文件记录" : `${value.toFixed(0)}%`;
}

export function formatUserImportPreviewMarkdown(
  preview: UserImportPreview,
  options: UserImportPreviewMarkdownOptions = {}
) {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());
  const restorableFiles = preview.attachments.embeddedFiles;
  const skippedFiles = Math.max(0, preview.counts.userFiles - restorableFiles);
  const warnings =
    preview.warnings.length > 0
      ? preview.warnings.map(warning => `- ${normalizeMarkdownValue(warning)}`)
      : ["- 无"];
  const issues =
    preview.issues.length > 0
      ? preview.issues.flatMap(issue => {
          const samples =
            issue.sampleKeys.length > 0
              ? ` 样例：${issue.sampleKeys.join("、")}`
              : "";
          return [
            `- [${issue.severity}] ${issue.message}（数量：${issue.count}）${samples}`,
            `  建议：${issue.suggestedAction}`,
          ];
        })
      : ["- 无"];

  return [
    "# YurriTime 用户导入预检报告",
    "",
    "## 基本信息",
    `- 文件名：${normalizeMarkdownValue(options.filename)}`,
    `- 生成时间：${normalizeMarkdownValue(generatedAt)}`,
    `- 导入模式：${options.mode ? formatImportModeLabel(options.mode) : "未知"}`,
    `- 风险等级：${formatImportRiskLabel(preview.riskLevel)}`,
    `- 导出版本：${normalizeMarkdownValue(preview.version)}`,
    `- 导出时间：${normalizeMarkdownValue(preview.exportedAt)}`,
    `- 来源用户：${normalizeMarkdownValue(
      preview.sourceUser.name ?? preview.sourceUser.openId
    )}`,
    "",
    "## 数据概览",
    `- 结构化记录：${preview.counts.totalStructuredRecords}`,
    `- 设置项：${preview.counts.userSettings}`,
    `- 文件记录：${preview.counts.userFiles}`,
    `- 算法记录：${preview.counts.contests} 场 / ${preview.counts.problems} 题`,
    `- 自定义记录：${preview.counts.customRecords}`,
    `- 日程 / 番茄 / 睡眠：${preview.counts.scheduleBlocks} / ${preview.counts.pomodoroSessions} / ${preview.counts.sleepRecords}`,
    "",
    "## 附件恢复",
    `- 附件模式：${preview.attachments.mode}`,
    `- 附件覆盖：${formatPreviewCoverage(preview.attachmentCoveragePercent)}`,
    `- 可恢复文件：${restorableFiles}`,
    `- 可能跳过文件：${skippedFiles}`,
    `- 声明附件数：${preview.attachments.totalFiles}`,
    `- 声明附件体积：${formatBytes(preview.attachments.totalBytes)}`,
    "",
    "## 导入建议",
    `- ${normalizeMarkdownValue(preview.decisionHint)}`,
    `- ${normalizeMarkdownValue(preview.modeWarning)}`,
    "",
    "## 结构化问题",
    ...issues,
    "",
    "## 预检提醒",
    ...warnings,
    "",
  ].join("\n");
}

export function formatUserImportPreviewJson(
  preview: UserImportPreview,
  options: UserImportPreviewMarkdownOptions = {}
) {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());
  const restorableFiles = preview.attachments.embeddedFiles;
  const skippedFiles = Math.max(0, preview.counts.userFiles - restorableFiles);

  return JSON.stringify(
    {
      schema: "yurritime.userImportPreview.v1",
      file: {
        filename: options.filename ?? null,
        generatedAt,
        importMode: options.mode ?? null,
      },
      source: {
        version: preview.version,
        exportedAt: preview.exportedAt,
        openId: preview.sourceUser.openId,
        name: preview.sourceUser.name,
        role: preview.sourceUser.role,
        hasEmail: Boolean(preview.sourceUser.email),
      },
      result: {
        valid: preview.valid,
        riskLevel: preview.riskLevel,
        error: preview.error,
      },
      counts: preview.counts,
      attachments: {
        ...preview.attachments,
        coveragePercent: preview.attachmentCoveragePercent,
        restorableFiles,
        skippedFiles,
      },
      recommendation: {
        decisionHint: preview.decisionHint,
        modeWarning: preview.modeWarning,
        shouldImportDirectly:
          preview.valid &&
          preview.riskLevel !== "danger" &&
          !hasBlockingUserImportPreviewIssues(preview),
      },
      issues: preview.issues,
      warnings: preview.warnings,
    },
    null,
    2
  );
}

export function formatUserImportPreviewAiPrompt(
  preview: UserImportPreview,
  options: UserImportPreviewMarkdownOptions = {}
) {
  return [
    "你是 YurriTime 本地数据安全助手。请基于下面的用户导入预检报告，给出保守、可执行的恢复建议。",
    "",
    "要求：",
    "- 先判断是否可以继续导入。",
    "- 如果存在高风险，说明风险原因和最安全的替代方案。",
    "- 不要建议用户手工修改 YurriTime 数据文件，除非明确说明已先创建本地快照。",
    "- 如果附件可能丢失，优先建议从原设备重新导出完整 V2 用户包或使用便携备份包。",
    "- 输出用中文，分为“结论、原因、操作步骤、仍需确认的问题”。",
    "",
    "预检报告：",
    "",
    formatUserImportPreviewMarkdown(preview, options),
  ].join("\n");
}
