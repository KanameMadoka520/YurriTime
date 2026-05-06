import { buildAiAssistantHref } from "./aiAssistantRoute";

export const CUSTOM_RECORD_PERIOD_FILTERS = [
  "all",
  "7d",
  "30d",
  "90d",
  "year",
] as const;

export type CustomRecordPeriodFilter =
  (typeof CUSTOM_RECORD_PERIOD_FILTERS)[number];

export type CustomRecordActionField = {
  key: string;
  label: string;
  text: string;
};

export type CustomRecordAiArtifactSource = {
  runId: string;
  feature: string | null;
  step: number | null;
  title: string | null;
};

export type CustomRecordActionRecord = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  value: number | null;
  unit: string;
  tags: readonly string[];
  notes?: string | null;
  plainNotes?: string | null;
  aiArtifactSource?: CustomRecordAiArtifactSource | null;
  structuredFields?: readonly CustomRecordActionField[];
  template?: {
    name?: string | null;
  } | null;
  structuredMeta?: {
    templateName?: string | null;
  } | null;
};

function normalizeLookupText(value: string) {
  return value.trim().toLocaleLowerCase();
}

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function resolveRecordTime(
  record: Pick<CustomRecordActionRecord, "date" | "createdAt">
) {
  return toTime(record.date) || toTime(record.createdAt);
}

function toCsvCell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function clampDraftText(value: string, maxLength = 1800) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function getRecordSourceRunId(record: CustomRecordActionRecord) {
  return record.aiArtifactSource?.runId ?? "";
}

function formatRecordSourceText(record: CustomRecordActionRecord) {
  const source = record.aiArtifactSource;
  if (!source) return "";

  const parts = [
    `来源 AI Run ${source.runId}`,
    source.feature,
    source.step ? `步骤 ${source.step}` : "",
    source.title,
  ].filter(Boolean);
  return parts.join(" / ");
}

export function formatCustomRecordPeriodFilterLabel(
  period: CustomRecordPeriodFilter
) {
  switch (period) {
    case "7d":
      return "近7天";
    case "30d":
      return "近30天";
    case "90d":
      return "近90天";
    case "year":
      return "今年";
    case "all":
    default:
      return "全部时间";
  }
}

export function buildCustomRecordSearchText(record: CustomRecordActionRecord) {
  return normalizeLookupText(
    [
      record.id,
      record.date,
      record.title,
      record.recordType,
      record.value,
      record.unit,
      ...record.tags,
      record.plainNotes ?? record.notes,
      record.aiArtifactSource?.runId,
      record.aiArtifactSource?.feature,
      record.aiArtifactSource?.step,
      record.aiArtifactSource?.title,
      record.template?.name,
      record.structuredMeta?.templateName,
      ...(record.structuredFields ?? []).flatMap(field => [
        field.key,
        field.label,
        field.text,
      ]),
    ].join(" ")
  );
}

export function matchesCustomRecordQuery(
  record: CustomRecordActionRecord,
  query: string
) {
  const tokens = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const searchText = buildCustomRecordSearchText(record);
  return tokens.every(token => searchText.includes(token));
}

export function isCustomRecordInPeriod(
  record: Pick<CustomRecordActionRecord, "date" | "createdAt">,
  period: CustomRecordPeriodFilter,
  now: Date | string = new Date()
) {
  if (period === "all") return true;

  const nowTime = toTime(now);
  const recordTime = resolveRecordTime(record);
  if (!nowTime || !recordTime || recordTime > nowTime) return false;

  if (period === "year") {
    return (
      new Date(recordTime).getUTCFullYear() ===
      new Date(nowTime).getUTCFullYear()
    );
  }

  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const startTime = nowTime - (days - 1) * 24 * 60 * 60 * 1000;
  return recordTime >= startTime;
}

export function filterCustomRecordsForView<T extends CustomRecordActionRecord>(
  records: readonly T[],
  options: {
    type?: string;
    query?: string;
    period?: CustomRecordPeriodFilter;
    now?: Date | string;
  }
) {
  const type = options.type?.trim() ?? "all";
  const query = options.query ?? "";
  const period = options.period ?? "all";

  return records.filter(record => {
    if (type !== "all" && record.recordType !== type) return false;
    if (!matchesCustomRecordQuery(record, query)) return false;
    return isCustomRecordInPeriod(record, period, options.now);
  });
}

export function formatCustomRecordsCsv(
  records: readonly CustomRecordActionRecord[]
) {
  const header = [
    "id",
    "date",
    "recordType",
    "title",
    "value",
    "unit",
    "tags",
    "template",
    "notes",
    "sourceRunId",
    "sourceFeature",
    "sourceStep",
    "sourceTitle",
  ];
  const rows = records.map(record => [
    record.id,
    record.date,
    record.recordType,
    record.title,
    record.value,
    record.unit,
    record.tags.join(", "),
    record.template?.name ?? record.structuredMeta?.templateName ?? "",
    record.plainNotes ?? record.notes ?? "",
    getRecordSourceRunId(record),
    record.aiArtifactSource?.feature ?? "",
    record.aiArtifactSource?.step ?? "",
    record.aiArtifactSource?.title ?? "",
  ]);

  return [header, ...rows]
    .map(row => row.map(cell => toCsvCell(cell)).join(","))
    .join("\n");
}

export function formatCustomRecordsAiReviewQuestion(
  records: readonly CustomRecordActionRecord[],
  options: {
    query?: string;
    type?: string;
    period?: CustomRecordPeriodFilter;
  } = {}
) {
  const scopeParts = [
    options.type && options.type !== "all"
      ? `类型：${options.type}`
      : "全部类型",
    options.period ? formatCustomRecordPeriodFilterLabel(options.period) : "",
    options.query?.trim() ? `关键词：${options.query.trim()}` : "",
  ].filter(Boolean);

  const rows = records.slice(0, 12).map((record, index) => {
    const valueText =
      record.value == null
        ? ""
        : `，数值 ${record.value}${record.unit ? ` ${record.unit}` : ""}`;
    const tagText = record.tags.length
      ? `，标签 ${record.tags.join(" / ")}`
      : "";
    const fieldText = record.structuredFields?.length
      ? `，字段 ${record.structuredFields
          .slice(0, 4)
          .map(field => `${field.label}=${field.text}`)
          .join("；")}`
      : "";
    const noteText = (record.plainNotes ?? record.notes ?? "").trim();
    const sourceText = formatRecordSourceText(record);

    return `${index + 1}. ${record.date}｜${record.recordType}｜${record.title}${valueText}${tagText}${fieldText}${sourceText ? `｜${sourceText}` : ""}${noteText ? `｜备注：${noteText}` : ""}`;
  });

  return clampDraftText(
    [
      "请基于下面的 YurriTime 自定义记录筛选结果，生成一份可执行复盘。",
      `范围：${scopeParts.join("，") || "当前筛选结果"}。`,
      `记录数量：${records.length} 条。`,
      "请输出：1) 关键趋势；2) 异常或风险；3) 值得写入记忆的事实；4) 下一步行动；5) 如需沉淀为记录，请只列出建议草稿，不要直接写入。",
      rows.length > 0
        ? `记录样本：\n${rows.join("\n")}`
        : "当前没有记录样本，请说明无法复盘并建议先补哪些记录。",
    ].join("\n")
  );
}

export function buildCustomRecordsAiReviewHref(
  records: readonly CustomRecordActionRecord[],
  options: {
    query?: string;
    type?: string;
    period?: CustomRecordPeriodFilter;
  } = {}
) {
  return buildAiAssistantHref({
    action: "memory-query",
    autoRun: true,
    memoryQuestion: formatCustomRecordsAiReviewQuestion(records, options),
  });
}
