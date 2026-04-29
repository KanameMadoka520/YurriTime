export const AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY =
  "ai-playbook-custom-recommendation-rules-v1";

export type AiPlaybookCustomRecommendationRuleConditions = {
  weekdays?: number[];
  recordTypes?: string[];
  minRecentRecords?: number;
};

export type AiPlaybookCustomRecommendationRule = {
  id: string;
  actionId: string;
  label: string;
  score: number;
  enabled: boolean;
  conditions?: AiPlaybookCustomRecommendationRuleConditions;
  createdAt: string;
  updatedAt: string;
};

export type AiPlaybookCustomRecommendationRuleInput = {
  id?: string;
  actionId: string;
  label?: string | null;
  score?: number | string | null;
  enabled?: boolean;
  conditions?: AiPlaybookCustomRecommendationRuleConditions | null;
};

export type AiPlaybookCustomRecommendationRuleRecord = {
  date?: string | Date | null;
  createdAt?: string | Date | null;
  recordType?: string | null;
};

export type AiPlaybookCustomRecommendationRuleEvaluation = {
  ruleId: string;
  actionId: string;
  label: string;
  enabled: boolean;
  active: boolean;
  contributionScore: number;
  conditionSummary: string;
  reason: string;
  matchedRecentRecordCount: number;
  sourceId: string;
  sourceLabel: string;
};

export type AiPlaybookCustomRecommendationRuleImportPreview = {
  status: "empty" | "valid" | "invalid";
  rules: AiPlaybookCustomRecommendationRule[];
  message: string;
};

const MAX_CUSTOM_RECOMMENDATION_RULES = 12;
const MAX_CUSTOM_RECOMMENDATION_RULE_LABEL_LENGTH = 48;
const MAX_CUSTOM_RECOMMENDATION_RULE_RECORD_TYPE_LENGTH = 48;
const MAX_CUSTOM_RECOMMENDATION_RULE_RECORD_TYPES = 8;
const MIN_CUSTOM_RECOMMENDATION_RULE_SCORE = 1;
const MAX_CUSTOM_RECOMMENDATION_RULE_SCORE = 120;
const MIN_CUSTOM_RECOMMENDATION_RULE_RECENT_RECORDS = 1;
const MAX_CUSTOM_RECOMMENDATION_RULE_RECENT_RECORDS = 50;
const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export const AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULE_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  input: AiPlaybookCustomRecommendationRuleInput;
}> = [
  {
    id: "monday-project-plan",
    label: "周一优先项目规划",
    description: "每周一给项目 AI 规划加权，适合先排本周优先级。",
    input: {
      actionId: "quick-project-plan",
      label: "周一项目规划",
      score: 78,
      conditions: { weekdays: [1] },
    },
  },
  {
    id: "friday-review",
    label: "每周五优先复盘",
    description: "每周五给 AI 复盘加权，适合收束本周变化。",
    input: {
      actionId: "quick-ai-review",
      label: "周五复盘",
      score: 76,
      conditions: { weekdays: [5] },
    },
  },
  {
    id: "project-records-plan",
    label: "有项目记录时优先项目规划",
    description: "最近 7 天出现项目记录时，优先建议项目规划。",
    input: {
      actionId: "quick-project-plan",
      label: "项目记录触发规划",
      score: 88,
      conditions: { recordTypes: ["project"], minRecentRecords: 1 },
    },
  },
];

function toDate(value: Date | string | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function toIsoString(value: unknown) {
  if (typeof value !== "string" && !(value instanceof Date)) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function toUtcDayStartTime(value: Date | string | null | undefined) {
  const date = value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 0;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function createRuleId(now: Date | string | null | undefined = new Date()) {
  const timestamp = toDate(now).getTime().toString(36);
  const randomSuffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `custom-rule-${timestamp}-${randomSuffix}`;
}

function normalizeRuleLabel(value: unknown, actionId: string) {
  const label = typeof value === "string" ? value.trim() : "";
  return (label || `自定义推荐 ${actionId}`).slice(
    0,
    MAX_CUSTOM_RECOMMENDATION_RULE_LABEL_LENGTH
  );
}

function normalizeRuleScore(value: unknown) {
  const numericValue =
    typeof value === "string" ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(numericValue)) return 24;
  return Math.min(
    MAX_CUSTOM_RECOMMENDATION_RULE_SCORE,
    Math.max(MIN_CUSTOM_RECOMMENDATION_RULE_SCORE, Math.round(numericValue))
  );
}

function normalizeWeekday(value: unknown) {
  const numericValue =
    typeof value === "string" ? Number(value.trim()) : Number(value);
  if (!Number.isInteger(numericValue)) return null;
  if (numericValue < 0 || numericValue > 6) return null;
  return numericValue;
}

function normalizeRuleWeekdays(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const weekdays = Array.from(
    new Set(
      value
        .map(normalizeWeekday)
        .filter((item): item is number => typeof item === "number")
    )
  ).sort((left, right) => left - right);

  return weekdays.length > 0 ? weekdays : undefined;
}

function normalizeRuleRecordTypes(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<string>();
  const recordTypes: string[] = [];

  for (const item of value) {
    if (typeof item !== "string") continue;
    const recordType = item
      .trim()
      .slice(0, MAX_CUSTOM_RECOMMENDATION_RULE_RECORD_TYPE_LENGTH);
    if (!recordType || seen.has(recordType)) continue;
    seen.add(recordType);
    recordTypes.push(recordType);
    if (recordTypes.length >= MAX_CUSTOM_RECOMMENDATION_RULE_RECORD_TYPES) {
      break;
    }
  }

  return recordTypes.length > 0 ? recordTypes : undefined;
}

function normalizeRuleMinRecentRecords(value: unknown) {
  if (value === null || typeof value === "undefined" || value === "") {
    return undefined;
  }
  const numericValue =
    typeof value === "string" ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(numericValue)) return undefined;
  return Math.min(
    MAX_CUSTOM_RECOMMENDATION_RULE_RECENT_RECORDS,
    Math.max(
      MIN_CUSTOM_RECOMMENDATION_RULE_RECENT_RECORDS,
      Math.round(numericValue)
    )
  );
}

function normalizeRuleConditions(
  value: unknown
): AiPlaybookCustomRecommendationRuleConditions | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Record<string, unknown>;
  const weekdays = normalizeRuleWeekdays(candidate.weekdays);
  const recordTypes = normalizeRuleRecordTypes(candidate.recordTypes);
  const minRecentRecords = normalizeRuleMinRecentRecords(
    candidate.minRecentRecords
  );
  const normalized: AiPlaybookCustomRecommendationRuleConditions = {
    ...(weekdays ? { weekdays } : {}),
    ...(recordTypes ? { recordTypes } : {}),
    ...(typeof minRecentRecords === "number" ? { minRecentRecords } : {}),
  };

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function normalizeCustomRecommendationRules(
  rules: unknown,
  options: {
    validIds?: readonly string[];
  } = {}
): AiPlaybookCustomRecommendationRule[] {
  if (!Array.isArray(rules)) return [];

  const validSet = options.validIds ? new Set(options.validIds) : null;
  const normalized: AiPlaybookCustomRecommendationRule[] = [];
  const seen = new Set<string>();

  for (const item of rules) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
    const actionId =
      typeof candidate.actionId === "string" ? candidate.actionId.trim() : "";
    const createdAt = toIsoString(candidate.createdAt);
    const updatedAt = toIsoString(candidate.updatedAt);

    if (!id || !actionId || seen.has(id)) continue;
    if (validSet && !validSet.has(actionId)) continue;
    if (!createdAt || !updatedAt) continue;

    seen.add(id);
    normalized.push({
      id,
      actionId,
      label: normalizeRuleLabel(candidate.label, actionId),
      score: normalizeRuleScore(candidate.score),
      enabled: candidate.enabled !== false,
      ...(normalizeRuleConditions(candidate.conditions)
        ? { conditions: normalizeRuleConditions(candidate.conditions) }
        : {}),
      createdAt,
      updatedAt,
    });

    if (normalized.length >= MAX_CUSTOM_RECOMMENDATION_RULES) break;
  }

  return normalized;
}

export function parseAiPlaybookCustomRecommendationRules(
  raw: string | null | undefined,
  options: {
    validIds?: readonly string[];
  } = {}
) {
  if (!raw) return [];

  try {
    return normalizeCustomRecommendationRules(JSON.parse(raw), options);
  } catch {
    return [];
  }
}

export function serializeAiPlaybookCustomRecommendationRules(
  rules: readonly AiPlaybookCustomRecommendationRule[],
  options: {
    validIds?: readonly string[];
  } = {}
) {
  return JSON.stringify(
    normalizeCustomRecommendationRules([...rules], options)
  );
}

export function upsertAiPlaybookCustomRecommendationRule(
  current: readonly AiPlaybookCustomRecommendationRule[],
  input: AiPlaybookCustomRecommendationRuleInput,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const validIds = options.validIds;
  const actionId = input.actionId.trim();
  if (!actionId || (validIds && !validIds.includes(actionId))) {
    return normalizeCustomRecommendationRules([...current], options);
  }

  const nowIso = toDate(options.now).toISOString();
  const currentRules = normalizeCustomRecommendationRules(
    [...current],
    options
  );
  const inputId = input.id?.trim();
  const existing = inputId
    ? currentRules.find(rule => rule.id === inputId)
    : null;
  const nextRule: AiPlaybookCustomRecommendationRule = {
    id: existing?.id ?? createRuleId(options.now),
    actionId,
    label: normalizeRuleLabel(input.label, actionId),
    score: normalizeRuleScore(input.score),
    enabled: input.enabled ?? existing?.enabled ?? true,
    ...("conditions" in input
      ? normalizeRuleConditions(input.conditions)
        ? { conditions: normalizeRuleConditions(input.conditions) }
        : {}
      : existing?.conditions
        ? { conditions: existing.conditions }
        : {}),
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  return normalizeCustomRecommendationRules(
    [nextRule, ...currentRules.filter(rule => rule.id !== nextRule.id)],
    options
  );
}

export function toggleAiPlaybookCustomRecommendationRule(
  current: readonly AiPlaybookCustomRecommendationRule[],
  ruleId: string,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedRuleId = ruleId.trim();
  const nowIso = toDate(options.now).toISOString();

  return normalizeCustomRecommendationRules(
    current.map(rule =>
      rule.id === normalizedRuleId
        ? { ...rule, enabled: !rule.enabled, updatedAt: nowIso }
        : rule
    ),
    options
  );
}

export function deleteAiPlaybookCustomRecommendationRule(
  current: readonly AiPlaybookCustomRecommendationRule[],
  ruleId: string,
  options: {
    validIds?: readonly string[];
  } = {}
) {
  const normalizedRuleId = ruleId.trim();
  return normalizeCustomRecommendationRules(
    current.filter(rule => rule.id !== normalizedRuleId),
    options
  );
}

export function mergeAiPlaybookCustomRecommendationRules(
  current: readonly AiPlaybookCustomRecommendationRule[],
  incoming: readonly AiPlaybookCustomRecommendationRule[],
  options: {
    validIds?: readonly string[];
  } = {}
) {
  const incomingIds = new Set(incoming.map(rule => rule.id));
  return normalizeCustomRecommendationRules(
    [...incoming, ...current.filter(rule => !incomingIds.has(rule.id))],
    options
  );
}

export function previewAiPlaybookCustomRecommendationRulesImport(
  raw: string,
  options: {
    validIds?: readonly string[];
  } = {}
): AiPlaybookCustomRecommendationRuleImportPreview {
  if (!raw.trim()) {
    return {
      status: "empty",
      rules: [],
      message: "粘贴导出的规则 JSON 后可以先预览。",
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        status: "invalid",
        rules: [],
        message: "导入内容必须是规则数组 JSON。",
      };
    }

    const rules = normalizeCustomRecommendationRules(parsed, options);
    if (rules.length === 0) {
      return {
        status: "invalid",
        rules: [],
        message: "没有可导入的有效规则，请检查动作、时间戳和字段格式。",
      };
    }

    return {
      status: "valid",
      rules,
      message: `可导入 ${rules.length} 条规则。导入只会更新推荐排序设置，不会执行 AI 动作。`,
    };
  } catch {
    return {
      status: "invalid",
      rules: [],
      message: "导入内容不是合法 JSON。",
    };
  }
}

export function formatAiPlaybookCustomRecommendationRuleConditions(
  conditions?: AiPlaybookCustomRecommendationRuleConditions
) {
  if (!conditions) return "总是生效";

  const parts: string[] = [];
  if (conditions.weekdays?.length) {
    parts.push(
      `星期：${conditions.weekdays
        .map(weekday => WEEKDAY_LABELS[weekday] ?? `星期${weekday}`)
        .join("、")}`
    );
  }

  if (conditions.recordTypes?.length) {
    parts.push(`记录类型：${conditions.recordTypes.join("、")}`);
  }

  if (typeof conditions.minRecentRecords === "number") {
    parts.push(`最近 7 天至少 ${conditions.minRecentRecords} 条记录`);
  }

  return parts.length > 0 ? parts.join("；") : "总是生效";
}

function getRecentRuleRecords(
  records: readonly AiPlaybookCustomRecommendationRuleRecord[],
  now: Date
) {
  const nowDayStart = toUtcDayStartTime(now);
  const sevenDaysAgo = nowDayStart - 6 * 24 * 60 * 60 * 1000;

  return records.filter(record => {
    const recordTime = toUtcDayStartTime(record.date ?? record.createdAt);
    return recordTime >= sevenDaysAgo && recordTime <= nowDayStart;
  });
}

function countMatchingRecentRuleRecords(
  records: readonly AiPlaybookCustomRecommendationRuleRecord[],
  conditions: AiPlaybookCustomRecommendationRuleConditions | undefined,
  now: Date
) {
  const recentRecords = getRecentRuleRecords(records, now);
  const recordTypes = conditions?.recordTypes ?? [];
  if (recordTypes.length === 0) return recentRecords.length;
  const allowedRecordTypes = new Set(recordTypes);

  return recentRecords.filter(record =>
    allowedRecordTypes.has(record.recordType?.trim() ?? "")
  ).length;
}

export function evaluateAiPlaybookCustomRecommendationRule(
  rule: AiPlaybookCustomRecommendationRule,
  context: {
    now?: Date | string | null;
    customRecords?: readonly AiPlaybookCustomRecommendationRuleRecord[];
  } = {}
): AiPlaybookCustomRecommendationRuleEvaluation {
  const now = toDate(context.now);
  const conditions = rule.conditions;
  const conditionSummary =
    formatAiPlaybookCustomRecommendationRuleConditions(conditions);
  const matchedRecentRecordCount = countMatchingRecentRuleRecords(
    context.customRecords ?? [],
    conditions,
    now
  );
  const sourceId = `custom-rule:${rule.id}`;
  const sourceLabel = `自定义规则：${rule.label}`;
  const baseEvaluation = {
    ruleId: rule.id,
    actionId: rule.actionId,
    label: rule.label,
    enabled: rule.enabled,
    contributionScore: rule.score,
    conditionSummary,
    matchedRecentRecordCount,
    sourceId,
    sourceLabel,
  };

  if (!rule.enabled) {
    return {
      ...baseEvaluation,
      active: false,
      reason: "规则已停用。",
    };
  }

  if (conditions?.weekdays?.length && !conditions.weekdays.includes(now.getDay())) {
    return {
      ...baseEvaluation,
      active: false,
      reason: `当前是 ${WEEKDAY_LABELS[now.getDay()]}，不符合条件：${conditionSummary}。`,
    };
  }

  const requiredRecentRecords =
    conditions?.minRecentRecords ??
    ((conditions?.recordTypes?.length ?? 0) > 0 ? 1 : 0);
  if (requiredRecentRecords > 0 && matchedRecentRecordCount < requiredRecentRecords) {
    return {
      ...baseEvaluation,
      active: false,
      reason: `最近 7 天匹配记录 ${matchedRecentRecordCount} 条，少于要求的 ${requiredRecentRecords} 条。`,
    };
  }

  return {
    ...baseEvaluation,
    active: true,
    reason:
      conditionSummary === "总是生效"
        ? "规则当前生效。"
        : `条件满足：${conditionSummary}。`,
  };
}

export function listAiPlaybookCustomRecommendationRuleEvaluations(
  rules: readonly AiPlaybookCustomRecommendationRule[],
  context: {
    now?: Date | string | null;
    customRecords?: readonly AiPlaybookCustomRecommendationRuleRecord[];
  } = {}
) {
  return rules.map(rule =>
    evaluateAiPlaybookCustomRecommendationRule(rule, context)
  );
}
