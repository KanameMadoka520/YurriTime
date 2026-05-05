import { describe, expect, it } from "vitest";
import {
  formatLocalBackupInspectionReportJson,
  formatLocalBackupInspectionReportMarkdown,
  type LocalBackupInspectionReportInput,
} from "./localBackupInspectionReport";

const input: LocalBackupInspectionReportInput = {
  backup: {
    filename: "2026-05-05T10-00-00-000Z-manual.json",
    createdAt: "2026-05-05T10:00:00.000Z",
    size: 4096,
  },
  retentionItem: {
    filename: "2026-05-05T10-00-00-000Z-manual.json",
    label: "manual",
    kind: "manual",
    createdAt: "2026-05-05T10:00:00.000Z",
    ageDays: 1,
    size: 4096,
    recommendation: "keep",
    reason: "近期手动快照，建议保留。",
  },
  inspection: {
    filename: "2026-05-05T10-00-00-000Z-manual.json",
    archiveType: "archive",
    storeVersion: 2,
    counts: {
      users: 2,
      contests: 1,
      problems: 2,
      customRecords: 3,
      dailyGoals: 4,
      scheduleBlocks: 1,
      pomodoroSessions: 2,
      sleepRecords: 1,
      userSettings: 2,
      userFiles: 4,
      totalStructuredRecords: 20,
    },
    currentCounts: {
      users: 1,
      contests: 1,
      problems: 1,
      customRecords: 3,
      dailyGoals: 4,
      scheduleBlocks: 1,
      pomodoroSessions: 2,
      sleepRecords: 1,
      userSettings: 2,
      userFiles: 3,
      totalStructuredRecords: 18,
    },
    countDeltas: {
      users: 1,
      contests: 0,
      problems: 1,
      customRecords: 0,
      dailyGoals: 0,
      scheduleBlocks: 0,
      pomodoroSessions: 0,
      sleepRecords: 0,
      userSettings: 0,
      userFiles: 1,
      totalStructuredRecords: 2,
    },
    recordDiff: {
      totals: {
        addedInBackup: 1,
        missingFromBackup: 0,
        changed: 2,
        common: 17,
      },
      truncated: false,
    },
    attachmentDiff: {
      supported: true,
      reason: null,
      totals: {
        addedInBackup: 1,
        missingFromBackup: 0,
        changed: 0,
        unchanged: 3,
      },
      truncated: false,
    },
    attachments: {
      mode: "embedded",
      totalFiles: 4,
      totalBytes: 2048,
      embeddedFiles: 4,
      missingFiles: 0,
    },
    warnings: ["恢复前请确认当前快照。"],
  },
  generatedAt: "2026-05-05T11:00:00.000Z",
};

describe("localBackupInspectionReport", () => {
  it("formats backup inspection as JSON", () => {
    const json = JSON.parse(formatLocalBackupInspectionReportJson(input));

    expect(json).toMatchObject({
      schema: "yurritime.localBackupInspection.v1",
      generatedAt: "2026-05-05T11:00:00.000Z",
      backup: {
        filename: "2026-05-05T10-00-00-000Z-manual.json",
        size: 4096,
      },
      retention: {
        kind: "manual",
        recommendation: "keep",
      },
      inspection: {
        archiveType: "archive",
        recommendation: "可用于恢复缺失附件：快照中有当前缺失的附件二进制。",
        warningCount: 1,
        attachmentDiffTotals: {
          addedInBackup: 1,
        },
      },
    });
  });

  it("formats backup inspection as markdown", () => {
    const markdown = formatLocalBackupInspectionReportMarkdown(input);

    expect(markdown).toContain("# YurriTime 本地快照预览报告");
    expect(markdown).toContain("快照文件：2026-05-05T10-00-00-000Z-manual.json");
    expect(markdown).toContain("结构化记录：18 -> 20 (+2)");
    expect(markdown).toContain("新增 / 缺失 / 变化 / 不变：1 / 0 / 0 / 3");
    expect(markdown).toContain("恢复前请确认当前快照。");
  });
});
