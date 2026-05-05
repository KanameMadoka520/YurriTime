import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BackupRestoreImpactPanel,
  type BackupRestoreImpactCounts,
} from "./BackupRestoreImpactPanel";

function counts(
  overrides: Partial<BackupRestoreImpactCounts> = {}
): BackupRestoreImpactCounts {
  return {
    users: 1,
    contests: 0,
    problems: 0,
    customRecords: 0,
    dailyGoals: 0,
    scheduleBlocks: 0,
    pomodoroSessions: 0,
    sleepRecords: 0,
    userSettings: 1,
    userFiles: 0,
    totalStructuredRecords: 2,
    ...overrides,
  };
}

function deltas(
  overrides: Partial<BackupRestoreImpactCounts> = {}
): BackupRestoreImpactCounts {
  return {
    users: 0,
    contests: 0,
    problems: 0,
    customRecords: 0,
    dailyGoals: 0,
    scheduleBlocks: 0,
    pomodoroSessions: 0,
    sleepRecords: 0,
    userSettings: 0,
    userFiles: 0,
    totalStructuredRecords: 0,
    ...overrides,
  };
}

describe("BackupRestoreImpactPanel", () => {
  it("renders positive, negative, and zero deltas with tones", () => {
    const { container } = render(
      React.createElement(BackupRestoreImpactPanel, {
        currentCounts: counts({
          users: 1,
          totalStructuredRecords: 7,
          customRecords: 5,
          userFiles: 3,
          userSettings: 1,
        }),
        backupCounts: counts({
          users: 2,
          totalStructuredRecords: 4,
          customRecords: 5,
          userFiles: 1,
          userSettings: 1,
        }),
        countDeltas: deltas({
          users: 1,
          totalStructuredRecords: -3,
          customRecords: 0,
          userFiles: -2,
          userSettings: 0,
        }),
      })
    );

    expect(screen.getByText("恢复影响预估")).toBeTruthy();
    expect(container.textContent).toContain("用户：1 -> 2 (+1)");
    expect(container.textContent).toContain("结构化记录：7 -> 4 (-3)");
    expect(container.textContent).toContain("自定义记录：5 -> 5 (0)");
    expect(container.textContent).toContain("文件记录：3 -> 1 (-2)");
    expect(container.textContent).toContain(
      "恢复建议：需确认：恢复后 结构化记录 3、文件记录 2 会减少"
    );
    expect(screen.getByText("(+1)").className).toContain("text-emerald-700");
    expect(screen.getByText("(-3)").className).toContain("text-amber-700");
    expect(screen.getAllByText("(0)")[0].className).toContain(
      "text-muted-foreground"
    );
  });

  it("renders algorithm aggregate delta from contests and problems", () => {
    const { container } = render(
      React.createElement(BackupRestoreImpactPanel, {
        currentCounts: counts({
          contests: 2,
          problems: 3,
        }),
        backupCounts: counts({
          contests: 3,
          problems: 7,
        }),
        countDeltas: deltas({
          contests: 1,
          problems: 4,
        }),
      })
    );

    expect(container.textContent).toContain("算法记录：5 -> 10 (+5)");
    expect(container.textContent).toContain(
      "恢复建议：低风险：恢复主要会增加 算法记录 5"
    );
  });

  it("renders category-level losses even when total structured delta nets to zero", () => {
    const { container } = render(
      React.createElement(BackupRestoreImpactPanel, {
        currentCounts: counts({
          problems: 5,
          dailyGoals: 5,
          scheduleBlocks: 4,
          pomodoroSessions: 3,
          sleepRecords: 2,
          totalStructuredRecords: 20,
        }),
        backupCounts: counts({
          problems: 10,
          dailyGoals: 0,
          scheduleBlocks: 2,
          pomodoroSessions: 6,
          sleepRecords: 1,
          totalStructuredRecords: 20,
        }),
        countDeltas: deltas({
          problems: 5,
          dailyGoals: -5,
          scheduleBlocks: -2,
          pomodoroSessions: 3,
          sleepRecords: -1,
          totalStructuredRecords: 0,
        }),
      })
    );

    expect(container.textContent).toContain("结构化记录：20 -> 20 (0)");
    expect(container.textContent).toContain("每日目标：5 -> 0 (-5)");
    expect(container.textContent).toContain("日程：4 -> 2 (-2)");
    expect(container.textContent).toContain("番茄：3 -> 6 (+3)");
    expect(container.textContent).toContain("睡眠：2 -> 1 (-1)");
    expect(container.textContent).toContain(
      "恢复建议：需确认：恢复后 每日目标 5、日程 2、睡眠 1 会减少"
    );
  });

  it("renders low-risk summary when counts are unchanged", () => {
    const { container } = render(
      React.createElement(BackupRestoreImpactPanel, {
        currentCounts: counts(),
        backupCounts: counts(),
        countDeltas: deltas(),
      })
    );

    expect(container.textContent).toContain(
      "恢复建议：低风险：快照数量与当前数据一致"
    );
  });
});
