import { describe, expect, it } from "vitest";
import {
  buildUserImportPreview,
  parseUserImportPreviewPayload,
} from "./userImportPreview";

const baseExport = {
  version: 2,
  exportedAt: "2026-04-26T00:00:00.000Z",
  user: {
    openId: "local:alice",
    name: "Alice",
    email: "alice@example.test",
    role: "admin",
  },
  data: {
    contests: [{ name: "abc" }],
    problems: [{ title: "two pointers" }, { title: "dp" }],
    customRecords: [{ title: "体重" }],
    dailyGoals: [{ date: "2026-04-26" }],
    scheduleBlocks: [],
    pomodoroSessions: [{ duration: 1500 }],
    sleepRecords: [],
    userSettings: [{ key: "theme", value: "dark" }],
    userFiles: [
      {
        filename: "note.txt",
        fileKey: "1-files/a.txt",
        mimeType: "text/plain",
        size: 4,
      },
    ],
  },
  attachments: {
    mode: "embedded",
    totalFiles: 1,
    totalBytes: 4,
    files: [
      {
        fileKey: "1-files/a.txt",
        filename: "note.txt",
        mimeType: "text/plain",
        size: 4,
        contentBase64: "dGVzdA==",
      },
    ],
  },
  warnings: [],
};

describe("user import preview", () => {
  it("summarizes a valid V2 export package", () => {
    const preview = buildUserImportPreview(baseExport, "merge");

    expect(preview).toMatchObject({
      valid: true,
      version: 2,
      exportedAt: "2026-04-26T00:00:00.000Z",
      sourceUser: {
        openId: "local:alice",
        name: "Alice",
        role: "admin",
      },
      riskLevel: "safe",
      counts: {
        contests: 1,
        problems: 2,
        customRecords: 1,
        dailyGoals: 1,
        pomodoroSessions: 1,
        userSettings: 1,
        userFiles: 1,
        totalStructuredRecords: 6,
      },
      attachments: {
        supported: true,
        mode: "embedded",
        totalFiles: 1,
        totalBytes: 4,
        embeddedFiles: 1,
        missingFiles: 0,
      },
      attachmentCoveragePercent: 100,
      error: null,
    });
    expect(preview.summary).toContain("6 条结构化记录");
    expect(preview.decisionHint).toContain("可合并导入");
    expect(preview.decisionHint).toContain("6 条结构化记录");
    expect(preview.decisionHint).toContain("1 个文件记录");
    expect(preview.modeWarning).toContain("合并导入");
  });

  it("raises replace mode risk without invalidating the package", () => {
    const preview = buildUserImportPreview(baseExport, "replace");

    expect(preview.valid).toBe(true);
    expect(preview.riskLevel).toBe("caution");
    expect(preview.decisionHint).toContain(
      "谨慎导入：替换模式会覆盖当前用户数据"
    );
    expect(preview.modeWarning).toContain("替换导入会先清空当前用户");
    expect(preview.warnings).toContain(
      "替换导入会覆盖当前用户数据，建议先创建本地快照。"
    );
  });

  it("flags V1 exports as missing attachment support", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        version: 1,
        attachments: undefined,
        data: {
          ...baseExport.data,
          userFiles: undefined,
        },
      },
      "merge"
    );

    expect(preview.valid).toBe(true);
    expect(preview.version).toBe(1);
    expect(preview.riskLevel).toBe("caution");
    expect(preview.attachments).toMatchObject({
      supported: false,
      mode: "omitted",
      totalFiles: 0,
    });
    expect(preview.attachmentCoveragePercent).toBeNull();
    expect(preview.warnings).toContain(
      "这是旧版 V1 导出，文件附件不会随用户导入恢复。"
    );
    expect(preview.decisionHint).toContain("旧版导出包");
  });

  it("treats file records without embedded binaries as dangerous", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        attachments: {
          mode: "omitted",
          totalFiles: 0,
          totalBytes: 0,
          files: [],
        },
      },
      "merge"
    );

    expect(preview.valid).toBe(true);
    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachmentCoveragePercent).toBe(0);
    expect(preview.warnings).toContain(
      "导出包包含文件记录，但没有嵌入附件二进制。"
    );
    expect(preview.decisionHint).toContain("不要直接导入");
    expect(preview.decisionHint).toContain("没有嵌入附件二进制");
  });

  it("reports missing embedded attachment files", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        attachments: {
          mode: "embedded",
          totalFiles: 2,
          totalBytes: 4,
          files: [
            {
              fileKey: "1-files/a.txt",
              filename: "note.txt",
              missing: true,
              size: 4,
            },
            {
              fileKey: "1-files/b.txt",
              filename: "ok.txt",
              contentBase64: "b2s=",
              size: 2,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 1,
      missingFiles: 1,
    });
    expect(preview.attachmentCoveragePercent).toBe(50);
    expect(preview.warnings).toContain("有 1 个附件缺少二进制内容。");
    expect(preview.decisionHint).toContain("有 1 个附件缺少二进制内容");
  });

  it("treats zero-byte embedded attachments as present", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "empty.txt",
              fileKey: "1-files/empty.txt",
              mimeType: "text/plain",
              size: 0,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 1,
          totalBytes: 0,
          files: [
            {
              fileKey: "1-files/empty.txt",
              filename: "empty.txt",
              contentBase64: "",
              size: 0,
              sha256:
                "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.valid).toBe(true);
    expect(preview.riskLevel).toBe("safe");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 1,
      missingFiles: 0,
      totalBytes: 0,
    });
    expect(preview.attachmentCoveragePercent).toBe(100);
    expect(preview.decisionHint).toContain("可合并导入");
  });

  it("returns an invalid preview for unsupported objects", () => {
    const preview = buildUserImportPreview({ hello: "world" }, "merge");

    expect(preview.valid).toBe(false);
    expect(preview.riskLevel).toBe("danger");
    expect(preview.error).toBe("文件结构不符合 YurriTime 用户导出格式。");
    expect(preview.decisionHint).toContain("无法导入");
  });

  it("parses raw JSON text and rejects malformed JSON", () => {
    expect(
      parseUserImportPreviewPayload(JSON.stringify(baseExport))
    ).toMatchObject({
      version: 2,
    });
    expect(() => parseUserImportPreviewPayload("{nope")).toThrow(
      "JSON 解析失败，请确认选择的是有效 JSON 文件。"
    );
  });
});
