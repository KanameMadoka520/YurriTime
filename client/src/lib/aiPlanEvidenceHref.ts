import { buildCustomRecordsHref } from "./recordsRoute";

export type AiPlanEvidenceTemplateStatus =
  | "done"
  | "partial"
  | "blocked"
  | "skipped";

export type AiPlanEvidenceTemplatePlan = {
  title?: string | null;
  date?: string | Date | null;
  createdAt?: string | Date | null;
  recordType?: string | null;
  tags?: readonly string[] | null;
  summary?: string | null;
};

export type AiPlanEvidenceFollowThroughDefaultsInput = {
  status: "no-plan" | "waiting" | "active" | "stale";
  evidenceQuality: "none" | "weak" | "partial" | "strong";
  evidenceScore: number;
  followUpRecords: number;
  alignedFollowUpRecords: number;
  unmatchedFollowUpRecords: number;
};

const AI_PLAN_EVIDENCE_SIGNAL_BLACKLIST = new Set([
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

function normalizePlanSignal(value: string | null | undefined) {
  const normalized = (value ?? "").trim().toLocaleLowerCase();
  if (!normalized || AI_PLAN_EVIDENCE_SIGNAL_BLACKLIST.has(normalized)) {
    return "";
  }
  if (normalized.length > 32) return "";
  return normalized;
}

function normalizePlanSignals(values: readonly string[] | null | undefined) {
  return Array.from(
    new Set((values ?? []).map(normalizePlanSignal).filter(Boolean))
  ).sort((left, right) => left.localeCompare(right));
}

function normalizeEvidenceScore(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatPlanDate(plan: AiPlanEvidenceTemplatePlan) {
  const value = plan.date ?? plan.createdAt;
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function formatPlanTitle(plan: AiPlanEvidenceTemplatePlan) {
  return plan.title?.trim() || plan.recordType?.trim() || "最近 AI 计划";
}

function formatSourcePlan(plan: AiPlanEvidenceTemplatePlan) {
  const title = formatPlanTitle(plan);
  const date = formatPlanDate(plan);
  return `${title}${date ? `（${date}）` : ""}`;
}

function buildPlanSignalList(input: {
  plan: AiPlanEvidenceTemplatePlan;
  planSignals?: readonly string[] | null;
}) {
  const explicitSignals = normalizePlanSignals(input.planSignals);
  return explicitSignals.length > 0
    ? explicitSignals
    : normalizePlanSignals(input.plan.tags);
}

export function getAiPlanEvidencePrefillFromFollowThrough(
  followThrough: AiPlanEvidenceFollowThroughDefaultsInput
): {
  evidenceStatus: AiPlanEvidenceTemplateStatus;
  evidenceScore: number | null;
  nextGap: string;
} {
  const evidenceScore = normalizeEvidenceScore(followThrough.evidenceScore);

  if (followThrough.status === "stale") {
    return {
      evidenceStatus: "blocked",
      evidenceScore,
      nextGap:
        "当前计划后没有后续记录；请说明实际完成、阻塞原因、跳过原因或下一步补证据动作。",
    };
  }

  if (followThrough.evidenceQuality === "strong") {
    return {
      evidenceStatus: "done",
      evidenceScore,
      nextGap:
        "当前证据较强；请补充可复查的完成结果、验收方式和仍需观察的风险。",
    };
  }

  if (followThrough.evidenceQuality === "partial") {
    return {
      evidenceStatus: "partial",
      evidenceScore,
      nextGap: `已有 ${followThrough.alignedFollowUpRecords} 条记录对齐计划，但仍有 ${followThrough.unmatchedFollowUpRecords} 条未匹配；请说明哪些是真执行证据，哪些只是旁路活动。`,
    };
  }

  if (followThrough.evidenceQuality === "weak") {
    return {
      evidenceStatus: "partial",
      evidenceScore,
      nextGap:
        "已有后续记录但暂未匹配计划信号；请补充明确标签、完成结果或阻塞原因。",
    };
  }

  return {
    evidenceStatus: "partial",
    evidenceScore,
    nextGap:
      followThrough.status === "waiting"
        ? "计划刚生成；请在实际推进后补充最小完成证据、阻塞或跳过原因。"
        : "请补充实际完成了什么、对应哪个计划信号，以及下一步还缺什么证据。",
  };
}

export function buildAiPlanEvidenceTemplateHref(input: {
  plan: AiPlanEvidenceTemplatePlan;
  planSignals?: readonly string[] | null;
  evidenceStatus?: AiPlanEvidenceTemplateStatus | null;
  evidenceScore?: number | null;
  evidenceResult?: string | null;
  verificationMethod?: string | null;
  artifactRef?: string | null;
  nextGap?: string | null;
  noteLines?: readonly (string | null | undefined)[] | null;
}) {
  const sourcePlan = formatSourcePlan(input.plan);
  const planSignals = buildPlanSignalList(input);
  const evidenceScore = normalizeEvidenceScore(input.evidenceScore);

  return buildCustomRecordsHref({
    templateId: "starter_ai_plan_evidence",
    templateValues: {
      evidence_title: `执行证据：${formatPlanTitle(input.plan)}`,
      source_plan: sourcePlan,
      evidence_status: input.evidenceStatus ?? undefined,
      evidence_score: evidenceScore,
      plan_signals: planSignals,
      evidence_result: input.evidenceResult,
      verification_method: input.verificationMethod,
      artifact_ref: input.artifactRef,
      next_gap: input.nextGap,
    },
    notes: [
      `来源计划：${sourcePlan}`,
      input.plan.summary ? `计划摘要：${input.plan.summary}` : null,
      planSignals.length > 0 ? `计划信号：${planSignals.join("、")}` : null,
      ...(input.noteLines ?? []),
    ]
      .filter((line): line is string => Boolean(line?.trim()))
      .join("\n"),
  });
}
