import type { AiRunRecord } from "@shared/ai";

export type AiPreviewQueueState = {
  pendingRuns: AiRunRecord[];
  activePreview: AiRunRecord | null;
  activeIndex: number;
  position: number;
  total: number;
  remainingCount: number;
  nextPreview: AiRunRecord | null;
};

export function getAiPreviewQueueState(
  runs: AiRunRecord[],
  activeRunId: string | null
): AiPreviewQueueState {
  const pendingRuns = runs.filter(run => run.status === "preview_ready");

  if (pendingRuns.length === 0) {
    return {
      pendingRuns,
      activePreview: null,
      activeIndex: -1,
      position: 0,
      total: 0,
      remainingCount: 0,
      nextPreview: null,
    };
  }

  const matchedIndex =
    activeRunId != null
      ? pendingRuns.findIndex(run => run.id === activeRunId)
      : -1;
  const activeIndex = matchedIndex >= 0 ? matchedIndex : 0;
  const activePreview = pendingRuns[activeIndex] ?? null;

  if (!activePreview) {
    return {
      pendingRuns,
      activePreview: null,
      activeIndex: -1,
      position: 0,
      total: pendingRuns.length,
      remainingCount: pendingRuns.length,
      nextPreview: pendingRuns[0] ?? null,
    };
  }

  return {
    pendingRuns,
    activePreview,
    activeIndex,
    position: activeIndex + 1,
    total: pendingRuns.length,
    remainingCount: Math.max(pendingRuns.length - activeIndex - 1, 0),
    nextPreview: pendingRuns[activeIndex + 1] ?? null,
  };
}
