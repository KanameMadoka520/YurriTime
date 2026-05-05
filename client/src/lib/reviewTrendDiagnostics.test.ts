import { describe, expect, it } from "vitest";
import { buildCrossModuleTrendDiagnosis } from "./reviewTrendDiagnostics";

const emptyMetric = {
  algorithmProblems: 0,
  algorithmAcRate: 0,
  focusMinutes: 0,
  goalCompletionRate: 0,
  goalGap: 0,
  sleepAvgHours: 0,
  customEntries: 0,
  scheduleCompletionRate: 0,
  scheduleDeltaHours: 0,
};

describe("buildCrossModuleTrendDiagnosis", () => {
  it("returns an empty diagnosis when there is no comparable data", () => {
    const result = buildCrossModuleTrendDiagnosis({
      period: "week",
      current: emptyMetric,
      previous: emptyMetric,
    });

    expect(result).toMatchObject({
      level: "empty",
      title: "暂无足够趋势信号",
      diagnostics: [],
    });
  });

  it("prioritizes goal, schedule, and AI evidence warnings", () => {
    const result = buildCrossModuleTrendDiagnosis({
      period: "week",
      current: {
        algorithmProblems: 3,
        algorithmAcRate: 70,
        focusMinutes: 180,
        goalCompletionRate: 40,
        goalGap: 6,
        sleepAvgHours: 7,
        customEntries: 4,
        scheduleCompletionRate: 50,
        scheduleDeltaHours: -5,
      },
      previous: {
        algorithmProblems: 4,
        algorithmAcRate: 80,
        focusMinutes: 120,
        goalCompletionRate: 85,
        goalGap: 1,
        sleepAvgHours: 7.2,
        customEntries: 5,
        scheduleCompletionRate: 80,
        scheduleDeltaHours: -1,
      },
      aiEvidenceQuality: "weak",
      aiEvidenceScore: 40,
    });

    expect(result.level).toBe("warning");
    expect(result.title).toBe("跨模块趋势需要处理");
    expect(result.diagnostics.map(item => item.id)).toEqual([
      "goal-gap",
      "schedule-execution",
      "ai-evidence",
      "focus-conversion",
    ]);
    expect(result.summary).toContain("目标缺口扩大");
    expect(result.summary).toContain("计划兑现偏低");
    expect(result.summary).toContain("AI 证据链偏弱");
  });

  it("flags sleep risk and falling custom record momentum", () => {
    const result = buildCrossModuleTrendDiagnosis({
      period: "month",
      current: {
        ...emptyMetric,
        sleepAvgHours: 6.2,
        customEntries: 2,
      },
      previous: {
        ...emptyMetric,
        sleepAvgHours: 7,
        customEntries: 8,
      },
      customMomentumLevel: "falling",
    });

    expect(result.level).toBe("warning");
    expect(result.diagnostics.map(item => item.id)).toEqual([
      "sleep-risk",
      "custom-record-health",
    ]);
    expect(result.diagnostics[0]?.level).toBe("critical");
    expect(result.diagnostics[0]?.detail).toContain("本月平均睡眠 6.2h");
  });

  it("surfaces positive trend signals when there are no warnings", () => {
    const result = buildCrossModuleTrendDiagnosis({
      period: "week",
      current: {
        ...emptyMetric,
        algorithmProblems: 8,
        focusMinutes: 240,
        goalCompletionRate: 90,
        sleepAvgHours: 7.5,
        scheduleCompletionRate: 90,
      },
      previous: {
        ...emptyMetric,
        algorithmProblems: 5,
        focusMinutes: 180,
        goalCompletionRate: 70,
        sleepAvgHours: 7,
        scheduleCompletionRate: 80,
      },
      aiEvidenceQuality: "strong",
      aiEvidenceScore: 90,
    });

    expect(result.level).toBe("balanced");
    expect(result.diagnostics.map(item => item.id)).toEqual([
      "algorithm-up",
      "focus-up",
      "goal-up",
    ]);
  });
});
