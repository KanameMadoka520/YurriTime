import type { LearningPlanSnapshot, LearningPlanStep } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  buildAiPlanEvidenceGapAiHelpHref,
  buildAiPlanEvidenceGapFillHref,
  type AiPlanEvidenceGapRecord,
} from "./aiPlanEvidenceGaps";
import { buildAiPlanEvidenceTemplateHref } from "./aiPlanEvidenceHref";
import {
  extractAiPlanEvidenceSupportFromNotes,
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportBadges,
  getAiPlanEvidenceSupportGaps,
  hasCompleteAiPlanEvidenceSupport,
  type AiPlanEvidenceSupportFields,
  type AiPlanEvidenceSupportGap,
} from "./aiPlanEvidenceSupport";

export type AiLearningPlanStepEvidenceStatus =
  | "supported"
  | "missing-verification"
  | "missing-artifact"
  | "not-started";

export type AiLearningPlanStepEvidenceStatusFilter =
  | "all"
  | AiLearningPlanStepEvidenceStatus;

export type AiLearningPlanEvidenceRecord = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  value?: number | null;
  unit?: string | null;
  tags?: readonly string[] | string | null;
  notes?: string | null;
};

export type AiLearningPlanStepEvidenceRecordSummary = {
  record: AiLearningPlanEvidenceRecord;
  support: AiPlanEvidenceSupportFields;
  supportGaps: AiPlanEvidenceSupportGap[];
  supportBadges: string[];
  isComplete: boolean;
};

export type AiLearningPlanStepEvidenceItem = {
  step: LearningPlanStep;
  status: AiLearningPlanStepEvidenceStatus;
  statusLabel: string;
  statusDescription: string;
  matchedRecordCount: number;
  latestRecord: AiLearningPlanEvidenceRecord | null;
  records: AiLearningPlanStepEvidenceRecordSummary[];
  supportGaps: AiPlanEvidenceSupportGap[];
  supportGapText: string;
  fillHref: string;
  aiHelpHref: string;
};

export type AiLearningPlanStepEvidenceSummary = {
  planId: string;
  totalSteps: number;
  supportedSteps: number;
  missingVerificationSteps: number;
  missingArtifactSteps: number;
  notStartedSteps: number;
  gapSteps: number;
  items: AiLearningPlanStepEvidenceItem[];
};

export const AI_LEARNING_PLAN_STEP_EVIDENCE_STATUS_LABELS: Record<
  AiLearningPlanStepEvidenceStatus,
  string
> = {
  supported: "已支撑",
  "missing-verification": "缺验证",
  "missing-artifact": "缺产物",
  "not-started": "未开始",
};

export function normalizeAiLearningPlanEvidenceRecordTags(
  tags: AiLearningPlanEvidenceRecord["tags"]
) {
  if (Array.isArray(tags)) {
    return tags.map(tag => tag.trim()).filter(Boolean);
  }

  if (typeof tags !== "string") return [];

  const trimmed = tags.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map(item => String(item ?? "").trim())
          .filter(Boolean);
      }
    } catch {
      // Fall back to delimiter parsing below.
    }
  }

  return trimmed
    .split(/[,\n，、]+/)
    .map((tag: string) => tag.trim())
    .filter(Boolean);
}

function normalizeEvidenceText(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function containsEvidenceSignal(text: string, signal: string | null | undefined) {
  const normalized = normalizeEvidenceText(signal);
  return normalized.length > 0 && text.includes(normalized);
}

function getRecordSearchText(record: AiLearningPlanEvidenceRecord) {
  return normalizeEvidenceText(
    [
      record.title,
      record.recordType,
      record.date,
      ...normalizeAiLearningPlanEvidenceRecordTags(record.tags),
      record.notes ?? "",
    ].join("\n")
  );
}

function getLearningPlanStepSignals(
  plan: LearningPlanSnapshot,
  step: LearningPlanStep
) {
  return Array.from(
    new Set(
      [
        plan.id,
        step.id,
        step.mode,
        ...step.evidenceRecordTypes,
      ]
        .map(signal => signal.trim())
        .filter(Boolean)
    )
  );
}

function recordMatchesLearningPlanStep(input: {
  plan: LearningPlanSnapshot;
  step: LearningPlanStep;
  record: AiLearningPlanEvidenceRecord;
}) {
  const { step, record } = input;
  const recordSearchText = getRecordSearchText(record);

  if (
    containsEvidenceSignal(recordSearchText, step.id) ||
    containsEvidenceSignal(recordSearchText, step.title)
  ) {
    return true;
  }

  const expectedRecordTypes = new Set(step.evidenceRecordTypes);
  if (expectedRecordTypes.has(record.recordType) && record.date === step.plannedDate) {
    return true;
  }

  if (record.date !== step.plannedDate) return false;

  return (
    containsEvidenceSignal(recordSearchText, step.successSignal) ||
    step.evidenceRecordTypes.some(recordType =>
      containsEvidenceSignal(recordSearchText, recordType)
    )
  );
}

function toEvidenceGapRecord(
  record: AiLearningPlanEvidenceRecord
): AiPlanEvidenceGapRecord {
  return {
    id: record.id,
    date: record.date,
    createdAt: record.createdAt,
    title: record.title,
    recordType: record.recordType,
    value: record.value ?? null,
    unit: record.unit ?? null,
    tags: normalizeAiLearningPlanEvidenceRecordTags(record.tags),
    notes: record.notes ?? null,
  };
}

function getEvidenceRecordTime(record: AiLearningPlanEvidenceRecord) {
  const parsed = new Date(record.createdAt ?? record.date).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function buildStepTemplatePlan(input: {
  plan: LearningPlanSnapshot;
  step: LearningPlanStep;
}) {
  return {
    title: input.step.title,
    date: input.step.plannedDate,
    createdAt: input.plan.activatedAt ?? input.plan.createdAt,
    recordType: "ai-plan-evidence",
    tags: [
      "ai",
      "plan-evidence",
      input.plan.id,
      input.step.id,
      input.step.mode,
      ...input.step.evidenceRecordTypes,
    ],
    summary: `${input.plan.title} · ${input.step.objective}`,
  };
}

export function buildAiLearningPlanStepEvidenceFillHref(input: {
  plan: LearningPlanSnapshot;
  step: LearningPlanStep;
  status?: AiLearningPlanStepEvidenceStatus;
  supportGaps?: readonly AiPlanEvidenceSupportGap[];
}) {
  const supportGapText =
    input.supportGaps && input.supportGaps.length > 0
      ? formatAiPlanEvidenceSupportGaps(input.supportGaps)
      : "真实执行结果、验证方式和证据产物";

  return buildAiPlanEvidenceTemplateHref({
    plan: buildStepTemplatePlan(input),
    planSignals: getLearningPlanStepSignals(input.plan, input.step),
    evidenceStatus: input.status === "supported" ? "done" : "partial",
    evidenceResult: `补充已激活学习计划步骤「${input.step.title}」的真实执行结果。`,
    verificationMethod:
      input.status === "missing-artifact"
        ? "沿用已有验证方式；如验证方式不完整，请补充测试、日志、人工验收或对照记录。"
        : `按成功信号验证：${input.step.successSignal}`,
    artifactRef:
      input.status === "missing-verification"
        ? "沿用已有产物引用；如产物不可复查，请补充文件、commit、附件、截图说明、记录 ID 或链接。"
        : "",
    nextGap: `当前步骤需要补齐${supportGapText}，用于让学习计划从计划项闭环到可复查证据。`,
    noteLines: [
      `计划ID：${input.plan.id}`,
      `计划标题：${input.plan.title}`,
      `步骤ID：${input.step.id}`,
      `步骤模式：${input.step.mode}`,
      `计划日期：${input.step.plannedDate}`,
      `预计投入：${input.step.plannedMinutes} 分钟`,
      `成功信号：${input.step.successSignal}`,
      input.step.evidenceRecordTypes.length > 0
        ? `期望证据类型：${input.step.evidenceRecordTypes.join("、")}`
        : null,
      input.step.notes ? `步骤备注：${input.step.notes}` : null,
    ],
  });
}

export function buildAiLearningPlanStepEvidenceAiHelpHref(input: {
  plan: LearningPlanSnapshot;
  step: LearningPlanStep;
  status: AiLearningPlanStepEvidenceStatus;
  supportGaps: readonly AiPlanEvidenceSupportGap[];
  latestRecord: AiLearningPlanEvidenceRecord | null;
}) {
  const supportGapText =
    input.supportGaps.length > 0
      ? formatAiPlanEvidenceSupportGaps(input.supportGaps)
      : "无明确缺口";
  const latestRecordLine = input.latestRecord
    ? `最近证据记录：${input.latestRecord.title}（${input.latestRecord.date}）`
    : "最近证据记录：尚未找到";

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请帮我为 YurriTime 已激活学习计划的步骤补齐执行证据，并生成可写入自定义记录的草稿。",
      "",
      `计划：${input.plan.title}（${input.plan.id}）`,
      `步骤：${input.step.title}（${input.step.id}）`,
      `目标：${input.step.objective}`,
      `计划日期：${input.step.plannedDate}`,
      `预计投入：${input.step.plannedMinutes} 分钟`,
      `成功信号：${input.step.successSignal}`,
      `期望证据类型：${input.step.evidenceRecordTypes.join("、") || "未指定"}`,
      `当前状态：${AI_LEARNING_PLAN_STEP_EVIDENCE_STATUS_LABELS[input.status]}`,
      `缺少字段：${supportGapText}`,
      latestRecordLine,
      "",
      "请输出：",
      "1. 这一步最小可接受的执行证据草稿。",
      "2. 建议填写的验证方式，例如测试通过、运行日志、人工验收、截图复盘或对照记录。",
      "3. 建议填写的证据产物，例如文件路径、commit、附件、截图说明、记录 ID 或链接。",
      "4. 如果没有真实产物，不要编造；请写出保守占位和下一步补证动作。",
    ].join("\n"),
  });
}

function resolveStepEvidenceStatus(input: {
  records: readonly AiLearningPlanStepEvidenceRecordSummary[];
}) {
  if (input.records.length === 0) {
    return "not-started" as const;
  }
  if (input.records.some(record => record.isComplete)) {
    return "supported" as const;
  }

  const allGaps = input.records.flatMap(record => record.supportGaps);
  if (allGaps.includes("证据产物")) {
    return "missing-artifact" as const;
  }
  return "missing-verification" as const;
}

function getStepEvidenceStatusDescription(input: {
  status: AiLearningPlanStepEvidenceStatus;
  matchedRecordCount: number;
  supportGapText: string;
}) {
  switch (input.status) {
    case "supported":
      return `已找到 ${input.matchedRecordCount} 条执行记录，且至少一条同时包含验证方式和证据产物。`;
    case "missing-artifact":
      return `已找到 ${input.matchedRecordCount} 条执行记录，但仍缺少${input.supportGapText}。`;
    case "missing-verification":
      return `已找到 ${input.matchedRecordCount} 条执行记录，但仍缺少${input.supportGapText}。`;
    case "not-started":
    default:
      return "尚未找到能匹配该计划步骤的执行证据。";
  }
}

function summarizeMatchedRecord(
  record: AiLearningPlanEvidenceRecord
): AiLearningPlanStepEvidenceRecordSummary {
  const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
  const supportGaps = getAiPlanEvidenceSupportGaps(support);
  return {
    record,
    support,
    supportGaps,
    supportBadges: getAiPlanEvidenceSupportBadges(support),
    isComplete: hasCompleteAiPlanEvidenceSupport(support),
  };
}

function buildStepEvidenceItem(input: {
  plan: LearningPlanSnapshot;
  step: LearningPlanStep;
  records: readonly AiLearningPlanEvidenceRecord[];
}): AiLearningPlanStepEvidenceItem {
  const matchedRecordSummaries = input.records
    .filter(record =>
      recordMatchesLearningPlanStep({
        plan: input.plan,
        step: input.step,
        record,
      })
    )
    .sort((left, right) => getEvidenceRecordTime(right) - getEvidenceRecordTime(left))
    .map(summarizeMatchedRecord);
  const latestRecord = matchedRecordSummaries[0]?.record ?? null;
  const supportGaps = Array.from(
    new Set(matchedRecordSummaries.flatMap(record => record.supportGaps))
  );
  const status = resolveStepEvidenceStatus({
    records: matchedRecordSummaries,
  });
  const supportGapText =
    supportGaps.length > 0
      ? formatAiPlanEvidenceSupportGaps(supportGaps)
      : "无明确缺口";
  const latestGapRecord =
    latestRecord?.recordType === "ai-plan-evidence"
      ? toEvidenceGapRecord(latestRecord)
      : null;
  const gapFillHref = latestGapRecord
    ? buildAiPlanEvidenceGapFillHref(latestGapRecord)
    : null;
  const gapAiHelpHref = latestGapRecord
    ? buildAiPlanEvidenceGapAiHelpHref(latestGapRecord)
    : null;

  return {
    step: input.step,
    status,
    statusLabel: AI_LEARNING_PLAN_STEP_EVIDENCE_STATUS_LABELS[status],
    statusDescription: getStepEvidenceStatusDescription({
      status,
      matchedRecordCount: matchedRecordSummaries.length,
      supportGapText,
    }),
    matchedRecordCount: matchedRecordSummaries.length,
    latestRecord,
    records: matchedRecordSummaries,
    supportGaps,
    supportGapText,
    fillHref:
      gapFillHref ??
      buildAiLearningPlanStepEvidenceFillHref({
        plan: input.plan,
        step: input.step,
        status,
        supportGaps,
      }),
    aiHelpHref:
      gapAiHelpHref ??
      buildAiLearningPlanStepEvidenceAiHelpHref({
        plan: input.plan,
        step: input.step,
        status,
        supportGaps,
        latestRecord,
      }),
  };
}

export function buildAiLearningPlanStepEvidenceSummary(
  plan: LearningPlanSnapshot | null | undefined,
  records: readonly AiLearningPlanEvidenceRecord[]
): AiLearningPlanStepEvidenceSummary | null {
  if (!plan) return null;

  const items = plan.steps.map(step =>
    buildStepEvidenceItem({
      plan,
      step,
      records,
    })
  );

  const countByStatus = (status: AiLearningPlanStepEvidenceStatus) =>
    items.filter(item => item.status === status).length;

  return {
    planId: plan.id,
    totalSteps: items.length,
    supportedSteps: countByStatus("supported"),
    missingVerificationSteps: countByStatus("missing-verification"),
    missingArtifactSteps: countByStatus("missing-artifact"),
    notStartedSteps: countByStatus("not-started"),
    gapSteps: items.filter(item => item.status !== "supported").length,
    items,
  };
}

export function filterAiLearningPlanStepEvidenceItems(
  items: readonly AiLearningPlanStepEvidenceItem[],
  filters: {
    status?: AiLearningPlanStepEvidenceStatusFilter | null;
    stepId?: string | null;
    search?: string | null;
  }
) {
  const statusFilter = filters.status ?? "all";
  const normalizedSearch = normalizeEvidenceText(filters.search);
  return items.filter(item => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    if (filters.stepId && item.step.id !== filters.stepId) return false;
    if (!normalizedSearch) return true;

    const searchText = normalizeEvidenceText(
      [
        item.step.id,
        item.step.title,
        item.step.objective,
        item.step.successSignal,
        item.statusLabel,
        item.supportGapText,
        item.latestRecord?.title ?? "",
        item.latestRecord?.recordType ?? "",
      ].join("\n")
    );
    return searchText.includes(normalizedSearch);
  });
}
