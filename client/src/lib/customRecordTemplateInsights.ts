import {
  getStarterCustomRecordTemplates,
  parseStructuredCustomRecordNotes,
  type CustomRecordTemplate,
  type TemplateRecordValue,
} from "./customRecordTemplates";

export type CustomRecordTemplateInsightRecord = {
  id?: number;
  date?: string | Date | null;
  createdAt?: string | Date | null;
  recordType?: string | null;
  title?: string | null;
  value?: number | null;
  unit?: string | null;
  tags?: readonly string[] | null;
  notes?: string | null;
};

export type CustomRecordTemplateUsageStats = {
  template: CustomRecordTemplate;
  count: number;
  structuredCount: number;
  unstructuredCount: number;
  recentCount: number;
  lastUsedAt: string | null;
  fieldCoverageRatio: number;
  requiredFieldCoverageRatio: number;
  missingRequiredFieldLabels: string[];
  isStarter: boolean;
};

export type CustomRecordTemplateUsageSummary = {
  totalTemplates: number;
  starterTemplates: number;
  usedTemplates: number;
  unusedTemplates: number;
  structuredRecordCount: number;
  unstructuredRecordCount: number;
  recordTypesWithoutTemplate: string[];
  recentTemplateCount: number;
  averageFieldCoverageRatio: number;
};

export type CustomRecordTemplateRecommendationKind =
  | "use-starter"
  | "create-template"
  | "reuse-stale"
  | "simplify-template"
  | "structure-existing";

export type CustomRecordTemplateRecommendation = {
  id: string;
  kind: CustomRecordTemplateRecommendationKind;
  title: string;
  description: string;
  actionLabel: string;
  score: number;
  templateId?: string;
  recordType?: string;
};

type ParsedRecord = {
  record: CustomRecordTemplateInsightRecord;
  recordType: string;
  time: number;
  templateId: string | null;
  fieldValues: Record<string, TemplateRecordValue> | null;
};

const RECENT_WINDOW_DAYS = 14;
const STALE_TEMPLATE_DAYS = 30;

export function normalizeCustomRecordType(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase();
}

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function toIsoDay(time: number) {
  if (!time) return null;
  return new Date(time).toISOString().slice(0, 10);
}

function isFilledValue(value: TemplateRecordValue | undefined) {
  if (value == null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  return value.trim().length > 0;
}

function parseRecord(record: CustomRecordTemplateInsightRecord): ParsedRecord {
  const parsedNotes = parseStructuredCustomRecordNotes(record.notes ?? "");
  const time = Math.max(toTime(record.date), toTime(record.createdAt));

  return {
    record,
    recordType: normalizeCustomRecordType(record.recordType),
    time,
    templateId: parsedNotes.meta?.templateId ?? null,
    fieldValues: parsedNotes.meta?.fieldValues ?? null,
  };
}

function getStarterTemplateIds() {
  return new Set(
    getStarterCustomRecordTemplates().map(template => template.id)
  );
}

function calculateFieldCoverage(
  template: CustomRecordTemplate,
  fieldValueRows: Array<Record<string, TemplateRecordValue>>
) {
  if (template.fields.length === 0 || fieldValueRows.length === 0) {
    return {
      fieldCoverageRatio: fieldValueRows.length > 0 ? 1 : 0,
      requiredFieldCoverageRatio: fieldValueRows.length > 0 ? 1 : 0,
      missingRequiredFieldLabels: [] as string[],
    };
  }

  const requiredFields = template.fields.filter(field => field.required);
  const filledFieldCount = template.fields.reduce((total, field) => {
    const filledRows = fieldValueRows.filter(row =>
      isFilledValue(row[field.key])
    );
    return total + (filledRows.length > 0 ? 1 : 0);
  }, 0);
  const filledRequiredCount = requiredFields.reduce((total, field) => {
    const filledRows = fieldValueRows.filter(row =>
      isFilledValue(row[field.key])
    );
    return total + (filledRows.length > 0 ? 1 : 0);
  }, 0);

  return {
    fieldCoverageRatio: filledFieldCount / template.fields.length,
    requiredFieldCoverageRatio:
      requiredFields.length === 0
        ? 1
        : filledRequiredCount / requiredFields.length,
    missingRequiredFieldLabels: requiredFields
      .filter(
        field => !fieldValueRows.some(row => isFilledValue(row[field.key]))
      )
      .map(field => field.label),
  };
}

export function getCustomRecordTemplateUsageStats(input: {
  templates: readonly CustomRecordTemplate[];
  records: readonly CustomRecordTemplateInsightRecord[];
  now?: Date | string | null;
}) {
  const nowTime = toTime(input.now ?? new Date()) || Date.now();
  const recentStart = nowTime - (RECENT_WINDOW_DAYS - 1) * 24 * 60 * 60 * 1000;
  const starterIds = getStarterTemplateIds();
  const templatesById = new Map(
    input.templates.map(template => [template.id, template])
  );
  const templatesByRecordType = new Map<string, CustomRecordTemplate>();

  for (const template of input.templates) {
    const recordType = normalizeCustomRecordType(template.recordType);
    if (recordType && !templatesByRecordType.has(recordType)) {
      templatesByRecordType.set(recordType, template);
    }
  }

  const rowsByTemplateId = new Map<string, ParsedRecord[]>();
  const fieldRowsByTemplateId = new Map<
    string,
    Array<Record<string, TemplateRecordValue>>
  >();

  for (const parsedRecord of input.records.map(parseRecord)) {
    const matchedTemplate = parsedRecord.templateId
      ? templatesById.get(parsedRecord.templateId)
      : templatesByRecordType.get(parsedRecord.recordType);

    if (!matchedTemplate) continue;

    const rows = rowsByTemplateId.get(matchedTemplate.id) ?? [];
    rows.push(parsedRecord);
    rowsByTemplateId.set(matchedTemplate.id, rows);

    if (
      parsedRecord.fieldValues &&
      parsedRecord.templateId === matchedTemplate.id
    ) {
      const fieldRows = fieldRowsByTemplateId.get(matchedTemplate.id) ?? [];
      fieldRows.push(parsedRecord.fieldValues);
      fieldRowsByTemplateId.set(matchedTemplate.id, fieldRows);
    }
  }

  return input.templates.map(template => {
    const rows = rowsByTemplateId.get(template.id) ?? [];
    const fieldRows = fieldRowsByTemplateId.get(template.id) ?? [];
    const structuredCount = rows.filter(
      row => row.templateId === template.id
    ).length;
    const lastTime = rows.reduce((max, row) => Math.max(max, row.time), 0);
    const coverage = calculateFieldCoverage(template, fieldRows);

    return {
      template,
      count: rows.length,
      structuredCount,
      unstructuredCount: rows.length - structuredCount,
      recentCount: rows.filter(
        row => row.time >= recentStart && row.time <= nowTime
      ).length,
      lastUsedAt: toIsoDay(lastTime),
      isStarter: starterIds.has(template.id),
      ...coverage,
    } satisfies CustomRecordTemplateUsageStats;
  });
}

export function summarizeCustomRecordTemplateUsage(input: {
  templates: readonly CustomRecordTemplate[];
  records: readonly CustomRecordTemplateInsightRecord[];
  now?: Date | string | null;
}): CustomRecordTemplateUsageSummary {
  const stats = getCustomRecordTemplateUsageStats(input);
  const templateRecordTypes = new Set(
    input.templates
      .map(template => normalizeCustomRecordType(template.recordType))
      .filter(Boolean)
  );
  const parsedRecords = input.records.map(parseRecord);
  const recordTypesWithoutTemplate = Array.from(
    new Set(
      parsedRecords
        .map(record => record.recordType)
        .filter(
          recordType => recordType && !templateRecordTypes.has(recordType)
        )
    )
  ).sort();
  const usedStats = stats.filter(item => item.count > 0);
  const structuredRecordCount = parsedRecords.filter(
    record => record.templateId
  ).length;

  return {
    totalTemplates: input.templates.length,
    starterTemplates: stats.filter(item => item.isStarter).length,
    usedTemplates: usedStats.length,
    unusedTemplates: stats.filter(item => item.count === 0).length,
    structuredRecordCount,
    unstructuredRecordCount: Math.max(
      input.records.length - structuredRecordCount,
      0
    ),
    recordTypesWithoutTemplate,
    recentTemplateCount: stats.filter(item => item.recentCount > 0).length,
    averageFieldCoverageRatio:
      usedStats.length === 0
        ? 0
        : usedStats.reduce(
            (total, item) => total + item.fieldCoverageRatio,
            0
          ) / usedStats.length,
  };
}

function countRecordsByType(records: readonly ParsedRecord[]) {
  const counts = new Map<string, number>();
  for (const record of records) {
    if (!record.recordType) continue;
    counts.set(record.recordType, (counts.get(record.recordType) ?? 0) + 1);
  }
  return counts;
}

function getDaysSince(
  value: string | null,
  now: Date | string | null | undefined
) {
  if (!value) return Infinity;
  const nowTime = toTime(now ?? new Date()) || Date.now();
  const valueTime = toTime(value);
  if (!valueTime) return Infinity;
  return Math.floor((nowTime - valueTime) / (24 * 60 * 60 * 1000));
}

export function buildCustomRecordTemplateRecommendations(input: {
  templates: readonly CustomRecordTemplate[];
  records: readonly CustomRecordTemplateInsightRecord[];
  now?: Date | string | null;
  limit?: number;
}): CustomRecordTemplateRecommendation[] {
  const limit = input.limit ?? 6;
  const stats = getCustomRecordTemplateUsageStats(input);
  const summary = summarizeCustomRecordTemplateUsage(input);
  const parsedRecords = input.records.map(parseRecord);
  const recordCountsByType = countRecordsByType(parsedRecords);
  const recommendations: CustomRecordTemplateRecommendation[] = [];

  for (const statsItem of stats) {
    const template = statsItem.template;
    const recordType = normalizeCustomRecordType(template.recordType);

    if (statsItem.count === 0 && statsItem.isStarter) {
      recommendations.push({
        id: `use-starter:${template.id}`,
        kind: "use-starter",
        title: `试用「${template.name}」`,
        description: `${template.description || "这个 starter 模板可以补齐新的记录场景。"}`,
        actionLabel: "按模板录入",
        score: 70 + template.fields.length,
        templateId: template.id,
        recordType,
      });
      continue;
    }

    if (statsItem.unstructuredCount >= 2) {
      recommendations.push({
        id: `structure-existing:${template.id}`,
        kind: "structure-existing",
        title: `把 ${statsItem.unstructuredCount} 条 ${template.recordType} 旧记录转向模板`,
        description:
          "已有同类型记录未带结构化字段，后续继续用模板录入能让趋势和 AI 记忆更稳定。",
        actionLabel: "继续用模板",
        score: 95 + statsItem.unstructuredCount,
        templateId: template.id,
        recordType,
      });
    }

    if (
      statsItem.count > 0 &&
      statsItem.lastUsedAt &&
      getDaysSince(statsItem.lastUsedAt, input.now) >= STALE_TEMPLATE_DAYS
    ) {
      recommendations.push({
        id: `reuse-stale:${template.id}`,
        kind: "reuse-stale",
        title: `复用久未使用的「${template.name}」`,
        description: `上次使用是 ${statsItem.lastUsedAt}，如果这个场景仍重要，可以补一条最新状态。`,
        actionLabel: "补一条记录",
        score: 55 + Math.min(getDaysSince(statsItem.lastUsedAt, input.now), 60),
        templateId: template.id,
        recordType,
      });
    }

    if (
      statsItem.structuredCount >= 2 &&
      statsItem.fieldCoverageRatio > 0 &&
      statsItem.fieldCoverageRatio < 0.5
    ) {
      recommendations.push({
        id: `simplify-template:${template.id}`,
        kind: "simplify-template",
        title: `检查「${template.name}」字段是否太重`,
        description:
          "多次使用时仍有大量字段空置，可以考虑精简字段或调整默认值。",
        actionLabel: "编辑模板",
        score: 60,
        templateId: template.id,
        recordType,
      });
    }
  }

  for (const recordType of summary.recordTypesWithoutTemplate) {
    const count = recordCountsByType.get(recordType) ?? 0;
    if (count < 2) continue;
    recommendations.push({
      id: `create-template:${recordType}`,
      kind: "create-template",
      title: `为 ${recordType} 创建结构化模板`,
      description: `已有 ${count} 条 ${recordType} 记录，但还没有对应模板。创建模板后更容易长期复盘。`,
      actionLabel: "创建模板",
      score: 88 + count,
      recordType,
    });
  }

  return recommendations
    .sort(
      (left, right) =>
        right.score - left.score || left.title.localeCompare(right.title)
    )
    .slice(0, limit);
}
