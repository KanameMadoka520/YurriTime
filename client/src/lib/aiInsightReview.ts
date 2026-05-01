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

export type AiInsightLoopStatus =
  | "empty"
  | "needs-plan"
  | "needs-review"
  | "balanced";

export type AiInsightLoopInsight = {
  status: AiInsightLoopStatus;
  reviewEntries: number;
  planEntries: number;
  totalEntries: number;
  structuredEntries: number;
  freeformEntries: number;
  structuredCoverage: number;
  topFocus: { tag: string; count: number } | null;
  latestReview: AiInsightRecentItem | null;
  latestPlan: AiInsightRecentItem | null;
  suggestedFollowUps: string[];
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

function toTime(value: Date | string | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function toRecentAiInsightItem(record: AiInsightRecord): AiInsightRecentItem {
  const parsed = parseStructuredCustomRecordNotes(record.notes);
  return {
    id: record.id,
    date: record.date,
    title: record.title,
    recordType: record.recordType,
    summary: parsed.plainNotes.split("\n").slice(0, 2).join(" ").trim(),
  };
}

function sortAiInsightRecordsByRecentTime<T extends AiInsightRecord>(
  records: readonly T[]
) {
  return [...records].sort(
    (left, right) =>
      toTime(right.createdAt ?? right.date) -
      toTime(left.createdAt ?? left.date)
  );
}

function getAiLoopStatus(input: {
  reviewEntries: number;
  planEntries: number;
}): AiInsightLoopStatus {
  if (input.reviewEntries === 0 && input.planEntries === 0) return "empty";
  if (input.reviewEntries > 0 && input.planEntries === 0) return "needs-plan";
  if (input.planEntries > 0 && input.reviewEntries === 0) {
    return "needs-review";
  }
  return "balanced";
}

export function buildAiInsightLoopInsights(
  records: AiInsightRecord[],
  buckets: TimeBucket[]
): AiInsightLoopInsight {
  if (buckets.length === 0) {
    return {
      status: "empty",
      reviewEntries: 0,
      planEntries: 0,
      totalEntries: 0,
      structuredEntries: 0,
      freeformEntries: 0,
      structuredCoverage: 0,
      topFocus: null,
      latestReview: null,
      latestPlan: null,
      suggestedFollowUps: [
        "当前没有可分析的趋势周期，先积累一轮 AI 复盘或计划记录。",
      ],
    };
  }

  const currentBucketIndex = buckets.length - 1;
  const currentRecords = records.filter(record => {
    if (!isAiInsightRecordType(record.recordType)) return false;
    return (
      getBucketIndexForDateKey(record.date, buckets) === currentBucketIndex
    );
  });
  const reviewRecords = currentRecords.filter(record =>
    isAiReviewRecordType(record.recordType)
  );
  const planRecords = currentRecords.filter(record =>
    isAiPlanRecordType(record.recordType)
  );
  const structuredEntries = currentRecords.filter(
    record => parseStructuredCustomRecordNotes(record.notes).meta
  ).length;
  const totalEntries = currentRecords.length;
  const structuredCoverage =
    totalEntries === 0 ? 0 : (structuredEntries / totalEntries) * 100;
  const topFocus =
    buildCurrentAiFocusDistribution(records, buckets, 1)[0] ?? null;
  const status = getAiLoopStatus({
    reviewEntries: reviewRecords.length,
    planEntries: planRecords.length,
  });
  const latestReview =
    sortAiInsightRecordsByRecentTime(reviewRecords).map(
      toRecentAiInsightItem
    )[0] ?? null;
  const latestPlan =
    sortAiInsightRecordsByRecentTime(planRecords).map(
      toRecentAiInsightItem
    )[0] ?? null;
  const suggestedFollowUps: string[] = [];

  switch (status) {
    case "empty":
      suggestedFollowUps.push(
        "当前周期还没有 AI 复盘/计划沉淀，建议先生成一轮 AI 复盘，再把结论转成计划。"
      );
      break;
    case "needs-plan":
      suggestedFollowUps.push(
        `当前周期已有 ${reviewRecords.length} 条 AI 复盘，但还没有 AI 计划；下一步适合把复盘结论转成日/周计划。`
      );
      break;
    case "needs-review":
      suggestedFollowUps.push(
        `当前周期已有 ${planRecords.length} 条 AI 计划，但缺少复盘校准；下一步适合回看计划依据和执行风险。`
      );
      break;
    case "balanced":
      suggestedFollowUps.push(
        `当前周期已有 ${reviewRecords.length} 条复盘和 ${planRecords.length} 条计划，AI 闭环已形成；下一步适合追问执行偏差或风险信号。`
      );
      break;
  }

  if (totalEntries > 0 && structuredCoverage < 100) {
    suggestedFollowUps.push(
      `AI 记录结构化覆盖率 ${structuredCoverage.toFixed(0)}%，建议优先使用模板保存入口，便于后续趋势和记忆复查。`
    );
  }

  if (topFocus) {
    suggestedFollowUps.push(
      `当前热门关注点是「${topFocus.tag}」，可作为下一轮 AI 复盘或计划约束。`
    );
  }

  return {
    status,
    reviewEntries: reviewRecords.length,
    planEntries: planRecords.length,
    totalEntries,
    structuredEntries,
    freeformEntries: totalEntries - structuredEntries,
    structuredCoverage,
    topFocus,
    latestReview,
    latestPlan,
    suggestedFollowUps,
  };
}

export function listRecentAiInsightRecords(
  records: AiInsightRecord[],
  limit = 5
): AiInsightRecentItem[] {
  return sortAiInsightRecordsByRecentTime(
    records.filter(record => isAiInsightRecordType(record.recordType))
  )
    .slice(0, limit)
    .map(toRecentAiInsightItem);
}
