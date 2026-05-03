import {
  extractAiPlanEvidenceSupportFromNotes,
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportBadges,
  getAiPlanEvidenceSupportGaps,
  type AiPlanEvidenceSupportGap,
} from "./aiPlanEvidenceSupport";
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
  priority: "critical" | "artifact" | "verification";
  priorityLabel: string;
  priorityScore: number;
  supportGaps: AiPlanEvidenceSupportGap[];
  supportGapText: string;
  supportBadges: string[];
  recordHref: string;
  fillHref: string;
};

export type AiPlanEvidenceGapQueue = {
  total: number;
  allTotal: number;
  missingVerification: number;
  missingArtifact: number;
  query: string;
  isFiltered: boolean;
  nextItem: AiPlanEvidenceGapItem | null;
  items: AiPlanEvidenceGapItem[];
};

function isAiPlanEvidenceRecord(record: AiPlanEvidenceGapRecord) {
  return record.recordType === "ai-plan-evidence";
}

function toTime(record: AiPlanEvidenceGapRecord) {
  const time = new Date(record.createdAt ?? record.date).getTime();
  return Number.isNaN(time) ? 0 : time;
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

export function buildAiPlanEvidenceGapQueue(
  records: readonly AiPlanEvidenceGapRecord[],
  options: { query?: string | null | undefined } = {}
): AiPlanEvidenceGapQueue {
  const normalizedQuery = normalizeGapQuery(options.query);
  const allItems = records
    .filter(isAiPlanEvidenceRecord)
    .flatMap(record => {
      const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
      const supportGaps = getAiPlanEvidenceSupportGaps(support);
      const fillHref = buildAiPlanEvidenceGapFillHref(record);

      if (supportGaps.length === 0 || !fillHref) return [];
      const priority = getAiPlanEvidenceGapPriority(supportGaps);

      return [
        {
          id: record.id,
          title: record.title,
          date: record.date,
          value: record.value,
          unit: record.unit?.trim() ?? "",
          ...priority,
          supportGaps,
          supportGapText: formatAiPlanEvidenceSupportGaps(supportGaps),
          supportBadges: getAiPlanEvidenceSupportBadges(support),
          recordHref: buildCustomRecordsHref({
            recordId: record.id,
          }),
          fillHref,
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

  return {
    total: items.length,
    allTotal: allItems.length,
    missingVerification: items.filter(item =>
      item.supportGaps.includes("验证方式")
    ).length,
    missingArtifact: items.filter(item => item.supportGaps.includes("证据产物"))
      .length,
    query: normalizedQuery,
    isFiltered: Boolean(normalizedQuery && !isGenericGapQuery(normalizedQuery)),
    nextItem: items[0] ?? null,
    items,
  };
}
