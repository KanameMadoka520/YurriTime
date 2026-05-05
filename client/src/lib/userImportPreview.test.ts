import { describe, expect, it } from "vitest";
import {
  buildUserImportPreview,
  formatUserImportPreviewAiPrompt,
  formatUserImportPreviewJson,
  formatUserImportPreviewMarkdown,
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
        missing: false,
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
      issues: [],
      error: null,
    });
    expect(preview.summary).toContain("6 条结构化记录");
    expect(preview.settingKeys).toEqual(["theme"]);
    expect(preview.decisionHint).toContain("可合并导入");
    expect(preview.decisionHint).toContain("6 条结构化记录");
    expect(preview.decisionHint).toContain("1 个文件记录");
    expect(preview.modeWarning).toContain("合并导入");
  });

  it("keeps setting keys exact so import impact matches server upsert semantics", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userSettings: [
            { key: "Theme", value: "dark" },
            { key: " theme ", value: "light" },
            { key: "theme", value: "system" },
            { value: "missing-key" },
          ],
        },
      },
      "merge"
    );

    expect(preview.counts.userSettings).toBe(4);
    expect(preview.settingKeys).toEqual([" theme ", "theme", "Theme"]);
  });

  it("raises replace mode risk without invalidating the package", () => {
    const preview = buildUserImportPreview(baseExport, "replace");

    expect(preview.valid).toBe(true);
    expect(preview.riskLevel).toBe("caution");
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "replace-mode",
        severity: "warning",
        blocking: false,
        count: 1,
      }),
    ]);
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
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "omitted-attachment-bundle",
        severity: "danger",
        blocking: true,
        count: 1,
      }),
      expect.objectContaining({
        code: "missing-attachment-binary",
        severity: "danger",
        blocking: true,
        count: 1,
      }),
    ]);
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
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 0,
      missingFiles: 1,
    });
    expect(preview.attachmentCoveragePercent).toBe(0);
    expect(preview.warnings).toContain(
      "有 1 个文件记录找不到匹配的可恢复附件二进制。"
    );
    expect(preview.warnings).toContain("有 1 个文件记录缺少可恢复附件二进制。");
    expect(preview.decisionHint).toContain("文件记录找不到可恢复的附件二进制");
  });

  it("requires embedded binaries to match exported file records", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "a.txt",
              fileKey: "1-files/a.txt",
              mimeType: "text/plain",
              size: 1,
            },
            {
              filename: "b.txt",
              fileKey: "1-files/b.txt",
              mimeType: "text/plain",
              size: 1,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 2,
          totalBytes: 4,
          files: [
            {
              fileKey: "1-files/other.txt",
              filename: "other.txt",
              contentBase64: "b2s=",
              size: 2,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 0,
      missingFiles: 2,
    });
    expect(preview.attachmentCoveragePercent).toBe(0);
    expect(preview.warnings).toContain(
      "有 2 个文件记录找不到匹配的可恢复附件二进制。"
    );
    expect(preview.decisionHint).toContain("不要直接导入");
  });

  it("ignores inconsistent declared attachment totals when coverage is complete", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "a.txt",
              fileKey: "1-files/a.txt",
              mimeType: "text/plain",
              size: 1,
            },
            {
              filename: "b.txt",
              fileKey: "1-files/b.txt",
              mimeType: "text/plain",
              size: 1,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 1,
          totalBytes: 2,
          files: [
            {
              fileKey: "1-files/a.txt",
              filename: "a.txt",
              contentBase64: "YQ==",
              size: 1,
              missing: false,
            },
            {
              fileKey: "1-files/b.txt",
              filename: "b.txt",
              contentBase64: "Yg==",
              size: 1,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("safe");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 2,
      missingFiles: 0,
    });
    expect(preview.attachmentCoveragePercent).toBe(100);
    expect(preview.warnings).toContain(
      "附件声明数量为 1，实际附件条目为 2，覆盖率已改按文件记录匹配计算。"
    );
  });

  it("treats malformed attachment entries as dangerous", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        attachments: {
          mode: "embedded",
          totalFiles: 3,
          totalBytes: 4,
          files: [
            null,
            123,
            {
              fileKey: "1-files/a.txt",
              filename: "note.txt",
              contentBase64: 42,
              size: 4,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 0,
      missingFiles: 1,
    });
    expect(preview.attachmentCoveragePercent).toBe(0);
    expect(preview.warnings).toContain(
      "有 3 个附件条目结构异常，已按缺失二进制处理。"
    );
    expect(preview.decisionHint).toContain("附件条目结构异常");
  });

  it("treats malformed attachment content and fingerprints as dangerous", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "bad-base64.txt",
              fileKey: "1-files/bad-base64.txt",
              mimeType: "text/plain",
              size: 4,
            },
            {
              filename: "bad-sha.txt",
              fileKey: "1-files/bad-sha.txt",
              mimeType: "text/plain",
              size: 4,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 2,
          totalBytes: 8,
          files: [
            {
              fileKey: "1-files/bad-base64.txt",
              filename: "bad-base64.txt",
              contentBase64: "not base64",
              size: 4,
              missing: false,
            },
            {
              fileKey: "1-files/bad-sha.txt",
              filename: "bad-sha.txt",
              contentBase64: "dGVzdA==",
              sha256: "not-a-sha",
              size: 4,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 0,
      missingFiles: 2,
    });
    expect(preview.warnings).toContain(
      "有 2 个附件条目结构异常，已按缺失二进制处理。"
    );
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "malformed-attachment-content",
        count: 1,
        sampleKeys: ["1-files/bad-base64.txt"],
      }),
      expect.objectContaining({
        code: "malformed-attachment-fingerprint",
        count: 1,
        sampleKeys: ["1-files/bad-sha.txt"],
      }),
      expect.objectContaining({
        code: "missing-attachment-binary",
        count: 2,
      }),
    ]);
    expect(preview.decisionHint).toContain("附件条目结构异常");
  });

  it("treats malformed attachment flags, sizes, and canonical base64 as dangerous", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "bad-missing.txt",
              fileKey: "1-files/bad-missing.txt",
              mimeType: "text/plain",
              size: 4,
            },
            {
              filename: "bad-size.txt",
              fileKey: "1-files/bad-size.txt",
              mimeType: "text/plain",
              size: 4,
            },
            {
              filename: "bad-canonical.txt",
              fileKey: "1-files/bad-canonical.txt",
              mimeType: "application/octet-stream",
              size: 2,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 3,
          totalBytes: 10,
          files: [
            {
              fileKey: "1-files/bad-missing.txt",
              filename: "bad-missing.txt",
              contentBase64: "dGVzdA==",
              size: 4,
              missing: "false",
            },
            {
              fileKey: "1-files/bad-size.txt",
              filename: "bad-size.txt",
              contentBase64: "dGVzdA==",
              size: 99,
              missing: false,
            },
            {
              fileKey: "1-files/bad-canonical.txt",
              filename: "bad-canonical.txt",
              contentBase64: "AAB=",
              size: 2,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 0,
      missingFiles: 3,
    });
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "malformed-attachment-content",
        count: 1,
        sampleKeys: ["1-files/bad-canonical.txt"],
      }),
      expect.objectContaining({
        code: "malformed-attachment-missing-flag",
        count: 1,
        sampleKeys: ["1-files/bad-missing.txt"],
      }),
      expect.objectContaining({
        code: "malformed-attachment-size",
        count: 1,
        sampleKeys: ["1-files/bad-size.txt"],
      }),
      expect.objectContaining({
        code: "missing-attachment-binary",
        count: 3,
      }),
    ]);
  });

  it("treats unsafe portable file keys as dangerous", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "secret.txt",
              fileKey: "../secret.txt",
              mimeType: "text/plain",
              size: 4,
            },
            {
              filename: "absolute.txt",
              fileKey: "/tmp/absolute.txt",
              mimeType: "text/plain",
              size: 4,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 2,
          totalBytes: 8,
          files: [
            {
              fileKey: "../secret.txt",
              filename: "secret.txt",
              contentBase64: "dGVzdA==",
              size: 4,
              missing: false,
            },
            {
              fileKey: "/tmp/absolute.txt",
              filename: "absolute.txt",
              contentBase64: "dGVzdA==",
              size: 4,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.attachments).toMatchObject({
      embeddedFiles: 0,
      missingFiles: 2,
    });
    expect(preview.attachmentCoveragePercent).toBe(0);
    expect(preview.warnings).toContain(
      "有 2 个文件记录缺少有效或安全 fileKey，导入时无法可靠恢复文件内容。"
    );
    expect(preview.warnings).toContain(
      "有 2 个附件条目结构异常，已按缺失二进制处理。"
    );
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "unsafe-user-file-key",
        count: 2,
        sampleKeys: ["../secret.txt", "/tmp/absolute.txt"],
      }),
      expect.objectContaining({
        code: "unsafe-attachment-key",
        count: 2,
        sampleKeys: ["../secret.txt", "/tmp/absolute.txt"],
      }),
      expect.objectContaining({
        code: "missing-attachment-binary",
        count: 2,
      }),
    ]);
    expect(preview.decisionHint).toContain("文件记录或附件条目结构异常");
  });

  it("treats duplicate file keys as dangerous before import", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "a.txt",
              fileKey: "1-files/shared.txt",
              mimeType: "text/plain",
              size: 1,
            },
            {
              filename: "b.txt",
              fileKey: "1-files/shared.txt",
              mimeType: "text/plain",
              size: 1,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 2,
          totalBytes: 2,
          files: [
            {
              fileKey: "1-files/shared.txt",
              filename: "first.txt",
              contentBase64: "YQ==",
              size: 1,
              missing: false,
            },
            {
              fileKey: "1-files/shared.txt",
              filename: "second.txt",
              contentBase64: "Yg==",
              size: 1,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.warnings).toContain(
      "有 1 个文件记录 fileKey 重复，导入后可能指向错误附件或产生重复文件。"
    );
    expect(preview.warnings).toContain(
      "有 1 个附件 fileKey 重复，系统无法可靠判断应恢复哪一个二进制。"
    );
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "duplicate-user-file-key",
        count: 1,
        sampleKeys: ["1-files/shared.txt"],
      }),
      expect.objectContaining({
        code: "duplicate-attachment-key",
        count: 1,
        sampleKeys: ["1-files/shared.txt"],
      }),
    ]);
    expect(preview.decisionHint).toContain("存在重复 fileKey");
  });

  it("uses canonical portable file keys when detecting duplicates", () => {
    const preview = buildUserImportPreview(
      {
        ...baseExport,
        data: {
          ...baseExport.data,
          userFiles: [
            {
              filename: "a.txt",
              fileKey: "1-files/a.txt",
              mimeType: "text/plain",
              size: 1,
            },
            {
              filename: "a-copy.txt",
              fileKey: "1-files/./a.txt",
              mimeType: "text/plain",
              size: 1,
            },
          ],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 2,
          totalBytes: 2,
          files: [
            {
              fileKey: "1-files/a.txt",
              filename: "a.txt",
              contentBase64: "YQ==",
              size: 1,
              missing: false,
            },
            {
              fileKey: "1-files//a.txt",
              filename: "a-copy.txt",
              contentBase64: "YQ==",
              size: 1,
              missing: false,
            },
          ],
        },
      },
      "merge"
    );

    expect(preview.riskLevel).toBe("danger");
    expect(preview.issues).toEqual([
      expect.objectContaining({
        code: "duplicate-user-file-key",
        count: 1,
        sampleKeys: ["1-files/a.txt"],
      }),
      expect.objectContaining({
        code: "duplicate-attachment-key",
        count: 1,
        sampleKeys: ["1-files/a.txt"],
      }),
    ]);
  });

  it("keeps an empty V2 export importable with no attachment coverage", () => {
    const preview = buildUserImportPreview(
      {
        version: 2,
        exportedAt: "2026-04-26T00:00:00.000Z",
        user: {
          openId: "local:empty",
          name: "Empty",
          email: null,
          role: "user",
        },
        data: {
          contests: [],
          problems: [],
          customRecords: [],
          dailyGoals: [],
          scheduleBlocks: [],
          pomodoroSessions: [],
          sleepRecords: [],
          userSettings: [],
          userFiles: [],
        },
        attachments: {
          mode: "embedded",
          totalFiles: 0,
          totalBytes: 0,
          files: [],
        },
        warnings: [],
      },
      "merge"
    );

    expect(preview.valid).toBe(true);
    expect(preview.riskLevel).toBe("safe");
    expect(preview.attachmentCoveragePercent).toBeNull();
    expect(preview.decisionHint).toContain("可导入但内容很少");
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
              missing: false,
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

  it("formats a markdown report for review before importing", () => {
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
    const markdown = formatUserImportPreviewMarkdown(preview, {
      filename: "import.json",
      mode: "merge",
      generatedAt: "2026-04-26T12:00:00.000Z",
    });

    expect(markdown).toContain("# YurriTime 用户导入预检报告");
    expect(markdown).toContain("- 文件名：import.json");
    expect(markdown).toContain("- 导入模式：合并导入");
    expect(markdown).toContain("- 风险等级：高风险");
    expect(markdown).toContain("- 附件覆盖：0%");
    expect(markdown).toContain("- 可恢复文件：0");
    expect(markdown).toContain("- 可能跳过文件：1");
    expect(markdown).toContain("## 预检提醒");
  });

  it("formats a machine-readable JSON preview summary", () => {
    const preview = buildUserImportPreview(baseExport, "merge");
    const parsed = JSON.parse(
      formatUserImportPreviewJson(preview, {
        filename: "import.json",
        mode: "merge",
        generatedAt: "2026-04-26T12:00:00.000Z",
      })
    );

    expect(parsed).toMatchObject({
      schema: "yurritime.userImportPreview.v1",
      file: {
        filename: "import.json",
        generatedAt: "2026-04-26T12:00:00.000Z",
        importMode: "merge",
      },
      source: {
        openId: "local:alice",
        name: "Alice",
        hasEmail: true,
      },
      result: {
        valid: true,
        riskLevel: "safe",
      },
      attachments: {
        coveragePercent: 100,
        restorableFiles: 1,
        skippedFiles: 0,
      },
      recommendation: {
        shouldImportDirectly: true,
      },
      issues: [],
    });
    expect(formatUserImportPreviewJson(preview)).not.toContain(
      "alice@example.test"
    );
  });

  it("formats structured issues into markdown and JSON reports", () => {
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
    const markdown = formatUserImportPreviewMarkdown(preview, {
      filename: "danger.json",
      mode: "merge",
      generatedAt: "2026-04-26T12:00:00.000Z",
    });
    const parsed = JSON.parse(formatUserImportPreviewJson(preview));

    expect(markdown).toContain("## 结构化问题");
    expect(markdown).toContain("[danger] 导出包包含文件记录");
    expect(markdown).toContain("建议：请重新导出包含附件的 V2 完整用户包");
    expect(parsed.issues).toEqual([
      expect.objectContaining({
        code: "omitted-attachment-bundle",
        severity: "danger",
        blocking: true,
      }),
      expect.objectContaining({
        code: "missing-attachment-binary",
        severity: "danger",
        blocking: true,
      }),
    ]);
    expect(parsed.recommendation.shouldImportDirectly).toBe(false);
  });

  it("formats an AI troubleshooting prompt around the preview report", () => {
    const preview = buildUserImportPreview(baseExport, "replace");
    const prompt = formatUserImportPreviewAiPrompt(preview, {
      filename: "replace.json",
      mode: "replace",
      generatedAt: "2026-04-26T12:00:00.000Z",
    });

    expect(prompt).toContain("你是 YurriTime 本地数据安全助手");
    expect(prompt).toContain("先判断是否可以继续导入");
    expect(prompt).toContain("不要建议用户手工修改 YurriTime 数据文件");
    expect(prompt).toContain("# YurriTime 用户导入预检报告");
    expect(prompt).toContain("- 文件名：replace.json");
    expect(prompt).toContain("- 导入模式：替换导入");
  });
});
