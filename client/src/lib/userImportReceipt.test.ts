import { describe, expect, it } from "vitest";
import {
  formatUserImportReceiptJson,
  formatUserImportReceiptMarkdown,
  getUserImportReceiptImportedTotal,
  type UserImportReceipt,
} from "./userImportReceipt";

const receipt: UserImportReceipt = {
  filename: "alice-export.json",
  mode: "replace",
  importedAt: "2026-05-05T10:00:00.000Z",
  preImportBackup: {
    filename: "2026-05-05T09-59-59-000Z-pre-import.json",
    createdAt: "2026-05-05T09:59:59.000Z",
    size: 4096,
  },
  imported: {
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 1,
    userFiles: 2,
  },
  warnings: ["跳过 1 个缺失附件。"],
  preview: {
    valid: true,
    riskLevel: "caution",
    summary: "28 条结构化记录 · 1 项设置 · 2 个文件记录",
    decisionHint: "谨慎导入：替换模式会覆盖当前用户数据。",
    modeWarning: "替换导入会先清空当前用户数据。",
    counts: {
      contests: 1,
      problems: 2,
      customRecords: 3,
      dailyGoals: 4,
      scheduleBlocks: 5,
      pomodoroSessions: 6,
      sleepRecords: 7,
      userSettings: 1,
      userFiles: 2,
      totalStructuredRecords: 28,
    },
    attachments: {
      supported: true,
      mode: "embedded",
      totalFiles: 2,
      totalBytes: 12,
      embeddedFiles: 2,
      missingFiles: 0,
    },
    attachmentCoveragePercent: 100,
    issues: [
      {
        code: "replace-mode",
        severity: "warning",
        message: "替换导入会覆盖当前用户数据，建议先创建本地快照。",
        count: 1,
        sampleKeys: [],
        suggestedAction: "确认快照存在后再导入。",
        blocking: false,
      },
    ],
    warnings: ["导出包自带提醒。"],
  },
};

describe("userImportReceipt", () => {
  it("formats a markdown receipt with backup, imported counts, and warnings", () => {
    const markdown = formatUserImportReceiptMarkdown(receipt);

    expect(markdown).toContain("# YurriTime 用户导入回执");
    expect(markdown).toContain("文件名：alice-export.json");
    expect(markdown).toContain("导入模式：替换导入");
    expect(markdown).toContain(
      "快照文件：2026-05-05T09-59-59-000Z-pre-import.json"
    );
    expect(markdown).toContain("结构化记录：28");
    expect(markdown).toContain("服务端提醒");
    expect(markdown).toContain("跳过 1 个缺失附件。");
  });

  it("formats a sanitized json receipt without raw import payload or attachment content", () => {
    const json = formatUserImportReceiptJson(receipt);
    const parsed = JSON.parse(json);

    expect(parsed.schema).toBe("yurritime.userImportReceipt.v1");
    expect(parsed.imported.totalStructuredRecords).toBe(28);
    expect(parsed.safety.preImportBackup.filename).toBe(
      "2026-05-05T09-59-59-000Z-pre-import.json"
    );
    expect(json).not.toContain("contentBase64");
    expect(json).not.toContain("dGVzdA==");
    expect(json).not.toContain('"payload"');
  });

  it("sums imported structured records from server-imported counts", () => {
    expect(getUserImportReceiptImportedTotal(receipt.imported)).toBe(28);
  });
});
