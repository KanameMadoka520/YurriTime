import { describe, expect, it } from "vitest";
import { buildDashboardReviewSignals } from "./dashboardReviewSignals";

const now = new Date("2026-04-20T10:30:00.000Z");

describe("buildDashboardReviewSignals", () => {
  it("prioritizes low sleep, goal gap, and slow focus startup", () => {
    const result = buildDashboardReviewSignals({
      now,
      problems: [{ date: "2026-04-20" }],
      contests: [{ date: "2026-04-20" }],
      pomodoroSessions: [{ date: "2026-04-20", completed: true }],
      sleepRecords: [
        { date: "2026-04-20", bedTime: "01:00", wakeTime: "07:30" },
      ],
      dailyGoals: [
        { date: "2026-04-20", targetProblems: 3, completedProblems: 1 },
      ],
    });

    expect(result.severity).toBe("critical");
    expect(result.headline).toBe("本周建议复盘");
    expect(result.summary).toBe("睡眠偏低 / 今日目标有缺口 / 专注启动偏慢");
    expect(result.signals.map(signal => signal.id)).toEqual([
      "sleep-low",
      "goal-gap",
      "focus-low",
    ]);
    expect(result.metrics).toMatchObject({
      weekProblems: 1,
      todayCompletedProblems: 1,
      todayTargetProblems: 3,
      todayPomodoros: 1,
      weekContests: 1,
    });
    expect(result.metrics.avgSleepHours).toBe(6.5);
  });

  it("detects a drop from the previous week when today's basics are met", () => {
    const result = buildDashboardReviewSignals({
      now,
      problems: [
        { date: "2026-04-13" },
        { date: "2026-04-14" },
        { date: "2026-04-15" },
        { date: "2026-04-20" },
      ],
      contests: [{ date: "2026-04-20" }],
      pomodoroSessions: [{ date: "2026-04-20", completed: true }],
      sleepRecords: [
        { date: "2026-04-20", bedTime: "23:00", wakeTime: "06:30" },
      ],
      dailyGoals: [
        { date: "2026-04-20", targetProblems: 1, completedProblems: 1 },
      ],
      dailyPomodoroTarget: 2,
    });

    expect(result.severity).toBe("watch");
    expect(result.signals.map(signal => signal.id)).toEqual(["algorithm-down"]);
    expect(result.metrics.weekProblems).toBe(1);
    expect(result.metrics.previousWeekProblems).toBe(3);
  });

  it("returns a stable state when weekly signals meet the target", () => {
    const result = buildDashboardReviewSignals({
      now,
      problems: [
        { date: "2026-04-13" },
        { date: "2026-04-20" },
        { date: "2026-04-21" },
      ],
      contests: [],
      pomodoroSessions: Array.from({ length: 8 }, () => ({
        date: "2026-04-20",
        completed: true,
      })),
      sleepRecords: [
        { date: "2026-04-19", bedTime: "23:00", wakeTime: "06:30" },
        { date: "2026-04-20", bedTime: "23:30", wakeTime: "07:00" },
      ],
      dailyGoals: [
        { date: "2026-04-20", targetProblems: 2, completedProblems: 2 },
      ],
    });

    expect(result).toMatchObject({
      headline: "本周节奏稳定",
      summary: "算法、专注和睡眠没有明显预警，可以继续保持当前节奏。",
      severity: "good",
      signals: [],
    });
    expect(result.metrics.weekContests).toBe(0);
  });

  it("treats missing sleep records as unknown instead of zero stable hours", () => {
    const result = buildDashboardReviewSignals({
      now,
      problems: [{ date: "2026-04-20" }],
      contests: [{ date: "2026-04-20" }],
      pomodoroSessions: Array.from({ length: 8 }, () => ({
        date: "2026-04-20",
        completed: true,
      })),
      sleepRecords: [],
      dailyGoals: [
        { date: "2026-04-20", targetProblems: 1, completedProblems: 1 },
      ],
    });

    expect(result.severity).toBe("watch");
    expect(result.signals.map(signal => signal.id)).toEqual(["sleep-missing"]);
    expect(result.metrics.avgSleepHours).toBeNull();
  });
});
