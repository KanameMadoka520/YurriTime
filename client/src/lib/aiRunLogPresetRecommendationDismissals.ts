import type { AiRunLogPresetRecommendation } from "./aiRunLogPresets";

export const AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY =
  "ai-run-log-preset-recommendation-dismissals-v1";

export type AiRunLogPresetRecommendationDismissal = {
  recommendationKey: string;
  dismissedUntil: string;
  dismissedAt?: string;
};

const DAY_SNOOZE_MS = 24 * 60 * 60 * 1000;
const MAX_DISMISSALS = 24;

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

function normalizeDismissals(
  dismissals: unknown,
  options: { now?: Date | string | null } = {}
) {
  if (!Array.isArray(dismissals)) return [] as AiRunLogPresetRecommendationDismissal[];

  const nowTime = toDate(options.now).getTime();
  const normalized: AiRunLogPresetRecommendationDismissal[] = [];
  const seen = new Set<string>();

  for (const item of dismissals) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const recommendationKey =
      typeof candidate.recommendationKey === "string"
        ? candidate.recommendationKey.trim()
        : "";
    const dismissedUntil =
      typeof candidate.dismissedUntil === "string"
        ? candidate.dismissedUntil.trim()
        : "";
    const dismissedAt =
      typeof candidate.dismissedAt === "string"
        ? candidate.dismissedAt.trim()
        : undefined;

    if (!recommendationKey || seen.has(recommendationKey)) continue;
    const dismissedUntilTime = toTime(dismissedUntil);
    if (!dismissedUntilTime || dismissedUntilTime <= nowTime) continue;

    seen.add(recommendationKey);
    normalized.push({
      recommendationKey,
      dismissedUntil: new Date(dismissedUntilTime).toISOString(),
      ...(dismissedAt && toTime(dismissedAt)
        ? { dismissedAt: new Date(toTime(dismissedAt)).toISOString() }
        : {}),
    });

    if (normalized.length >= MAX_DISMISSALS) break;
  }

  return normalized;
}

export function parseAiRunLogPresetRecommendationDismissals(
  raw: string | null | undefined,
  options: { now?: Date | string | null } = {}
) {
  if (!raw) return [];

  try {
    return normalizeDismissals(JSON.parse(raw), options);
  } catch {
    return [];
  }
}

export function serializeAiRunLogPresetRecommendationDismissals(
  dismissals: readonly AiRunLogPresetRecommendationDismissal[],
  options: { now?: Date | string | null } = {}
) {
  return JSON.stringify(normalizeDismissals([...dismissals], options));
}

export function dismissAiRunLogPresetRecommendation(
  current: readonly AiRunLogPresetRecommendationDismissal[],
  recommendationKey: string,
  options: { now?: Date | string | null; dismissedUntil?: Date | string | null } = {}
) {
  const normalizedKey = recommendationKey.trim();
  if (!normalizedKey) return normalizeDismissals([...current], options);

  const dismissedAt = toDate(options.now).toISOString();
  const dismissedUntil =
    options.dismissedUntil != null
      ? toDate(options.dismissedUntil).toISOString()
      : new Date(toDate(options.now).getTime() + DAY_SNOOZE_MS).toISOString();

  const remaining = normalizeDismissals([...current], options).filter(
    dismissal => dismissal.recommendationKey !== normalizedKey
  );

  return normalizeDismissals(
    [
      {
        recommendationKey: normalizedKey,
        dismissedUntil,
        dismissedAt,
      },
      ...remaining,
    ],
    options
  );
}

export function toAiRunLogPresetRecommendationDismissalKeySet(
  dismissals: readonly AiRunLogPresetRecommendationDismissal[],
  options: { now?: Date | string | null } = {}
) {
  return new Set(
    normalizeDismissals([...dismissals], options).map(
      dismissal => dismissal.recommendationKey
    )
  );
}

export function filterAiRunLogPresetRecommendations(
  recommendations: readonly AiRunLogPresetRecommendation[],
  dismissals: readonly AiRunLogPresetRecommendationDismissal[],
  options: { now?: Date | string | null } = {}
) {
  const dismissedKeys = toAiRunLogPresetRecommendationDismissalKeySet(
    dismissals,
    options
  );

  return recommendations.filter(
    recommendation => !dismissedKeys.has(recommendation.recommendationKey)
  );
}
