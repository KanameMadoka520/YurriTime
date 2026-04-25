import type { TimeBucket } from "./review";
import { getBucketIndexForDateKey } from "./review";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";

type CustomReviewRecord = {
  date: string;
  recordType: string;
  value: number | null;
  tags: string[];
  notes: string;
};

export type CustomRecordReviewRow = {
  label: string;
  rangeLabel: string;
  entries: number;
  numericCount: number;
  numericTotal: number;
  avgValue: number;
  activeDays: number;
  templateEntries: number;
  freeformEntries: number;
};

export function buildCustomRecordReviewSeries(
  records: CustomReviewRecord[],
  buckets: TimeBucket[],
  selectedRecordType: string
): CustomRecordReviewRow[] {
  const rows = buckets.map(bucket => ({
    label: bucket.label,
    rangeLabel: bucket.rangeLabel,
    entries: 0,
    numericCount: 0,
    numericTotal: 0,
    avgValue: 0,
    activeDays: 0,
    templateEntries: 0,
    freeformEntries: 0,
    dayKeys: new Set<string>(),
  }));

  const visibleRecords = records.filter(record =>
    selectedRecordType === "all"
      ? true
      : record.recordType === selectedRecordType
  );

  for (const record of visibleRecords) {
    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx === -1) continue;

    const row = rows[idx];
    row.entries += 1;
    row.dayKeys.add(record.date);

    const parsedNotes = parseStructuredCustomRecordNotes(record.notes);
    if (parsedNotes.meta) {
      row.templateEntries += 1;
    } else {
      row.freeformEntries += 1;
    }

    if (record.value != null) {
      row.numericCount += 1;
      row.numericTotal += record.value;
    }
  }

  return rows.map(({ dayKeys, ...row }) => ({
    ...row,
    activeDays: dayKeys.size,
    avgValue: row.numericCount === 0 ? 0 : row.numericTotal / row.numericCount,
  }));
}

export function buildCurrentCustomTypeDistribution(
  records: Pick<CustomReviewRecord, "date" | "recordType">[],
  buckets: TimeBucket[],
  limit = 8
) {
  if (buckets.length === 0) return [];

  const currentBucketIndex = buckets.length - 1;
  const counts = new Map<string, number>();

  for (const record of records) {
    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx !== currentBucketIndex) continue;
    counts.set(record.recordType, (counts.get(record.recordType) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([recordType, count]) => ({ recordType, count }))
    .sort((left, right) => {
      if (right.count !== left.count) {
        return right.count - left.count;
      }
      return left.recordType.localeCompare(right.recordType);
    })
    .slice(0, limit);
}

export function buildCurrentCustomTagDistribution(
  records: Pick<CustomReviewRecord, "date" | "recordType" | "tags">[],
  buckets: TimeBucket[],
  selectedRecordType: string,
  limit = 8
) {
  if (buckets.length === 0) return [];

  const currentBucketIndex = buckets.length - 1;
  const counts = new Map<string, number>();

  for (const record of records) {
    if (
      selectedRecordType !== "all" &&
      record.recordType !== selectedRecordType
    ) {
      continue;
    }

    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx !== currentBucketIndex) continue;

    for (const tag of record.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => {
      if (right.count !== left.count) {
        return right.count - left.count;
      }
      return left.tag.localeCompare(right.tag);
    })
    .slice(0, limit);
}

export function buildCurrentCustomTemplateDistribution(
  records: Pick<CustomReviewRecord, "date" | "recordType" | "notes">[],
  buckets: TimeBucket[],
  selectedRecordType: string,
  limit = 8
) {
  if (buckets.length === 0) return [];

  const currentBucketIndex = buckets.length - 1;
  const counts = new Map<string, number>();

  for (const record of records) {
    if (
      selectedRecordType !== "all" &&
      record.recordType !== selectedRecordType
    ) {
      continue;
    }

    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx !== currentBucketIndex) continue;

    const parsedNotes = parseStructuredCustomRecordNotes(record.notes);
    const templateName = parsedNotes.meta?.templateName;
    if (!templateName) continue;

    counts.set(templateName, (counts.get(templateName) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([templateName, count]) => ({ templateName, count }))
    .sort((left, right) => {
      if (right.count !== left.count) {
        return right.count - left.count;
      }
      return left.templateName.localeCompare(right.templateName);
    })
    .slice(0, limit);
}
