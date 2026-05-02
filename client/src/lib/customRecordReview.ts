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

export type AiPlanEvidenceSupportGap = {
  currentRecords: number;
  incompleteRecords: number;
  missingVerification: number;
  missingArtifact: number;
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

export type CustomRecordReviewInsight = {
  currentTemplateCoverage: number;
  previousTemplateCoverage: number;
  templateCoverageDelta: number;
  freeformEntries: number;
  templateEntries: number;
  topRecordType: { recordType: string; count: number } | null;
  topTag: { tag: string; count: number } | null;
  topTemplate: { templateName: string; count: number } | null;
  aiPlanEvidenceSupportGap: AiPlanEvidenceSupportGap;
  suggestedFocuses: string[];
};

const AI_PLAN_EVIDENCE_TEMPLATE_ID = "starter_ai_plan_evidence";
const AI_PLAN_EVIDENCE_RECORD_TYPE = "ai-plan-evidence";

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

function hasStructuredSupportValue(value: unknown) {
  if (value == null) return false;
  if (Array.isArray(value)) {
    return value.some(
      item => typeof item === "string" && item.trim().length > 0
    );
  }
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  return false;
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

    const hasVerification = hasStructuredSupportValue(
      parsedNotes.meta?.fieldValues.verification_method
    );
    const hasArtifact = hasStructuredSupportValue(
      parsedNotes.meta?.fieldValues.artifact_ref
    );

    const nextGap = {
      currentRecords: gap.currentRecords + 1,
      incompleteRecords:
        gap.incompleteRecords + (hasVerification && hasArtifact ? 0 : 1),
      missingVerification: gap.missingVerification + (hasVerification ? 0 : 1),
      missingArtifact: gap.missingArtifact + (hasArtifact ? 0 : 1),
    };

    return nextGap;
  }, emptyGap);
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
    buildCurrentCustomTypeDistribution(records, buckets, 1)[0] ?? null;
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
    aiPlanEvidenceSupportGap,
    suggestedFocuses: suggestedFocuses.slice(0, 5),
  };
}
