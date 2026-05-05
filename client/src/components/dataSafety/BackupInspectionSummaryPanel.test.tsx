import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BackupInspectionSummaryPanel,
  type BackupInspectionSummaryAttachments,
  type BackupInspectionSummaryCounts,
} from "./BackupInspectionSummaryPanel";

function counts(
  overrides: Partial<BackupInspectionSummaryCounts> = {}
): BackupInspectionSummaryCounts {
  return {
    users: 2,
    contests: 3,
    problems: 12,
    customRecords: 4,
    dailyGoals: 5,
    scheduleBlocks: 6,
    pomodoroSessions: 7,
    sleepRecords: 8,
    userSettings: 2,
    userFiles: 9,
    totalStructuredRecords: 56,
    ...overrides,
  };
}

function attachments(
  overrides: Partial<BackupInspectionSummaryAttachments> = {}
): BackupInspectionSummaryAttachments {
  return {
    mode: "embedded",
    totalFiles: 3,
    totalBytes: 1536,
    embeddedFiles: 2,
    missingFiles: 0,
    ...overrides,
  };
}

describe("BackupInspectionSummaryPanel", () => {
  it("renders archive metadata, counts, attachment summary, and retention reason", () => {
    const { container } = render(
      React.createElement(BackupInspectionSummaryPanel, {
        archiveType: "archive",
        storeVersion: 2,
        counts: counts(),
        attachments: attachments(),
        warnings: [],
        retentionReason: "手动快照仍在建议保留周期内。",
      })
    );

    expect(screen.getByText("完整快照包")).toBeTruthy();
    expect(screen.getByText("store v2")).toBeTruthy();
    expect(screen.getByText("已嵌入附件")).toBeTruthy();
    expect(screen.getByText("附件未完整嵌入")).toBeTruthy();
    expect(
      screen.getByText("保留建议：手动快照仍在建议保留周期内。")
    ).toBeTruthy();
    expect(container.textContent).toContain("用户：2");
    expect(container.textContent).toContain("结构化记录：56");
    expect(container.textContent).toContain("算法：3 场 / 12 题");
    expect(container.textContent).toContain("每日目标：5");
    expect(container.textContent).toContain("日程/番茄/睡眠：6 / 7 / 8");
    expect(container.textContent).toContain("附件：2 / 3，约 1.5 KB");
  });

  it("renders legacy attachment mode, missing attachment warning, and truncated warnings", () => {
    const { container } = render(
      React.createElement(BackupInspectionSummaryPanel, {
        archiveType: "legacy-json",
        storeVersion: 1,
        counts: counts({
          users: 1,
          totalStructuredRecords: 0,
        }),
        attachments: attachments({
          mode: "legacy",
          totalFiles: 2,
          embeddedFiles: 0,
          totalBytes: 0,
          missingFiles: 2,
        }),
        warnings: [
          "warning 1",
          "warning 2",
          "warning 3",
          "warning 4",
          "warning 5",
          "warning 6",
        ],
      })
    );

    expect(screen.getByText("旧版 JSON 快照")).toBeTruthy();
    expect(screen.getByText("旧版无附件包")).toBeTruthy();
    expect(screen.getByText("附件完整性不可验证")).toBeTruthy();
    expect(
      screen.getByText("有 2 个附件在创建快照时缺失二进制内容。")
    ).toBeTruthy();
    expect(container.textContent).toContain("- warning 1");
    expect(container.textContent).toContain("- warning 5");
    expect(container.textContent).not.toContain("warning 6");
    expect(screen.getByText("另有 1 条警告未显示。")).toBeTruthy();
  });

  it("renders omitted attachment mode as not embedded", () => {
    render(
      React.createElement(BackupInspectionSummaryPanel, {
        archiveType: "archive",
        storeVersion: 2,
        counts: counts(),
        attachments: attachments({
          mode: "omitted",
        }),
        warnings: [],
      })
    );

    expect(screen.getByText("未嵌入附件")).toBeTruthy();
  });

  it("renders attachment integrity labels for complete and empty backups", () => {
    const { rerender } = render(
      React.createElement(BackupInspectionSummaryPanel, {
        archiveType: "archive",
        storeVersion: 2,
        counts: counts(),
        attachments: attachments({
          totalFiles: 2,
          embeddedFiles: 2,
          missingFiles: 0,
        }),
        warnings: [],
      })
    );

    expect(screen.getByText("附件完整")).toBeTruthy();

    rerender(
      React.createElement(BackupInspectionSummaryPanel, {
        archiveType: "archive",
        storeVersion: 2,
        counts: counts(),
        attachments: attachments({
          totalFiles: 0,
          embeddedFiles: 0,
          missingFiles: 0,
          totalBytes: 0,
        }),
        warnings: [],
      })
    );

    expect(screen.getByText("无附件")).toBeTruthy();
  });
});
