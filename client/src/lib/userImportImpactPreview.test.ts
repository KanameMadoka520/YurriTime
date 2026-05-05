import { describe, expect, it } from "vitest";
import { buildUserImportImpactPreview } from "./userImportImpactPreview";
import type { UserImportPreview } from "./userImportPreview";

const currentCounts = {
  contests: 2,
  problems: 10,
  customRecords: 4,
  dailyGoals: 3,
  scheduleBlocks: 5,
  pomodoroSessions: 8,
  sleepRecords: 6,
  userSettings: 2,
  settingKeys: ["locale", "theme"],
  userFiles: 3,
  totalStructuredRecords: 38,
};

const preview: UserImportPreview = {
  valid: true,
  version: 2,
  exportedAt: "2026-05-05T08:00:00.000Z",
  sourceUser: {
    openId: "local:alice",
    name: "Alice",
    email: "alice@example.test",
    role: "admin",
  },
  counts: {
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 1,
    userFiles: 8,
    totalStructuredRecords: 28,
  },
  settingKeys: ["theme"],
  attachments: {
    supported: true,
    mode: "embedded",
    totalFiles: 6,
    totalBytes: 1536,
    embeddedFiles: 6,
    missingFiles: 2,
  },
  attachmentCoveragePercent: 75,
  issues: [],
  warnings: [],
  riskLevel: "safe",
  summary: "28 条结构化记录 · 1 项设置 · 8 个文件记录",
  decisionHint: "可以导入。",
  modeWarning: "合并导入会追加记录。",
  error: null,
};

describe("userImportImpactPreview", () => {
  it("projects merge imports as additions while using restorable file count", () => {
    const impact = buildUserImportImpactPreview({
      currentCounts,
      preview,
      mode: "merge",
    });

    expect(impact.incomingCounts.totalStructuredRecords).toBe(28);
    expect(impact.incomingCounts.userFiles).toBe(6);
    expect(impact.skippedUserFiles).toBe(2);
    expect(impact.afterCounts.totalStructuredRecords).toBe(66);
    expect(impact.afterCounts.userFiles).toBe(9);
    expect(impact.countDeltas.totalStructuredRecords).toBe(28);
    expect(impact.afterCounts.userSettings).toBe(2);
    expect(impact.countDeltas.userSettings).toBe(0);
    expect(impact.settingProjectionExact).toBe(true);
    expect(impact.settingKeyImpact).toMatchObject({
      exact: true,
      overwrittenSettings: 1,
      newSettings: 0,
    });
    expect(impact.settingsNote).toContain("1 项覆盖同名设置、0 项新增");
    expect(impact.summary).toContain("合并后预计新增 28 条结构化记录");
  });

  it("distinguishes new and overwritten settings during merge", () => {
    const impact = buildUserImportImpactPreview({
      currentCounts,
      preview: {
        ...preview,
        counts: {
          ...preview.counts,
          userSettings: 2,
        },
        settingKeys: ["theme", "dashboard-layout"],
      },
      mode: "merge",
    });

    expect(impact.afterCounts.userSettings).toBe(3);
    expect(impact.countDeltas.userSettings).toBe(1);
    expect(impact.settingProjectionExact).toBe(true);
    expect(impact.settingKeyImpact).toMatchObject({
      incomingSettings: 2,
      overwrittenSettings: 1,
      newSettings: 1,
    });
    expect(impact.settingsNote).toContain("1 项覆盖同名设置、1 项新增");
  });

  it("matches setting keys exactly like the server import path", () => {
    const impact = buildUserImportImpactPreview({
      currentCounts: {
        ...currentCounts,
        settingKeys: ["Theme", "locale"],
      },
      preview: {
        ...preview,
        counts: {
          ...preview.counts,
          userSettings: 2,
        },
        settingKeys: ["theme", " Theme "],
      },
      mode: "merge",
    });

    expect(impact.afterCounts.userSettings).toBe(4);
    expect(impact.countDeltas.userSettings).toBe(2);
    expect(impact.settingProjectionExact).toBe(true);
    expect(impact.settingKeyImpact).toMatchObject({
      overwrittenSettings: 0,
      newSettings: 2,
    });
  });

  it("marks setting projection inexact when not all incoming settings expose keys", () => {
    const impact = buildUserImportImpactPreview({
      currentCounts,
      preview: {
        ...preview,
        counts: {
          ...preview.counts,
          userSettings: 2,
        },
        settingKeys: ["theme"],
      },
      mode: "merge",
    });

    expect(impact.settingProjectionExact).toBe(false);
    expect(impact.settingKeyImpact).toMatchObject({
      exact: false,
      incomingSettings: 2,
      overwrittenSettings: null,
      newSettings: null,
    });
    expect(impact.settingsNote).toContain("实际总数可能更低");
  });

  it("projects replace imports as current data removal followed by incoming data", () => {
    const impact = buildUserImportImpactPreview({
      currentCounts,
      preview,
      mode: "replace",
    });

    expect(impact.afterCounts.totalStructuredRecords).toBe(28);
    expect(impact.afterCounts.userFiles).toBe(6);
    expect(impact.countDeltas.totalStructuredRecords).toBe(-10);
    expect(impact.replacedCounts.userFiles).toBe(3);
    expect(impact.settingProjectionExact).toBe(true);
    expect(impact.replacementNote).toContain(
      "替换导入会先移除当前 38 条结构化记录"
    );
  });
});
