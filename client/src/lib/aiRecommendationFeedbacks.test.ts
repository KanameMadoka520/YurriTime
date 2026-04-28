import { describe, expect, it } from "vitest";
import {
  addAiPlaybookRecommendationFeedback,
  getAiPlaybookRecommendationFeedbackLabel,
  getAiPlaybookRecommendationFeedbackPenalty,
  parseAiPlaybookRecommendationFeedbacks,
  serializeAiPlaybookRecommendationFeedbacks,
} from "./aiRecommendationFeedbacks";

const NOW = "2026-04-21T10:00:00.000Z";

describe("aiRecommendationFeedbacks", () => {
  it("parses only valid recommendation feedback entries", () => {
    const raw = JSON.stringify([
      {
        actionId: "quick-ai-review",
        reason: "too_often",
        feedbackAt: NOW,
        count: 2,
      },
      {
        actionId: "missing-action",
        reason: "done",
        feedbackAt: NOW,
        count: 1,
      },
      {
        actionId: "quick-ai-memory",
        reason: "unknown",
        feedbackAt: NOW,
        count: 1,
      },
      {
        actionId: "quick-ai-review",
        reason: "not_relevant",
        feedbackAt: "2026-04-22T10:00:00.000Z",
        count: 1,
      },
    ]);

    expect(
      parseAiPlaybookRecommendationFeedbacks(raw, {
        validIds: ["quick-ai-review", "quick-ai-memory"],
      })
    ).toEqual([
      {
        actionId: "quick-ai-review",
        reason: "too_often",
        feedbackAt: NOW,
        count: 2,
      },
    ]);
  });

  it("adds feedback, increments repeat count, and serializes normalized data", () => {
    const first = addAiPlaybookRecommendationFeedback(
      [],
      "quick-ai-memory",
      "later",
      {
        validIds: ["quick-ai-memory"],
        now: NOW,
      }
    );
    const second = addAiPlaybookRecommendationFeedback(
      first,
      "quick-ai-memory",
      "not_relevant",
      {
        validIds: ["quick-ai-memory"],
        now: "2026-04-22T10:00:00.000Z",
      }
    );

    expect(second).toEqual([
      {
        actionId: "quick-ai-memory",
        reason: "not_relevant",
        feedbackAt: "2026-04-22T10:00:00.000Z",
        count: 2,
      },
    ]);
    expect(
      serializeAiPlaybookRecommendationFeedbacks(second, {
        validIds: ["quick-ai-memory"],
      })
    ).toBe(JSON.stringify(second));
  });

  it("returns labels and repeat-aware penalties", () => {
    expect(getAiPlaybookRecommendationFeedbackLabel("done")).toBe("已完成");
    expect(
      getAiPlaybookRecommendationFeedbackPenalty({
        actionId: "quick-ai-review",
        reason: "too_often",
        feedbackAt: NOW,
        count: 3,
      })
    ).toBe(56);
  });
});
