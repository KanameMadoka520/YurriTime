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
  evidenceEntries: number;
  totalEntries: number;
  activeDays: number;
};

export type AiInsightRecentItem = {
  id: number;
  date: string;
  title: string;
  recordType: string;
  summary: string;
  verificationMethod?: string;
  artifactRef?: string;
};

export type AiPlanFollowThroughStatus =
  | "no-plan"
  | "waiting"
  | "active"
  | "stale";

export type AiPlanEvidenceQuality = "none" | "weak" | "partial" | "strong";
export type AiPlanEvidenceSupportLevel =
  | "none"
  | "described"
  | "verified"
  | "artifact-backed";

export type AiPlanFollowUpItem = {
  id: number;
  date: string;
  title: string;
  recordType: string;
  tags: string[];
};

export type AiInsightLoopStatus =
  | "empty"
  | "needs-plan"
  | "needs-review"
  | "balanced";

export type AiInsightLoopInsight = {
  status: AiInsightLoopStatus;
  reviewEntries: number;
  planFollowUpReviewEntries: number;
  planEntries: number;
  evidenceEntries: number;
  totalEntries: number;
  structuredEntries: number;
  freeformEntries: number;
  structuredCoverage: number;
  topFocus: { tag: string; count: number } | null;
  latestReview: AiInsightRecentItem | null;
  latestPlanFollowUpReview: AiInsightRecentItem | null;
  latestPlanEvidence: AiInsightRecentItem | null;
  latestPlan: AiInsightRecentItem | null;
  planFollowThrough: {
    status: AiPlanFollowThroughStatus;
    planAgeDays: number | null;
    followUpRecords: number;
    followUpActiveDays: number;
    alignedFollowUpRecords: number;
    unmatchedFollowUpRecords: number;
    explicitEvidenceRecords: number;
    verifiedEvidenceRecords: number;
    artifactEvidenceRecords: number;
    evidenceSupportLevel: AiPlanEvidenceSupportLevel;
    alignmentRate: number;
    evidenceScore: number;
    evidenceQuality: AiPlanEvidenceQuality;
    planSignals: string[];
    matchingTags: string[];
    latestFollowUp: AiPlanFollowUpItem | null;
  };
  suggestedFollowUps: string[];
};

type AiPlanFollowThroughPromptInput = Pick<
  AiInsightLoopInsight,
  "latestPlan" | "latestPlanEvidence" | "topFocus" | "planFollowThrough"
>;

type AiPlanRefinementGoalInput = Pick<
  AiInsightLoopInsight,
  | "latestPlan"
  | "latestPlanFollowUpReview"
  | "latestPlanEvidence"
  | "planFollowThrough"
>;

const AI_PLAN_FOLLOWUP_REVIEW_TYPE = "ai-plan-followup-review";
const AI_REVIEW_TYPES = new Set([
  "ai-weekly-review",
  "ai-monthly-review",
  AI_PLAN_FOLLOWUP_REVIEW_TYPE,
]);
const AI_PLAN_TYPES = new Set([
  "ai-daily-plan",
  "ai-weekly-plan",
  "ai-plan-refinement",
]);
const AI_PLAN_EVIDENCE_TYPE = "ai-plan-evidence";
const AI_TAG_BLACKLIST = new Set([
  "ai",
  "review",
  "plan",
  "plan-followup",
  "plan-evidence",
  "ai-plan-evidence",
  "evidence",
  "execution",
  "refinement",
  "week",
  "month",
  "day",
  "no-plan",
  "waiting",
  "active",
  "stale",
  "none",
  "weak",
  "partial",
  "strong",
]);

export function isAiReviewRecordType(recordType: string) {
  return AI_REVIEW_TYPES.has(recordType);
}

export function isAiPlanFollowUpReviewRecordType(recordType: string) {
  return recordType === AI_PLAN_FOLLOWUP_REVIEW_TYPE;
}

export function isAiPlanRecordType(recordType: string) {
  return AI_PLAN_TYPES.has(recordType);
}

export function isAiPlanEvidenceRecordType(recordType: string) {
  return recordType === AI_PLAN_EVIDENCE_TYPE;
}

export function isAiInsightRecordType(recordType: string) {
  return (
    isAiReviewRecordType(recordType) ||
    isAiPlanRecordType(recordType) ||
    isAiPlanEvidenceRecordType(recordType)
  );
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
    evidenceEntries: 0,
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
    } else if (isAiPlanEvidenceRecordType(record.recordType)) {
      row.evidenceEntries += 1;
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

function toUtcDayStartTime(value: Date | string | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 0;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function toRecentAiInsightItem(record: AiInsightRecord): AiInsightRecentItem {
  const parsed = parseStructuredCustomRecordNotes(record.notes);
  const evidenceSupport = extractPlanEvidenceSupport(record);
  return {
    id: record.id,
    date: record.date,
    title: record.title,
    recordType: record.recordType,
    summary: parsed.plainNotes.split("\n").slice(0, 2).join(" ").trim(),
    verificationMethod: evidenceSupport.verificationMethod || undefined,
    artifactRef: evidenceSupport.artifactRef || undefined,
  };
}

function formatStructuredFieldValue(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map(item => String(item ?? "").trim())
      .filter(Boolean)
      .join("、");
  }
  if (value == null) return "";
  return String(value).trim();
}

function extractPlanEvidenceSupport(record: AiInsightRecord) {
  if (!isAiPlanEvidenceRecordType(record.recordType)) {
    return {
      verificationMethod: "",
      artifactRef: "",
    };
  }

  const parsed = parseStructuredCustomRecordNotes(record.notes);
  return {
    verificationMethod: formatStructuredFieldValue(
      parsed.meta?.fieldValues.verification_method
    ),
    artifactRef: formatStructuredFieldValue(
      parsed.meta?.fieldValues.artifact_ref
    ),
  };
}

function getEvidenceSupportLevel(input: {
  explicitEvidenceRecords: number;
  verifiedEvidenceRecords: number;
  artifactEvidenceRecords: number;
}): AiPlanEvidenceSupportLevel {
  if (input.artifactEvidenceRecords > 0) return "artifact-backed";
  if (input.verifiedEvidenceRecords > 0) return "verified";
  if (input.explicitEvidenceRecords > 0) return "described";
  return "none";
}

function getEvidenceSupportLevelLabel(level: AiPlanEvidenceSupportLevel) {
  switch (level) {
    case "artifact-backed":
      return "已有可追溯产物";
    case "verified":
      return "已有验证方式";
    case "described":
      return "已有文字证据";
    default:
      return "暂无显式证据";
  }
}

function getPlanEvidenceSupportGaps(
  evidence: Pick<
    AiInsightRecentItem,
    "verificationMethod" | "artifactRef"
  > | null
) {
  if (!evidence) return [];

  return [
    evidence.verificationMethod?.trim() ? null : "验证方式",
    evidence.artifactRef?.trim() ? null : "证据产物",
  ].filter((item): item is string => Boolean(item));
}

function formatPlanEvidenceSupportGaps(gaps: readonly string[]) {
  return gaps.join("和");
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

function normalizeActionTag(tag: string) {
  const normalized = tag.trim().toLocaleLowerCase();
  if (!normalized || AI_TAG_BLACKLIST.has(normalized)) return "";
  if (normalized.length > 32) return "";
  return normalized;
}

function extractPlanSignals(record: AiInsightRecord) {
  return Array.from(
    new Set(record.tags.map(normalizeActionTag).filter(Boolean))
  ).sort((left, right) => left.localeCompare(right));
}

function extractFollowUpSignals(record: AiInsightRecord) {
  return Array.from(
    new Set(
      [record.recordType, ...record.tags]
        .map(normalizeActionTag)
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right));
}

function recordAlignsWithPlan(record: AiInsightRecord, planSignals: string[]) {
  if (isAiPlanEvidenceRecordType(record.recordType)) return true;
  if (planSignals.length === 0) return false;

  const signalSet = new Set(extractFollowUpSignals(record));
  const title = record.title.trim().toLocaleLowerCase();
  return planSignals.some(
    signal => signalSet.has(signal) || title.includes(signal)
  );
}

function calculateEvidenceQuality(input: {
  followUpRecords: number;
  alignedFollowUpRecords: number;
}): AiPlanEvidenceQuality {
  if (input.followUpRecords === 0) return "none";
  if (input.alignedFollowUpRecords === 0) return "weak";
  if (input.alignedFollowUpRecords < input.followUpRecords) return "partial";
  return "strong";
}

function calculateEvidenceScore(input: {
  status: AiPlanFollowThroughStatus;
  evidenceQuality: AiPlanEvidenceQuality;
  evidenceSupportLevel: AiPlanEvidenceSupportLevel;
  alignmentRate: number;
}) {
  if (input.status === "no-plan") return 0;
  if (input.status === "waiting") return 20;
  if (input.status === "stale") return 10;

  let baseScore = 0;
  switch (input.evidenceQuality) {
    case "strong":
      baseScore = 90;
      break;
    case "partial":
      baseScore = Math.round(60 + input.alignmentRate * 0.2);
      break;
    case "weak":
      baseScore = 45;
      break;
    default:
      baseScore = 0;
  }

  const supportBonus =
    input.evidenceSupportLevel === "artifact-backed"
      ? 5
      : input.evidenceSupportLevel === "verified"
        ? 3
        : 0;
  return Math.min(100, baseScore + supportBonus);
}

function toPlanFollowUpItem(record: AiInsightRecord): AiPlanFollowUpItem {
  return {
    id: record.id,
    date: record.date,
    title: record.title,
    recordType: record.recordType,
    tags: record.tags,
  };
}

function isFollowUpAfterPlan(record: AiInsightRecord, plan: AiInsightRecord) {
  if (record.id === plan.id) return false;
  if (
    isAiReviewRecordType(record.recordType) ||
    isAiPlanRecordType(record.recordType)
  ) {
    return false;
  }

  if (record.createdAt && plan.createdAt) {
    return toTime(record.createdAt) >= toTime(plan.createdAt);
  }

  return toUtcDayStartTime(record.date) >= toUtcDayStartTime(plan.date);
}

function buildPlanFollowThrough(input: {
  allCurrentRecords: AiInsightRecord[];
  latestPlanRecord: AiInsightRecord | null;
  now: Date | string | null | undefined;
}): AiInsightLoopInsight["planFollowThrough"] {
  if (!input.latestPlanRecord) {
    return {
      status: "no-plan",
      planAgeDays: null,
      followUpRecords: 0,
      followUpActiveDays: 0,
      alignedFollowUpRecords: 0,
      unmatchedFollowUpRecords: 0,
      explicitEvidenceRecords: 0,
      verifiedEvidenceRecords: 0,
      artifactEvidenceRecords: 0,
      evidenceSupportLevel: "none",
      alignmentRate: 0,
      evidenceScore: 0,
      evidenceQuality: "none",
      planSignals: [],
      matchingTags: [],
      latestFollowUp: null,
    };
  }

  const latestPlan = input.latestPlanRecord;
  const followUpRecords = input.allCurrentRecords.filter(record =>
    isFollowUpAfterPlan(record, latestPlan)
  );
  const planSignals = extractPlanSignals(latestPlan);
  const planTagSet = new Set(planSignals);
  const alignedFollowUpRecords = followUpRecords.filter(record =>
    recordAlignsWithPlan(record, planSignals)
  ).length;
  const explicitEvidenceRecords = followUpRecords.filter(record =>
    isAiPlanEvidenceRecordType(record.recordType)
  );
  const explicitEvidenceCount = explicitEvidenceRecords.length;
  const explicitEvidenceSupport = explicitEvidenceRecords.map(
    extractPlanEvidenceSupport
  );
  const verifiedEvidenceRecords = explicitEvidenceSupport.filter(
    support => support.verificationMethod
  ).length;
  const artifactEvidenceRecords = explicitEvidenceSupport.filter(
    support => support.artifactRef
  ).length;
  const evidenceSupportLevel = getEvidenceSupportLevel({
    explicitEvidenceRecords: explicitEvidenceCount,
    verifiedEvidenceRecords,
    artifactEvidenceRecords,
  });
  const alignmentRate =
    followUpRecords.length === 0
      ? 0
      : (alignedFollowUpRecords / followUpRecords.length) * 100;
  const evidenceQuality = calculateEvidenceQuality({
    followUpRecords: followUpRecords.length,
    alignedFollowUpRecords,
  });
  const matchingTags = Array.from(
    new Set(
      followUpRecords.flatMap(record =>
        record.tags
          .map(normalizeActionTag)
          .filter(tag => tag && planTagSet.has(tag))
      )
    )
  ).sort((left, right) => left.localeCompare(right));
  const planAgeDays = Math.max(
    0,
    Math.floor(
      (toUtcDayStartTime(input.now ?? new Date()) -
        toUtcDayStartTime(latestPlan.date)) /
        (24 * 60 * 60 * 1000)
    )
  );
  const latestFollowUp =
    sortAiInsightRecordsByRecentTime(followUpRecords).map(
      toPlanFollowUpItem
    )[0] ?? null;
  const status =
    followUpRecords.length > 0
      ? "active"
      : planAgeDays <= 1
        ? "waiting"
        : "stale";

  return {
    status,
    planAgeDays,
    followUpRecords: followUpRecords.length,
    followUpActiveDays: new Set(followUpRecords.map(record => record.date))
      .size,
    alignedFollowUpRecords,
    unmatchedFollowUpRecords: followUpRecords.length - alignedFollowUpRecords,
    explicitEvidenceRecords: explicitEvidenceCount,
    verifiedEvidenceRecords,
    artifactEvidenceRecords,
    evidenceSupportLevel,
    alignmentRate,
    evidenceScore: calculateEvidenceScore({
      status,
      evidenceQuality,
      evidenceSupportLevel,
      alignmentRate,
    }),
    evidenceQuality,
    planSignals,
    matchingTags,
    latestFollowUp,
  };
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
  buckets: TimeBucket[],
  options?: {
    now?: Date | string | null;
  }
): AiInsightLoopInsight {
  if (buckets.length === 0) {
    return {
      status: "empty",
      reviewEntries: 0,
      planFollowUpReviewEntries: 0,
      planEntries: 0,
      evidenceEntries: 0,
      totalEntries: 0,
      structuredEntries: 0,
      freeformEntries: 0,
      structuredCoverage: 0,
      topFocus: null,
      latestReview: null,
      latestPlanFollowUpReview: null,
      latestPlanEvidence: null,
      latestPlan: null,
      planFollowThrough: {
        status: "no-plan",
        planAgeDays: null,
        followUpRecords: 0,
        followUpActiveDays: 0,
        alignedFollowUpRecords: 0,
        unmatchedFollowUpRecords: 0,
        explicitEvidenceRecords: 0,
        verifiedEvidenceRecords: 0,
        artifactEvidenceRecords: 0,
        evidenceSupportLevel: "none",
        alignmentRate: 0,
        evidenceScore: 0,
        evidenceQuality: "none",
        planSignals: [],
        matchingTags: [],
        latestFollowUp: null,
      },
      suggestedFollowUps: [
        "当前没有可分析的趋势周期，先积累一轮 AI 复盘或计划记录。",
      ],
    };
  }

  const currentBucketIndex = buckets.length - 1;
  const allCurrentRecords = records.filter(record => {
    return (
      getBucketIndexForDateKey(record.date, buckets) === currentBucketIndex
    );
  });
  const currentRecords = allCurrentRecords.filter(record =>
    isAiInsightRecordType(record.recordType)
  );
  const reviewRecords = currentRecords.filter(record =>
    isAiReviewRecordType(record.recordType)
  );
  const planFollowUpReviewRecords = currentRecords.filter(record =>
    isAiPlanFollowUpReviewRecordType(record.recordType)
  );
  const planRecords = currentRecords.filter(record =>
    isAiPlanRecordType(record.recordType)
  );
  const evidenceRecords = currentRecords.filter(record =>
    isAiPlanEvidenceRecordType(record.recordType)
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
  const latestPlanFollowUpReview =
    sortAiInsightRecordsByRecentTime(planFollowUpReviewRecords).map(
      toRecentAiInsightItem
    )[0] ?? null;
  const latestPlanEvidence =
    sortAiInsightRecordsByRecentTime(evidenceRecords).map(
      toRecentAiInsightItem
    )[0] ?? null;
  const latestPlan =
    sortAiInsightRecordsByRecentTime(planRecords).map(
      toRecentAiInsightItem
    )[0] ?? null;
  const latestPlanRecord =
    sortAiInsightRecordsByRecentTime(planRecords)[0] ?? null;
  const planFollowThrough = buildPlanFollowThrough({
    allCurrentRecords,
    latestPlanRecord,
    now: options?.now ?? new Date(),
  });
  const latestPlanEvidenceSupportGaps =
    getPlanEvidenceSupportGaps(latestPlanEvidence);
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

  if (latestPlanFollowUpReview) {
    suggestedFollowUps.push(
      `最新计划复查「${latestPlanFollowUpReview.title}」已沉淀；下一步适合把修正动作转成新计划，或补充更明确的执行证据。`
    );
  }

  if (evidenceRecords.length > 0) {
    suggestedFollowUps.push(
      `当前周期已保存 ${evidenceRecords.length} 条 AI 计划执行证据；下一轮复查应优先核对这些证据是否覆盖最新计划信号。`
    );
  }

  if (latestPlanEvidenceSupportGaps.length > 0) {
    suggestedFollowUps.push(
      `最新执行证据「${latestPlanEvidence?.title ?? "未命名证据"}」缺少${formatPlanEvidenceSupportGaps(latestPlanEvidenceSupportGaps)}；建议补齐测试、日志、附件、commit 或记录 ID，让证据可回溯。`
    );
  }

  switch (planFollowThrough.status) {
    case "no-plan":
      suggestedFollowUps.push(
        "当前周期没有可追踪的 AI 计划，先形成计划后再观察执行迹象。"
      );
      break;
    case "waiting":
      suggestedFollowUps.push(
        "最新 AI 计划刚生成，建议先执行关键动作，并用自定义记录补充执行证据。"
      );
      break;
    case "active":
      suggestedFollowUps.push(
        `最新 AI 计划后已有 ${planFollowThrough.followUpRecords} 条后续记录，覆盖 ${planFollowThrough.followUpActiveDays} 个活跃日；下一轮复盘应检查这些记录是否真的推进了计划。`
      );
      if (planFollowThrough.evidenceQuality === "strong") {
        suggestedFollowUps.push(
          `后续记录与计划信号高度一致（对齐率 ${planFollowThrough.alignmentRate.toFixed(0)}%），适合把这些记录纳入下一轮复盘证据。`
        );
      } else if (planFollowThrough.evidenceQuality === "partial") {
        suggestedFollowUps.push(
          `后续记录只有部分对齐计划（对齐率 ${planFollowThrough.alignmentRate.toFixed(0)}%），复盘时需要区分真实推进和旁路记录。`
        );
      } else if (planFollowThrough.evidenceQuality === "weak") {
        suggestedFollowUps.push(
          "后续记录存在，但暂未匹配到计划标签或类型；建议补充更明确的标签，或用 AI 趋势问答判断是否真的执行了计划。"
        );
      }
      break;
    case "stale":
      suggestedFollowUps.push(
        `最新 AI 计划已过去 ${planFollowThrough.planAgeDays ?? 0} 天，但当前周期还没有后续记录；建议做一次偏差/风险检查。`
      );
      break;
  }

  return {
    status,
    reviewEntries: reviewRecords.length,
    planFollowUpReviewEntries: planFollowUpReviewRecords.length,
    planEntries: planRecords.length,
    evidenceEntries: evidenceRecords.length,
    totalEntries,
    structuredEntries,
    freeformEntries: totalEntries - structuredEntries,
    structuredCoverage,
    topFocus,
    latestReview,
    latestPlanFollowUpReview,
    latestPlanEvidence,
    latestPlan,
    planFollowThrough,
    suggestedFollowUps,
  };
}

export function buildAiPlanFollowThroughQuestion(
  insight: AiPlanFollowThroughPromptInput
) {
  const followThrough = insight.planFollowThrough;
  const latestPlanEvidenceSupportGaps = getPlanEvidenceSupportGaps(
    insight.latestPlanEvidence
  );
  const lines = [
    "请复查我最近 AI 计划的执行证据，判断计划是否真的被推进，并给出下一步修正建议。",
    insight.latestPlan
      ? `计划：${insight.latestPlan.title}（${insight.latestPlan.date}）`
      : "计划：当前周期暂无 AI 计划记录",
    insight.latestPlan?.summary
      ? `计划摘要：${insight.latestPlan.summary}`
      : null,
    `执行状态：${followThrough.status}`,
    `证据质量：${followThrough.evidenceQuality}，评分 ${followThrough.evidenceScore}，对齐率 ${followThrough.alignmentRate.toFixed(0)}%。`,
    `后续记录：${followThrough.followUpRecords} 条，其中对齐 ${followThrough.alignedFollowUpRecords} 条，未匹配 ${followThrough.unmatchedFollowUpRecords} 条。`,
    `显式执行证据：${followThrough.explicitEvidenceRecords} 条；带验证方式 ${followThrough.verifiedEvidenceRecords} 条；带证据产物 ${followThrough.artifactEvidenceRecords} 条；支撑等级：${getEvidenceSupportLevelLabel(followThrough.evidenceSupportLevel)}。`,
    insight.latestPlanEvidence
      ? `最新显式证据：${insight.latestPlanEvidence.title}（${insight.latestPlanEvidence.date}）${insight.latestPlanEvidence.summary ? `；摘要：${insight.latestPlanEvidence.summary}` : ""}`
      : null,
    insight.latestPlanEvidence?.verificationMethod
      ? `最新证据验证方式：${insight.latestPlanEvidence.verificationMethod}`
      : null,
    insight.latestPlanEvidence?.artifactRef
      ? `最新证据产物：${insight.latestPlanEvidence.artifactRef}`
      : null,
    latestPlanEvidenceSupportGaps.length > 0
      ? `最新证据缺口：缺少${formatPlanEvidenceSupportGaps(latestPlanEvidenceSupportGaps)}，需要补齐测试、日志、附件、commit 或记录 ID。`
      : null,
    followThrough.planSignals.length > 0
      ? `计划信号：${followThrough.planSignals.join("、")}`
      : "计划信号：暂无明确标签",
    followThrough.matchingTags.length > 0
      ? `匹配信号：${followThrough.matchingTags.join("、")}`
      : "匹配信号：暂无",
    followThrough.latestFollowUp
      ? `最新跟进：${followThrough.latestFollowUp.title} · ${followThrough.latestFollowUp.recordType} · ${followThrough.latestFollowUp.date}`
      : "最新跟进：暂无",
    insight.topFocus ? `相关复盘关注点：${insight.topFocus.tag}` : null,
    "请输出：1）哪些证据支持计划确实推进；2）哪些记录可能只是旁路活动；3）今天最小可执行修正动作；4）接下来应该补充哪些记录来提高证据质量。",
  ];

  return lines.filter((line): line is string => Boolean(line)).join("\n");
}

export function buildAiPlanFollowThroughReviewFocus(
  insight: AiPlanFollowThroughPromptInput
) {
  const followThrough = insight.planFollowThrough;
  const planTitle = insight.latestPlan?.title ?? "最近 AI 计划";
  const latestPlanEvidenceSupportGaps = getPlanEvidenceSupportGaps(
    insight.latestPlanEvidence
  );
  const qualityMap: Record<AiPlanEvidenceQuality, string> = {
    none: "暂无执行证据",
    weak: "执行证据较弱",
    partial: "执行证据部分对齐",
    strong: "执行证据较强",
  };

  return [
    `${planTitle}的执行复查`,
    qualityMap[followThrough.evidenceQuality],
    `后续记录 ${followThrough.followUpRecords} 条`,
    followThrough.explicitEvidenceRecords > 0
      ? `显式执行证据 ${followThrough.explicitEvidenceRecords} 条`
      : null,
    followThrough.verifiedEvidenceRecords > 0
      ? `带验证方式 ${followThrough.verifiedEvidenceRecords} 条`
      : null,
    followThrough.artifactEvidenceRecords > 0
      ? `带证据产物 ${followThrough.artifactEvidenceRecords} 条`
      : null,
    insight.latestPlanEvidence
      ? `最新证据：${insight.latestPlanEvidence.title}`
      : null,
    insight.latestPlanEvidence?.artifactRef
      ? `证据产物：${insight.latestPlanEvidence.artifactRef}`
      : null,
    latestPlanEvidenceSupportGaps.length > 0
      ? `最新证据缺少${formatPlanEvidenceSupportGaps(latestPlanEvidenceSupportGaps)}`
      : null,
    `对齐率 ${followThrough.alignmentRate.toFixed(0)}%`,
    followThrough.planSignals.length > 0
      ? `计划信号：${followThrough.planSignals.join("、")}`
      : null,
  ]
    .filter((item): item is string => Boolean(item))
    .join("；");
}

export function buildAiPlanRefinementGoal(insight: AiPlanRefinementGoalInput) {
  const followThrough = insight.planFollowThrough;
  const latestPlanEvidenceSupportGaps = getPlanEvidenceSupportGaps(
    insight.latestPlanEvidence
  );
  const lines = [
    "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
    insight.latestPlan
      ? `最新计划：${insight.latestPlan.title}（${insight.latestPlan.date}）`
      : "最新计划：暂无",
    insight.latestPlan?.summary
      ? `计划摘要：${insight.latestPlan.summary}`
      : null,
    insight.latestPlanFollowUpReview
      ? `最新计划复查：${insight.latestPlanFollowUpReview.title}（${insight.latestPlanFollowUpReview.date}）`
      : "最新计划复查：暂无",
    insight.latestPlanFollowUpReview?.summary
      ? `复查摘要：${insight.latestPlanFollowUpReview.summary}`
      : null,
    insight.latestPlanEvidence
      ? `最新执行证据：${insight.latestPlanEvidence.title}（${insight.latestPlanEvidence.date}）`
      : "最新执行证据：暂无",
    insight.latestPlanEvidence?.summary
      ? `证据摘要：${insight.latestPlanEvidence.summary}`
      : null,
    insight.latestPlanEvidence?.verificationMethod
      ? `证据验证方式：${insight.latestPlanEvidence.verificationMethod}`
      : null,
    insight.latestPlanEvidence?.artifactRef
      ? `证据产物：${insight.latestPlanEvidence.artifactRef}`
      : null,
    latestPlanEvidenceSupportGaps.length > 0
      ? `证据缺口：最新执行证据缺少${formatPlanEvidenceSupportGaps(latestPlanEvidenceSupportGaps)}，修正计划需要安排补证据动作。`
      : null,
    `执行状态：${followThrough.status}；证据质量：${followThrough.evidenceQuality}；评分：${followThrough.evidenceScore}；对齐率：${followThrough.alignmentRate.toFixed(0)}%。`,
    `后续记录：${followThrough.followUpRecords} 条；显式执行证据：${followThrough.explicitEvidenceRecords} 条；带验证方式：${followThrough.verifiedEvidenceRecords} 条；带证据产物：${followThrough.artifactEvidenceRecords} 条；未匹配：${followThrough.unmatchedFollowUpRecords} 条。`,
    followThrough.planSignals.length > 0
      ? `计划信号：${followThrough.planSignals.join("、")}`
      : "计划信号：暂无明确标签",
    followThrough.matchingTags.length > 0
      ? `已匹配信号：${followThrough.matchingTags.join("、")}`
      : "已匹配信号：暂无",
    "请输出：1）下一轮修正计划的目标；2）今天最小动作；3）需要新增的执行证据；4）风险和回滚判断。",
  ];

  return lines.filter((line): line is string => Boolean(line)).join("\n");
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
