import {
  getAiPlaybookRecommendationFeedbackLabel,
  getAiPlaybookRecommendationFeedbackPenalty,
} from "./aiRecommendationFeedbacks";
import {
  evaluateAiPlaybookCustomRecommendationRule,
  type AiPlaybookCustomRecommendationRule,
} from "./aiRecommendationCustomRules";
import {
  getAiPlaybookRecommendationPrimarySignalWeightLabel,
  getAiPlaybookRecommendationScoreItemSignalType,
  getAiPlaybookRecommendationSecondarySignalWeightLabel,
  getAiPlaybookSecondaryRecommendationSignalScore,
  type AiPlaybookRecommendationScoreBreakdownItem,
  type AiPlaybookRecommendationSignalType,
} from "./aiRecommendationSignals";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";
import { buildDashboardAiGovernanceActionSearchHref } from "./dashboardAiGovernanceActionSearch";
import {
  extractAiPlanEvidenceSupportFromNotes,
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportGaps,
  hasCompleteAiPlanEvidenceSupport,
} from "./aiPlanEvidenceSupport";
import {
  isAiPlanFollowUpReviewRecordType,
  isAiPlanEvidenceRecordType,
  isAiPlanRecordType,
  isAiReviewRecordType,
} from "./aiInsightReview";
import { buildAiPlanEvidenceTemplateHref as buildAiPlanEvidenceRecordHref } from "./aiPlanEvidenceHref";
import { buildSearchCenterHref } from "./searchRoute";
import type {
  AiActionCustomRecord,
  AiActionFile,
  AiActionPendingRun,
  AiPlaybookAction,
  AiPlaybookRecommendation,
  AiPlaybookRecommendationContext,
} from "./aiActionRegistry";

export type AiPlaybookRecommendationCandidateScoreBreakdownItem =
  AiPlaybookRecommendationScoreBreakdownItem & {
    signalType: AiPlaybookRecommendationSignalType;
  };

export type AiPlaybookRecommendationCandidate = {
  id: string;
  score: number;
  scoreBreakdown: AiPlaybookRecommendationCandidateScoreBreakdownItem[];
  reason: string;
  details: string[];
  href?: string;
  sourceId?: string;
  sourceLabel?: string;
};

export type AiPlaybookRecommendationCandidateCollectorContext = {
  latestFile: AiActionFile | null;
  firstPendingRun: AiActionPendingRun | null;
  now: Date;
  day: number;
  customRecords: readonly AiActionCustomRecord[];
  governanceActionStatus: {
    activeCount: number;
    dismissedCount: number;
    completedCount: number;
  } | null;
  customRecordSummary: ReturnType<typeof summarizeRecentCustomRecords>;
  customRecommendationRules: readonly AiPlaybookCustomRecommendationRule[];
};

export type AiPlaybookRecommendationCandidateCollector = {
  id: string;
  label: string;
  collect: (
    context: AiPlaybookRecommendationCandidateCollectorContext
  ) => readonly AiPlaybookRecommendationCandidate[];
};

function isValidAiActionFileId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function toDate(value: Date | string | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function toUtcDayStartTime(value: Date | string | null | undefined) {
  const date = value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 0;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function formatAiActionFileTimestamp(value: string | Date | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 16).replace("T", " ");
}

function formatRecommendationFileName(file: AiActionFile) {
  return file.filename.trim() || "最新文件";
}

function formatRecommendationPendingRun(run: AiActionPendingRun) {
  const timestamp = formatAiActionFileTimestamp(run.createdAt);
  return `待审批草稿：${run.id}${timestamp ? ` · ${timestamp}` : ""}`;
}

function formatRecommendationFileDetail(file: AiActionFile) {
  const timestamp = formatAiActionFileTimestamp(file.createdAt);
  return `文件：${formatRecommendationFileName(file)}${
    timestamp ? ` · ${timestamp}` : ""
  }`;
}

function formatRecommendationRecordTitle(record: AiActionCustomRecord) {
  return record.title?.trim() || record.recordType?.trim() || "未命名记录";
}

function formatRecommendationRecordType(value: string) {
  return value.trim() || "未分类";
}

function formatRecommendationRecordDate(record: AiActionCustomRecord) {
  const dateTime = toUtcDayStartTime(record.date ?? record.createdAt);
  if (!dateTime) return "";
  return new Date(dateTime).toISOString().slice(0, 10);
}

function formatRecommendationRecordDetail(record: AiActionCustomRecord) {
  const title = formatRecommendationRecordTitle(record);
  const type = formatRecommendationRecordType(record.recordType ?? "");
  const date = formatRecommendationRecordDate(record);
  return `${title} · ${type}${date ? ` · ${date}` : ""}`;
}

function extractRecommendationPlanEvidenceSupport(
  record: AiActionCustomRecord | null
) {
  if (!record || !isAiPlanEvidenceRecordType(record.recordType?.trim() ?? "")) {
    return {
      verificationMethod: "",
      artifactRef: "",
    };
  }

  return extractAiPlanEvidenceSupportFromNotes(record.notes);
}

function buildAiPlanEvidenceReviewQuestion(input: {
  plan: AiActionCustomRecord;
  evidence: AiActionCustomRecord | null;
  followUpCount: number;
  explicitEvidenceCount: number;
  verifiedEvidenceCount: number;
  artifactEvidenceCount: number;
  alignmentRate: number;
  planSignals: readonly string[];
}) {
  const latestEvidenceSupport = extractRecommendationPlanEvidenceSupport(
    input.evidence
  );

  return [
    "请复查我最近 AI 计划后的显式执行证据，判断这些证据是否足以说明计划被推进，并给出下一步修正。",
    `最近计划：${formatRecommendationRecordDetail(input.plan)}`,
    input.evidence
      ? `最新执行证据：${formatRecommendationRecordDetail(input.evidence)}`
      : `显式执行证据：${input.explicitEvidenceCount} 条`,
    `后续记录：${input.followUpCount} 条；显式执行证据：${input.explicitEvidenceCount} 条；带验证方式 ${input.verifiedEvidenceCount} 条；带证据产物 ${input.artifactEvidenceCount} 条；对齐率：${input.alignmentRate.toFixed(0)}%。`,
    latestEvidenceSupport.verificationMethod
      ? `最新证据验证方式：${latestEvidenceSupport.verificationMethod}`
      : null,
    latestEvidenceSupport.artifactRef
      ? `最新证据产物：${latestEvidenceSupport.artifactRef}`
      : null,
    input.planSignals.length > 0
      ? `计划信号：${input.planSignals.join("、")}`
      : "计划信号：暂无明确标签",
    "请输出：1）证据是否覆盖计划信号；2）还缺哪些证据；3）今天最小修正动作；4）是否需要转成新修正计划。",
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function calculateAiPlanRecommendationEvidenceScore(input: {
  evidenceQuality: "weak" | "partial";
  alignmentRate: number;
}) {
  if (input.evidenceQuality === "weak") return 45;
  return Math.round(60 + input.alignmentRate * 0.2);
}

function extractRecommendationMatchingPlanSignals(
  records: readonly AiActionCustomRecord[],
  planSignals: readonly string[]
) {
  const signalSet = new Set(planSignals);
  return Array.from(
    new Set(
      records.flatMap(record => {
        const recordSignals = extractRecommendationRecordSignals(record);
        const title =
          formatRecommendationRecordTitle(record).toLocaleLowerCase();
        return planSignals.filter(
          signal => recordSignals.includes(signal) || title.includes(signal)
        );
      })
    )
  )
    .filter(signal => signalSet.has(signal))
    .sort((left, right) => left.localeCompare(right));
}

function buildAiPlanEvidenceQualityReviewQuestion(input: {
  plan: AiActionCustomRecord;
  followUpRecords: readonly AiActionCustomRecord[];
  alignedFollowUpCount: number;
  evidenceQuality: "weak" | "partial";
  alignmentRate: number;
  planSignals: readonly string[];
}) {
  const planDate = formatRecommendationRecordDate(input.plan);
  const sourcePlan = `${formatRecommendationRecordTitle(input.plan)}${
    planDate ? `（${planDate}）` : ""
  }`;
  const latestFollowUp = input.followUpRecords[0] ?? null;
  const unmatchedFollowUpCount = Math.max(
    0,
    input.followUpRecords.length - input.alignedFollowUpCount
  );
  const matchingSignals = extractRecommendationMatchingPlanSignals(
    input.followUpRecords,
    input.planSignals
  );
  const evidenceScore = calculateAiPlanRecommendationEvidenceScore({
    evidenceQuality: input.evidenceQuality,
    alignmentRate: input.alignmentRate,
  });

  return [
    "请复查我最近 AI 计划的执行证据，判断计划是否真的被推进，并给出下一步修正建议。",
    `计划：${sourcePlan}`,
    "执行状态：active",
    `证据质量：${input.evidenceQuality}，评分 ${evidenceScore}，对齐率 ${input.alignmentRate.toFixed(0)}%。`,
    `后续记录：${input.followUpRecords.length} 条，其中对齐 ${input.alignedFollowUpCount} 条，未匹配 ${unmatchedFollowUpCount} 条。`,
    input.planSignals.length > 0
      ? `计划信号：${input.planSignals.join("、")}`
      : "计划信号：暂无明确标签",
    matchingSignals.length > 0
      ? `匹配信号：${matchingSignals.join("、")}`
      : "匹配信号：暂无",
    latestFollowUp
      ? `最新跟进：${formatRecommendationRecordDetail(latestFollowUp)}`
      : "最新跟进：暂无",
    "请输出：1）哪些证据支持计划确实推进；2）哪些记录可能只是旁路活动；3）今天最小可执行修正动作；4）接下来应该补充哪些记录来提高证据质量。",
  ].join("\n");
}

function formatRecommendationRecordExamples(
  records: readonly AiActionCustomRecord[],
  limit = 3
) {
  return records
    .slice(0, limit)
    .map(formatRecommendationRecordDetail)
    .join("；");
}

function toRecommendationRecordTime(record: AiActionCustomRecord) {
  const value = record.createdAt ?? record.date;
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

const AI_RECOMMENDATION_SIGNAL_BLACKLIST = new Set([
  "ai",
  "review",
  "plan",
  "plan-followup",
  "plan-evidence",
  "ai-plan-evidence",
  "evidence",
  "execution",
  "refinement",
  "week",
  "month",
  "day",
  "no-plan",
  "waiting",
  "active",
  "stale",
  "none",
  "weak",
  "partial",
  "strong",
]);

function normalizeRecommendationSignal(value: string | null | undefined) {
  const normalized = (value ?? "").trim().toLocaleLowerCase();
  if (!normalized || AI_RECOMMENDATION_SIGNAL_BLACKLIST.has(normalized)) {
    return "";
  }
  if (normalized.length > 32) return "";
  return normalized;
}

function extractRecommendationPlanSignals(plan: AiActionCustomRecord | null) {
  if (!plan) return [];
  return Array.from(
    new Set(
      (plan.tags ?? []).map(normalizeRecommendationSignal).filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right));
}

function extractRecommendationRecordSignals(record: AiActionCustomRecord) {
  return Array.from(
    new Set(
      [record.recordType ?? "", ...(record.tags ?? [])]
        .map(normalizeRecommendationSignal)
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right));
}

function recommendationRecordAlignsWithPlan(
  record: AiActionCustomRecord,
  planSignals: readonly string[]
) {
  if (isAiPlanEvidenceRecordType(record.recordType?.trim() ?? "")) return true;
  if (planSignals.length === 0) return false;
  const signalSet = new Set(extractRecommendationRecordSignals(record));
  const title = formatRecommendationRecordTitle(record).toLocaleLowerCase();
  return planSignals.some(
    signal => signalSet.has(signal) || title.includes(signal)
  );
}

function isRecommendationRecordAfterPlan(
  record: AiActionCustomRecord,
  plan: AiActionCustomRecord
) {
  if (record.id === plan.id) return false;
  if (isAiReviewRecordType(record.recordType?.trim() ?? "")) return false;
  if (isAiPlanRecordType(record.recordType?.trim() ?? "")) return false;

  if (record.createdAt && plan.createdAt) {
    return (
      toRecommendationRecordTime(record) >= toRecommendationRecordTime(plan)
    );
  }

  return (
    toUtcDayStartTime(record.date ?? record.createdAt) >=
    toUtcDayStartTime(plan.date ?? plan.createdAt)
  );
}

function isRecommendationRecordAtOrAfterPlan(
  record: AiActionCustomRecord,
  plan: AiActionCustomRecord
) {
  if (record.createdAt && plan.createdAt) {
    return (
      toRecommendationRecordTime(record) >= toRecommendationRecordTime(plan)
    );
  }

  return (
    toUtcDayStartTime(record.date ?? record.createdAt) >=
    toUtcDayStartTime(plan.date ?? plan.createdAt)
  );
}

function summarizeRecentCustomRecords(
  customRecords: readonly AiActionCustomRecord[],
  now: Date
) {
  const nowDayStart = toUtcDayStartTime(now);
  const sevenDaysAgo = nowDayStart - 6 * 24 * 60 * 60 * 1000;
  const recentRecords = customRecords.filter(record => {
    const recordTime = toUtcDayStartTime(record.date ?? record.createdAt);
    return recordTime >= sevenDaysAgo && recordTime <= nowDayStart;
  });
  const recordTypes = new Set(
    recentRecords
      .map(record => record.recordType?.trim())
      .filter((value): value is string => Boolean(value))
  );
  const projectRecords = recentRecords.filter(
    record => record.recordType?.trim() === "project"
  );
  const aiReviewRecords = recentRecords.filter(record =>
    isAiReviewRecordType(record.recordType?.trim() ?? "")
  );
  const aiGovernanceSnapshotRecords = recentRecords.filter(
    record => record.recordType?.trim() === "ai-governance-snapshot"
  );
  const aiPlanFollowUpReviewRecords = recentRecords.filter(record =>
    isAiPlanFollowUpReviewRecordType(record.recordType?.trim() ?? "")
  );
  const aiPlanEvidenceRecords = recentRecords.filter(record =>
    isAiPlanEvidenceRecordType(record.recordType?.trim() ?? "")
  );
  const aiPlanRecords = recentRecords.filter(record =>
    isAiPlanRecordType(record.recordType?.trim() ?? "")
  );
  const sortedRecentRecords = [...recentRecords].sort(
    (left, right) =>
      toUtcDayStartTime(right.date ?? right.createdAt) -
      toUtcDayStartTime(left.date ?? left.createdAt)
  );
  const sortedProjectRecords = [...projectRecords].sort(
    (left, right) =>
      toUtcDayStartTime(right.date ?? right.createdAt) -
      toUtcDayStartTime(left.date ?? left.createdAt)
  );
  const sortedAiReviewRecords = [...aiReviewRecords].sort(
    (left, right) =>
      toUtcDayStartTime(right.date ?? right.createdAt) -
      toUtcDayStartTime(left.date ?? left.createdAt)
  );
  const sortedAiPlanFollowUpReviewRecords = [
    ...aiPlanFollowUpReviewRecords,
  ].sort(
    (left, right) =>
      toRecommendationRecordTime(right) - toRecommendationRecordTime(left)
  );
  const sortedAiPlanEvidenceRecords = [...aiPlanEvidenceRecords].sort(
    (left, right) =>
      toRecommendationRecordTime(right) - toRecommendationRecordTime(left)
  );
  const sortedAiPlanRecords = [...aiPlanRecords].sort(
    (left, right) =>
      toUtcDayStartTime(right.date ?? right.createdAt) -
      toUtcDayStartTime(left.date ?? left.createdAt)
  );
  const latestAiPlanRecord = sortedAiPlanRecords[0] ?? null;
  const aiPlanFollowUpRecords = latestAiPlanRecord
    ? sortedRecentRecords.filter(record =>
        isRecommendationRecordAfterPlan(record, latestAiPlanRecord)
      )
    : [];
  const aiPlanSignals = extractRecommendationPlanSignals(latestAiPlanRecord);
  const aiPlanAlignedFollowUpCount = aiPlanFollowUpRecords.filter(record =>
    recommendationRecordAlignsWithPlan(record, aiPlanSignals)
  ).length;
  const aiPlanExplicitEvidenceRecords = aiPlanFollowUpRecords
    .filter(record =>
      isAiPlanEvidenceRecordType(record.recordType?.trim() ?? "")
    )
    .sort(
      (left, right) =>
        toRecommendationRecordTime(right) - toRecommendationRecordTime(left)
    );
  const aiPlanExplicitEvidenceCount = aiPlanExplicitEvidenceRecords.length;
  const aiPlanExplicitEvidenceSupport = aiPlanExplicitEvidenceRecords.map(
    record => ({
      record,
      support: extractRecommendationPlanEvidenceSupport(record),
    })
  );
  const aiPlanVerifiedEvidenceCount = aiPlanExplicitEvidenceSupport.filter(
    item => item.support.verificationMethod
  ).length;
  const aiPlanArtifactEvidenceCount = aiPlanExplicitEvidenceSupport.filter(
    item => item.support.artifactRef
  ).length;
  const aiPlanIncompleteEvidenceSupport = aiPlanExplicitEvidenceSupport.filter(
    item => !hasCompleteAiPlanEvidenceSupport(item.support)
  );
  const aiPlanMissingEvidenceVerificationCount =
    aiPlanExplicitEvidenceSupport.filter(
      item => !item.support.verificationMethod
    ).length;
  const aiPlanMissingEvidenceArtifactCount =
    aiPlanExplicitEvidenceSupport.filter(
      item => !item.support.artifactRef
    ).length;
  const latestAiPlanIncompleteEvidenceSupport =
    aiPlanIncompleteEvidenceSupport[0] ?? null;
  const latestAiPlanIncompleteEvidenceRecord =
    latestAiPlanIncompleteEvidenceSupport?.record ?? null;
  const latestAiPlanIncompleteEvidenceFields =
    latestAiPlanIncompleteEvidenceSupport?.support ?? {
      verificationMethod: "",
      artifactRef: "",
    };
  const aiPlanFollowUpAlignmentRate =
    aiPlanFollowUpRecords.length === 0
      ? 0
      : (aiPlanAlignedFollowUpCount / aiPlanFollowUpRecords.length) * 100;
  const aiPlanAgeDays = latestAiPlanRecord
    ? Math.max(
        0,
        Math.floor(
          (nowDayStart -
            toUtcDayStartTime(
              latestAiPlanRecord.date ?? latestAiPlanRecord.createdAt
            )) /
            (24 * 60 * 60 * 1000)
        )
      )
    : null;
  const latestAiPlanFollowUpReviewRecord =
    sortedAiPlanFollowUpReviewRecords[0] ?? null;
  const aiPlanHasFollowUpReview = Boolean(
    latestAiPlanRecord &&
      latestAiPlanFollowUpReviewRecord &&
      isRecommendationRecordAtOrAfterPlan(
        latestAiPlanFollowUpReviewRecord,
        latestAiPlanRecord
      )
  );

  return {
    total: recentRecords.length,
    recordTypeCount: recordTypes.size,
    projectCount: projectRecords.length,
    aiReviewCount: aiReviewRecords.length,
    aiGovernanceSnapshotRecords,
    aiPlanFollowUpReviewCount: aiPlanFollowUpReviewRecords.length,
    aiPlanEvidenceCount: aiPlanEvidenceRecords.length,
    aiPlanCount: aiPlanRecords.length,
    recordTypes: Array.from(recordTypes).sort(),
    recentRecords: sortedRecentRecords,
    projectRecords: sortedProjectRecords,
    aiReviewRecords: sortedAiReviewRecords,
    aiPlanFollowUpReviewRecords: sortedAiPlanFollowUpReviewRecords,
    aiPlanEvidenceRecords: sortedAiPlanEvidenceRecords,
    aiPlanRecords: sortedAiPlanRecords,
    latestAiPlanRecord,
    latestAiPlanFollowUpReviewRecord,
    aiPlanHasFollowUpReview,
    aiPlanFollowUpRecords,
    aiPlanExplicitEvidenceRecords,
    aiPlanFollowUpCount: aiPlanFollowUpRecords.length,
    aiPlanExplicitEvidenceCount,
    aiPlanVerifiedEvidenceCount,
    aiPlanArtifactEvidenceCount,
    aiPlanIncompleteEvidenceSupportCount:
      aiPlanIncompleteEvidenceSupport.length,
    aiPlanMissingEvidenceVerificationCount,
    aiPlanMissingEvidenceArtifactCount,
    latestAiPlanIncompleteEvidenceRecord,
    latestAiPlanIncompleteEvidenceFields,
    aiPlanSignals,
    aiPlanAlignedFollowUpCount,
    aiPlanFollowUpAlignmentRate,
    aiPlanAgeDays,
  };
}

function getStructuredRecordNumber(
  record: AiActionCustomRecord,
  fieldKey: string
) {
  const value =
    parseStructuredCustomRecordNotes(record.notes ?? "").meta?.fieldValues?.[
      fieldKey
    ];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function buildScoreBreakdown(
  label: string,
  score: number,
  signalType: AiPlaybookRecommendationSignalType
): AiPlaybookRecommendationCandidateScoreBreakdownItem[] {
  return [{ label, score, signalType }];
}

function formatRecommendationScoreBreakdown(
  scoreBreakdown: readonly AiPlaybookRecommendationScoreBreakdownItem[]
) {
  return scoreBreakdown.map(item => `${item.label} +${item.score}`).join("；");
}

function getCandidateSourceBreakdownMetadata(
  candidate: AiPlaybookRecommendationCandidate,
  item: AiPlaybookRecommendationScoreBreakdownItem
) {
  const sourceId = item.sourceId ?? candidate.sourceId;
  const sourceLabel = item.sourceLabel ?? candidate.sourceLabel;

  return {
    ...(sourceId ? { sourceId } : {}),
    ...(sourceLabel ? { sourceLabel } : {}),
  };
}

function collectPendingApprovalRecommendationCandidates({
  firstPendingRun,
}: AiPlaybookRecommendationCandidateCollectorContext) {
  if (!firstPendingRun?.id?.trim()) return [];

  return [
    {
      id: "quick-ai-approvals",
      score: 110,
      scoreBreakdown: buildScoreBreakdown("待审批草稿", 110, "context"),
      reason: "有待审批 AI 草稿，优先确认后再继续生成新内容。",
      details: [
        formatRecommendationPendingRun(firstPendingRun),
        "先处理审批可以保持 AI 写入可审计，避免草稿堆积。",
      ],
    },
  ];
}

function collectLatestFileRecommendationCandidates({
  latestFile,
}: AiPlaybookRecommendationCandidateCollectorContext) {
  if (!latestFile) return [];

  const fileName = formatRecommendationFileName(latestFile);
  return [
    {
      id: "quick-ai-file",
      score: 90,
      scoreBreakdown: buildScoreBreakdown("最新文件摘要", 90, "context"),
      reason: `最近文件 ${fileName} 可先做摘要和行动项提炼。`,
      details: [
        formatRecommendationFileDetail(latestFile),
        "该动作会打开文件分析入口，并沿用 AI 页面已有预览/确认流程。",
      ],
    },
    {
      id: "quick-file-question",
      score: 72,
      scoreBreakdown: buildScoreBreakdown("最新文件追问", 72, "context"),
      reason: `可以继续追问 ${fileName} 里最值得转化的动作。`,
      details: [
        formatRecommendationFileDetail(latestFile),
        "适合把资料里的待办、风险或问题继续问清楚。",
      ],
    },
    {
      id: "quick-file-project-draft",
      score: 66,
      scoreBreakdown: buildScoreBreakdown("文件项目草稿", 66, "context"),
      reason: `如果 ${fileName} 是项目资料，可直接提炼项目节点草稿。`,
      details: [
        formatRecommendationFileDetail(latestFile),
        "适合把项目文档转成可确认的结构化记录草稿。",
      ],
    },
  ];
}

function collectCustomRecordRecommendationCandidates({
  customRecordSummary,
  governanceActionStatus,
}: AiPlaybookRecommendationCandidateCollectorContext) {
  const candidates: AiPlaybookRecommendationCandidate[] = [];

  if (customRecordSummary.projectCount >= 2) {
    candidates.push({
      id: "quick-project-plan",
      score: 88,
      scoreBreakdown: buildScoreBreakdown("项目记录趋势", 88, "context"),
      reason: `最近 7 天有 ${customRecordSummary.projectCount} 条项目记录，适合先整理项目优先级和下一步。`,
      details: [
        `最近 7 天项目记录：${customRecordSummary.projectCount} 条`,
        `项目示例：${formatRecommendationRecordExamples(
          customRecordSummary.projectRecords
        )}`,
      ],
    });
  }

  if (customRecordSummary.total >= 5) {
    candidates.push({
      id: "quick-custom-record-review",
      score: 86,
      scoreBreakdown: buildScoreBreakdown("自定义记录活跃", 86, "context"),
      reason: `最近 7 天新增 ${customRecordSummary.total} 条自定义记录，适合做一次记录系统复盘。`,
      details: [
        `最近 7 天自定义记录：${customRecordSummary.total} 条`,
        `记录示例：${formatRecommendationRecordExamples(
          customRecordSummary.recentRecords,
          5
        )}`,
        "该动作会聚焦记录类型、标签、模板覆盖、自由记录质量和记录摩擦改进。",
      ],
    });
  }

  if (customRecordSummary.recordTypeCount >= 3) {
    candidates.push({
      id: "quick-ai-review",
      score: 80,
      scoreBreakdown: buildScoreBreakdown("跨类型记录复盘", 80, "context"),
      reason: `最近 7 天覆盖 ${customRecordSummary.recordTypeCount} 类自定义记录，适合生成跨模块复盘。`,
      details: [
        `覆盖类型：${customRecordSummary.recordTypes
          .map(formatRecommendationRecordType)
          .join("、")}`,
        `记录示例：${formatRecommendationRecordExamples(
          customRecordSummary.recentRecords,
          5
        )}`,
      ],
    });
  }

  const latestGovernanceSnapshot =
    customRecordSummary.aiGovernanceSnapshotRecords[0] ?? null;
  const activeGovernanceActionCount =
    governanceActionStatus?.activeCount ??
    (latestGovernanceSnapshot
      ? getStructuredRecordNumber(latestGovernanceSnapshot, "action_count")
      : 0);
  const dismissedGovernanceActionCount =
    governanceActionStatus?.dismissedCount ??
    (latestGovernanceSnapshot
      ? getStructuredRecordNumber(
          latestGovernanceSnapshot,
          "dismissed_action_count"
        )
      : 0);
  const completedGovernanceActionCount =
    governanceActionStatus?.completedCount ??
    (latestGovernanceSnapshot
      ? getStructuredRecordNumber(
          latestGovernanceSnapshot,
          "completed_action_count"
        )
      : 0);

  if (activeGovernanceActionCount > 0) {
    const activeReason = latestGovernanceSnapshot
      ? `最近治理快照里还有 ${activeGovernanceActionCount} 项可执行行动，适合先打开记录集合逐项处理。`
      : `当前治理状态里还有 ${activeGovernanceActionCount} 项可执行行动，适合先打开记录集合逐项处理。`;
    candidates.push({
      id: "quick-ai-governance-active-actions",
      score: 112,
      scoreBreakdown: buildScoreBreakdown("治理可执行行动", 112, "context"),
      reason: activeReason,
      details: [
        latestGovernanceSnapshot
          ? `最近治理快照：${formatRecommendationRecordDetail(
              latestGovernanceSnapshot
            )}`
          : governanceActionStatus
            ? "当前首页治理状态已显示可执行行动。"
            : "最近已有治理快照记录。",
        `可执行行动 ${activeGovernanceActionCount} 项。`,
        "该动作只打开搜索中心记录集合，不会自动写入或修改治理状态。",
      ],
      href: buildDashboardAiGovernanceActionSearchHref("active"),
    });
  }

  if (dismissedGovernanceActionCount > 0) {
    const dismissedReason = latestGovernanceSnapshot
      ? `最近治理快照里有 ${dismissedGovernanceActionCount} 项已暂隐行动，适合复查是否隐藏过久。`
      : `当前治理状态里有 ${dismissedGovernanceActionCount} 项已暂隐行动，适合复查是否隐藏过久。`;
    candidates.push({
      id: "quick-ai-governance-dismissed-actions",
      score: 83,
      scoreBreakdown: buildScoreBreakdown("治理暂隐行动", 83, "context"),
      reason: dismissedReason,
      details: [
        latestGovernanceSnapshot
          ? `最近治理快照：${formatRecommendationRecordDetail(
              latestGovernanceSnapshot
            )}`
          : governanceActionStatus
            ? "当前首页治理状态已显示暂隐行动。"
            : "最近已有治理快照记录。",
        `已暂隐行动 ${dismissedGovernanceActionCount} 项。`,
        "适合检查是否只是推迟了处理，而不是已经真正闭环。",
      ],
      href: buildDashboardAiGovernanceActionSearchHref("dismissed"),
    });
  }

  if (completedGovernanceActionCount > 0) {
    const completedReason = latestGovernanceSnapshot
      ? `最近治理快照里有 ${completedGovernanceActionCount} 项已处理行动，适合回看是否沉淀了证据或结论。`
      : `当前治理状态里有 ${completedGovernanceActionCount} 项已处理行动，适合回看是否沉淀了证据或结论。`;
    candidates.push({
      id: "quick-ai-governance-completed-actions",
      score: 78,
      scoreBreakdown: buildScoreBreakdown("治理已处理行动", 78, "context"),
      reason: completedReason,
      details: [
        latestGovernanceSnapshot
          ? `最近治理快照：${formatRecommendationRecordDetail(
              latestGovernanceSnapshot
            )}`
          : governanceActionStatus
            ? "当前首页治理状态已显示已处理行动。"
            : "最近已有治理快照记录。",
        `已处理行动 ${completedGovernanceActionCount} 项。`,
        "适合确认这些处理结果是否已经进入快照、处置计划、记忆或复盘记录。",
      ],
      href: buildDashboardAiGovernanceActionSearchHref("completed"),
    });
  }

  return candidates;
}

function collectAiInsightLoopRecommendationCandidates({
  customRecordSummary,
}: AiPlaybookRecommendationCandidateCollectorContext) {
  const candidates: AiPlaybookRecommendationCandidate[] = [];
  const latestReview = customRecordSummary.aiReviewRecords[0] ?? null;
  const latestPlan = customRecordSummary.aiPlanRecords[0] ?? null;
  const latestPlanFollowUpReview =
    customRecordSummary.latestAiPlanFollowUpReviewRecord;
  const latestPlanEvidence =
    customRecordSummary.aiPlanExplicitEvidenceRecords[0] ?? null;

  if (
    customRecordSummary.latestAiPlanRecord &&
    customRecordSummary.aiPlanExplicitEvidenceCount > 0 &&
    customRecordSummary.aiPlanIncompleteEvidenceSupportCount > 0 &&
    !customRecordSummary.aiPlanHasFollowUpReview
  ) {
    const latestIncompleteEvidence =
      customRecordSummary.latestAiPlanIncompleteEvidenceRecord;
    const latestIncompleteFields =
      customRecordSummary.latestAiPlanIncompleteEvidenceFields;
    const missingParts = getAiPlanEvidenceSupportGaps(latestIncompleteFields);

    candidates.push({
      id: "quick-ai-plan-evidence",
      score: 91,
      scoreBreakdown: buildScoreBreakdown("AI 计划证据缺支撑", 91, "context"),
      reason: `最近 AI 计划后已有 ${customRecordSummary.aiPlanExplicitEvidenceCount} 条执行证据，但 ${customRecordSummary.aiPlanIncompleteEvidenceSupportCount} 条缺少验证方式或证据产物，适合先补齐可回溯支撑。`,
      details: [
        `最近计划：${formatRecommendationRecordDetail(
          customRecordSummary.latestAiPlanRecord
        )}`,
        latestIncompleteEvidence
          ? `待补证据：${formatRecommendationRecordDetail(
              latestIncompleteEvidence
            )}`
          : "已有执行证据需要补齐验证支撑。",
        `支撑缺口：缺验证 ${customRecordSummary.aiPlanMissingEvidenceVerificationCount} 条，缺产物 ${customRecordSummary.aiPlanMissingEvidenceArtifactCount} 条。`,
        missingParts.length > 0
          ? `最新待补字段：${missingParts.join("、")}`
          : "最新待补字段：验证方式、证据产物。",
        "该推荐会打开预填好的执行证据模板，用于补充测试、日志、附件、commit、记录 ID 或截图说明。",
      ],
      href: buildAiPlanEvidenceRecordHref({
        plan: customRecordSummary.latestAiPlanRecord,
        planSignals: customRecordSummary.aiPlanSignals,
        evidenceStatus: "partial",
        evidenceScore: 70,
        evidenceResult: latestIncompleteEvidence
          ? `补齐已有证据「${formatRecommendationRecordTitle(latestIncompleteEvidence)}」的验证支撑，避免只留下描述性执行记录。`
          : "补齐已有 AI 计划执行证据的验证方式和证据产物。",
        verificationMethod:
          latestIncompleteFields.verificationMethod ||
          "请补充这条证据如何验证，例如测试通过、运行日志、复盘截图、人工验收或对照记录。",
        artifactRef:
          latestIncompleteFields.artifactRef ||
          "请填写能回溯的产物引用，例如文件名、附件、commit、记录 ID、链接或截图说明。",
        nextGap: `优先补齐缺失的${formatAiPlanEvidenceSupportGaps(missingParts.length > 0 ? missingParts : ["验证方式", "证据产物"])}；如果确实没有产物，请写明原因和下一步补证据动作。`,
        noteLines: [
          latestIncompleteEvidence
            ? `待补证据：${formatRecommendationRecordDetail(
                latestIncompleteEvidence
              )}`
            : null,
          `支撑缺口：缺验证 ${customRecordSummary.aiPlanMissingEvidenceVerificationCount} 条，缺产物 ${customRecordSummary.aiPlanMissingEvidenceArtifactCount} 条。`,
        ],
      }),
    });

    if (customRecordSummary.aiPlanIncompleteEvidenceSupportCount >= 2) {
      candidates.push({
        id: "quick-ai-evidence-gaps",
        score: 93,
        scoreBreakdown: buildScoreBreakdown(
          "AI 计划证据缺口成队列",
          93,
          "context"
        ),
        reason: `最近 AI 计划后有 ${customRecordSummary.aiPlanIncompleteEvidenceSupportCount} 条执行证据缺少支撑，适合打开证据缺口队列批量处理。`,
        details: [
          `最近计划：${formatRecommendationRecordDetail(
            customRecordSummary.latestAiPlanRecord
          )}`,
          `缺口规模：缺验证 ${customRecordSummary.aiPlanMissingEvidenceVerificationCount} 条，缺产物 ${customRecordSummary.aiPlanMissingEvidenceArtifactCount} 条。`,
          "队列入口会展示下一条、高风险、长期积压、今日清单、15 分钟冲刺和快赢补证据清单。",
          "该推荐只打开搜索中心证据缺口工作台，不会自动写入记录。",
        ],
        href: buildSearchCenterHref({
          query: "证据缺口",
          section: "evidence-gaps",
        }),
      });
    }
  }

  if (
    customRecordSummary.latestAiPlanRecord &&
    customRecordSummary.aiPlanExplicitEvidenceCount > 0 &&
    !customRecordSummary.aiPlanHasFollowUpReview
  ) {
    const latestEvidenceSupport =
      extractRecommendationPlanEvidenceSupport(latestPlanEvidence);
    candidates.push({
      id: "quick-ai-memory",
      score: 83,
      scoreBreakdown: buildScoreBreakdown(
        "AI 计划执行证据已补记",
        83,
        "context"
      ),
      reason:
        "最近 AI 计划后已有显式执行证据，适合优先复查这些证据是否真的覆盖计划信号。",
      details: [
        `最近计划：${formatRecommendationRecordDetail(
          customRecordSummary.latestAiPlanRecord
        )}`,
        latestPlanEvidence
          ? `最新证据：${formatRecommendationRecordDetail(latestPlanEvidence)}`
          : `显式执行证据 ${customRecordSummary.aiPlanExplicitEvidenceCount} 条。`,
        `显式证据支撑：带验证 ${customRecordSummary.aiPlanVerifiedEvidenceCount} 条，带产物 ${customRecordSummary.aiPlanArtifactEvidenceCount} 条。`,
        latestEvidenceSupport.verificationMethod
          ? `最新证据验证方式：${latestEvidenceSupport.verificationMethod}`
          : "最新证据还缺验证方式。",
        latestEvidenceSupport.artifactRef
          ? `最新证据产物：${latestEvidenceSupport.artifactRef}`
          : "最新证据还缺证据产物。",
        `后续记录 ${customRecordSummary.aiPlanFollowUpCount} 条，对齐率 ${customRecordSummary.aiPlanFollowUpAlignmentRate.toFixed(0)}%。`,
      ],
      href: buildAiAssistantHref({
        action: "memory-query",
        autoRun: true,
        memoryQuestion: buildAiPlanEvidenceReviewQuestion({
          plan: customRecordSummary.latestAiPlanRecord,
          evidence: latestPlanEvidence,
          followUpCount: customRecordSummary.aiPlanFollowUpCount,
          explicitEvidenceCount:
            customRecordSummary.aiPlanExplicitEvidenceCount,
          verifiedEvidenceCount:
            customRecordSummary.aiPlanVerifiedEvidenceCount,
          artifactEvidenceCount:
            customRecordSummary.aiPlanArtifactEvidenceCount,
          alignmentRate: customRecordSummary.aiPlanFollowUpAlignmentRate,
          planSignals: customRecordSummary.aiPlanSignals,
        }),
      }),
    });
  }

  if (customRecordSummary.aiPlanHasFollowUpReview) {
    candidates.push({
      id: "quick-ai-plan-refine",
      score: 87,
      scoreBreakdown: buildScoreBreakdown("AI 计划复查已沉淀", 87, "context"),
      reason:
        "最近已保存 AI 计划复查，适合把偏差判断和修正动作转成下一轮计划。",
      details: [
        latestPlan
          ? `最近计划：${formatRecommendationRecordDetail(latestPlan)}`
          : "最近已有 AI 计划记录。",
        latestPlanFollowUpReview
          ? `最新复查：${formatRecommendationRecordDetail(
              latestPlanFollowUpReview
            )}`
          : "最新复查已保存为结构化记录。",
        "该动作只生成待确认规划草稿，不会自动写入。",
      ],
    });
  }

  if (
    customRecordSummary.aiReviewCount > 0 &&
    customRecordSummary.aiPlanCount === 0
  ) {
    candidates.push({
      id: "quick-project-plan",
      score: 94,
      scoreBreakdown: buildScoreBreakdown("AI 复盘待转计划", 94, "context"),
      reason: `最近 7 天已有 ${customRecordSummary.aiReviewCount} 条 AI 复盘，适合继续转成可执行计划。`,
      details: [
        latestReview
          ? `最近复盘：${formatRecommendationRecordDetail(latestReview)}`
          : "最近已有 AI 复盘记录。",
        "该推荐只打开规划入口，不会自动应用任何 AI 草稿写入。",
      ],
    });
  }

  if (
    customRecordSummary.aiPlanCount > 0 &&
    customRecordSummary.aiReviewCount === 0
  ) {
    candidates.push({
      id: "quick-ai-review",
      score: 86,
      scoreBreakdown: buildScoreBreakdown("AI 计划待复盘", 86, "context"),
      reason: `最近 7 天已有 ${customRecordSummary.aiPlanCount} 条 AI 计划，适合用复盘校准计划依据和执行风险。`,
      details: [
        latestPlan
          ? `最近计划：${formatRecommendationRecordDetail(latestPlan)}`
          : "最近已有 AI 计划记录。",
        "先复盘再继续规划，可以减少计划和实际记录之间的偏差。",
      ],
    });
  }

  if (
    customRecordSummary.aiReviewCount > 0 &&
    customRecordSummary.aiPlanCount > 0 &&
    !customRecordSummary.aiPlanHasFollowUpReview
  ) {
    candidates.push({
      id: "quick-ai-memory",
      score: 74,
      scoreBreakdown: buildScoreBreakdown("AI 闭环复查", 74, "context"),
      reason:
        "最近 7 天已有 AI 复盘和计划，适合追问执行偏差、风险和下一步修正。",
      details: [
        `AI 复盘 ${customRecordSummary.aiReviewCount} 条，AI 计划 ${customRecordSummary.aiPlanCount} 条。`,
        latestReview
          ? `最近复盘：${formatRecommendationRecordDetail(latestReview)}`
          : "",
        latestPlan
          ? `最近计划：${formatRecommendationRecordDetail(latestPlan)}`
          : "",
      ].filter(Boolean),
    });
  }

  if (
    customRecordSummary.latestAiPlanRecord &&
    customRecordSummary.aiPlanFollowUpCount === 0 &&
    (customRecordSummary.aiPlanAgeDays ?? 0) >= 2 &&
    !customRecordSummary.aiPlanHasFollowUpReview
  ) {
    candidates.push({
      id: "quick-ai-plan-evidence",
      score: 84,
      scoreBreakdown: buildScoreBreakdown("AI 计划缺执行证据", 84, "context"),
      reason: `最近 AI 计划已过去 ${customRecordSummary.aiPlanAgeDays} 天，但还没有后续自定义记录，适合先补记执行证据。`,
      details: [
        `最近计划：${formatRecommendationRecordDetail(
          customRecordSummary.latestAiPlanRecord
        )}`,
        "该推荐只打开预填好的执行证据模板，不会自动写入记录。",
      ],
      href: buildAiPlanEvidenceRecordHref({
        plan: customRecordSummary.latestAiPlanRecord,
        planSignals: customRecordSummary.aiPlanSignals,
        evidenceStatus: "blocked",
        evidenceScore: 10,
        evidenceResult:
          "当前还没有可确认的后续记录；请补充实际完成、阻塞原因或跳过原因。",
        verificationMethod:
          "请写清这条证据如何验证，例如测试结果、运行日志、复盘截图、人工验收或对照记录。",
        artifactRef:
          "请填写能回溯的产物引用，例如文件名、附件、commit、记录 ID、链接或截图说明。",
        nextGap: "优先补齐一个能对应计划信号的结果、验证记录或下一步修正动作。",
        noteLines: [
          "请补充：实际完成了什么、为什么还没有形成后续记录、下一步还缺什么证据。",
        ],
      }),
    });
  }

  if (
    customRecordSummary.latestAiPlanRecord &&
    customRecordSummary.aiPlanFollowUpCount > 0 &&
    customRecordSummary.aiPlanAlignedFollowUpCount === 0 &&
    !customRecordSummary.aiPlanHasFollowUpReview
  ) {
    candidates.push({
      id: "quick-ai-memory",
      score: 79,
      scoreBreakdown: buildScoreBreakdown("AI 计划跟进证据弱", 79, "context"),
      reason:
        "最近 AI 计划后已有后续记录，但这些记录暂未匹配计划标签或类型，适合追问是否真的推进了计划。",
      details: [
        `最近计划：${formatRecommendationRecordDetail(
          customRecordSummary.latestAiPlanRecord
        )}`,
        `后续记录 ${customRecordSummary.aiPlanFollowUpCount} 条，对齐率 ${customRecordSummary.aiPlanFollowUpAlignmentRate.toFixed(0)}%。`,
        customRecordSummary.aiPlanSignals.length > 0
          ? `计划信号：${customRecordSummary.aiPlanSignals.join("、")}`
          : "计划缺少可用于匹配的明确标签。",
        "这只是证据质量提醒，不代表计划一定没有执行。",
      ],
      href: buildAiAssistantHref({
        action: "memory-query",
        autoRun: true,
        memoryQuestion: buildAiPlanEvidenceQualityReviewQuestion({
          plan: customRecordSummary.latestAiPlanRecord,
          followUpRecords: customRecordSummary.aiPlanFollowUpRecords,
          alignedFollowUpCount: customRecordSummary.aiPlanAlignedFollowUpCount,
          evidenceQuality: "weak",
          alignmentRate: customRecordSummary.aiPlanFollowUpAlignmentRate,
          planSignals: customRecordSummary.aiPlanSignals,
        }),
      }),
    });
  }

  if (
    customRecordSummary.latestAiPlanRecord &&
    customRecordSummary.aiPlanFollowUpCount > 0 &&
    customRecordSummary.aiPlanAlignedFollowUpCount > 0 &&
    customRecordSummary.aiPlanAlignedFollowUpCount <
      customRecordSummary.aiPlanFollowUpCount &&
    !customRecordSummary.aiPlanHasFollowUpReview
  ) {
    candidates.push({
      id: "quick-ai-memory",
      score: 81,
      scoreBreakdown: buildScoreBreakdown("AI 计划证据部分对齐", 81, "context"),
      reason:
        "最近 AI 计划后续记录只有部分匹配计划信号，适合复查哪些是真推进、哪些只是旁路活动。",
      details: [
        `最近计划：${formatRecommendationRecordDetail(
          customRecordSummary.latestAiPlanRecord
        )}`,
        `后续记录 ${customRecordSummary.aiPlanFollowUpCount} 条，对齐 ${customRecordSummary.aiPlanAlignedFollowUpCount} 条，未匹配 ${customRecordSummary.aiPlanFollowUpCount - customRecordSummary.aiPlanAlignedFollowUpCount} 条。`,
        `对齐率 ${customRecordSummary.aiPlanFollowUpAlignmentRate.toFixed(0)}%，需要区分真实执行证据和普通记录。`,
      ],
      href: buildAiAssistantHref({
        action: "memory-query",
        autoRun: true,
        memoryQuestion: buildAiPlanEvidenceQualityReviewQuestion({
          plan: customRecordSummary.latestAiPlanRecord,
          followUpRecords: customRecordSummary.aiPlanFollowUpRecords,
          alignedFollowUpCount: customRecordSummary.aiPlanAlignedFollowUpCount,
          evidenceQuality: "partial",
          alignmentRate: customRecordSummary.aiPlanFollowUpAlignmentRate,
          planSignals: customRecordSummary.aiPlanSignals,
        }),
      }),
    });
  }

  return candidates;
}

function collectDateRhythmRecommendationCandidates({
  day,
}: AiPlaybookRecommendationCandidateCollectorContext) {
  const candidates: AiPlaybookRecommendationCandidate[] = [];

  if (day === 1) {
    candidates.push({
      id: "quick-project-plan",
      score: 78,
      scoreBreakdown: buildScoreBreakdown("周一规划节奏", 78, "context"),
      reason: "新一周开始，适合先生成项目优先级和周计划。",
      details: ["当前日期处于周一，适合先把项目优先级整理成周计划。"],
    });
  }

  if (day === 5 || day === 6 || day === 0) {
    candidates.push({
      id: "quick-ai-review",
      score: 76,
      scoreBreakdown: buildScoreBreakdown("周末复盘节奏", 76, "context"),
      reason: "临近周末或周末，适合生成本周复盘。",
      details: ["当前日期临近周末或处于周末，适合先回看本周变化。"],
    });
  }

  return candidates;
}

function collectCustomRuleRecommendationCandidates({
  now,
  customRecords,
  customRecommendationRules,
}: AiPlaybookRecommendationCandidateCollectorContext) {
  return customRecommendationRules
    .map(rule =>
      evaluateAiPlaybookCustomRecommendationRule(rule, {
        now,
        customRecords,
      })
    )
    .filter(evaluation => evaluation.active)
    .map(evaluation => ({
      id: evaluation.actionId,
      score: evaluation.contributionScore,
      scoreBreakdown: buildScoreBreakdown(
        evaluation.label,
        evaluation.contributionScore,
        "context"
      ),
      reason: `自定义推荐规则「${evaluation.label}」建议优先使用此动作。`,
      details: [
        `自定义规则目标：${evaluation.actionId}`,
        `条件：${evaluation.conditionSummary}`,
        `当前状态：${evaluation.reason}`,
        "自定义规则只影响推荐排序，不改变动作链接、自动运行或 AI 写入安全流程。",
      ],
      sourceId: evaluation.sourceId,
      sourceLabel: evaluation.sourceLabel,
    }));
}

function collectFallbackRecommendationCandidates() {
  return [
    {
      id: "quick-ai-memory",
      score: 44,
      scoreBreakdown: buildScoreBreakdown("默认趋势问答", 44, "fallback"),
      reason: "用最近两周记录快速发现变化和模式。",
      details: ["默认推荐：适合在没有强上下文时先做一轮趋势问答。"],
    },
    {
      id: "quick-ai-workflow",
      score: 38,
      scoreBreakdown: buildScoreBreakdown("默认恢复工作流", 38, "fallback"),
      reason: "需要把复盘转成下一步安排时，可运行恢复型工作流。",
      details: ["默认推荐：适合把复盘结果转成下一步节奏安排。"],
    },
    {
      id: "quick-ai-alerts-now",
      score: 34,
      scoreBreakdown: buildScoreBreakdown("默认风险检查", 34, "fallback"),
      reason: "检查最近数据中的风险、异常和提醒信号。",
      details: ["默认推荐：适合主动检查风险、异常和提醒信号。"],
    },
    {
      id: "quick-project-plan",
      score: 32,
      scoreBreakdown: buildScoreBreakdown("默认项目规划", 32, "fallback"),
      reason: "把当前项目状态转成下一周可执行安排。",
      details: ["默认推荐：适合把项目状态整理成可执行计划。"],
    },
    {
      id: "quick-ai-review",
      score: 28,
      scoreBreakdown: buildScoreBreakdown("默认阶段复盘", 28, "fallback"),
      reason: "需要阶段性总结时，可生成一轮 AI 复盘。",
      details: ["默认推荐：适合在记录足够后生成阶段性总结。"],
    },
  ];
}

export const AI_PLAYBOOK_RECOMMENDATION_CANDIDATE_COLLECTORS: readonly AiPlaybookRecommendationCandidateCollector[] =
  [
    {
      id: "pending-approval",
      label: "待审批草稿",
      collect: collectPendingApprovalRecommendationCandidates,
    },
    {
      id: "latest-file",
      label: "最新文件",
      collect: collectLatestFileRecommendationCandidates,
    },
    {
      id: "custom-records",
      label: "自定义记录",
      collect: collectCustomRecordRecommendationCandidates,
    },
    {
      id: "ai-insight-loop",
      label: "AI 闭环",
      collect: collectAiInsightLoopRecommendationCandidates,
    },
    {
      id: "date-rhythm",
      label: "日期节奏",
      collect: collectDateRhythmRecommendationCandidates,
    },
    {
      id: "custom-rules",
      label: "自定义规则",
      collect: collectCustomRuleRecommendationCandidates,
    },
    {
      id: "fallback",
      label: "默认兜底",
      collect: collectFallbackRecommendationCandidates,
    },
  ];

function buildRecommendationCandidateCollectorContext(
  context: AiPlaybookRecommendationContext
): AiPlaybookRecommendationCandidateCollectorContext {
  const latestFile =
    context.latestFile && isValidAiActionFileId(context.latestFile.id)
      ? context.latestFile
      : null;
  const now = toDate(context.now);

  return {
    latestFile,
    firstPendingRun: context.firstPendingRun ?? null,
    now,
    day: now.getDay(),
    customRecords: context.customRecords ?? [],
    governanceActionStatus: context.governanceActionStatus ?? null,
    customRecordSummary: summarizeRecentCustomRecords(
      context.customRecords ?? [],
      now
    ),
    customRecommendationRules: context.customRecommendationRules ?? [],
  };
}

export function collectAiPlaybookRecommendationCandidates(
  context: AiPlaybookRecommendationContext = {},
  collectors: readonly AiPlaybookRecommendationCandidateCollector[] = AI_PLAYBOOK_RECOMMENDATION_CANDIDATE_COLLECTORS
): AiPlaybookRecommendationCandidate[] {
  const collectorContext =
    buildRecommendationCandidateCollectorContext(context);

  return collectors.flatMap(collector =>
    collector.collect(collectorContext).map(candidate => ({
      ...candidate,
      sourceId: candidate.sourceId ?? collector.id,
      sourceLabel: candidate.sourceLabel ?? collector.label,
    }))
  );
}

export function listRecommendedAiPlaybookActions(
  actions: readonly AiPlaybookAction[],
  context: AiPlaybookRecommendationContext = {}
): AiPlaybookRecommendation[] {
  const actionById = new Map(actions.map(action => [action.id, action]));
  const feedbackByActionId = new Map(
    (context.recommendationFeedbacks ?? []).map(feedback => [
      feedback.actionId,
      feedback,
    ])
  );
  const candidates = collectAiPlaybookRecommendationCandidates(context);

  const actionOrder = new Map(
    actions.map((action, index) => [action.id, index])
  );
  const candidatesById = new Map<string, AiPlaybookRecommendationCandidate[]>();

  for (const candidate of candidates) {
    const action = actionById.get(candidate.id);
    if (!action || action.fallback) continue;
    const actionCandidates = candidatesById.get(candidate.id) ?? [];
    actionCandidates.push(candidate);
    candidatesById.set(candidate.id, actionCandidates);
  }

  const recommendations = Array.from(candidatesById.entries()).map(
    ([actionId, actionCandidates]) => {
      const action = actionById.get(actionId)!;
      const sortedCandidates = [...actionCandidates].sort(
        (left, right) => right.score - left.score
      );
      const primaryCandidate = sortedCandidates[0]!;
      const secondaryScoreBreakdown = sortedCandidates
        .slice(1)
        .flatMap(candidate =>
          candidate.scoreBreakdown.map(item => {
            const signalType =
              getAiPlaybookRecommendationScoreItemSignalType(item);
            return {
              label: `${item.label}（附加）`,
              score: getAiPlaybookSecondaryRecommendationSignalScore(item),
              signalType,
              weightLabel:
                getAiPlaybookRecommendationSecondarySignalWeightLabel(
                  signalType
                ),
              sourceScore: item.score,
              ...getCandidateSourceBreakdownMetadata(candidate, item),
            };
          })
        );
      const primaryScoreBreakdown = primaryCandidate.scoreBreakdown.map(
        item => ({
          label: item.label,
          score: item.score,
          signalType: item.signalType,
          weightLabel: getAiPlaybookRecommendationPrimarySignalWeightLabel(),
          ...getCandidateSourceBreakdownMetadata(primaryCandidate, item),
        })
      );
      const scoreBreakdown = [
        ...primaryScoreBreakdown,
        ...secondaryScoreBreakdown,
      ];
      const baseScore = scoreBreakdown.reduce(
        (total, item) => total + item.score,
        0
      );
      const feedback = feedbackByActionId.get(actionId);
      const feedbackPenalty =
        getAiPlaybookRecommendationFeedbackPenalty(feedback);
      const details = [
        ...primaryCandidate.details,
        ...(secondaryScoreBreakdown.length > 0
          ? [
              `附加推荐信号：${formatRecommendationScoreBreakdown(
                secondaryScoreBreakdown
              )}`,
            ]
          : []),
        ...(feedback && feedbackPenalty > 0
          ? [
              `你的反馈「${getAiPlaybookRecommendationFeedbackLabel(
                feedback.reason
              )}」已降低此推荐优先级。`,
            ]
          : []),
      ];

      return {
        action: primaryCandidate.href
          ? { ...action, href: primaryCandidate.href }
          : action,
        reason: primaryCandidate.reason,
        details,
        score: baseScore - feedbackPenalty,
        scoreBreakdown,
      };
    }
  );

  return recommendations
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return (
        (actionOrder.get(left.action.id) ?? Number.MAX_SAFE_INTEGER) -
        (actionOrder.get(right.action.id) ?? Number.MAX_SAFE_INTEGER)
      );
    })
    .slice(0, Math.max(1, context.limit ?? 3));
}
