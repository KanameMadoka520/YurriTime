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
  attachments: UserImportPreviewAttachments;
  attachmentCoveragePercent: number | null;
  warnings: string[];
  riskLevel: UserImportPreviewRisk;
  summary: string;
  decisionHint: string;
  modeWarning: string;
  error: string | null;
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

function countArray(value: unknown[] | undefined) {
  return Array.isArray(value) ? value.length : 0;
}

function buildInvalidPreview(error: string): UserImportPreview {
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
    attachments: {
      supported: false,
      mode: "unknown",
      totalFiles: 0,
      totalBytes: 0,
      embeddedFiles: 0,
      missingFiles: 0,
    },
    attachmentCoveragePercent: null,
    warnings: [error],
    riskLevel: "danger",
    summary: "这不是受支持的 YurriTime 用户导出文件。",
    decisionHint:
      "无法导入：文件结构不受支持，请重新选择 YurriTime 导出的用户 JSON。",
    modeWarning: "请重新选择从 YurriTime 数据安全页导出的用户 JSON。",
    error,
  };
}

function isMissingAttachmentFile(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { missing?: unknown; contentBase64?: unknown };
  return candidate.missing === true || candidate.contentBase64 == null;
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
}) {
  if (input.attachments.missingFiles > 0) {
    return `不要直接导入：导出包有 ${input.attachments.missingFiles} 个附件缺少二进制内容，请从原设备重新导出完整包，或改用便携备份包恢复。`;
  }

  if (input.counts.userFiles > 0 && input.attachments.mode !== "embedded") {
    return `不要直接导入：导出包包含 ${input.counts.userFiles} 个文件记录，但没有嵌入附件二进制；请重新导出包含附件的完整包。`;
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

export function buildUserImportPreview(
  payload: unknown,
  mode: UserImportMode
): UserImportPreview {
  const parsed = userImportExportSchema.safeParse(payload);

  if (!parsed.success) {
    return buildInvalidPreview("文件结构不符合 YurriTime 用户导出格式。");
  }

  const data = parsed.data.data;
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
  const attachmentFiles = parsed.data.attachments?.files ?? [];
  const missingFiles = attachmentFiles.filter(isMissingAttachmentFile).length;
  const attachments: UserImportPreviewAttachments = {
    supported: parsed.data.version === 2,
    mode:
      parsed.data.version === 2
        ? (parsed.data.attachments?.mode ?? "omitted")
        : "omitted",
    totalFiles:
      parsed.data.version === 2
        ? (parsed.data.attachments?.totalFiles ?? attachmentFiles.length)
        : 0,
    totalBytes:
      parsed.data.version === 2
        ? (parsed.data.attachments?.totalBytes ?? 0)
        : 0,
    embeddedFiles:
      parsed.data.version === 2 ? attachmentFiles.length - missingFiles : 0,
    missingFiles,
  };
  const warnings = [...(parsed.data.warnings ?? [])];
  const attachmentCoveragePercent =
    counts.userFiles === 0 && attachments.totalFiles === 0
      ? null
      : attachments.totalFiles === 0
        ? 0
        : (attachments.embeddedFiles / attachments.totalFiles) * 100;

  if (parsed.data.version === 1) {
    warnings.push("这是旧版 V1 导出，文件附件不会随用户导入恢复。");
  }
  if (counts.userFiles > 0 && attachments.mode !== "embedded") {
    warnings.push("导出包包含文件记录，但没有嵌入附件二进制。");
  }
  if (attachments.missingFiles > 0) {
    warnings.push(`有 ${attachments.missingFiles} 个附件缺少二进制内容。`);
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
    attachments.missingFiles > 0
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
    attachments,
    attachmentCoveragePercent,
    warnings,
    riskLevel,
    summary: buildSummary(counts, attachments),
    decisionHint: buildDecisionHint({
      mode,
      version: parsed.data.version,
      counts,
      attachments,
    }),
    modeWarning: buildModeWarning(mode, counts),
    error: null,
  };
}

export function parseUserImportPreviewPayload(text: string) {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("JSON 解析失败，请确认选择的是有效 JSON 文件。");
  }
}
