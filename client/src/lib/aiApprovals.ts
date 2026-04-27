import type { AiRunRecord } from "@shared/ai";
import { formatFeatureLabel } from "./aiDisplay";

export type AiApprovalState = {
  pendingPreviewRuns: AiRunRecord[];
  recentPendingPreviewRuns: AiRunRecord[];
  featureBreakdown: Array<{
    feature: AiRunRecord["feature"];
    label: string;
    count: number;
  }>;
  summary: {
    pendingPreviewCount: number;
    stalePreviewCount: number;
    newestPendingUpdatedAt: string | null;
  };
};

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function buildAiApprovalState(
  runs: AiRunRecord[],
  options: { now?: Date; staleMs?: number } = {}
): AiApprovalState {
  const now = options.now ?? new Date();
  const staleMs = options.staleMs ?? 12 * 60 * 60 * 1000;

  const pendingPreviewRuns = [...runs]
    .filter(run => run.status === "preview_ready")
    .sort((left, right) => toTime(right.updatedAt) - toTime(left.updatedAt));

  const featureCounts = new Map<
    AiRunRecord["feature"],
    { feature: AiRunRecord["feature"]; label: string; count: number }
  >();
  for (const run of pendingPreviewRuns) {
    const current = featureCounts.get(run.feature) ?? {
      feature: run.feature,
      label: formatFeatureLabel(run.feature),
      count: 0,
    };
    current.count += 1;
    featureCounts.set(run.feature, current);
  }

  const featureBreakdown = Array.from(featureCounts.values()).sort(
    (left, right) =>
      right.count - left.count || left.label.localeCompare(right.label)
  );

  return {
    pendingPreviewRuns,
    recentPendingPreviewRuns: pendingPreviewRuns.slice(0, 6),
    featureBreakdown,
    summary: {
      pendingPreviewCount: pendingPreviewRuns.length,
      stalePreviewCount: pendingPreviewRuns.filter(
        run => toTime(now) - toTime(run.updatedAt) >= staleMs
      ).length,
      newestPendingUpdatedAt: pendingPreviewRuns[0]?.updatedAt ?? null,
    },
  };
}
