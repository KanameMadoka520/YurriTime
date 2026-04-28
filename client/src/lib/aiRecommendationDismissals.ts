import type { AiPlaybookRecommendation } from "./aiActionRegistry";

export const AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY =
  "ai-playbook-recommendation-dismissals-v1";

export type AiPlaybookRecommendationDismissal = {
  actionId: string;
  dismissedUntil: string;
  dismissedAt?: string;
};

export type AiPlaybookRecommendationSnoozePreset = "day" | "week" | "forever";

export const AI_PLAYBOOK_RECOMMENDATION_SNOOZE_PRESETS: Array<{
  id: AiPlaybookRecommendationSnoozePreset;
  label: string;
}> = [
  { id: "day", label: "稍后 1 天" },
  { id: "week", label: "隐藏 7 天" },
  { id: "forever", label: "不再推荐" },
];

const MAX_RECOMMENDATION_DISMISSALS = 24;
const DAY_SNOOZE_MS = 24 * 60 * 60 * 1000;
const WEEK_SNOOZE_MS = 7 * DAY_SNOOZE_MS;
const FOREVER_DISMISSED_UNTIL = "9999-12-31T23:59:59.999Z";

function toTime(value: unknown) {
  if (typeof value !== "string" && !(value instanceof Date)) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function toDate(value: Date | string | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function normalizeRecommendationDismissals(
  dismissals: unknown,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
): AiPlaybookRecommendationDismissal[] {
  if (!Array.isArray(dismissals)) return [];

  const validSet = options.validIds ? new Set(options.validIds) : null;
  const nowTime = toDate(options.now).getTime();
  const normalized: AiPlaybookRecommendationDismissal[] = [];
  const seen = new Set<string>();

  for (const item of dismissals) {
    if (!item || typeof item !== "object") continue;

    const candidate = item as Record<string, unknown>;
    const actionId =
      typeof candidate.actionId === "string" ? candidate.actionId.trim() : "";
    const dismissedUntil =
      typeof candidate.dismissedUntil === "string"
        ? candidate.dismissedUntil.trim()
        : "";
    const dismissedUntilTime = toTime(dismissedUntil);
    const dismissedAt =
      typeof candidate.dismissedAt === "string"
        ? candidate.dismissedAt.trim()
        : undefined;

    if (!actionId || seen.has(actionId)) continue;
    if (validSet && !validSet.has(actionId)) continue;
    if (!dismissedUntilTime || dismissedUntilTime <= nowTime) continue;

    seen.add(actionId);
    normalized.push({
      actionId,
      dismissedUntil: new Date(dismissedUntilTime).toISOString(),
      ...(dismissedAt && toTime(dismissedAt)
        ? { dismissedAt: new Date(toTime(dismissedAt)).toISOString() }
        : {}),
    });

    if (normalized.length >= MAX_RECOMMENDATION_DISMISSALS) break;
  }

  return normalized;
}

export function parseAiPlaybookRecommendationDismissals(
  raw: string | null | undefined,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  if (!raw) return [];

  try {
    return normalizeRecommendationDismissals(JSON.parse(raw), options);
  } catch {
    return [];
  }
}

export function serializeAiPlaybookRecommendationDismissals(
  dismissals: readonly AiPlaybookRecommendationDismissal[],
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  return JSON.stringify(
    normalizeRecommendationDismissals([...dismissals], options)
  );
}

export function getAiPlaybookRecommendationSnoozeUntil(
  now: Date | string | null | undefined = new Date(),
  preset: AiPlaybookRecommendationSnoozePreset = "day"
) {
  if (preset === "forever") return FOREVER_DISMISSED_UNTIL;

  const duration = preset === "week" ? WEEK_SNOOZE_MS : DAY_SNOOZE_MS;
  return new Date(toDate(now).getTime() + duration).toISOString();
}

export function snoozeAiPlaybookRecommendation(
  current: readonly AiPlaybookRecommendationDismissal[],
  actionId: string,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
    dismissedUntil?: Date | string | null;
    preset?: AiPlaybookRecommendationSnoozePreset;
  } = {}
) {
  const normalizedActionId = actionId.trim();
  const validIds = options.validIds;
  if (!normalizedActionId || (validIds && !validIds.includes(normalizedActionId))) {
    return normalizeRecommendationDismissals([...current], options);
  }

  const dismissedUntil =
    options.dismissedUntil != null
      ? toDate(options.dismissedUntil).toISOString()
      : getAiPlaybookRecommendationSnoozeUntil(
          options.now,
          options.preset ?? "day"
        );
  const dismissedAt = toDate(options.now).toISOString();
  const remaining = normalizeRecommendationDismissals([...current], options).filter(
    dismissal => dismissal.actionId !== normalizedActionId
  );

  return normalizeRecommendationDismissals(
    [
      {
        actionId: normalizedActionId,
        dismissedUntil,
        dismissedAt,
      },
      ...remaining,
    ],
    options
  );
}

export function pruneAiPlaybookRecommendationDismissals(
  dismissals: readonly AiPlaybookRecommendationDismissal[],
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  return normalizeRecommendationDismissals([...dismissals], options);
}

export function getNextAiPlaybookRecommendationDismissalExpiry(
  dismissals: readonly AiPlaybookRecommendationDismissal[],
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const expiryTimes = normalizeRecommendationDismissals(
    [...dismissals],
    options
  )
    .map(dismissal => toTime(dismissal.dismissedUntil))
    .filter(time => time > 0);

  if (expiryTimes.length === 0) return null;
  return Math.min(...expiryTimes);
}

export function filterAiPlaybookRecommendationsByDismissals(
  recommendations: readonly AiPlaybookRecommendation[],
  dismissals: readonly AiPlaybookRecommendationDismissal[],
  options: { now?: Date | string | null } = {}
) {
  const activeDismissals = new Set(
    normalizeRecommendationDismissals([...dismissals], options).map(
      dismissal => dismissal.actionId
    )
  );

  return recommendations.filter(
    recommendation => !activeDismissals.has(recommendation.action.id)
  );
}
