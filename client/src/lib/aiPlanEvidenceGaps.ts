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
  riskLevel: "critical" | "high" | "medium" | "low";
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

function normalizeGapQuery(query: string | null | undefined) {
  return (query ?? "").trim().toLocaleLowerCase();
}

function isGenericGapQuery(query: string) {
  return ["证据缺口", "支撑缺口", "缺口"].includes(query);
}

function gapItemMatchesQuery(item: AiPlanEvidenceGapItem, query: string) {
  if (!query || isGenericGapQuery(query)) return true;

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
    .toLocaleLowerCase()
    .includes(query);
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
}) {
  if (input.items.length === 0) return null;

  const scopeLine = input.isFiltered
    ? `队列范围：当前筛选 ${input.total}/${input.allTotal} 条`
    : `队列范围：全部 ${input.total} 条`;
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
      "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份批量补证据计划。",
      "",
      scopeLine,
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

export function buildAiPlanEvidenceGapQueue(
  records: readonly AiPlanEvidenceGapRecord[],
  options: {
    query?: string | null | undefined;
    now?: string | Date | null | undefined;
  } = {}
): AiPlanEvidenceGapQueue {
  const normalizedQuery = normalizeGapQuery(options.query);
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
    gapItemMatchesQuery(item, normalizedQuery)
  );
  const oldestItem =
    items.reduce<AiPlanEvidenceGapItem | null>((oldest, item) => {
      if (!oldest || item.ageDays > oldest.ageDays) return item;
      return oldest;
    }, null) ?? null;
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
  const isFiltered = Boolean(
    normalizedQuery && !isGenericGapQuery(normalizedQuery)
  );
  const aiTriageHref = buildAiPlanEvidenceGapQueueTriageHref({
    items,
    total: items.length,
    allTotal: allItems.length,
    missingVerification,
    missingArtifact,
    staleTotal,
    highRiskTotal,
    debtScore: debt.debtScore,
    debtLabel: debt.debtLabel,
    oldestItem,
    isFiltered,
  });

  return {
    total: items.length,
    allTotal: allItems.length,
    missingVerification,
    missingArtifact,
    staleTotal,
    highRiskTotal,
    ...debt,
    oldestAgeDays: oldestItem?.ageDays ?? 0,
    query: normalizedQuery,
    isFiltered,
    nextItem: items[0] ?? null,
    oldestItem,
    aiTriageHref,
    items,
  };
}
