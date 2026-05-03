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
  priority: "critical" | "artifact" | "verification";
  priorityLabel: string;
  priorityScore: number;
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
  oldestAgeDays: number;
  query: string;
  isFiltered: boolean;
  nextItem: AiPlanEvidenceGapItem | null;
  oldestItem: AiPlanEvidenceGapItem | null;
  items: AiPlanEvidenceGapItem[];
};

const STALE_GAP_DAYS = 7;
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

      return [
        {
          id: record.id,
          title: record.title,
          date: record.date,
          value: record.value,
          unit: record.unit?.trim() ?? "",
          ageDays,
          ageLabel: formatGapAgeLabel(ageDays),
          isStale: ageDays >= STALE_GAP_DAYS,
          ...priority,
          supportGaps,
          supportGapText: formatAiPlanEvidenceSupportGaps(supportGaps),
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

  return {
    total: items.length,
    allTotal: allItems.length,
    missingVerification: items.filter(item =>
      item.supportGaps.includes("验证方式")
    ).length,
    missingArtifact: items.filter(item => item.supportGaps.includes("证据产物"))
      .length,
    staleTotal: items.filter(item => item.isStale).length,
    oldestAgeDays: oldestItem?.ageDays ?? 0,
    query: normalizedQuery,
    isFiltered: Boolean(normalizedQuery && !isGenericGapQuery(normalizedQuery)),
    nextItem: items[0] ?? null,
    oldestItem,
    items,
  };
}
