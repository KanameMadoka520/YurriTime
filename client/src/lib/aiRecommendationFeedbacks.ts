export const AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY =
  "ai-playbook-recommendation-feedback-v1";

export type AiPlaybookRecommendationFeedbackReason =
  | "not_relevant"
  | "later"
  | "done"
  | "too_often";

export type AiPlaybookRecommendationFeedback = {
  actionId: string;
  reason: AiPlaybookRecommendationFeedbackReason;
  feedbackAt: string;
  count: number;
};

export const AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_REASONS: Array<{
  id: AiPlaybookRecommendationFeedbackReason;
  label: string;
}> = [
  { id: "not_relevant", label: "不相关" },
  { id: "later", label: "暂不需要" },
  { id: "done", label: "已完成" },
  { id: "too_often", label: "太频繁" },
];

const MAX_RECOMMENDATION_FEEDBACKS = 48;
const MAX_RECOMMENDATION_FEEDBACK_COUNT = 99;
const FEEDBACK_PENALTIES = {
  not_relevant: 48,
  later: 20,
  done: 56,
  too_often: 40,
} satisfies Record<AiPlaybookRecommendationFeedbackReason, number>;

const VALID_FEEDBACK_REASONS = new Set<AiPlaybookRecommendationFeedbackReason>(
  AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_REASONS.map(reason => reason.id)
);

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

function isFeedbackReason(
  value: unknown
): value is AiPlaybookRecommendationFeedbackReason {
  return typeof value === "string" && VALID_FEEDBACK_REASONS.has(value as AiPlaybookRecommendationFeedbackReason);
}

function normalizeFeedbackCount(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(
    MAX_RECOMMENDATION_FEEDBACK_COUNT,
    Math.max(1, Math.floor(value))
  );
}

function normalizeRecommendationFeedbacks(
  feedbacks: unknown,
  options: {
    validIds?: readonly string[];
  } = {}
): AiPlaybookRecommendationFeedback[] {
  if (!Array.isArray(feedbacks)) return [];

  const validSet = options.validIds ? new Set(options.validIds) : null;
  const normalized: AiPlaybookRecommendationFeedback[] = [];
  const seen = new Set<string>();

  for (const item of feedbacks) {
    if (!item || typeof item !== "object") continue;

    const candidate = item as Record<string, unknown>;
    const actionId =
      typeof candidate.actionId === "string" ? candidate.actionId.trim() : "";
    const feedbackAt = toIsoString(candidate.feedbackAt);
    const reason = candidate.reason;

    if (!actionId || seen.has(actionId)) continue;
    if (validSet && !validSet.has(actionId)) continue;
    if (!feedbackAt || !isFeedbackReason(reason)) continue;

    seen.add(actionId);
    normalized.push({
      actionId,
      reason,
      feedbackAt,
      count: normalizeFeedbackCount(candidate.count),
    });

    if (normalized.length >= MAX_RECOMMENDATION_FEEDBACKS) break;
  }

  return normalized;
}

export function parseAiPlaybookRecommendationFeedbacks(
  raw: string | null | undefined,
  options: {
    validIds?: readonly string[];
  } = {}
) {
  if (!raw) return [];

  try {
    return normalizeRecommendationFeedbacks(JSON.parse(raw), options);
  } catch {
    return [];
  }
}

export function serializeAiPlaybookRecommendationFeedbacks(
  feedbacks: readonly AiPlaybookRecommendationFeedback[],
  options: {
    validIds?: readonly string[];
  } = {}
) {
  return JSON.stringify(normalizeRecommendationFeedbacks([...feedbacks], options));
}

export function addAiPlaybookRecommendationFeedback(
  current: readonly AiPlaybookRecommendationFeedback[],
  actionId: string,
  reason: AiPlaybookRecommendationFeedbackReason,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedActionId = actionId.trim();
  const validIds = options.validIds;
  if (!normalizedActionId || (validIds && !validIds.includes(normalizedActionId))) {
    return normalizeRecommendationFeedbacks([...current], options);
  }

  const existing = normalizeRecommendationFeedbacks([...current], options).find(
    feedback => feedback.actionId === normalizedActionId
  );
  const feedbackAt = toDate(options.now).toISOString();

  return normalizeRecommendationFeedbacks(
    [
      {
        actionId: normalizedActionId,
        reason,
        feedbackAt,
        count: Math.min(
          MAX_RECOMMENDATION_FEEDBACK_COUNT,
          (existing?.count ?? 0) + 1
        ),
      },
      ...current.filter(feedback => feedback.actionId !== normalizedActionId),
    ],
    options
  );
}

export function clearAiPlaybookRecommendationFeedbacks(
  current: readonly AiPlaybookRecommendationFeedback[],
  options: {
    validIds?: readonly string[];
  } = {}
) {
  return normalizeRecommendationFeedbacks([...current], options).filter(
    () => false
  );
}

export function getAiPlaybookRecommendationFeedbackLabel(
  reason: AiPlaybookRecommendationFeedbackReason
) {
  return (
    AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_REASONS.find(item => item.id === reason)
      ?.label ?? "已反馈"
  );
}

export function getAiPlaybookRecommendationFeedbackPenalty(
  feedback: AiPlaybookRecommendationFeedback | null | undefined
) {
  if (!feedback) return 0;
  const repeatPenalty = Math.min(24, Math.max(0, feedback.count - 1) * 8);
  return FEEDBACK_PENALTIES[feedback.reason] + repeatPenalty;
}
