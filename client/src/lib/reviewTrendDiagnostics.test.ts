import { describe, expect, it } from "vitest";
import {
  buildCrossModuleTrendDiagnosis,
  buildCrossModuleTrendReviewFocus,
} from "./reviewTrendDiagnostics";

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

  it("flags zero schedule execution when planned time was missed", () => {
    const result = buildCrossModuleTrendDiagnosis({
      period: "week",
      current: {
        ...emptyMetric,
        scheduleCompletionRate: 0,
        scheduleDeltaHours: -8,
      },
      previous: {
        ...emptyMetric,
        scheduleCompletionRate: 80,
        scheduleDeltaHours: -1,
      },
    });

    expect(result.level).toBe("warning");
    expect(result.diagnostics.map(item => item.id)).toEqual([
      "schedule-execution",
    ]);
    expect(result.diagnostics[0]?.detail).toContain("本周计划兑现率 0%");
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

  it("formats cross-module diagnostics into an action-focused AI review prompt", () => {
    const diagnosis = buildCrossModuleTrendDiagnosis({
      period: "week",
      current: {
        algorithmProblems: 3,
        algorithmAcRate: 70,
        focusMinutes: 180,
        goalCompletionRate: 40,
        goalGap: 6,
        sleepAvgHours: 6.2,
        customEntries: 1,
        scheduleCompletionRate: 50,
        scheduleDeltaHours: -5,
      },
      previous: {
        algorithmProblems: 4,
        algorithmAcRate: 80,
        focusMinutes: 120,
        goalCompletionRate: 85,
        goalGap: 1,
        sleepAvgHours: 7,
        customEntries: 5,
        scheduleCompletionRate: 80,
        scheduleDeltaHours: -2,
      },
      customMomentumLevel: "falling",
      aiEvidenceQuality: "weak",
      aiEvidenceScore: 40,
    });

    const focus = buildCrossModuleTrendReviewFocus({
      diagnosis,
      periodLabel: "当前周",
    });

    expect(focus).toContain("YurriTime 跨模块趋势诊断摘要");
    expect(focus).toContain("范围：当前周");
    expect(focus).toContain("目标缺口扩大");
    expect(focus).toContain("计划兑现偏低");
    expect(focus).toContain("恢复状态偏低");
    expect(focus).toContain("AI 证据链偏弱");
    expect(focus).toContain("不要臆造不存在的数据");
  });

  it("formats empty diagnostics without crashing the AI review prompt", () => {
    const diagnosis = buildCrossModuleTrendDiagnosis({
      period: "month",
      current: emptyMetric,
      previous: emptyMetric,
    });
    const focus = buildCrossModuleTrendReviewFocus({
      diagnosis,
      periodLabel: "当前月",
    });

    expect(diagnosis.level).toBe("empty");
    expect(focus).toContain("暂无足够趋势信号");
    expect(focus).toContain("当前月");
  });
});
