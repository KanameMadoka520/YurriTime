import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";
import type { TimeBucket } from "./review";
import { getBucketIndexForDateKey } from "./review";

type AiInsightRecord = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  tags: string[];
  notes: string;
};

export type AiInsightSeriesRow = {
  label: string;
  rangeLabel: string;
  reviewEntries: number;
  planEntries: number;
  totalEntries: number;
  activeDays: number;
};

export type AiInsightRecentItem = {
  id: number;
  date: string;
  title: string;
  recordType: string;
  summary: string;
};

const AI_REVIEW_TYPES = new Set(["ai-weekly-review", "ai-monthly-review"]);
const AI_PLAN_TYPES = new Set(["ai-daily-plan", "ai-weekly-plan"]);
const AI_TAG_BLACKLIST = new Set([
  "ai",
  "review",
  "plan",
  "week",
  "month",
  "day",
]);

export function isAiReviewRecordType(recordType: string) {
  return AI_REVIEW_TYPES.has(recordType);
}

export function isAiPlanRecordType(recordType: string) {
  return AI_PLAN_TYPES.has(recordType);
}

export function isAiInsightRecordType(recordType: string) {
  return isAiReviewRecordType(recordType) || isAiPlanRecordType(recordType);
}

export function buildAiInsightSeries(
  records: AiInsightRecord[],
  buckets: TimeBucket[]
) {
  const rows = buckets.map(bucket => ({
    label: bucket.label,
    rangeLabel: bucket.rangeLabel,
    reviewEntries: 0,
    planEntries: 0,
    totalEntries: 0,
    activeDays: 0,
    dayKeys: new Set<string>(),
  }));

  for (const record of records) {
    if (!isAiInsightRecordType(record.recordType)) continue;

    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx === -1) continue;

    const row = rows[idx];
    row.totalEntries += 1;
    row.dayKeys.add(record.date);

    if (isAiReviewRecordType(record.recordType)) {
      row.reviewEntries += 1;
    } else if (isAiPlanRecordType(record.recordType)) {
      row.planEntries += 1;
    }
  }

  return rows.map(({ dayKeys, ...row }) => ({
    ...row,
    activeDays: dayKeys.size,
  }));
}

export function buildCurrentAiFocusDistribution(
  records: AiInsightRecord[],
  buckets: TimeBucket[],
  limit = 8
) {
  if (buckets.length === 0) return [];

  const currentBucketIndex = buckets.length - 1;
  const counts = new Map<string, number>();

  for (const record of records) {
    if (!isAiReviewRecordType(record.recordType)) continue;
    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx !== currentBucketIndex) continue;

    for (const tag of record.tags) {
      const normalizedTag = tag.trim().toLocaleLowerCase();
      if (!normalizedTag || AI_TAG_BLACKLIST.has(normalizedTag)) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => {
      if (right.count !== left.count) return right.count - left.count;
      return left.tag.localeCompare(right.tag);
    })
    .slice(0, limit);
}

export function listRecentAiInsightRecords(
  records: AiInsightRecord[],
  limit = 5
): AiInsightRecentItem[] {
  return records
    .filter(record => isAiInsightRecordType(record.recordType))
    .sort((left, right) => {
      const leftTime = new Date(left.createdAt ?? left.date).getTime();
      const rightTime = new Date(right.createdAt ?? right.date).getTime();
      return rightTime - leftTime;
    })
    .slice(0, limit)
    .map(record => {
      const parsed = parseStructuredCustomRecordNotes(record.notes);
      return {
        id: record.id,
        date: record.date,
        title: record.title,
        recordType: record.recordType,
        summary: parsed.plainNotes.split("\n").slice(0, 2).join(" ").trim(),
      };
    });
}
