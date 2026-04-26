const DAY_MS = 24 * 60 * 60 * 1000;
const BACKUP_FILENAME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-(.+)\.json$/;

export type LocalBackupRetentionStatus = "empty" | "ok" | "review" | "warning";
export type LocalBackupKind = "manual" | "automatic" | "unknown";
export type LocalBackupRecommendation = "keep" | "review" | "delete-candidate";

export interface LocalBackupRetentionSource {
  filename: string;
  createdAt: string;
  size: number;
}

export interface LocalBackupRetentionOptions {
  now?: Date;
  automaticReviewDays?: number;
  manualReviewDays?: number;
}

export interface LocalBackupRetentionItem {
  filename: string;
  label: string;
  kind: LocalBackupKind;
  createdAt: string;
  ageDays: number | null;
  size: number;
  recommendation: LocalBackupRecommendation;
  reason: string;
}

export interface LocalBackupRetentionReport {
  status: LocalBackupRetentionStatus;
  totalCount: number;
  totalBytes: number;
  automaticCount: number;
  manualCount: number;
  unknownCount: number;
  reviewCount: number;
  deleteCandidateCount: number;
  newestAgeDays: number | null;
  oldestAgeDays: number | null;
  summary: string;
  items: LocalBackupRetentionItem[];
}

export function extractBackupLabel(filename: string) {
  const match = filename.match(BACKUP_FILENAME_PATTERN);
  if (match?.[1]) return match[1];
  return filename.replace(/\.json$/i, "") || "unknown";
}

export function classifyBackupKind(label: string): LocalBackupKind {
  if (label === "pre-import" || label === "pre-restore") return "automatic";
  if (!label || label === "unknown") return "unknown";
  return "manual";
}

export function formatBackupAge(ageDays: number | null) {
  if (ageDays == null) return "时间未知";
  if (ageDays <= 0) return "今天";
  if (ageDays === 1) return "1 天前";
  return `${ageDays} 天前`;
}

export function formatBackupRecommendationLabel(
  recommendation: LocalBackupRecommendation
) {
  switch (recommendation) {
    case "delete-candidate":
      return "可预览后清理";
    case "review":
      return "建议复核";
    case "keep":
    default:
      return "建议保留";
  }
}

function parseAgeDays(createdAt: string, now: Date) {
  const createdTime = Date.parse(createdAt);
  const nowTime = now.getTime();
  if (!Number.isFinite(createdTime) || !Number.isFinite(nowTime)) return null;
  return Math.max(0, Math.floor((nowTime - createdTime) / DAY_MS));
}

function buildRetentionItem(
  backup: LocalBackupRetentionSource,
  options: Required<Omit<LocalBackupRetentionOptions, "now">> & { now: Date }
): LocalBackupRetentionItem {
  const label = extractBackupLabel(backup.filename);
  const kind = classifyBackupKind(label);
  const ageDays = parseAgeDays(backup.createdAt, options.now);

  if (ageDays == null) {
    return {
      filename: backup.filename,
      label,
      kind,
      createdAt: backup.createdAt,
      ageDays,
      size: backup.size,
      recommendation: "review",
      reason: "无法解析创建时间，建议预览确认后再决定是否保留。",
    };
  }

  if (kind === "automatic" && ageDays >= options.automaticReviewDays) {
    return {
      filename: backup.filename,
      label,
      kind,
      createdAt: backup.createdAt,
      ageDays,
      size: backup.size,
      recommendation: "delete-candidate",
      reason: `自动快照已超过 ${options.automaticReviewDays} 天，可预览确认后清理。`,
    };
  }

  if (kind === "manual" && ageDays >= options.manualReviewDays) {
    return {
      filename: backup.filename,
      label,
      kind,
      createdAt: backup.createdAt,
      ageDays,
      size: backup.size,
      recommendation: "review",
      reason: `手动快照已超过 ${options.manualReviewDays} 天，建议复核是否仍有恢复价值。`,
    };
  }

  return {
    filename: backup.filename,
    label,
    kind,
    createdAt: backup.createdAt,
    ageDays,
    size: backup.size,
    recommendation: "keep",
    reason:
      kind === "automatic"
        ? "自动快照仍在近期保护窗口内。"
        : "快照仍在建议保留周期内。",
  };
}

export function buildLocalBackupRetentionReport(
  backups: LocalBackupRetentionSource[],
  options: LocalBackupRetentionOptions = {}
): LocalBackupRetentionReport {
  const resolvedOptions = {
    now: options.now ?? new Date(),
    automaticReviewDays: options.automaticReviewDays ?? 14,
    manualReviewDays: options.manualReviewDays ?? 90,
  };
  const items = backups
    .map(backup => buildRetentionItem(backup, resolvedOptions))
    .sort((a, b) => {
      const aTime = Date.parse(a.createdAt);
      const bTime = Date.parse(b.createdAt);
      if (!Number.isFinite(aTime) && !Number.isFinite(bTime)) return 0;
      if (!Number.isFinite(aTime)) return 1;
      if (!Number.isFinite(bTime)) return -1;
      return bTime - aTime;
    });
  const ages = items
    .map(item => item.ageDays)
    .filter((age): age is number => age != null);
  const totalBytes = items.reduce((sum, item) => sum + item.size, 0);
  const automaticCount = items.filter(item => item.kind === "automatic").length;
  const manualCount = items.filter(item => item.kind === "manual").length;
  const unknownCount = items.filter(item => item.kind === "unknown").length;
  const deleteCandidateCount = items.filter(
    item => item.recommendation === "delete-candidate"
  ).length;
  const reviewCount = items.filter(item => item.recommendation === "review")
    .length;
  const newestAgeDays = ages.length > 0 ? Math.min(...ages) : null;
  const oldestAgeDays = ages.length > 0 ? Math.max(...ages) : null;
  const hasUnknownDates = items.some(item => item.ageDays == null);

  if (items.length === 0) {
    return {
      status: "empty",
      totalCount: 0,
      totalBytes: 0,
      automaticCount: 0,
      manualCount: 0,
      unknownCount: 0,
      reviewCount: 0,
      deleteCandidateCount: 0,
      newestAgeDays: null,
      oldestAgeDays: null,
      summary: "还没有本地快照，建议先创建一个手动快照。",
      items,
    };
  }

  const status: LocalBackupRetentionStatus =
    deleteCandidateCount > 0 || hasUnknownDates
      ? "warning"
      : reviewCount > 0
        ? "review"
        : "ok";
  const summary =
    deleteCandidateCount > 0
      ? `有 ${deleteCandidateCount} 个自动快照可预览后清理。`
      : reviewCount > 0
        ? `有 ${reviewCount} 个旧快照建议复核。`
        : "当前快照保留状态正常。";

  return {
    status,
    totalCount: items.length,
    totalBytes,
    automaticCount,
    manualCount,
    unknownCount,
    reviewCount,
    deleteCandidateCount,
    newestAgeDays,
    oldestAgeDays,
    summary,
    items,
  };
}
