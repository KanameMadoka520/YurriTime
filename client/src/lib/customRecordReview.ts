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
    suggestedFocuses: suggestedFocuses.slice(0, 5),
  };
}

export function formatCustomRecordReviewInsightMarkdown(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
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
    "",
    "## AI 复盘关注点",
    ...insights.suggestedFocuses.map(focus => `- ${focus}`),
  ].join("\n");
}

export function buildCustomRecordReviewAiReviewQuestion(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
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
    "5. 不要臆造不存在的记录，只基于摘要中的数字和关注点给建议。",
  ].join("\n");
}

export function buildCustomRecordReviewAiReviewHref(input: {
  insights: CustomRecordReviewInsight;
  selectedRecordType?: string;
  periodLabel?: string;
}) {
  return buildAiAssistantHref({
    action: "memory-query",
    autoRun: true,
    memoryQuestion: buildCustomRecordReviewAiReviewQuestion(input),
  });
}
