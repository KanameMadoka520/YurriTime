import {
  extractAiPlanEvidenceSupportFromNotes,
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportBadges,
  getAiPlanEvidenceSupportGaps,
  type AiPlanEvidenceSupportGap,
} from "./aiPlanEvidenceSupport";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import { buildAiPlanEvidenceTemplateHref } from "./aiPlanEvidenceHref";
import { buildCustomRecordsHref } from "./recordsRoute";

export type AiPlanEvidenceGapRecord = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  value: number | null;
  unit?: string | null;
  tags: readonly string[];
  notes: string | null | undefined;
};

export type AiPlanEvidenceGapRiskLevel = "critical" | "high" | "medium" | "low";

export type AiPlanEvidenceGapQueuePlanScope =
  | "all"
  | "filtered"
  | "high-risk"
  | "stale";

export type AiPlanEvidenceGapHealthAdviceSeverity =
  | "critical"
  | "warning"
  | "info"
  | "success";

export type AiPlanEvidenceGapHealthAdvice = {
  id: string;
  severity: AiPlanEvidenceGapHealthAdviceSeverity;
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
};

export type AiPlanEvidenceGapSearchAliasKey =
  | "generic"
  | "missingVerification"
  | "missingArtifact"
  | "highRisk"
  | "stale"
  | "critical"
  | "mediumRisk"
  | "lowRisk";

export type AiPlanEvidenceGapSearchAlias = {
  key: AiPlanEvidenceGapSearchAliasKey;
  canonicalQuery: string;
  aliases: readonly string[];
};

export type AiPlanEvidenceGapExpandedQuery = {
  normalizedQuery: string;
  canonicalQuery: string;
  aliases: readonly string[];
  aliasKeys: readonly AiPlanEvidenceGapSearchAliasKey[];
  isGeneric: boolean;
};

export type AiPlanEvidenceGapItem = {
  id: number;
  title: string;
  date: string;
  value: number | null;
  unit: string;
  ageDays: number;
  ageLabel: string;
  isStale: boolean;
  riskScore: number;
  riskLevel: AiPlanEvidenceGapRiskLevel;
  riskLabel: string;
  priority: "critical" | "artifact" | "verification";
  priorityLabel: string;
  priorityScore: number;
  rankReason: string;
  rankReasonParts: string[];
  supportGaps: AiPlanEvidenceSupportGap[];
  supportGapText: string;
  supportBadges: string[];
  recordHref: string;
  fillHref: string;
  aiHelpHref: string;
};

export type AiPlanEvidenceGapQueue = {
  total: number;
  allTotal: number;
  missingVerification: number;
  missingArtifact: number;
  staleTotal: number;
  highRiskTotal: number;
  debtScore: number;
  debtLevel: "critical" | "high" | "medium" | "low" | "none";
  debtLabel: string;
  debtSummary: string;
  oldestAgeDays: number;
  query: string;
  isFiltered: boolean;
  nextItem: AiPlanEvidenceGapItem | null;
  oldestItem: AiPlanEvidenceGapItem | null;
  aiTriageHref: string | null;
  items: AiPlanEvidenceGapItem[];
};

const STALE_GAP_DAYS = 7;
const TRIAGE_ITEM_LIMIT = 6;
const MAX_DEBT_SCORE = 100;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const AI_PLAN_EVIDENCE_GAP_SEARCH_ALIASES: readonly AiPlanEvidenceGapSearchAlias[] =
  [
    {
      key: "generic",
      canonicalQuery: "证据缺口",
      aliases: [
        "证据缺口",
        "支撑缺口",
        "缺口",
        "待补证据",
        "补证据",
        "ai证据",
        "ai 证据",
        "计划证据",
      ],
    },
    {
      key: "missingVerification",
      canonicalQuery: "缺验证",
      aliases: ["缺验证", "验证缺失", "无验证", "验证方式", "补验证"],
    },
    {
      key: "missingArtifact",
      canonicalQuery: "缺产物",
      aliases: [
        "缺产物",
        "产物缺失",
        "无产物",
        "证据产物",
        "补产物",
        "缺附件",
        "缺commit",
        "缺截图",
      ],
    },
    {
      key: "highRisk",
      canonicalQuery: "高风险",
      aliases: [
        "高风险",
        "极高风险",
        "critical",
        "high",
        "风险高",
        "严重证据债务",
        "优先处理",
      ],
    },
    {
      key: "stale",
      canonicalQuery: "长期积压",
      aliases: ["长期积压", "积压", "过期", "陈旧", "stale", "超过7天"],
    },
    {
      key: "critical",
      canonicalQuery: "双缺口",
      aliases: ["最高优先级", "双缺口", "验证和产物都缺"],
    },
    {
      key: "mediumRisk",
      canonicalQuery: "中风险",
      aliases: ["中风险", "中等风险", "medium"],
    },
    {
      key: "lowRisk",
      canonicalQuery: "低风险",
      aliases: ["低风险", "轻风险", "low"],
    },
  ];

function isAiPlanEvidenceRecord(record: AiPlanEvidenceGapRecord) {
  return record.recordType === "ai-plan-evidence";
}

function toTime(record: AiPlanEvidenceGapRecord) {
  const time = new Date(record.createdAt ?? record.date).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function toUtcDayStart(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function getGapAgeDays(record: AiPlanEvidenceGapRecord, now: Date) {
  const recordDay =
    toUtcDayStart(record.date) ?? toUtcDayStart(record.createdAt);
  const nowDay = toUtcDayStart(now);
  if (recordDay == null || nowDay == null) return 0;
  return Math.max(0, Math.floor((nowDay - recordDay) / MS_PER_DAY));
}

function formatGapAgeLabel(ageDays: number) {
  if (ageDays <= 0) return "今天记录";
  if (ageDays === 1) return "积压 1 天";
  return `积压 ${ageDays} 天`;
}

function normalizeNow(value: string | Date | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function getAiPlanEvidenceGapPriority(
  gaps: readonly AiPlanEvidenceSupportGap[]
) {
  const missingVerification = gaps.includes("验证方式");
  const missingArtifact = gaps.includes("证据产物");

  if (missingVerification && missingArtifact) {
    return {
      priority: "critical" as const,
      priorityLabel: "最高优先级",
      priorityScore: 30,
    };
  }

  if (missingArtifact) {
    return {
      priority: "artifact" as const,
      priorityLabel: "优先补产物",
      priorityScore: 20,
    };
  }

  return {
    priority: "verification" as const,
    priorityLabel: "补验证方式",
    priorityScore: 10,
  };
}

function getAiPlanEvidenceGapRisk(input: {
  priorityScore: number;
  ageDays: number;
  isStale: boolean;
}) {
  const ageBonus = Math.min(15, Math.floor(input.ageDays / 7) * 5);
  const staleBonus = input.isStale ? 10 : 0;
  const riskScore = Math.min(
    MAX_DEBT_SCORE,
    input.priorityScore + ageBonus + staleBonus
  );

  if (riskScore >= 45) {
    return {
      riskScore,
      riskLevel: "critical" as const,
      riskLabel: "极高风险",
    };
  }

  if (riskScore >= 30) {
    return {
      riskScore,
      riskLevel: "high" as const,
      riskLabel: "高风险",
    };
  }

  if (riskScore >= 20) {
    return {
      riskScore,
      riskLevel: "medium" as const,
      riskLabel: "中风险",
    };
  }

  return {
    riskScore,
    riskLevel: "low" as const,
    riskLabel: "低风险",
  };
}

function getAiPlanEvidenceGapRankReason(input: {
  priorityLabel: string;
  supportGapText: string;
  ageLabel: string;
  riskLabel: string;
  riskScore: number;
  isStale: boolean;
}) {
  const parts = [
    `${input.priorityLabel}：缺少${input.supportGapText}`,
    `${input.riskLabel} ${input.riskScore} 分`,
    input.ageLabel,
    ...(input.isStale ? ["长期积压"] : []),
  ];

  return {
    rankReason: parts.join("；"),
    rankReasonParts: parts,
  };
}

function getAiPlanEvidenceDebt(input: {
  total: number;
  missingVerification: number;
  missingArtifact: number;
  staleTotal: number;
  highRiskTotal: number;
  riskScoreTotal: number;
}) {
  if (input.total === 0) {
    return {
      debtScore: 0,
      debtLevel: "none" as const,
      debtLabel: "无证据债务",
      debtSummary: "当前没有待补齐的 AI 计划执行证据缺口。",
    };
  }

  const debtScore = Math.min(MAX_DEBT_SCORE, input.riskScoreTotal);
  const debtLevel =
    debtScore >= 80
      ? ("critical" as const)
      : debtScore >= 55
        ? ("high" as const)
        : debtScore >= 25
          ? ("medium" as const)
          : ("low" as const);
  const debtLabel =
    debtLevel === "critical"
      ? "严重证据债务"
      : debtLevel === "high"
        ? "较高证据债务"
        : debtLevel === "medium"
          ? "中等证据债务"
          : "轻度证据债务";

  return {
    debtScore,
    debtLevel,
    debtLabel,
    debtSummary: `${debtLabel}：${input.total} 条待补，缺验证 ${input.missingVerification} 条，缺产物 ${input.missingArtifact} 条，高风险 ${input.highRiskTotal} 条，长期积压 ${input.staleTotal} 条。`,
  };
}

function getAiPlanEvidenceGapOldestItem(
  items: readonly AiPlanEvidenceGapItem[]
) {
  return (
    items.reduce<AiPlanEvidenceGapItem | null>((oldest, item) => {
      if (!oldest || item.ageDays > oldest.ageDays) return item;
      return oldest;
    }, null) ?? null
  );
}

function getAiPlanEvidenceGapMetrics(items: readonly AiPlanEvidenceGapItem[]) {
  const missingVerification = items.filter(item =>
    item.supportGaps.includes("验证方式")
  ).length;
  const missingArtifact = items.filter(item =>
    item.supportGaps.includes("证据产物")
  ).length;
  const staleTotal = items.filter(item => item.isStale).length;
  const highRiskTotal = items.filter(
    item => item.riskLevel === "critical" || item.riskLevel === "high"
  ).length;
  const debt = getAiPlanEvidenceDebt({
    total: items.length,
    missingVerification,
    missingArtifact,
    staleTotal,
    highRiskTotal,
    riskScoreTotal: items.reduce((sum, item) => sum + item.riskScore, 0),
  });

  return {
    missingVerification,
    missingArtifact,
    staleTotal,
    highRiskTotal,
    ...debt,
    oldestItem: getAiPlanEvidenceGapOldestItem(items),
  };
}

function readAiPlanEvidenceGapItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[]
): readonly AiPlanEvidenceGapItem[] {
  return "items" in input ? input.items : input;
}

export function getAiPlanEvidenceGapHighRiskItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[],
  options: { limit?: number } = {}
): AiPlanEvidenceGapItem[] {
  const items = readAiPlanEvidenceGapItems(input).filter(
    item => item.riskLevel === "critical" || item.riskLevel === "high"
  );

  return typeof options.limit === "number"
    ? items.slice(0, options.limit)
    : items;
}

export function getAiPlanEvidenceGapStaleItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[],
  options: { limit?: number; oldestFirst?: boolean } = {}
): AiPlanEvidenceGapItem[] {
  const items = readAiPlanEvidenceGapItems(input).filter(item => item.isStale);
  const sortedItems = options.oldestFirst
    ? [...items].sort(
        (left, right) =>
          right.ageDays - left.ageDays ||
          left.date.localeCompare(right.date) ||
          left.id - right.id
      )
    : items;

  return typeof options.limit === "number"
    ? sortedItems.slice(0, options.limit)
    : sortedItems;
}

function normalizeGapQuery(query: string | null | undefined) {
  return (query ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function compactGapQuery(query: string) {
  return query.replace(/\s+/g, "");
}

export function getAiPlanEvidenceGapSearchAliases() {
  return AI_PLAN_EVIDENCE_GAP_SEARCH_ALIASES;
}

export function expandAiPlanEvidenceGapQuery(
  query: string | null | undefined
): AiPlanEvidenceGapExpandedQuery {
  const normalizedQuery = normalizeGapQuery(query);
  if (!normalizedQuery) {
    return {
      normalizedQuery: "",
      canonicalQuery: "",
      aliases: [],
      aliasKeys: [],
      isGeneric: false,
    };
  }

  const compactQuery = compactGapQuery(normalizedQuery);
  const matchedAliases = AI_PLAN_EVIDENCE_GAP_SEARCH_ALIASES.filter(alias =>
    [alias.canonicalQuery, ...alias.aliases].some(value => {
      const normalizedAlias = normalizeGapQuery(value);
      return (
        normalizedAlias === normalizedQuery ||
        compactGapQuery(normalizedAlias) === compactQuery
      );
    })
  );
  const aliases = new Set<string>([normalizedQuery, compactQuery]);
  for (const alias of matchedAliases) {
    aliases.add(normalizeGapQuery(alias.canonicalQuery));
    aliases.add(compactGapQuery(normalizeGapQuery(alias.canonicalQuery)));
    alias.aliases.forEach(value => {
      aliases.add(normalizeGapQuery(value));
      aliases.add(compactGapQuery(normalizeGapQuery(value)));
    });
  }

  return {
    normalizedQuery,
    canonicalQuery: matchedAliases[0]?.canonicalQuery ?? normalizedQuery,
    aliases: Array.from(aliases).filter(Boolean),
    aliasKeys: matchedAliases.map(alias => alias.key),
    isGeneric: matchedAliases.some(alias => alias.key === "generic"),
  };
}

function gapItemMatchesAliasKey(
  item: AiPlanEvidenceGapItem,
  key: AiPlanEvidenceGapSearchAliasKey
) {
  switch (key) {
    case "generic":
      return true;
    case "missingVerification":
      return item.supportGaps.includes("验证方式");
    case "missingArtifact":
      return item.supportGaps.includes("证据产物");
    case "highRisk":
      return item.riskLevel === "critical" || item.riskLevel === "high";
    case "stale":
      return item.isStale;
    case "critical":
      return item.priority === "critical";
    case "mediumRisk":
      return item.riskLevel === "medium";
    case "lowRisk":
      return item.riskLevel === "low";
    default:
      return false;
  }
}

export function getAiPlanEvidenceGapItemSearchText(
  item: AiPlanEvidenceGapItem
) {
  return [
    item.title,
    item.date,
    item.ageLabel,
    item.isStale ? "长期积压" : "",
    item.riskLabel,
    item.riskLevel,
    item.rankReason,
    item.supportGapText,
    ...item.supportBadges,
    item.priorityLabel,
  ]
    .join(" ")
    .toLowerCase();
}

function gapItemMatchesQuery(
  item: AiPlanEvidenceGapItem,
  query: AiPlanEvidenceGapExpandedQuery
) {
  if (!query.normalizedQuery || query.isGeneric) return true;

  if (query.aliasKeys.some(key => gapItemMatchesAliasKey(item, key))) {
    return true;
  }

  const searchText = getAiPlanEvidenceGapItemSearchText(item);
  const compactSearchText = compactGapQuery(searchText);
  return query.aliases.some(
    alias => searchText.includes(alias) || compactSearchText.includes(alias)
  );
}

export function buildAiPlanEvidenceGapFillHref(
  record: AiPlanEvidenceGapRecord
) {
  if (!isAiPlanEvidenceRecord(record)) return null;

  const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
  const supportGaps = getAiPlanEvidenceSupportGaps(support);
  if (supportGaps.length === 0) return null;

  return buildAiPlanEvidenceTemplateHref({
    plan: {
      title: record.title,
      date: record.date,
      createdAt: record.createdAt,
      recordType: record.recordType,
      tags: record.tags,
    },
    evidenceStatus: "partial",
    evidenceScore: record.value,
    evidenceResult: `补齐已有证据「${record.title}」的验证支撑，避免只留下描述性执行记录。`,
    verificationMethod:
      support.verificationMethod ||
      "请补充这条证据如何验证，例如测试通过、运行日志、复盘截图、人工验收或对照记录。",
    artifactRef:
      support.artifactRef ||
      "请填写能回溯的产物引用，例如文件名、附件、commit、记录 ID、链接或截图说明。",
    nextGap: `当前执行证据缺少${formatAiPlanEvidenceSupportGaps(supportGaps)}；请优先补齐可回溯支撑。`,
    noteLines: [
      `搜索命中：${record.title}（${record.date}）`,
      `缺少字段：${supportGaps.join("、")}`,
    ],
  });
}

export function buildAiPlanEvidenceGapAiHelpHref(
  record: AiPlanEvidenceGapRecord
) {
  if (!isAiPlanEvidenceRecord(record)) return null;

  const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
  const supportGaps = getAiPlanEvidenceSupportGaps(support);
  if (supportGaps.length === 0) return null;

  const supportGapText = formatAiPlanEvidenceSupportGaps(supportGaps);
  const evidenceScore =
    record.value == null ? "未填写" : `${record.value}${record.unit ?? ""}`;
  const existingVerification = support.verificationMethod || "缺失";
  const existingArtifact = support.artifactRef || "缺失";

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请帮我补齐一条 YurriTime AI 计划执行证据的支撑信息，并生成可写入自定义记录的草稿。",
      "",
      `记录标题：${record.title}`,
      `记录日期：${record.date}`,
      `当前完成度：${evidenceScore}`,
      `缺少字段：${supportGapText}`,
      `已有验证方式：${existingVerification}`,
      `已有证据产物：${existingArtifact}`,
      "",
      "请输出：",
      "1. 建议补充的验证方式，例如测试、运行日志、人工验收、截图复盘或对照记录。",
      "2. 建议补充的证据产物，例如附件、commit、文件路径、记录 ID、截图说明或外部链接。",
      "3. 如果现在无法补齐，请给出最小下一步动作，并标明需要用户确认的信息。",
      "4. 保留原记录标题和日期，不要凭空编造不存在的产物。",
    ].join("\n"),
  });
}

export function buildAiPlanEvidenceGapQueueTriageHref(input: {
  items: readonly AiPlanEvidenceGapItem[];
  total: number;
  allTotal: number;
  missingVerification: number;
  missingArtifact: number;
  staleTotal: number;
  highRiskTotal: number;
  debtScore: number;
  debtLabel: string;
  oldestItem: AiPlanEvidenceGapItem | null;
  isFiltered: boolean;
  scopeLine?: string;
  promptTitle?: string;
  planInstruction?: string;
}) {
  if (input.items.length === 0) return null;

  const scopeLine =
    input.scopeLine ??
    (input.isFiltered
      ? `队列范围：当前筛选 ${input.total}/${input.allTotal} 条`
      : `队列范围：全部 ${input.total} 条`);
  const topItems = input.items.slice(0, TRIAGE_ITEM_LIMIT);
  const itemLines = topItems.map((item, index) => {
    const scoreText =
      item.value == null ? "完成度未填" : `完成度 ${item.value}${item.unit}`;

    return [
      `${index + 1}. ${item.title}`,
      `日期：${item.date}`,
      `积压：${item.ageLabel}`,
      `优先级：${item.priorityLabel}`,
      `风险：${item.riskLabel}（${item.riskScore} 分）`,
      `排序理由：${item.rankReason}`,
      `缺少：${item.supportGapText}`,
      scoreText,
    ].join("；");
  });

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      input.promptTitle ??
        "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份批量补证据计划。",
      "",
      scopeLine,
      ...(input.planInstruction ? [`计划重点：${input.planInstruction}`] : []),
      `缺验证：${input.missingVerification} 条`,
      `缺产物：${input.missingArtifact} 条`,
      `高风险：${input.highRiskTotal} 条`,
      `长期积压：${input.staleTotal} 条`,
      `证据债务：${input.debtLabel}（${input.debtScore}/100）`,
      `最久缺口：${input.oldestItem?.title ?? "无"}${input.oldestItem ? `（${input.oldestItem.ageLabel}）` : ""}`,
      "",
      `优先处理清单（最多 ${TRIAGE_ITEM_LIMIT} 条）：`,
      ...itemLines,
      "",
      "请输出：",
      "1. 建议先处理顺序，并说明排序理由。",
      "2. 每条缺口的最小可执行补齐动作，分别列出验证方式和证据产物。",
      "3. 哪些可以立刻补齐，哪些必须向用户确认。",
      "4. 对长期积压项给出更保守的处理建议。",
      "5. 不要凭空编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("\n"),
  });
}

function getAiPlanEvidenceGapScopeItems(
  queue: AiPlanEvidenceGapQueue,
  scope: AiPlanEvidenceGapQueuePlanScope
): readonly AiPlanEvidenceGapItem[] {
  switch (scope) {
    case "high-risk":
      return getAiPlanEvidenceGapHighRiskItems(queue);
    case "stale":
      return getAiPlanEvidenceGapStaleItems(queue, { oldestFirst: true });
    case "all":
    case "filtered":
    default:
      return queue.items;
  }
}

function getAiPlanEvidenceGapScopeText(input: {
  queue: AiPlanEvidenceGapQueue;
  scope: AiPlanEvidenceGapQueuePlanScope;
  total: number;
}) {
  switch (input.scope) {
    case "high-risk":
      return {
        scopeLine: `队列范围：高风险 ${input.total}/${input.queue.total} 条`,
        promptTitle:
          "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份高风险优先补证据计划。",
        planInstruction:
          "只处理极高风险和高风险证据缺口，先降低最容易影响复盘可信度的证据债务。",
      };
    case "stale":
      return {
        scopeLine: `队列范围：长期积压 ${input.total}/${input.queue.total} 条`,
        promptTitle:
          "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份长期积压清理计划。",
        planInstruction:
          "只处理长期积压证据缺口，优先给出保守、可回溯、需要用户确认的补齐动作。",
      };
    case "filtered":
      return {
        scopeLine: input.queue.isFiltered
          ? `队列范围：当前筛选 ${input.total}/${input.queue.allTotal} 条`
          : `队列范围：全部 ${input.total} 条`,
      };
    case "all":
    default:
      return {
        scopeLine: `队列范围：全部 ${input.total} 条`,
      };
  }
}

export function buildAiPlanEvidenceGapQueuePlanHref(input: {
  queue: AiPlanEvidenceGapQueue;
  scope?: AiPlanEvidenceGapQueuePlanScope;
}) {
  const scope = input.scope ?? (input.queue.isFiltered ? "filtered" : "all");
  const items = getAiPlanEvidenceGapScopeItems(input.queue, scope);
  if (items.length === 0) return null;

  const metrics = getAiPlanEvidenceGapMetrics(items);
  const scopeText = getAiPlanEvidenceGapScopeText({
    queue: input.queue,
    scope,
    total: items.length,
  });

  return buildAiPlanEvidenceGapQueueTriageHref({
    items,
    total: items.length,
    allTotal: input.queue.allTotal,
    missingVerification: metrics.missingVerification,
    missingArtifact: metrics.missingArtifact,
    staleTotal: metrics.staleTotal,
    highRiskTotal: metrics.highRiskTotal,
    debtScore: metrics.debtScore,
    debtLabel: metrics.debtLabel,
    oldestItem: metrics.oldestItem,
    isFiltered: input.queue.isFiltered || scope !== "all",
    ...scopeText,
  });
}

export function getAiPlanEvidenceGapHealthAdvice(
  queue: AiPlanEvidenceGapQueue,
  options: { maxItems?: number } = {}
): AiPlanEvidenceGapHealthAdvice[] {
  const advice: AiPlanEvidenceGapHealthAdvice[] = [];

  if (queue.allTotal === 0) {
    return [
      {
        id: "clear",
        severity: "success",
        title: "证据队列健康",
        body: "当前没有待补齐的 AI 计划执行证据缺口。",
      },
    ];
  }

  if (queue.total === 0) {
    return [
      {
        id: "filtered-empty",
        severity: "info",
        title: "当前筛选无缺口",
        body: "当前关键词没有命中证据缺口，可切回完整队列继续处理。",
        actionLabel: "查看全部缺口",
        actionHref: `/search?q=${encodeURIComponent("证据缺口")}`,
      },
    ];
  }

  if (queue.debtLevel === "critical" || queue.debtLevel === "high") {
    advice.push({
      id: "debt",
      severity: queue.debtLevel === "critical" ? "critical" : "warning",
      title: queue.debtLevel === "critical" ? "证据债务严重" : "证据债务偏高",
      body: `${queue.debtSummary} 建议先生成批量补齐计划，再逐条补验证方式和证据产物。`,
      actionLabel: "AI 生成补齐计划",
      actionHref: buildAiPlanEvidenceGapQueuePlanHref({ queue }) ?? undefined,
    });
  }

  if (queue.highRiskTotal > 0) {
    advice.push({
      id: "high-risk",
      severity: queue.highRiskTotal >= 3 ? "critical" : "warning",
      title: "优先压低高风险缺口",
      body: `当前有 ${queue.highRiskTotal} 条高风险证据缺口，建议优先处理会同时缺验证和产物、或风险分最高的记录。`,
      actionLabel: "AI 生成高风险计划",
      actionHref:
        buildAiPlanEvidenceGapQueuePlanHref({
          queue,
          scope: "high-risk",
        }) ?? undefined,
    });
  }

  if (queue.staleTotal > 0) {
    advice.push({
      id: "stale",
      severity: queue.staleTotal >= 3 ? "warning" : "info",
      title: "清理长期积压",
      body: `当前有 ${queue.staleTotal} 条长期积压证据，最久 ${queue.oldestItem?.ageLabel ?? "未知"}；越旧越应该保守标注来源和待确认信息。`,
      actionLabel: "AI 生成积压清理计划",
      actionHref:
        buildAiPlanEvidenceGapQueuePlanHref({
          queue,
          scope: "stale",
        }) ?? undefined,
    });
  }

  if (queue.missingVerification > 0 && queue.missingArtifact > 0) {
    advice.push({
      id: "dual-gap",
      severity: "info",
      title: "优先补双字段支撑",
      body: `缺验证 ${queue.missingVerification} 条、缺产物 ${queue.missingArtifact} 条。双缺口记录应先补最小验证方式，再补可回溯产物引用。`,
      actionLabel: queue.nextItem ? "处理下一条" : undefined,
      actionHref: queue.nextItem?.fillHref,
    });
  }

  if (advice.length === 0) {
    advice.push({
      id: "manageable",
      severity: "success",
      title: "证据债务可控",
      body: "当前证据缺口数量和风险都较低，按队列顺序补齐即可。",
      actionLabel: queue.nextItem ? "处理下一条" : undefined,
      actionHref: queue.nextItem?.fillHref,
    });
  }

  return advice.slice(0, options.maxItems ?? 3);
}

function formatAiPlanEvidenceGapItemValue(item: AiPlanEvidenceGapItem) {
  if (item.value == null) return "完成度未填";
  return `完成度 ${item.value}${item.unit}`;
}

function sanitizeMarkdownText(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatAiPlanEvidenceGapQueueMarkdown(
  queue: AiPlanEvidenceGapQueue,
  options: {
    title?: string;
    scope?: AiPlanEvidenceGapQueuePlanScope;
    items?: readonly AiPlanEvidenceGapItem[];
    limit?: number;
    includeLinks?: boolean;
  } = {}
) {
  const scope = options.scope ?? (queue.isFiltered ? "filtered" : "all");
  const items = options.items ?? getAiPlanEvidenceGapScopeItems(queue, scope);
  const metrics = getAiPlanEvidenceGapMetrics(items);
  const scopeText = getAiPlanEvidenceGapScopeText({
    queue,
    scope,
    total: items.length,
  });
  const visibleItems = items.slice(0, options.limit ?? 20);
  const healthAdvice = getAiPlanEvidenceGapHealthAdvice(queue, { maxItems: 3 });

  return [
    `# ${sanitizeMarkdownText(options.title ?? "YurriTime AI 证据缺口摘要")}`,
    "",
    "## 队列概览",
    `- ${scopeText.scopeLine}`,
    `- 证据债务：${metrics.debtLabel}（${metrics.debtScore}/100）`,
    `- 缺验证：${metrics.missingVerification} 条`,
    `- 缺产物：${metrics.missingArtifact} 条`,
    `- 高风险：${metrics.highRiskTotal} 条`,
    `- 长期积压：${metrics.staleTotal} 条`,
    `- 最久缺口：${metrics.oldestItem ? `${sanitizeMarkdownText(metrics.oldestItem.title)}（${metrics.oldestItem.ageLabel}）` : "无"}`,
    "",
    "## 队列建议",
    ...healthAdvice.map(
      item =>
        `- ${sanitizeMarkdownText(item.title)}：${sanitizeMarkdownText(item.body)}`
    ),
    "",
    "## 缺口清单",
    ...(visibleItems.length > 0
      ? visibleItems.flatMap((item, index) => [
          `${index + 1}. ${sanitizeMarkdownText(item.title)}`,
          `   - 日期：${item.date}`,
          `   - 积压：${item.ageLabel}`,
          `   - 风险：${item.riskLabel}（${item.riskScore} 分）`,
          `   - 优先级：${item.priorityLabel}`,
          `   - 缺少：${item.supportGapText}`,
          `   - ${formatAiPlanEvidenceGapItemValue(item)}`,
          `   - 排序理由：${sanitizeMarkdownText(item.rankReason)}`,
          ...(options.includeLinks
            ? [
                `   - 打开记录：${item.recordHref}`,
                `   - 补齐证据：${item.fillHref}`,
                `   - AI 帮补：${item.aiHelpHref}`,
              ]
            : []),
        ])
      : ["- 当前范围没有证据缺口。"]),
    "",
    visibleItems.length < items.length
      ? `> 还有 ${items.length - visibleItems.length} 条未列出。`
      : "",
  ]
    .filter(line => line !== "")
    .join("\n");
}

export function buildAiPlanEvidenceGapQueue(
  records: readonly AiPlanEvidenceGapRecord[],
  options: {
    query?: string | null | undefined;
    now?: string | Date | null | undefined;
  } = {}
): AiPlanEvidenceGapQueue {
  const normalizedQuery = normalizeGapQuery(options.query);
  const expandedQuery = expandAiPlanEvidenceGapQuery(normalizedQuery);
  const now = normalizeNow(options.now);
  const allItems = records
    .filter(isAiPlanEvidenceRecord)
    .flatMap(record => {
      const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
      const supportGaps = getAiPlanEvidenceSupportGaps(support);
      const fillHref = buildAiPlanEvidenceGapFillHref(record);
      const aiHelpHref = buildAiPlanEvidenceGapAiHelpHref(record);

      if (supportGaps.length === 0 || !fillHref || !aiHelpHref) return [];
      const priority = getAiPlanEvidenceGapPriority(supportGaps);
      const ageDays = getGapAgeDays(record, now);
      const isStale = ageDays >= STALE_GAP_DAYS;
      const risk = getAiPlanEvidenceGapRisk({
        priorityScore: priority.priorityScore,
        ageDays,
        isStale,
      });
      const supportGapText = formatAiPlanEvidenceSupportGaps(supportGaps);
      const rank = getAiPlanEvidenceGapRankReason({
        priorityLabel: priority.priorityLabel,
        supportGapText,
        ageLabel: formatGapAgeLabel(ageDays),
        riskLabel: risk.riskLabel,
        riskScore: risk.riskScore,
        isStale,
      });

      return [
        {
          id: record.id,
          title: record.title,
          date: record.date,
          value: record.value,
          unit: record.unit?.trim() ?? "",
          ageDays,
          ageLabel: formatGapAgeLabel(ageDays),
          isStale,
          ...risk,
          ...priority,
          ...rank,
          supportGaps,
          supportGapText,
          supportBadges: getAiPlanEvidenceSupportBadges(support),
          recordHref: buildCustomRecordsHref({
            recordId: record.id,
          }),
          fillHref,
          aiHelpHref,
          time: toTime(record),
        },
      ];
    })
    .sort((left, right) => {
      if (right.priorityScore !== left.priorityScore) {
        return right.priorityScore - left.priorityScore;
      }
      return left.time - right.time;
    })
    .map(({ time: _time, ...item }) => item);
  const items = allItems.filter(item =>
    gapItemMatchesQuery(item, expandedQuery)
  );
  const metrics = getAiPlanEvidenceGapMetrics(items);
  const isFiltered = Boolean(normalizedQuery && !expandedQuery.isGeneric);
  const aiTriageHref = buildAiPlanEvidenceGapQueueTriageHref({
    items,
    total: items.length,
    allTotal: allItems.length,
    missingVerification: metrics.missingVerification,
    missingArtifact: metrics.missingArtifact,
    staleTotal: metrics.staleTotal,
    highRiskTotal: metrics.highRiskTotal,
    debtScore: metrics.debtScore,
    debtLabel: metrics.debtLabel,
    oldestItem: metrics.oldestItem,
    isFiltered,
  });

  return {
    total: items.length,
    allTotal: allItems.length,
    missingVerification: metrics.missingVerification,
    missingArtifact: metrics.missingArtifact,
    staleTotal: metrics.staleTotal,
    highRiskTotal: metrics.highRiskTotal,
    debtScore: metrics.debtScore,
    debtLevel: metrics.debtLevel,
    debtLabel: metrics.debtLabel,
    debtSummary: metrics.debtSummary,
    oldestAgeDays: metrics.oldestItem?.ageDays ?? 0,
    query: expandedQuery.canonicalQuery || normalizedQuery,
    isFiltered,
    nextItem: items[0] ?? null,
    oldestItem: metrics.oldestItem,
    aiTriageHref,
    items,
  };
}
