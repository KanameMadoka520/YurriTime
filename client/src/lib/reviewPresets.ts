import type { ReviewPeriod } from "./review";

export const REVIEW_TRENDS_PRESETS_KEY = "review_trend_presets_v1";
const MAX_REVIEW_PRESETS = 12;

export type ReviewPreset = {
  id: string;
  label: string;
  period: ReviewPeriod;
  recordType: string;
  fieldTrend: string;
  createdAt: string;
  updatedAt: string;
};

type ReviewPresetLabelInput = {
  period: ReviewPeriod;
  recordType: string;
  fieldTrendLabel?: string | null;
};

type ReviewPresetState = {
  period: ReviewPeriod;
  recordType: string;
  fieldTrend: string;
};

export function parseReviewPresets(raw: string | null | undefined) {
  if (!raw) return [] as ReviewPreset[];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [] as ReviewPreset[];

    return parsed
      .map(item => {
        if (!item || typeof item !== "object") return null;
        const id =
          typeof item.id === "string" && item.id.trim()
            ? item.id.trim()
            : null;
        const label =
          typeof item.label === "string" && item.label.trim()
            ? item.label.trim()
            : null;
        const period = item.period === "month" ? "month" : "week";
        const recordType =
          typeof item.recordType === "string" && item.recordType.trim()
            ? item.recordType.trim()
            : "all";
        const fieldTrend =
          typeof item.fieldTrend === "string" ? item.fieldTrend.trim() : "";
        const createdAt =
          typeof item.createdAt === "string" && item.createdAt.trim()
            ? item.createdAt.trim()
            : new Date(0).toISOString();
        const updatedAt =
          typeof item.updatedAt === "string" && item.updatedAt.trim()
            ? item.updatedAt.trim()
            : createdAt;

        if (!id || !label) return null;

        return {
          id,
          label,
          period,
          recordType,
          fieldTrend,
          createdAt,
          updatedAt,
        } satisfies ReviewPreset;
      })
      .filter((item): item is ReviewPreset => Boolean(item))
      .slice(0, MAX_REVIEW_PRESETS);
  } catch {
    return [] as ReviewPreset[];
  }
}

export function serializeReviewPresets(presets: readonly ReviewPreset[]) {
  return JSON.stringify(
    presets.slice(0, MAX_REVIEW_PRESETS).map(preset => ({
      id: preset.id,
      label: preset.label,
      period: preset.period,
      recordType: preset.recordType,
      fieldTrend: preset.fieldTrend,
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
    }))
  );
}

export function buildReviewPresetLabel(input: ReviewPresetLabelInput) {
  const parts = [input.period === "month" ? "月复盘" : "周复盘"];
  parts.push(input.recordType === "all" ? "全部记录" : input.recordType);

  if (input.fieldTrendLabel?.trim()) {
    parts.push(input.fieldTrendLabel.trim());
  }

  return parts.join(" · ");
}

export function createReviewPreset(input: {
  label: string;
  period: ReviewPeriod;
  recordType: string;
  fieldTrend: string;
  now?: string;
}) {
  const now = input.now ?? new Date().toISOString();

  return {
    id: `review-preset-${now}-${Math.random().toString(36).slice(2, 8)}`,
    label: input.label.trim(),
    period: input.period,
    recordType: input.recordType.trim() || "all",
    fieldTrend: input.fieldTrend.trim(),
    createdAt: now,
    updatedAt: now,
  } satisfies ReviewPreset;
}

export function upsertReviewPreset(
  presets: readonly ReviewPreset[],
  preset: ReviewPreset
) {
  const next = [
    preset,
    ...presets.filter(existing => existing.id !== preset.id),
  ].slice(0, MAX_REVIEW_PRESETS);

  return next;
}

export function findMatchingReviewPreset(
  presets: readonly ReviewPreset[],
  state: ReviewPresetState
) {
  return (
    presets.find(preset => isReviewPresetActive(preset, state)) ?? null
  );
}

export function isReviewPresetActive(
  preset: ReviewPreset,
  state: ReviewPresetState
) {
  return (
    preset.period === state.period &&
    preset.recordType === state.recordType &&
    preset.fieldTrend === state.fieldTrend
  );
}
