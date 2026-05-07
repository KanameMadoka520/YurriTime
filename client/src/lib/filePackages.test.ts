import { describe, expect, it } from "vitest";
import {
  buildUserFilePackageRestoreNotes,
  buildUserFilesPackageDownloadName,
  buildUserFilePackageDownloadName,
  findUserFileImportSelectionKeysByFingerprints,
  findUserFileImportSelectionKeysByFilenames,
  filterUserFilePackageEntriesByCategories,
  getUserFilePackageReplayFingerprint,
  listUserFileImportDuplicateNameGroups,
  listUserFileImportCategories,
  parseUserFileImportPackage,
  parseUserFilePackage,
  planUserFilePackageImport,
  serializeUserFilePackage,
  serializeUserFilesPackage,
  summarizeUserFileImportSelection,
  summarizeUserFileImportPlan,
} from "./filePackages";

describe("filePackages", () => {
  it("serializes and parses a user file backup package", () => {
    const serialized = serializeUserFilePackage({
      filename: "sleep-note.txt",
      mimeType: "text/plain",
      size: 12,
      category: "notes",
      notes: "用于恢复测试",
      createdAt: "2026-04-13T08:00:00.000Z",
      contentBase64: "aGVsbG8gd29ybGQ=",
      exportedAt: "2026-04-13T12:00:00.000Z",
    });

    expect(parseUserFilePackage(serialized)).toMatchObject({
      type: "yurritime-user-file",
      version: 1,
      exportedAt: "2026-04-13T12:00:00.000Z",
      file: {
        filename: "sleep-note.txt",
        category: "notes",
      },
      attachment: {
        contentBase64: "aGVsbG8gd29ybGQ=",
      },
    });
  });

  it("stores AI artifact source metadata in file packages and rebuilds restore notes", () => {
    const serialized = serializeUserFilePackage({
      filename: "artifact.md",
      mimeType: "text/markdown",
      size: 12,
      category: "ai-artifact",
      notes: null,
      source: {
        kind: "ai-artifact",
        runId: "run_artifact_1",
        feature: "file-workflow",
        step: 2,
        title: "执行摘要",
      },
      sha256:
        "b94d27b9934d3e08a52e52d7da7dabfadefed932aefb9b9f4bb4411d16e4ed49",
      createdAt: "2026-04-13T08:00:00.000Z",
      contentBase64: "aGVsbG8gd29ybGQ=",
      exportedAt: "2026-04-13T12:00:00.000Z",
    });

    expect(parseUserFilePackage(serialized)).toMatchObject({
      file: {
        source: {
          kind: "ai-artifact",
          runId: "run_artifact_1",
          feature: "file-workflow",
          step: 2,
          title: "执行摘要",
        },
      },
      attachment: {
        sha256:
          "b94d27b9934d3e08a52e52d7da7dabfadefed932aefb9b9f4bb4411d16e4ed49",
      },
    });

    const parsedImport = parseUserFileImportPackage(serialized);
    expect(parsedImport.files[0]).toMatchObject({
      source: {
        kind: "ai-artifact",
        runId: "run_artifact_1",
      },
      sha256:
        "b94d27b9934d3e08a52e52d7da7dabfadefed932aefb9b9f4bb4411d16e4ed49",
    });
    expect(parsedImport.files[0]?.notes).toContain("runId=run_artifact_1");
    expect(
      buildUserFilePackageRestoreNotes(parsedImport.files[0]!)
    ).toContain("title=执行摘要");
  });

  it("rejects malformed package SHA-256 fingerprints", () => {
    expect(() =>
      serializeUserFilePackage({
        filename: "artifact.md",
        mimeType: "text/markdown",
        size: 1,
        category: "notes",
        notes: null,
        createdAt: null,
        sha256: "ABC",
        contentBase64: "YQ==",
      })
    ).toThrow();
  });

  it("derives structured package source metadata from AI artifact notes", () => {
    const serialized = serializeUserFilesPackage({
      exportedAt: "2026-04-13T12:00:00.000Z",
      files: [
        {
          filename: "artifact.md",
          mimeType: "text/markdown",
          size: 1,
          category: "ai-artifact",
          notes:
            "AI 运行产物：runId=run_bundle_source，feature=file-analysis，step=1，title=分析摘要",
          createdAt: "2026-04-13T08:00:00.000Z",
          contentBase64: "YQ==",
        },
      ],
    });

    expect(parseUserFileImportPackage(serialized).files[0]).toMatchObject({
      source: {
        kind: "ai-artifact",
        runId: "run_bundle_source",
        feature: "file-analysis",
        step: 1,
        title: "分析摘要",
      },
    });
  });

  it("rejects unsupported file package source metadata", () => {
    expect(() =>
      parseUserFileImportPackage({
        type: "yurritime-user-files",
        version: 1,
        exportedAt: "2026-04-13T12:00:00.000Z",
        files: [
          {
            filename: "artifact.md",
            mimeType: "text/markdown",
            size: 1,
            category: "ai-artifact",
            notes: null,
            createdAt: null,
            contentBase64: "YQ==",
            source: {
              kind: "external-link",
              runId: "run_bad_source",
            },
          },
        ],
      })
    ).toThrow();
  });

  it("builds a safe download filename for exported packages", () => {
    expect(
      buildUserFilePackageDownloadName(
        "Screen Shot 2026/04/13.png",
        "2026-04-13T12:00:00.000Z"
      )
    ).toBe("yurritime-file-2026-04-13-Screen-Shot-2026-04-13.json");
  });

  it("serializes and parses a multi-file backup package", () => {
    const serialized = serializeUserFilesPackage({
      exportedAt: "2026-04-13T12:00:00.000Z",
      files: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: "2026-04-13T08:00:00.000Z",
          contentBase64: "YQ==",
        },
        {
          filename: "b.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: "b",
          createdAt: "2026-04-13T08:05:00.000Z",
          contentBase64: "Yg==",
        },
      ],
    });

    expect(parseUserFileImportPackage(serialized)).toMatchObject({
      source: "bundle",
      exportedAt: "2026-04-13T12:00:00.000Z",
    });
    expect(parseUserFileImportPackage(serialized).files).toHaveLength(2);
  });

  it("parses a single-file backup package into the shared import format", () => {
    const serialized = serializeUserFilePackage({
      filename: "single-note.md",
      mimeType: "text/markdown",
      size: 24,
      category: "notes",
      notes: "single backup",
      createdAt: "2026-04-20T12:00:00.000Z",
      contentBase64: "c2luZ2xlIGJhY2t1cA==",
      exportedAt: "2026-04-20T13:00:00.000Z",
    });

    expect(parseUserFileImportPackage(serialized)).toMatchObject({
      source: "single",
      exportedAt: "2026-04-20T13:00:00.000Z",
      files: [
        {
          filename: "single-note.md",
          mimeType: "text/markdown",
          size: 24,
          category: "notes",
          notes: "single backup",
          contentBase64: "c2luZ2xlIGJhY2t1cA==",
        },
      ],
    });
  });

  it("plans file imports with duplicate skipping", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "b.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "Yg==",
        },
      ],
    });

    expect(plan).toMatchObject({
      conflictStrategy: "skip_duplicates",
      total: 2,
      duplicateCount: 1,
      importCount: 1,
      blockedCount: 0,
    });
    expect(plan.items[0]?.selectionKey).toContain("a.txt");
    expect(plan.items[0]?.duplicate).toBe(true);
    expect(plan.items[0]?.resolution).toBe("skip");
    expect(plan.items[1]?.duplicate).toBe(false);
    expect(plan.items[1]?.resolution).toBe("import");
  });

  it("supports importing duplicate attachments when conflict strategy is import_all", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
      ],
      conflictStrategy: "import_all",
    });

    expect(plan).toMatchObject({
      conflictStrategy: "import_all",
      duplicateCount: 1,
      importCount: 1,
      blockedCount: 0,
    });
    expect(plan.items[0]?.duplicate).toBe(true);
    expect(plan.items[0]?.resolution).toBe("import");
  });

  it("blocks restore when conflict strategy is abort_on_conflict", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
      ],
      conflictStrategy: "abort_on_conflict",
    });

    expect(plan).toMatchObject({
      conflictStrategy: "abort_on_conflict",
      duplicateCount: 1,
      importCount: 0,
      blockedCount: 1,
    });
    expect(plan.items[0]?.duplicate).toBe(true);
    expect(plan.items[0]?.resolution).toBe("blocked");
  });

  it("summarizes attachment import plan risk before restore", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "big.bin",
          mimeType: "application/octet-stream",
          size: 30 * 1024 * 1024,
          category: null,
          notes: null,
          createdAt: null,
          contentBase64: "Yg==",
        },
      ],
    });

    expect(summarizeUserFileImportPlan(plan)).toMatchObject({
      status: "warning",
      statusLabel: "建议复核",
      totalBytes: 30 * 1024 * 1024 + 1,
      importBytes: 30 * 1024 * 1024,
      duplicateBytes: 1,
      categoryCount: 2,
      uncategorizedCount: 1,
      duplicateRatio: 50,
      estimatedRestoreSeconds: 7,
      estimatedRestoreLabel: "约 7 秒",
      largestFile: {
        filename: "big.bin",
        size: 30 * 1024 * 1024,
      },
    });
    expect(summarizeUserFileImportPlan(plan).advice.join("\n")).toContain(
      "检测到 1 个重复附件"
    );
    expect(summarizeUserFileImportPlan(plan).advice.join("\n")).toContain(
      "没有分类"
    );
    expect(summarizeUserFileImportPlan(plan).advice.join("\n")).toContain(
      "本地附件目录空间"
    );

    const importAllPlan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
      ],
      conflictStrategy: "import_all",
    });
    expect(summarizeUserFileImportPlan(importAllPlan).advice.join("\n")).toContain(
      "会连同 1 个重复附件一起导入"
    );

    const blockedPlan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
      ],
      conflictStrategy: "abort_on_conflict",
    });
    expect(summarizeUserFileImportPlan(blockedPlan)).toMatchObject({
      status: "blocked",
      statusLabel: "发现冲突",
    });
    expect(summarizeUserFileImportPlan(blockedPlan).advice.join("\n")).toContain(
      "要求发现重复附件就停止恢复"
    );

    const duplicatedPlan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
      ],
    });

    expect(summarizeUserFileImportPlan(duplicatedPlan)).toMatchObject({
      status: "action",
      statusLabel: "无可恢复项",
      estimatedRestoreSeconds: 0,
      estimatedRestoreLabel: "无需恢复",
    });
  });

  it("warns when attachment restore is expected to take longer", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: Array.from({ length: 200 }, (_, index) => ({
        filename: `video-${index}.bin`,
        mimeType: "application/octet-stream",
        size: 5 * 1024 * 1024,
        category: "archive",
        notes: null,
        createdAt: null,
        contentBase64: "YQ==",
      })),
    });

    const summary = summarizeUserFileImportPlan(plan);

    expect(summary.estimatedRestoreSeconds).toBe(280);
    expect(summary.estimatedRestoreLabel).toBe("约 5 分钟");
    expect(summary.advice.join("\n")).toContain("保持页面打开");
  });

  it("builds a safe multi-file package filename", () => {
    expect(
      buildUserFilesPackageDownloadName(7, "2026-04-13T12:00:00.000Z")
    ).toBe("yurritime-files-2026-04-13-7.json");
  });

  it("lists import categories including uncategorized files", () => {
    expect(
      listUserFileImportCategories([
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "b.txt",
          mimeType: "text/plain",
          size: 1,
          category: null,
          notes: null,
          createdAt: null,
          contentBase64: "Yg==",
        },
      ])
    ).toEqual([
      { key: "notes", label: "notes", count: 1 },
      { key: "__uncategorized__", label: "未分类", count: 1 },
    ]);
  });

  it("filters imported files by selected categories", () => {
    const filtered = filterUserFilePackageEntriesByCategories(
      [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "b.txt",
          mimeType: "text/plain",
          size: 1,
          category: null,
          notes: null,
          createdAt: null,
          contentBase64: "Yg==",
        },
      ],
      ["notes"]
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.filename).toBe("a.txt");
  });

  it("matches import selection keys by restored filenames in order-aware counts", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: [
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "b.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "Yg==",
        },
        {
          filename: "a.txt",
          mimeType: "text/plain",
          size: 2,
          category: "notes",
          notes: "second",
          createdAt: null,
          contentBase64: "YWE=",
        },
      ],
      deduplicate: false,
    });

    const matchedSelectionKeys = findUserFileImportSelectionKeysByFilenames(
      plan,
      ["a.txt", "a.txt", "missing.txt"]
    );

    expect(matchedSelectionKeys).toEqual([
      plan.items[0]!.selectionKey,
      plan.items[2]!.selectionKey,
    ]);
  });

  it("lists duplicate filename groups before attachment restore", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: [
        {
          filename: "report.pdf",
          mimeType: "application/pdf",
          size: 10,
          category: "notes",
          notes: "first",
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "REPORT.pdf",
          mimeType: "application/pdf",
          size: 20,
          category: "archive",
          notes: "second",
          createdAt: null,
          contentBase64: "Yg==",
        },
        {
          filename: "single.txt",
          mimeType: "text/plain",
          size: 1,
          category: null,
          notes: null,
          createdAt: null,
          contentBase64: "Yw==",
        },
      ],
      deduplicate: false,
    });

    expect(listUserFileImportDuplicateNameGroups(plan)).toEqual([
      {
        filename: "report.pdf",
        count: 2,
        importCount: 2,
        duplicateCount: 0,
        totalBytes: 30,
        selectionKeys: [
          plan.items[0]!.selectionKey,
          plan.items[1]!.selectionKey,
        ],
      },
    ]);
  });

  it("matches import selection keys by fingerprint for duplicate filenames", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: [
        {
          filename: "report.pdf",
          mimeType: "application/pdf",
          size: 10,
          category: "notes",
          notes: "first",
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "report.pdf",
          mimeType: "application/pdf",
          size: 20,
          category: "archive",
          notes: "second",
          createdAt: null,
          contentBase64: "Yg==",
        },
      ],
      deduplicate: false,
    });

    const matchedSelectionKeys = findUserFileImportSelectionKeysByFingerprints(
      plan,
      [plan.items[1]!.replayFingerprint]
    );

    expect(matchedSelectionKeys).toEqual([plan.items[1]!.selectionKey]);
  });

  it("builds different replay fingerprints for same metadata with different content", () => {
    const first = getUserFilePackageReplayFingerprint({
      filename: "report.pdf",
      mimeType: "application/pdf",
      size: 10,
      category: "notes",
      notes: "same-meta",
      contentBase64: "YQ==",
    });
    const second = getUserFilePackageReplayFingerprint({
      filename: "report.pdf",
      mimeType: "application/pdf",
      size: 10,
      category: "notes",
      notes: "same-meta",
      contentBase64: "Yg==",
    });

    expect(first).not.toBe(second);
  });

  it("summarizes the currently selected import subset", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [
        {
          filename: "dup.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
        },
      ],
      importedFiles: [
        {
          filename: "dup.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "new.txt",
          mimeType: "text/plain",
          size: 4,
          category: null,
          notes: null,
          createdAt: null,
          contentBase64: "dGVzdA==",
        },
      ],
      conflictStrategy: "abort_on_conflict",
    });

    expect(
      summarizeUserFileImportSelection({
        plan,
        selectedSelectionKeys: [plan.items[0]!.selectionKey, plan.items[1]!.selectionKey],
      })
    ).toEqual({
      selectedCount: 2,
      selectedBytes: 5,
      duplicateSelectedCount: 1,
      blockedSelectedCount: 1,
      estimatedRestoreSeconds: 1,
      estimatedRestoreLabel: "约 1 秒",
      advice: ["当前勾选中包含重复附件，恢复前建议再次确认是否需要保留重复内容。"],
    });
  });
});
