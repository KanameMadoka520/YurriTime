import type {
  CustomRecordTemplate,
  CustomRecordTemplateField,
  TemplateRecordValue,
} from "./customRecordTemplates";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";
import { getBucketIndexForDateKey, type TimeBucket } from "./review";

export type CustomRecordFieldAnalyticsRecord = {
  id: number;
  date: string;
  title: string;
  notes: string;
};

export type TemplateFieldDistributionItem = {
  label: string;
  count: number;
};

export type TemplateFieldNumericPoint = {
  date: string;
  label: string;
  value: number;
  count: number;
};

export type TemplateFieldRecentEntry = {
  id: number;
  date: string;
  title: string;
  valueText: string;
};

export type TemplateFieldMissingEntry = {
  id: number;
  date: string;
  title: string;
};

export type TemplateFieldAnalytics = {
  field: CustomRecordTemplateField;
  totalRecords: number;
  filledCount: number;
  coverageRate: number;
  quality: {
    status: "ok" | "warning" | "action";
    label: string;
    summary: string;
    suggestedAction: string;
    trendLabel: string | null;
  };
  latestValueText: string | null;
  latestDate: string | null;
  numericSummary: {
    average: number;
    min: number;
    max: number;
    latest: number | null;
    points: TemplateFieldNumericPoint[];
  } | null;
  distribution: TemplateFieldDistributionItem[];
  recentEntries: TemplateFieldRecentEntry[];
  missingEntries: TemplateFieldMissingEntry[];
};

export type TemplateFieldTrendBucket = {
  label: string;
  rangeLabel: string;
  totalRecords: number;
  filledCount: number;
  coverageRate: number;
  numericCount: number;
  numericTotal: number;
  averageValue: number | null;
  topDistribution: TemplateFieldDistributionItem[];
  latestValueText: string | null;
};

function isValueEmpty(value: TemplateRecordValue) {
  if (value == null) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "boolean") return false;
  if (typeof value === "number") return Number.isNaN(value);
  return String(value).trim().length === 0;
}

function formatFieldValueText(
  field: Pick<CustomRecordTemplateField, "type">,
  value: TemplateRecordValue
) {
  if (value == null) return "空";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "number") return String(value);
  if (field.type === "date") return value;
  return value.trim();
}

function toDistributionLabel(
  field: Pick<CustomRecordTemplateField, "type">,
  value: TemplateRecordValue
) {
  if (field.type === "boolean") {
    return value === true ? "是" : "否";
  }
  return formatFieldValueText(field, value);
}

function buildFieldQuality(input: {
  totalRecords: number;
  filledCount: number;
  coverageRate: number;
  field: CustomRecordTemplateField;
  numericPoints: TemplateFieldNumericPoint[];
}) {
  const firstPoint = input.numericPoints[0] ?? null;
  const latestPoint = input.numericPoints.at(-1) ?? null;
  const numericDelta =
    firstPoint && latestPoint ? latestPoint.value - firstPoint.value : 0;
  const trendLabel =
    input.numericPoints.length < 2
      ? null
      : Math.abs(numericDelta) < 0.001
        ? "数值趋势稳定"
        : numericDelta > 0
          ? `数值上升 ${numericDelta.toFixed(1)}`
          : `数值下降 ${Math.abs(numericDelta).toFixed(1)}`;

  if (input.totalRecords === 0) {
    return {
      status: "action" as const,
      label: "无数据",
      summary: "当前模板还没有可分析记录。",
      suggestedAction: "先使用该模板补 1 条记录，再观察字段趋势。",
      trendLabel,
    };
  }

  if (input.coverageRate < 50) {
    return {
      status: "action" as const,
      label: "覆盖不足",
      summary: `${input.field.label} 字段填写率 ${input.coverageRate.toFixed(0)}%，复盘结论容易偏差。`,
      suggestedAction:
        "把该字段设为必填或降低填写难度，先补齐最近几条关键记录。",
      trendLabel,
    };
  }

  if (input.coverageRate < 80) {
    return {
      status: "warning" as const,
      label: "覆盖一般",
      summary: `${input.field.label} 字段填写率 ${input.coverageRate.toFixed(0)}%，可以看趋势但仍需留意缺失样本。`,
      suggestedAction: "后续记录优先补齐该字段，复盘时避免只比较已填写样本。",
      trendLabel,
    };
  }

  return {
    status: "ok" as const,
    label: "字段稳定",
    summary: `${input.field.label} 字段填写率 ${input.coverageRate.toFixed(0)}%，适合纳入周/月复盘。`,
    suggestedAction: trendLabel
      ? "结合趋势变化解释原因，并补充对应的自由文本背景。"
      : "继续保持填写，积累更多周期后再判断趋势。",
    trendLabel,
  };
}

export function countStructuredTemplateRecords(
  records: CustomRecordFieldAnalyticsRecord[]
) {
  const counts = new Map<string, number>();

  for (const record of records) {
    const parsed = parseStructuredCustomRecordNotes(record.notes);
    const templateId = parsed.meta?.templateId;
    if (!templateId) continue;
    counts.set(templateId, (counts.get(templateId) ?? 0) + 1);
  }

  return counts;
}

export function buildTemplateFieldAnalytics(
  records: CustomRecordFieldAnalyticsRecord[],
  template: CustomRecordTemplate,
  fieldKey: string
): TemplateFieldAnalytics | null {
  const field = template.fields.find(item => item.key === fieldKey);
  if (!field) {
    return null;
  }

  const matchedRecords = records
    .map(record => {
      const parsed = parseStructuredCustomRecordNotes(record.notes);
      if (parsed.meta?.templateId !== template.id) {
        return null;
      }

      return {
        id: record.id,
        date: record.date,
        title: record.title,
        rawValue:
          (parsed.meta.fieldValues[field.key] as TemplateRecordValue) ?? null,
      };
    })
    .filter(
      (
        item
      ): item is {
        id: number;
        date: string;
        title: string;
        rawValue: TemplateRecordValue;
      } => item != null
    )
    .sort(
      (left, right) => right.date.localeCompare(left.date) || right.id - left.id
    );

  const filledRecords = matchedRecords.filter(
    record => !isValueEmpty(record.rawValue)
  );
  const missingRecords = matchedRecords.filter(record =>
    isValueEmpty(record.rawValue)
  );
  const latestFilled = filledRecords[0] ?? null;

  const distributionCounts = new Map<string, number>();
  const numericValues: Array<{ date: string; value: number }> = [];

  for (const record of filledRecords) {
    if (field.type === "number") {
      if (
        typeof record.rawValue === "number" &&
        Number.isFinite(record.rawValue)
      ) {
        numericValues.push({
          date: record.date,
          value: record.rawValue,
        });
      }
      continue;
    }

    if (field.type === "tags") {
      const values = Array.isArray(record.rawValue)
        ? record.rawValue
        : [String(record.rawValue ?? "")];
      for (const value of values) {
        const label = value.trim();
        if (!label) continue;
        distributionCounts.set(label, (distributionCounts.get(label) ?? 0) + 1);
      }
      continue;
    }

    const label = toDistributionLabel(field, record.rawValue);
    if (!label || label === "空") continue;
    distributionCounts.set(label, (distributionCounts.get(label) ?? 0) + 1);
  }

  let numericSummary: TemplateFieldAnalytics["numericSummary"] = null;
  if (field.type === "number" && numericValues.length > 0) {
    const pointMap = new Map<string, { sum: number; count: number }>();
    for (const item of numericValues) {
      const current = pointMap.get(item.date) ?? { sum: 0, count: 0 };
      current.sum += item.value;
      current.count += 1;
      pointMap.set(item.date, current);
    }

    const points = Array.from(pointMap.entries())
      .map(([date, point]) => ({
        date,
        label: date.slice(5),
        value: point.sum / point.count,
        count: point.count,
      }))
      .sort((left, right) => left.date.localeCompare(right.date));

    const values = numericValues.map(item => item.value);
    numericSummary = {
      average: values.reduce((sum, value) => sum + value, 0) / values.length,
      min: Math.min(...values),
      max: Math.max(...values),
      latest:
        typeof latestFilled?.rawValue === "number"
          ? latestFilled.rawValue
          : null,
      points,
    };
  }

  const coverageRate =
    matchedRecords.length === 0
      ? 0
      : (filledRecords.length / matchedRecords.length) * 100;

  return {
    field,
    totalRecords: matchedRecords.length,
    filledCount: filledRecords.length,
    coverageRate,
    quality: buildFieldQuality({
      totalRecords: matchedRecords.length,
      filledCount: filledRecords.length,
      coverageRate,
      field,
      numericPoints: numericSummary?.points ?? [],
    }),
    latestValueText: latestFilled
      ? formatFieldValueText(field, latestFilled.rawValue)
      : null,
    latestDate: latestFilled?.date ?? null,
    numericSummary,
    distribution: Array.from(distributionCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((left, right) => {
        if (right.count !== left.count) {
          return right.count - left.count;
        }
        return left.label.localeCompare(right.label);
      })
      .slice(0, 12),
    recentEntries: filledRecords.slice(0, 8).map(record => ({
      id: record.id,
      date: record.date,
      title: record.title,
      valueText: formatFieldValueText(field, record.rawValue),
    })),
    missingEntries: missingRecords.slice(0, 6).map(record => ({
      id: record.id,
      date: record.date,
      title: record.title,
    })),
  };
}

export function buildTemplateFieldBucketTrend(
  records: CustomRecordFieldAnalyticsRecord[],
  template: CustomRecordTemplate,
  fieldKey: string,
  buckets: TimeBucket[]
): TemplateFieldTrendBucket[] | null {
  const field = template.fields.find(item => item.key === fieldKey);
  if (!field) return null;

  const rows = buckets.map(bucket => ({
    label: bucket.label,
    rangeLabel: bucket.rangeLabel,
    totalRecords: 0,
    filledCount: 0,
    coverageRate: 0,
    numericCount: 0,
    numericTotal: 0,
    averageValue: null as number | null,
    topDistribution: [] as TemplateFieldDistributionItem[],
    latestValueText: null as string | null,
    latestDate: null as string | null,
    distributionCounts: new Map<string, number>(),
  }));

  for (const record of records) {
    const parsed = parseStructuredCustomRecordNotes(record.notes);
    if (parsed.meta?.templateId !== template.id) continue;

    const idx = getBucketIndexForDateKey(record.date, buckets);
    if (idx === -1) continue;

    const row = rows[idx];
    const rawValue =
      (parsed.meta.fieldValues[field.key] as TemplateRecordValue) ?? null;
    row.totalRecords += 1;

    if (isValueEmpty(rawValue)) continue;

    row.filledCount += 1;
    if (!row.latestDate || record.date >= row.latestDate) {
      row.latestDate = record.date;
      row.latestValueText = formatFieldValueText(field, rawValue);
    }

    if (
      field.type === "number" &&
      typeof rawValue === "number" &&
      Number.isFinite(rawValue)
    ) {
      row.numericCount += 1;
      row.numericTotal += rawValue;
      continue;
    }

    if (field.type === "tags") {
      const values = Array.isArray(rawValue) ? rawValue : [String(rawValue)];
      for (const value of values) {
        const label = value.trim();
        if (!label) continue;
        row.distributionCounts.set(
          label,
          (row.distributionCounts.get(label) ?? 0) + 1
        );
      }
      continue;
    }

    const label = toDistributionLabel(field, rawValue);
    if (!label || label === "空") continue;
    row.distributionCounts.set(
      label,
      (row.distributionCounts.get(label) ?? 0) + 1
    );
  }

  return rows.map(
    ({ distributionCounts, latestDate: _latestDate, ...row }) => ({
      ...row,
      coverageRate:
        row.totalRecords === 0 ? 0 : (row.filledCount / row.totalRecords) * 100,
      averageValue:
        row.numericCount === 0 ? null : row.numericTotal / row.numericCount,
      topDistribution: Array.from(distributionCounts.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((left, right) => {
          if (right.count !== left.count) return right.count - left.count;
          return left.label.localeCompare(right.label);
        })
        .slice(0, 5),
    })
  );
}
