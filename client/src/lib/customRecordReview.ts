import type { TimeBucket } from "./review";
import { getBucketIndexForDateKey } from "./review";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  extractAiPlanEvidenceSupportFromNotes,
  hasCompleteAiPlanEvidenceSupport,
} from "./aiPlanEvidenceSupport";
import { buildAiAssistantHref } from "./aiAssistantRoute";

type CustomReviewRecord = {
  date: string;
  recordType: string;
  value: number | null;
  tags: string[];
  notes: string;
};

export type AiPlanEvidenceSupportGap = {
  currentRecords: number;
  incompleteRecords: number;
  missingVerification: number;
  missingArtifact: number;
};

export type AiGovernanceRiskLevel =
  | "critical"
  | "watch"
  | "stable"
  | "empty"
  | "unknown";

export type AiGovernanceReviewSummary = {
  totalRecords: number;
  snapshotRecords: number;
  actionPlanRecords: number;
  providerHealthReports: number;
  latestScore: number | null;
  averageScore: number | null;
  previousAverageScore: number | null;
  scoreTrendDelta: number | null;
  openActionPlans: number;
  plannedActionItems: number;
  activeGovernanceActions: number;
  dismissedGovernanceActions: number;
  completedGovernanceActions: number;
  previousTotalRecords: number;
  recordTrendDelta: number;
  previousPlannedActionItems: number;
  actionItemTrendDelta: number;
  previousActiveGovernanceActions: number;
  activeGovernanceActionTrendDelta: number;
  previousDismissedGovernanceActions: number;
  dismissedGovernanceActionTrendDelta: number;
  previousCompletedGovernanceActions: number;
  completedGovernanceActionTrendDelta: number;
  unstableProviderReports: number;
  unstableProviderCount: number;
  previousUnstableProviderCount: number;
  unstableProviderTrendDelta: number;
  riskLevelCounts: Record<AiGovernanceRiskLevel, number>;
};

export type AiGovernanceReviewRow = {
  label: string;
  rangeLabel: string;
  totalRecords: number;
  snapshotRecords: number;
  actionPlanRecords: number;
  providerHealthReports: number;
  avgScore: number | null;
  scoreCount: number;
  plannedActionItems: number;
  activeGovernanceActions: number;
  dismissedGovernanceActions: number;
  completedGovernanceActions: number;
  unstableProviderCount: number;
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

export type CustomRecordReviewMomentumLevel =
  | "empty"
  | "rising"
  | "steady"
  | "falling";

export type CustomRecordReviewMomentum = {
  level: CustomRecordReviewMomentumLevel;
  label: string;
  summary: string;
  entryDelta: number;
  activeDayDelta: number;
  activeDayCoverage: number;
  numericCoverage: number;
  suggestedAction: string;
};

export type CustomRecordReviewInsight = {
  currentTemplateCoverage: number;
  previousTemplateCoverage: number;
  templateCoverageDelta: number;
  freeformEntries: number;
  templateEntries: number;
  topRecordType: { recordType: string; count: number } | null;
  topTag: { tag: string; count: number } | null;
  topTemplate: { templateName: string; count: number } | null;
  momentum: CustomRecordReviewMomentum;
  aiPlanEvidenceSupportGap: AiPlanEvidenceSupportGap;
  aiGovernanceReview: AiGovernanceReviewSummary;
  suggestedFocuses: string[];
};

const AI_PLAN_EVIDENCE_TEMPLATE_ID = "starter_ai_plan_evidence";
const AI_PLAN_EVIDENCE_RECORD_TYPE = "ai-plan-evidence";
const AI_GOVERNANCE_SNAPSHOT_RECORD_TYPE = "ai-governance-snapshot";
const AI_GOVERNANCE_ACTION_PLAN_RECORD_TYPE = "ai-governance-action-plan";
const AI_PROVIDER_HEALTH_REPORT_RECORD_TYPE = "ai-provider-health-report";
const AI_GOVERNANCE_RECORD_TYPES = new Set([
  AI_GOVERNANCE_SNAPSHOT_RECORD_TYPE,
  AI_GOVERNANCE_ACTION_PLAN_RECORD_TYPE,
  AI_PROVIDER_HEALTH_REPORT_RECORD_TYPE,
]);
const AI_GOVERNANCE_RISK_LEVELS = [
  "critical",
  "watch",
  "stable",
  "empty",
] as const;

function createEmptyAiGovernanceReviewSummary(): AiGovernanceReviewSummary {
  return {
    totalRecords: 0,
    snapshotRecords: 0,
    actionPlanRecords: 0,
    providerHealthReports: 0,
    latestScore: null,
    averageScore: null,
    previousAverageScore: null,
    scoreTrendDelta: null,
    openActionPlans: 0,
    plannedActionItems: 0,
    activeGovernanceActions: 0,
    dismissedGovernanceActions: 0,
    completedGovernanceActions: 0,
    previousTotalRecords: 0,
    recordTrendDelta: 0,
    previousPlannedActionItems: 0,
    actionItemTrendDelta: 0,
    previousActiveGovernanceActions: 0,
    activeGovernanceActionTrendDelta: 0,
    previousDismissedGovernanceActions: 0,
    dismissedGovernanceActionTrendDelta: 0,
    previousCompletedGovernanceActions: 0,
    completedGovernanceActionTrendDelta: 0,
    unstableProviderReports: 0,
    unstableProviderCount: 0,
    previousUnstableProviderCount: 0,
    unstableProviderTrendDelta: 0,
    riskLevelCounts: {
      critical: 0,
      watch: 0,
      stable: 0,
      empty: 0,
      unknown: 0,
    },
  };
}

function isSelectedCustomReviewRecord(
  record: Pick<CustomReviewRecord, "recordType">,
  selectedRecordType: string
) {
  return (
    selectedRecordType === "all" || record.recordType === selectedRecordType
  );
}

function isAiGovernanceRecord(recordType: string) {
  return AI_GOVERNANCE_RECORD_TYPES.has(recordType);
}

function getStructuredFieldValue(record: CustomReviewRecord, key: string) {
  return parseStructuredCustomRecordNotes(record.notes).meta?.fieldValues[key];
}

function getRecordMetricNumber(record: CustomReviewRecord, fieldKey: string) {
  if (typeof record.value === "number" && Number.isFinite(record.value)) {
    return record.value;
  }

  const fieldValue = getStructuredFieldValue(record, fieldKey);
  if (typeof fieldValue === "number" && Number.isFinite(fieldValue)) {
    return fieldValue;
  }
  if (typeof fieldValue === "string" && fieldValue.trim()) {
    const parsed = Number(fieldValue);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function countActionItemLines(value: unknown) {
  if (typeof value !== "string") return 0;

  const lines = value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  return lines.length;
}

function getGovernanceActionItemCount(record: CustomReviewRecord) {
  return (
    getRecordMetricNumber(record, "issue_count") ??
    countActionItemLines(getStructuredFieldValue(record, "action_items"))
  );
}

function getGovernanceSnapshotActionCount(
  record: CustomReviewRecord,
  fieldKey: "action_count" | "dismissed_action_count" | "completed_action_count"
) {
  const fieldValue = getStructuredFieldValue(record, fieldKey);
  if (typeof fieldValue === "number" && Number.isFinite(fieldValue)) {
    return fieldValue;
  }
  if (typeof fieldValue === "string" && fieldValue.trim()) {
    const parsed = Number(fieldValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function normalizeAiGovernanceRiskLevel(
  value: unknown
): AiGovernanceRiskLevel | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if ((AI_GOVERNANCE_RISK_LEVELS as readonly string[]).includes(normalized)) {
    return normalized as AiGovernanceRiskLevel;
  }
  if (normalized === "routine") return "stable";
  return null;
}

function getAiGovernanceRiskLevel(
  record: CustomReviewRecord
): AiGovernanceRiskLevel {
  const fromFields =
    normalizeAiGovernanceRiskLevel(
      getStructuredFieldValue(record, "governance_level")
    ) ??
    normalizeAiGovernanceRiskLevel(
      getStructuredFieldValue(record, "provider_status")
    ) ??
    normalizeAiGovernanceRiskLevel(getStructuredFieldValue(record, "priority"));
  if (fromFields) return fromFields;

  const fromTags =
    record.tags.map(tag => normalizeAiGovernanceRiskLevel(tag)).find(Boolean) ??
    null;

  return fromTags ?? "unknown";
}

function averageNullable(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function formatNullableScore(value: number | null) {
  return value == null ? "暂无" : value.toFixed(0);
}

function formatNullableScoreDelta(value: number | null) {
  if (value == null) return "暂无";
  return `${value >= 0 ? "+" : ""}${value.toFixed(0)}`;
}

function formatSignedCount(value: number) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

function formatAiGovernanceRiskCounts(
  counts: AiGovernanceReviewSummary["riskLevelCounts"]
) {
  return `critical ${counts.critical}、watch ${counts.watch}、stable ${counts.stable}、empty ${counts.empty}、unknown ${counts.unknown}`;
}

function formatAiGovernanceTrendRow(row: AiGovernanceReviewRow) {
  return [
    `- ${row.label}（${row.rangeLabel}）`,
    `治理记录 ${row.totalRecords} 条`,
    `快照 ${row.snapshotRecords} 条`,
    `处置计划 ${row.actionPlanRecords} 条`,
    `Provider 健康 ${row.providerHealthReports} 条`,
    `治理均分 ${formatNullableScore(row.avgScore)}`,
    `处置项 ${row.plannedActionItems} 项`,
    `可执行行动 ${row.activeGovernanceActions} 项`,
    `已暂隐 ${row.dismissedGovernanceActions} 项`,
    `已处理 ${row.completedGovernanceActions} 项`,
    `Provider 关注接口 ${row.unstableProviderCount} 个`,
  ].join("；");
}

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

function calculateTemplateCoverage(
  row: Pick<CustomRecordReviewRow, "entries" | "templateEntries">
) {
  return row.entries === 0 ? 0 : (row.templateEntries / row.entries) * 100;
}

function calculateBucketDays(bucket: TimeBucket | undefined) {
  if (!bucket) return 0;
  const days = Math.round(
    (bucket.end.getTime() - bucket.start.getTime()) / (24 * 60 * 60 * 1000)
  );
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}

function formatPercent(value: number) {
  return `${value.toFixed(0)}%`;
}

function formatSignedInteger(value: number) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

export function buildCustomRecordReviewMomentum(input: {
  current: Pick<
    CustomRecordReviewRow,
    "entries" | "activeDays" | "numericCount"
  >;
  previous: Pick<
    CustomRecordReviewRow,
    "entries" | "activeDays" | "numericCount"
  >;
  currentBucket?: TimeBucket;
}): CustomRecordReviewMomentum {
  const entryDelta = input.current.entries - input.previous.entries;
  const activeDayDelta = input.current.activeDays - input.previous.activeDays;
  const bucketDays = calculateBucketDays(input.currentBucket);
  const activeDayCoverage =
    bucketDays === 0 ? 0 : (input.current.activeDays / bucketDays) * 100;
  const numericCoverage =
    input.current.entries === 0
      ? 0
      : (input.current.numericCount / input.current.entries) * 100;

  if (input.current.entries === 0) {
    return {
      level: "empty",
      label: "记录中断",
      summary: "当前周期没有自定义记录，复盘应先降低记录入口摩擦。",
      entryDelta,
      activeDayDelta,
      activeDayCoverage,
      numericCoverage,
      suggestedAction:
        "先补 1 条最小记录，再把最常用的自由记录场景固定成快捷模板。",
    };
  }

  if (entryDelta <= -2 || activeDayDelta <= -2) {
    return {
      level: "falling",
      label: "记录下滑",
      summary: `当前周期 ${input.current.entries} 条记录，较上一周期 ${entryDelta} 条；活跃天数较上一周期 ${activeDayDelta} 天。`,
      entryDelta,
      activeDayDelta,
      activeDayCoverage,
      numericCoverage,
      suggestedAction:
        "优先找出哪类记录变少，并把它改成 30 秒内能完成的模板或固定入口。",
    };
  }

  if (entryDelta >= 2 || activeDayDelta >= 2) {
    return {
      level: "rising",
      label: "记录升温",
      summary: `当前周期 ${input.current.entries} 条记录，较上一周期 ${formatSignedInteger(entryDelta)} 条；活跃天数 ${formatSignedInteger(activeDayDelta)} 天；活跃覆盖 ${formatPercent(activeDayCoverage)}。`,
      entryDelta,
      activeDayDelta,
      activeDayCoverage,
      numericCoverage,
      suggestedAction:
        "趁记录量上升，沉淀高频标签和模板，避免复盘时只看到零散文本。",
    };
  }

  return {
    level: "steady",
    label: "记录稳定",
    summary: `当前周期 ${input.current.entries} 条记录，活跃覆盖 ${formatPercent(activeDayCoverage)}，数值化覆盖 ${formatPercent(numericCoverage)}。`,
    entryDelta,
    activeDayDelta,
    activeDayCoverage,
    numericCoverage,
    suggestedAction:
      "保持当前记录节奏，下一步重点提升模板覆盖率和可比较的数值字段。",
  };
}

export function buildCurrentAiPlanEvidenceSupportGap(
  records: CustomReviewRecord[],
  buckets: TimeBucket[],
  selectedRecordType: string
): AiPlanEvidenceSupportGap {
  const emptyGap = {
    currentRecords: 0,
    incompleteRecords: 0,
    missingVerification: 0,
    missingArtifact: 0,
  };

  if (buckets.length === 0) return emptyGap;

  const currentBucketIndex = buckets.length - 1;

  return records.reduce<AiPlanEvidenceSupportGap>((gap, record) => {
    if (
      selectedRecordType !== "all" &&
      record.recordType !== selectedRecordType
    ) {
      return gap;
    }

    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx !== currentBucketIndex) return gap;

    const parsedNotes = parseStructuredCustomRecordNotes(record.notes);
    const isAiPlanEvidence =
      record.recordType === AI_PLAN_EVIDENCE_RECORD_TYPE ||
      parsedNotes.meta?.templateId === AI_PLAN_EVIDENCE_TEMPLATE_ID;

    if (!isAiPlanEvidence) return gap;

    const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
    const hasVerification = Boolean(support.verificationMethod);
    const hasArtifact = Boolean(support.artifactRef);

    const nextGap = {
      currentRecords: gap.currentRecords + 1,
      incompleteRecords:
        gap.incompleteRecords +
        (hasCompleteAiPlanEvidenceSupport(support) ? 0 : 1),
      missingVerification: gap.missingVerification + (hasVerification ? 0 : 1),
      missingArtifact: gap.missingArtifact + (hasArtifact ? 0 : 1),
    };

    return nextGap;
  }, emptyGap);
}

export function buildCurrentAiGovernanceReviewSummary(
  records: CustomReviewRecord[],
  buckets: TimeBucket[],
  selectedRecordType: string
): AiGovernanceReviewSummary {
  const summary = createEmptyAiGovernanceReviewSummary();
  if (buckets.length === 0) return summary;

  const currentBucketIndex = buckets.length - 1;
  const previousBucketIndex = buckets.length - 2;
  const currentScores: number[] = [];
  const previousScores: number[] = [];
  let latestSnapshot: {
    date: string;
    score: number;
  } | null = null;

  for (const record of records) {
    if (!isSelectedCustomReviewRecord(record, selectedRecordType)) continue;
    if (!isAiGovernanceRecord(record.recordType)) continue;

    const bucketIndex = getBucketIndexForDateKey(record.date, buckets);

    if (record.recordType === AI_GOVERNANCE_SNAPSHOT_RECORD_TYPE) {
      const score = getRecordMetricNumber(record, "governance_score");
      if (score != null && bucketIndex === currentBucketIndex) {
        currentScores.push(score);
        if (!latestSnapshot || record.date >= latestSnapshot.date) {
          latestSnapshot = { date: record.date, score };
        }
      } else if (score != null && bucketIndex === previousBucketIndex) {
        previousScores.push(score);
      }
    }

    if (bucketIndex === previousBucketIndex) {
      summary.previousTotalRecords += 1;

      if (record.recordType === AI_GOVERNANCE_SNAPSHOT_RECORD_TYPE) {
        summary.previousActiveGovernanceActions +=
          getGovernanceSnapshotActionCount(record, "action_count");
        summary.previousDismissedGovernanceActions +=
          getGovernanceSnapshotActionCount(record, "dismissed_action_count");
        summary.previousCompletedGovernanceActions +=
          getGovernanceSnapshotActionCount(record, "completed_action_count");
      }

      if (record.recordType === AI_GOVERNANCE_ACTION_PLAN_RECORD_TYPE) {
        summary.previousPlannedActionItems +=
          getGovernanceActionItemCount(record);
      }

      if (record.recordType === AI_PROVIDER_HEALTH_REPORT_RECORD_TYPE) {
        summary.previousUnstableProviderCount +=
          getRecordMetricNumber(record, "unstable_providers") ?? 0;
      }
    }

    if (bucketIndex !== currentBucketIndex) continue;

    summary.totalRecords += 1;
    summary.riskLevelCounts[getAiGovernanceRiskLevel(record)] += 1;

    if (record.recordType === AI_GOVERNANCE_SNAPSHOT_RECORD_TYPE) {
      summary.snapshotRecords += 1;
      summary.activeGovernanceActions +=
        getGovernanceSnapshotActionCount(record, "action_count");
      summary.dismissedGovernanceActions +=
        getGovernanceSnapshotActionCount(record, "dismissed_action_count");
      summary.completedGovernanceActions +=
        getGovernanceSnapshotActionCount(record, "completed_action_count");
      continue;
    }

    if (record.recordType === AI_GOVERNANCE_ACTION_PLAN_RECORD_TYPE) {
      const actionItems = getGovernanceActionItemCount(record);
      summary.actionPlanRecords += 1;
      summary.plannedActionItems += actionItems;
      if (actionItems > 0) summary.openActionPlans += 1;
      continue;
    }

    if (record.recordType === AI_PROVIDER_HEALTH_REPORT_RECORD_TYPE) {
      const unstableProviders =
        getRecordMetricNumber(record, "unstable_providers") ?? 0;
      summary.providerHealthReports += 1;
      summary.unstableProviderCount += unstableProviders;
      if (unstableProviders > 0) summary.unstableProviderReports += 1;
    }
  }

  summary.latestScore = latestSnapshot?.score ?? null;
  summary.averageScore = averageNullable(currentScores);
  summary.previousAverageScore = averageNullable(previousScores);
  summary.scoreTrendDelta =
    summary.averageScore == null || summary.previousAverageScore == null
      ? null
      : summary.averageScore - summary.previousAverageScore;
  summary.recordTrendDelta =
    summary.totalRecords - summary.previousTotalRecords;
  summary.actionItemTrendDelta =
    summary.plannedActionItems - summary.previousPlannedActionItems;
  summary.activeGovernanceActionTrendDelta =
    summary.activeGovernanceActions - summary.previousActiveGovernanceActions;
  summary.dismissedGovernanceActionTrendDelta =
    summary.dismissedGovernanceActions -
    summary.previousDismissedGovernanceActions;
  summary.completedGovernanceActionTrendDelta =
    summary.completedGovernanceActions -
    summary.previousCompletedGovernanceActions;
  summary.unstableProviderTrendDelta =
    summary.unstableProviderCount - summary.previousUnstableProviderCount;

  return summary;
}

export function buildAiGovernanceReviewSeries(
  records: CustomReviewRecord[],
  buckets: TimeBucket[],
  selectedRecordType: string
): AiGovernanceReviewRow[] {
  const rows = buckets.map(bucket => ({
    label: bucket.label,
    rangeLabel: bucket.rangeLabel,
    totalRecords: 0,
    snapshotRecords: 0,
    actionPlanRecords: 0,
    providerHealthReports: 0,
    avgScore: null,
    scoreCount: 0,
    scoreTotal: 0,
    plannedActionItems: 0,
    activeGovernanceActions: 0,
    dismissedGovernanceActions: 0,
    completedGovernanceActions: 0,
    unstableProviderCount: 0,
  }));

  for (const record of records) {
    if (!isSelectedCustomReviewRecord(record, selectedRecordType)) continue;
    if (!isAiGovernanceRecord(record.recordType)) continue;

    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx === -1) continue;

    const row = rows[idx];
    row.totalRecords += 1;

    if (record.recordType === AI_GOVERNANCE_SNAPSHOT_RECORD_TYPE) {
      row.snapshotRecords += 1;
      const score = getRecordMetricNumber(record, "governance_score");
      if (score != null) {
        row.scoreCount += 1;
        row.scoreTotal += score;
      }
      row.activeGovernanceActions +=
        getGovernanceSnapshotActionCount(record, "action_count");
      row.dismissedGovernanceActions +=
        getGovernanceSnapshotActionCount(record, "dismissed_action_count");
      row.completedGovernanceActions +=
        getGovernanceSnapshotActionCount(record, "completed_action_count");
      continue;
    }

    if (record.recordType === AI_GOVERNANCE_ACTION_PLAN_RECORD_TYPE) {
      row.actionPlanRecords += 1;
      row.plannedActionItems += getGovernanceActionItemCount(record);
      continue;
    }

    if (record.recordType === AI_PROVIDER_HEALTH_REPORT_RECORD_TYPE) {
      row.providerHealthReports += 1;
      row.unstableProviderCount +=
        getRecordMetricNumber(record, "unstable_providers") ?? 0;
    }
  }

  return rows.map(({ scoreTotal, ...row }) => ({
    ...row,
    avgScore: row.scoreCount === 0 ? null : scoreTotal / row.scoreCount,
  }));
}

export function buildCustomRecordReviewInsights(
  records: CustomReviewRecord[],
  buckets: TimeBucket[],
  selectedRecordType: string
): CustomRecordReviewInsight {
  const series = buildCustomRecordReviewSeries(
    records,
    buckets,
    selectedRecordType
  );
  const current = series[series.length - 1] ?? {
    entries: 0,
    templateEntries: 0,
    freeformEntries: 0,
    activeDays: 0,
  };
  const previous = series[series.length - 2] ?? current;
  const currentTemplateCoverage = calculateTemplateCoverage(current);
  const previousTemplateCoverage = calculateTemplateCoverage(previous);
  const topRecordType =
    selectedRecordType === "all"
      ? (buildCurrentCustomTypeDistribution(records, buckets, 1)[0] ?? null)
      : current.entries > 0
        ? { recordType: selectedRecordType, count: current.entries }
        : null;
  const topTag =
    buildCurrentCustomTagDistribution(
      records,
      buckets,
      selectedRecordType,
      1
    )[0] ?? null;
  const topTemplate =
    buildCurrentCustomTemplateDistribution(
      records,
      buckets,
      selectedRecordType,
      1
    )[0] ?? null;
  const aiPlanEvidenceSupportGap = buildCurrentAiPlanEvidenceSupportGap(
    records,
    buckets,
    selectedRecordType
  );
  const aiGovernanceReview = buildCurrentAiGovernanceReviewSummary(
    records,
    buckets,
    selectedRecordType
  );
  const momentum = buildCustomRecordReviewMomentum({
    current,
    previous,
    currentBucket: buckets[buckets.length - 1],
  });
  const suggestedFocuses: string[] = [];

  if (current.entries === 0) {
    suggestedFocuses.push(
      "当前周期没有自定义记录，复盘时先判断是否需要降低记录摩擦。"
    );
  } else {
    suggestedFocuses.push(
      `当前周期有 ${current.entries} 条自定义记录，覆盖 ${current.activeDays ?? 0} 个活跃日。`
    );
  }

  if (current.freeformEntries > current.templateEntries) {
    suggestedFocuses.push(
      `自由记录 ${current.freeformEntries} 条多于模板记录 ${current.templateEntries} 条，可挑高频类型沉淀模板。`
    );
  }

  if (currentTemplateCoverage < 50 && current.entries > 0) {
    suggestedFocuses.push(
      `模板覆盖率 ${currentTemplateCoverage.toFixed(0)}%，AI 复盘应优先识别哪些记录类型需要结构化。`
    );
  }

  if (aiGovernanceReview.totalRecords > 0) {
    suggestedFocuses.push(
      `当前周期有 ${aiGovernanceReview.totalRecords} 条 AI 治理记录：快照 ${aiGovernanceReview.snapshotRecords} 条、处置计划 ${aiGovernanceReview.actionPlanRecords} 条、Provider 健康 ${aiGovernanceReview.providerHealthReports} 条。`
    );
  }

  if (
    aiGovernanceReview.activeGovernanceActions > 0 ||
    aiGovernanceReview.dismissedGovernanceActions > 0 ||
    aiGovernanceReview.completedGovernanceActions > 0
  ) {
    suggestedFocuses.push(
      `当前周期快照记录了 ${aiGovernanceReview.activeGovernanceActions} 项可执行行动、${aiGovernanceReview.dismissedGovernanceActions} 项已暂隐行动、${aiGovernanceReview.completedGovernanceActions} 项已处理行动，可复盘是否存在过度隐藏或只标记处理未沉淀证据的情况。`
    );
  }

  if (aiGovernanceReview.unstableProviderCount > 0) {
    suggestedFocuses.push(
      `Provider 健康报告提示 ${aiGovernanceReview.unstableProviderCount} 个接口需关注，复盘时应检查失败原因、模型切换和自动化降级策略。`
    );
  }

  if (aiGovernanceReview.unstableProviderTrendDelta > 0) {
    suggestedFocuses.push(
      `Provider 关注接口较上一周期增加 ${aiGovernanceReview.unstableProviderTrendDelta} 个，建议先确认是否由模型、baseUrl、文件上下文或限流变化引起。`
    );
  }

  if (aiGovernanceReview.openActionPlans > 0) {
    suggestedFocuses.push(
      `有 ${aiGovernanceReview.openActionPlans} 条 AI 治理处置计划仍带处置项（共 ${aiGovernanceReview.plannedActionItems} 项），复盘时检查是否已完成或延期。`
    );
  }

  if (aiGovernanceReview.actionItemTrendDelta > 0) {
    suggestedFocuses.push(
      `治理处置项较上一周期增加 ${aiGovernanceReview.actionItemTrendDelta} 项，应优先关闭高风险审批、失败运行和证据债务。`
    );
  }

  if (momentum.level === "falling" || momentum.level === "empty") {
    suggestedFocuses.push(`${momentum.label}：${momentum.suggestedAction}`);
  }

  if (aiPlanEvidenceSupportGap.incompleteRecords > 0) {
    suggestedFocuses.push(
      `当前周期有 ${aiPlanEvidenceSupportGap.incompleteRecords}/${aiPlanEvidenceSupportGap.currentRecords} 条 AI 计划执行证据缺少验证方式或证据产物（缺验证 ${aiPlanEvidenceSupportGap.missingVerification} 条，缺产物 ${aiPlanEvidenceSupportGap.missingArtifact} 条），建议补齐测试、日志、附件、commit 或记录 ID。`
    );
  }

  if (topTemplate) {
    suggestedFocuses.push(
      `最常用模板是「${topTemplate.templateName}」，可重点复盘它对应的生活/项目模式。`
    );
  } else if (topRecordType) {
    suggestedFocuses.push(
      `最高频类型是 ${topRecordType.recordType}，适合检查是否需要创建或优化模板。`
    );
  }

  if (topTag) {
    suggestedFocuses.push(
      `热门标签「${topTag.tag}」出现 ${topTag.count} 次，可作为 AI 复盘关注点。`
    );
  }

  return {
    currentTemplateCoverage,
    previousTemplateCoverage,
    templateCoverageDelta: currentTemplateCoverage - previousTemplateCoverage,
    freeformEntries: current.freeformEntries,
    templateEntries: current.templateEntries,
    topRecordType,
    topTag,
    topTemplate,
    momentum,
    aiPlanEvidenceSupportGap,
    aiGovernanceReview,
    suggestedFocuses,
  };
}

export function formatCustomRecordReviewInsightMarkdown(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
  reviewHref?: string;
  selectedCustomFieldTrendId?: string;
}) {
  const recordTypeLabel =
    input.selectedRecordType && input.selectedRecordType !== "all"
      ? input.selectedRecordType
      : "全部自定义记录";
  const periodLabel = input.periodLabel ?? "当前周期";
  const insights = input.insights;

  return [
    "# YurriTime 自定义记录复盘摘要",
    "",
    `- 范围：${periodLabel} / ${recordTypeLabel}`,
    ...(input.reviewHref ? [`- 来源视图：${input.reviewHref}`] : []),
    ...(input.selectedCustomFieldTrendId
      ? [`- 字段趋势：${input.selectedCustomFieldTrendId}`]
      : []),
    `- 记录势能：${insights.momentum.label}`,
    `- 势能说明：${insights.momentum.summary}`,
    `- 建议动作：${insights.momentum.suggestedAction}`,
    `- 模板覆盖率：${insights.currentTemplateCoverage.toFixed(0)}%（较上一周期 ${insights.templateCoverageDelta >= 0 ? "+" : ""}${insights.templateCoverageDelta.toFixed(0)}%）`,
    `- 自由记录：${insights.freeformEntries} 条`,
    `- 模板记录：${insights.templateEntries} 条`,
    insights.topRecordType
      ? `- 高频类型：${insights.topRecordType.recordType}（${insights.topRecordType.count} 条）`
      : "- 高频类型：暂无",
    insights.topTag
      ? `- 热门标签：${insights.topTag.tag}（${insights.topTag.count} 次）`
      : "- 热门标签：暂无",
    insights.topTemplate
      ? `- 常用模板：${insights.topTemplate.templateName}（${insights.topTemplate.count} 条）`
      : "- 常用模板：暂无",
    `- AI 计划证据缺口：${insights.aiPlanEvidenceSupportGap.incompleteRecords}/${insights.aiPlanEvidenceSupportGap.currentRecords} 条不完整，缺验证 ${insights.aiPlanEvidenceSupportGap.missingVerification} 条，缺产物 ${insights.aiPlanEvidenceSupportGap.missingArtifact} 条`,
    `- AI 治理记录：共 ${insights.aiGovernanceReview.totalRecords} 条（快照 ${insights.aiGovernanceReview.snapshotRecords}、处置计划 ${insights.aiGovernanceReview.actionPlanRecords}、Provider 健康 ${insights.aiGovernanceReview.providerHealthReports}）`,
    `- AI 治理记录变化：较上一周期 ${formatSignedCount(insights.aiGovernanceReview.recordTrendDelta)} 条（上一周期 ${insights.aiGovernanceReview.previousTotalRecords} 条）`,
    `- AI 治理评分：最新 ${formatNullableScore(insights.aiGovernanceReview.latestScore)}，均值 ${formatNullableScore(insights.aiGovernanceReview.averageScore)}，较上一周期 ${formatNullableScoreDelta(insights.aiGovernanceReview.scoreTrendDelta)}`,
    `- AI 治理风险分布：${formatAiGovernanceRiskCounts(insights.aiGovernanceReview.riskLevelCounts)}`,
    `- 治理行动状态：可执行 ${insights.aiGovernanceReview.activeGovernanceActions} 项（较上一周期 ${formatSignedCount(insights.aiGovernanceReview.activeGovernanceActionTrendDelta)}），已暂隐 ${insights.aiGovernanceReview.dismissedGovernanceActions} 项（较上一周期 ${formatSignedCount(insights.aiGovernanceReview.dismissedGovernanceActionTrendDelta)}），已处理 ${insights.aiGovernanceReview.completedGovernanceActions} 项（较上一周期 ${formatSignedCount(insights.aiGovernanceReview.completedGovernanceActionTrendDelta)}）`,
    `- Provider 健康：${insights.aiGovernanceReview.unstableProviderReports} 份报告提示不稳定，共 ${insights.aiGovernanceReview.unstableProviderCount} 个接口需关注，较上一周期 ${formatSignedCount(insights.aiGovernanceReview.unstableProviderTrendDelta)} 个`,
    `- 治理处置计划：${insights.aiGovernanceReview.openActionPlans} 条仍有处置项，共 ${insights.aiGovernanceReview.plannedActionItems} 项，较上一周期 ${formatSignedCount(insights.aiGovernanceReview.actionItemTrendDelta)} 项`,
    "",
    "## AI 复盘关注点",
    ...insights.suggestedFocuses.map(focus => `- ${focus}`),
  ].join("\n");
}

export function formatCustomRecordReviewInsightJson(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
  reviewHref?: string;
  selectedCustomFieldTrendId?: string;
}) {
  const recordTypeLabel =
    input.selectedRecordType && input.selectedRecordType !== "all"
      ? input.selectedRecordType
      : "全部自定义记录";

  return JSON.stringify(
    {
      schema: "yurritime.customRecordReview.v1",
      scope: {
        periodLabel: input.periodLabel ?? "当前周期",
        selectedRecordType: input.selectedRecordType ?? "all",
        recordTypeLabel,
        reviewHref: input.reviewHref ?? null,
        selectedCustomFieldTrendId: input.selectedCustomFieldTrendId ?? null,
      },
      momentum: input.insights.momentum,
      template: {
        currentCoverage: input.insights.currentTemplateCoverage,
        previousCoverage: input.insights.previousTemplateCoverage,
        coverageDelta: input.insights.templateCoverageDelta,
        freeformEntries: input.insights.freeformEntries,
        templateEntries: input.insights.templateEntries,
        topTemplate: input.insights.topTemplate,
      },
      distribution: {
        topRecordType: input.insights.topRecordType,
        topTag: input.insights.topTag,
      },
      aiPlanEvidenceSupportGap: input.insights.aiPlanEvidenceSupportGap,
      aiGovernanceReview: input.insights.aiGovernanceReview,
      suggestedFocuses: input.insights.suggestedFocuses,
    },
    null,
    2
  );
}

export function buildCustomRecordReviewAiReviewQuestion(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
  reviewHref?: string;
  selectedCustomFieldTrendId?: string;
}) {
  return [
    "请基于 YurriTime 自定义记录复盘摘要，帮我做一次面向行动的记录系统复盘。",
    "",
    formatCustomRecordReviewInsightMarkdown(input),
    "",
    "请输出：",
    "1. 当前记录系统最明显的趋势变化。",
    "2. 哪些记录类型、标签或模板最值得保留或优化。",
    "3. 哪些自由记录应该沉淀为模板，哪些模板可能需要简化。",
    "4. 如果记录下滑或中断，给出 3 个降低摩擦的具体动作。",
    "5. 如果包含 AI 治理记录，请检查治理快照、Provider 健康和处置计划是否形成闭环。",
    "6. 不要臆造不存在的记录，只基于摘要中的数字和关注点给建议。",
  ].join("\n");
}

export function buildCustomRecordReviewAiReviewHref(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
  reviewHref?: string;
  selectedCustomFieldTrendId?: string;
}) {
  return buildAiAssistantHref({
    action: "memory-query",
    autoRun: true,
    memoryQuestion: buildCustomRecordReviewAiReviewQuestion(input),
  });
}

export function formatAiGovernanceTrendReviewMarkdown(input: {
  summary: AiGovernanceReviewSummary;
  series: AiGovernanceReviewRow[];
  periodLabel?: string;
}) {
  const periodLabel = input.periodLabel ?? "当前周期";
  const activeRows = input.series.filter(row => row.totalRecords > 0);

  return [
    "# YurriTime AI 治理趋势复盘摘要",
    "",
    `- 范围：${periodLabel}`,
    `- 当前治理记录：${input.summary.totalRecords} 条，较上一周期 ${formatSignedCount(input.summary.recordTrendDelta)} 条`,
    `- 当前治理评分：最新 ${formatNullableScore(input.summary.latestScore)}，均值 ${formatNullableScore(input.summary.averageScore)}，较上一周期 ${formatNullableScoreDelta(input.summary.scoreTrendDelta)}`,
    `- 风险等级分布：${formatAiGovernanceRiskCounts(input.summary.riskLevelCounts)}`,
    `- 治理处置项：${input.summary.plannedActionItems} 项，较上一周期 ${formatSignedCount(input.summary.actionItemTrendDelta)} 项`,
    `- 治理行动状态：可执行 ${input.summary.activeGovernanceActions} 项（较上一周期 ${formatSignedCount(input.summary.activeGovernanceActionTrendDelta)}），已暂隐 ${input.summary.dismissedGovernanceActions} 项（较上一周期 ${formatSignedCount(input.summary.dismissedGovernanceActionTrendDelta)}），已处理 ${input.summary.completedGovernanceActions} 项（较上一周期 ${formatSignedCount(input.summary.completedGovernanceActionTrendDelta)}）`,
    `- Provider 关注接口：${input.summary.unstableProviderCount} 个，较上一周期 ${formatSignedCount(input.summary.unstableProviderTrendDelta)} 个`,
    "",
    "## 周期趋势",
    ...(activeRows.length > 0
      ? activeRows.map(formatAiGovernanceTrendRow)
      : ["- 暂无 AI 治理记录趋势数据"]),
  ].join("\n");
}

export function formatAiGovernanceTrendReviewJson(input: {
  summary: AiGovernanceReviewSummary;
  series: AiGovernanceReviewRow[];
  periodLabel?: string;
}) {
  return JSON.stringify(
    {
      schema: "yurritime.aiGovernanceTrendReview.v1",
      scope: {
        periodLabel: input.periodLabel ?? "当前周期",
      },
      summary: input.summary,
      series: input.series,
      activeSeries: input.series.filter(row => row.totalRecords > 0),
    },
    null,
    2
  );
}

export function buildAiGovernanceTrendReviewQuestion(input: {
  summary: AiGovernanceReviewSummary;
  series: AiGovernanceReviewRow[];
  periodLabel?: string;
}) {
  return [
    "请基于 YurriTime AI 治理趋势复盘摘要，帮我判断 AI 系统治理状态是否在变好，并给出下一步处置顺序。",
    "",
    formatAiGovernanceTrendReviewMarkdown(input),
    "",
    "请输出：",
    "1. 治理评分、治理记录量、处置项和 Provider 风险的主要趋势。",
    "2. 哪些风险正在上升，哪些风险已经缓解。",
    "3. 对 Provider 失败、审批风险、证据债务和处置计划给出优先级排序。",
    "4. 给出 3 个本周期可完成的最小治理动作。",
    "5. 不要臆造不存在的数据，只基于摘要中的数字和趋势判断。",
  ].join("\n");
}

export function buildAiGovernanceTrendReviewHref(input: {
  summary: AiGovernanceReviewSummary;
  series: AiGovernanceReviewRow[];
  periodLabel?: string;
}) {
  return buildAiAssistantHref({
    action: "memory-query",
    autoRun: true,
    memoryQuestion: buildAiGovernanceTrendReviewQuestion(input),
  });
}
