import { describe, expect, it } from "vitest";
import {
  AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY,
  dismissAiRunLogPresetRecommendation,
  filterAiRunLogPresetRecommendations,
  parseAiRunLogPresetRecommendationDismissals,
  serializeAiRunLogPresetRecommendationDismissals,
  toAiRunLogPresetRecommendationDismissalKeySet,
} from "./aiRunLogPresetRecommendationDismissals";

describe("aiRunLogPresetRecommendationDismissals", () => {
  it("parses and serializes active dismissals", () => {
    const serialized = serializeAiRunLogPresetRecommendationDismissals([
      {
        recommendationKey: "issue-cluster:preset-1",
        dismissedUntil: "2026-05-10T00:00:00.000Z",
        dismissedAt: "2026-05-09T00:00:00.000Z",
      },
    ], {
      now: "2026-05-09T12:00:00.000Z",
    });

    expect(
      parseAiRunLogPresetRecommendationDismissals(serialized, {
        now: "2026-05-09T12:00:00.000Z",
      })
    ).toEqual([
      {
        recommendationKey: "issue-cluster:preset-1",
        dismissedUntil: "2026-05-10T00:00:00.000Z",
        dismissedAt: "2026-05-09T00:00:00.000Z",
      },
    ]);
  });

  it("dismisses recommendations and exposes a key set", () => {
    const dismissals = dismissAiRunLogPresetRecommendation(
      [],
      "provider-health:preset-1",
      { now: "2026-05-09T00:00:00.000Z" }
    );
    const keys = toAiRunLogPresetRecommendationDismissalKeySet(dismissals, {
      now: "2026-05-09T12:00:00.000Z",
    });

    expect(keys.has("provider-health:preset-1")).toBe(true);
  });

  it("filters dismissed recommendations out", () => {
    const dismissals = [
      {
        recommendationKey: "issue-cluster:preset-1",
        dismissedUntil: "2026-05-10T00:00:00.000Z",
      },
    ];
    const visible = filterAiRunLogPresetRecommendations(
      [
        {
          recommendationKey: "issue-cluster:preset-1",
          preset: {
            id: "preset-1",
            label: "问题簇 · 超时",
            pinned: true,
            usageCount: 0,
            lastOpenedAt: null,
            searchText: "timeout",
            feature: "planning",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "has-error",
            createdAt: "2026-05-09T00:00:00.000Z",
            updatedAt: "2026-05-09T00:00:00.000Z",
          },
          reason: "匹配",
          source: "issue-cluster",
        },
      ],
      dismissals,
      { now: "2026-05-09T12:00:00.000Z" }
    );

    expect(visible).toEqual([]);
    expect(AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY).toContain(
      "ai-run-log-preset-recommendation-dismissals"
    );
  });
});
