import { describe, expect, it } from "vitest";
import {
  getAiPlaybookRecommendationPrimarySignalWeightLabel,
  getAiPlaybookRecommendationSecondarySignalWeightLabel,
  getAiPlaybookRecommendationSignalType,
  getAiPlaybookRecommendationSignalTypeLabel,
  getAiPlaybookSecondaryRecommendationSignalScore,
} from "./aiRecommendationSignals";

describe("aiRecommendationSignals", () => {
  it("classifies known and unknown recommendation signals", () => {
    expect(getAiPlaybookRecommendationSignalType("周一规划节奏")).toBe(
      "context"
    );
    expect(getAiPlaybookRecommendationSignalType("默认项目规划")).toBe(
      "fallback"
    );
    expect(getAiPlaybookRecommendationSignalType("未来新增信号")).toBe(
      "context"
    );
  });

  it("formats signal type and weight labels", () => {
    expect(getAiPlaybookRecommendationSignalTypeLabel("context")).toBe(
      "上下文"
    );
    expect(getAiPlaybookRecommendationSignalTypeLabel("fallback")).toBe(
      "默认兜底"
    );
    expect(getAiPlaybookRecommendationPrimarySignalWeightLabel()).toBe(
      "主信号 100%"
    );
    expect(getAiPlaybookRecommendationSecondarySignalWeightLabel("context")).toBe(
      "附加 25%"
    );
    expect(getAiPlaybookRecommendationSecondarySignalWeightLabel("fallback")).toBe(
      "附加固定 1 分"
    );
  });

  it("scores secondary signals from explicit signalType before label fallback", () => {
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "周一规划节奏",
        score: 78,
      })
    ).toBe(20);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "默认项目规划",
        score: 32,
      })
    ).toBe(1);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "默认项目规划",
        score: 32,
        signalType: "context",
      })
    ).toBe(8);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "周一规划节奏",
        score: 78,
        signalType: "fallback",
      })
    ).toBe(1);
  });
});
