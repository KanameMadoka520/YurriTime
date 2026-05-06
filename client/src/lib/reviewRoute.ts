import type { ReviewPeriod } from "./review";

export type ReviewRouteState = {
  period: ReviewPeriod;
  recordType: string;
  fieldTrend: string;
  preset: string;
};

export function parseReviewRoute(search: string): ReviewRouteState {
  const params = new URLSearchParams(search);
  const period = params.get("period") === "month" ? "month" : "week";
  const recordType = params.get("recordType") ?? params.get("type") ?? "all";
  const fieldTrend =
    params.get("fieldTrend") ?? params.get("templateField") ?? "";
  const preset = params.get("preset") ?? "";

  return {
    period,
    recordType: recordType.trim() || "all",
    fieldTrend: fieldTrend.trim(),
    preset: preset.trim(),
  };
}

export function buildReviewHref(input: Partial<ReviewRouteState> = {}) {
  const period = input.period === "month" ? "month" : "week";
  const recordType = input.recordType?.trim() || "all";
  const fieldTrend = input.fieldTrend?.trim() || "";
  const preset = input.preset?.trim() || "";
  const params = new URLSearchParams({ period });

  if (recordType !== "all") {
    params.set("recordType", recordType);
  }
  if (fieldTrend) {
    params.set("fieldTrend", fieldTrend);
  }
  if (preset) {
    params.set("preset", preset);
  }

  return `/review?${params.toString()}`;
}
