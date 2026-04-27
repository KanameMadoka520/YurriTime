import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { buildAiApprovalState } from "./aiApprovals";

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-04-12T09:00:00.000Z",
    updatedAt: "2026-04-12T09:00:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "",
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
    ...overrides,
  };
}

describe("buildAiApprovalState", () => {
  it("collects and sorts pending preview runs", () => {
    const state = buildAiApprovalState([
      createRun({
        id: "planning_new",
        feature: "planning",
        status: "preview_ready",
        updatedAt: "2026-04-12T11:00:00.000Z",
      }),
      createRun({
        id: "review_old",
        feature: "review",
        status: "preview_ready",
        updatedAt: "2026-04-12T08:00:00.000Z",
      }),
      createRun({
        id: "completed",
        status: "completed",
      }),
    ]);

    expect(state.pendingPreviewRuns.map(run => run.id)).toEqual([
      "planning_new",
      "review_old",
    ]);
    expect(state.summary.pendingPreviewCount).toBe(2);
    expect(state.featureBreakdown.map(item => item.feature).sort()).toEqual([
      "planning",
      "review",
    ]);
  });

  it("marks older pending previews as stale", () => {
    const state = buildAiApprovalState(
      [
        createRun({
          id: "stale",
          feature: "workflow",
          status: "preview_ready",
          updatedAt: "2026-04-11T00:00:00.000Z",
        }),
      ],
      {
        now: new Date("2026-04-12T13:00:00.000Z"),
        staleMs: 6 * 60 * 60 * 1000,
      }
    );

    expect(state.summary.stalePreviewCount).toBe(1);
    expect(state.summary.newestPendingUpdatedAt).toBe(
      "2026-04-11T00:00:00.000Z"
    );
  });
});
