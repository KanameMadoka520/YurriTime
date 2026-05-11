import { describe, expect, it } from "vitest";
import {
  formatAiRecommendationScoreBreakdownItem,
  formatAiRecommendationScoreBreakdownSource,
  formatAiRecommendationScoreBreakdownSummary,
  formatAiRecommendationSourceBadge,
  formatAiRecommendationSourceSummary,
  hasAiRecommendationScoreBreakdownSource,
  listAiRecommendationSourceEntries,
} from "./aiRecommendationPresentation";

const SCORE_BREAKDOWN = [
  {
    label: "项目记录趋势",
    score: 88,
    signalType: "context" as const,
    weightLabel: "主信号 100%",
    sourceId: "custom-records",
    sourceLabel: "自定义记录",
  },
  {
    label: "周一规划节奏（附加）",
    score: 21,
    signalType: "context" as const,
    weightLabel: "附加 25%",
    sourceId: "date-rhythm",
    sourceLabel: "日期节奏",
    sourceScore: 78,
  },
] as const;

describe("aiRecommendationPresentation", () => {
  it("formats source summaries and badges from score breakdown items", () => {
    expect(listAiRecommendationSourceEntries(SCORE_BREAKDOWN)).toEqual([
      { label: "自定义记录", id: "custom-records" },
      { label: "日期节奏", id: "date-rhythm" },
    ]);
    expect(formatAiRecommendationSourceSummary(SCORE_BREAKDOWN)).toBe(
      "自定义记录；日期节奏"
    );
    expect(
      formatAiRecommendationSourceSummary(SCORE_BREAKDOWN, {
        includeIds: true,
      })
    ).toBe("自定义记录（custom-records）；日期节奏（date-rhythm）");
    expect(formatAiRecommendationSourceBadge(SCORE_BREAKDOWN)).toBe(
      "来源：自定义记录 + 日期节奏"
    );
  });

  it("formats score breakdown items with optional metadata", () => {
    expect(hasAiRecommendationScoreBreakdownSource(SCORE_BREAKDOWN[0])).toBe(
      true
    );
    expect(formatAiRecommendationScoreBreakdownSource(SCORE_BREAKDOWN[0])).toBe(
      "自定义记录"
    );
    expect(
      formatAiRecommendationScoreBreakdownSource(SCORE_BREAKDOWN[0], {
        includeIds: true,
      })
    ).toBe("自定义记录/custom-records");
    expect(
      formatAiRecommendationScoreBreakdownItem(SCORE_BREAKDOWN[0], {
        includeSourceLabel: true,
        includeSourceIds: true,
        includeWeightLabel: true,
      })
    ).toBe("项目记录趋势 +88（自定义记录/custom-records；主信号 100%）");
    expect(
      formatAiRecommendationScoreBreakdownSummary(SCORE_BREAKDOWN, {
        includeSourceLabel: true,
        includeWeightLabel: true,
        includeSourceScore: true,
      })
    ).toBe(
      "项目记录趋势 +88（自定义记录；主信号 100%）；周一规划节奏（附加） +21（日期节奏；附加 25%；原始分 78）"
    );
  });

  it("handles missing source metadata safely", () => {
    const breakdown = [{ label: "默认趋势问答", score: 44 }] as const;

    expect(listAiRecommendationSourceEntries(breakdown)).toEqual([]);
    expect(formatAiRecommendationSourceSummary(breakdown)).toBe("");
    expect(formatAiRecommendationSourceBadge(breakdown)).toBe("");
    expect(hasAiRecommendationScoreBreakdownSource(breakdown[0])).toBe(false);
    expect(formatAiRecommendationScoreBreakdownSource(breakdown[0])).toBe("");
    expect(formatAiRecommendationScoreBreakdownSummary(breakdown)).toBe(
      "默认趋势问答 +44"
    );
  });
});
