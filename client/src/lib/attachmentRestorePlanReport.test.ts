import { describe, expect, it } from "vitest";
import {
  formatAttachmentRestorePlanReportJson,
  formatAttachmentRestorePlanReportMarkdown,
  type AttachmentRestorePlanReportInput,
} from "./attachmentRestorePlanReport";

const input: AttachmentRestorePlanReportInput = {
  packageFileName: "files.json",
  importedPackage: {
    source: "bundle",
    exportedAt: "2026-05-05T10:00:00.000Z",
    files: [],
  },
  plan: {
    total: 2,
    importCount: 1,
    duplicateCount: 1,
    items: [
      {
        filename: "note.md",
        mimeType: "text/markdown",
        size: 1024,
        category: "notes",
        notes: "private restore note",
        createdAt: "2026-05-05T09:00:00.000Z",
        contentBase64: "dGVzdA==",
      selectionKey: "note::0",
      fingerprint: "fingerprint-note",
      replayFingerprint: "replay-note",
      duplicate: false,
      resolution: "import",
    },
    {
        filename: "note.md",
        mimeType: "text/markdown",
        size: 1024,
        category: "notes",
        notes: null,
        createdAt: "2026-05-05T09:05:00.000Z",
        contentBase64: "dGVzdA==",
      selectionKey: "note::1",
      fingerprint: "fingerprint-note-duplicate",
      replayFingerprint: "replay-note-duplicate",
      duplicate: true,
      resolution: "blocked",
    },
  ],
  },
  summary: {
    status: "warning",
    statusLabel: "建议复核",
    statusDescription: "备份包可以恢复，但存在重复项。",
    totalBytes: 2048,
    importBytes: 1024,
    duplicateBytes: 1024,
    categoryCount: 1,
    uncategorizedCount: 0,
    duplicateRatio: 50,
    estimatedRestoreSeconds: 1,
    estimatedRestoreLabel: "约 1 秒",
    largestFile: {
      filename: "note.md",
      size: 1024,
    },
    advice: ["检测到 1 个重复附件，默认跳过可以避免重复导入。"],
  },
  selectedSelectionKeys: ["note::0"],
  selectedCategoryKeys: ["notes"],
  skipDuplicateImports: true,
  duplicateNameGroups: [
    {
      filename: "note.md",
      count: 2,
      importCount: 1,
      duplicateCount: 1,
      totalBytes: 2048,
      selectionKeys: ["note::0", "note::1"],
    },
  ],
  integrityReport: {
    schema: "yurritime.attachmentPackageIntegrity.v1",
    status: "warning",
    statusLabel: "大文件复核",
    statusDescription:
      "附件包内容可解码，但存在较大文件，恢复前建议确认磁盘空间。",
    totalFiles: 2,
    validFiles: 2,
    invalidBase64Files: 0,
    sizeMismatchFiles: 0,
    hashMismatchFiles: 0,
    declaredBytes: 2048,
    decodedBytes: 2048,
    largestDecodedFile: {
      filename: "note.md",
      size: 1024,
    },
    files: [
      {
        filename: "note.md",
        mimeType: "text/markdown",
        category: "notes",
        declaredSize: 1024,
        decodedSize: 1024,
        declaredSha256: null,
        actualSha256: null,
        status: "ok",
        hasNotes: true,
      },
    ],
    advice: ["内容自检通过，可以继续按恢复计划执行。"],
  },
  generatedAt: "2026-05-05T11:00:00.000Z",
};

describe("attachmentRestorePlanReport", () => {
  it("formats a privacy-aware JSON plan", () => {
    const json = JSON.parse(formatAttachmentRestorePlanReportJson(input));

    expect(json).toMatchObject({
      schema: "yurritime.attachmentRestorePlan.v1",
      source: {
        fileName: "files.json",
        packageType: "bundle",
      },
      plan: {
        total: 2,
        importCount: 1,
        duplicateCount: 1,
      },
      integrity: {
        status: "warning",
        statusLabel: "大文件复核",
        validFiles: 2,
        totalFiles: 2,
        invalidBase64Files: 0,
        sizeMismatchFiles: 0,
        hashMismatchFiles: 0,
      },
      selection: {
        selectedCount: 1,
        selectedBytes: 1024,
        duplicateSelectedCount: 0,
        blockedSelectedCount: 0,
        advice: ["当前勾选项可以直接执行恢复。"],
      },
      selectionSummary: {
        selectedCount: 1,
        selectedBytes: 1024,
        duplicateSelectedCount: 0,
        blockedSelectedCount: 0,
        estimatedRestoreLabel: "约 1 秒",
      },
    });
    expect(JSON.stringify(json)).not.toContain("contentBase64");
    expect(JSON.stringify(json)).not.toContain("private restore note");
    expect(JSON.stringify(json)).not.toContain("fingerprint-note");
    expect(JSON.stringify(json)).toContain("当前勾选项可以直接执行恢复。");
  });

  it("formats a markdown plan for review before restore", () => {
    const markdown = formatAttachmentRestorePlanReportMarkdown(input);

    expect(markdown).toContain("# YurriTime 附件恢复计划");
    expect(markdown).toContain("包类型：多文件备份包");
    expect(markdown).toContain("当前勾选：1");
    expect(markdown).toContain("跳过重复：是");
    expect(markdown).toContain("当前勾选重复：0");
    expect(markdown).toContain("当前勾选阻断：0");
    expect(markdown).toContain("## 内容自检");
    expect(markdown).toContain("## 当前执行建议");
    expect(markdown).toContain("当前勾选项可以直接执行恢复。");
    expect(markdown).toContain("自检状态：大文件复核");
    expect(markdown).toContain("有效附件：2 / 2");
    expect(markdown).toContain("指纹不符：0");
    expect(markdown).toContain("note.md · notes · 1.0 KB · 有备注");
    expect(markdown).not.toContain("private restore note");
  });
});
