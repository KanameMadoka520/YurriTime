import { describe, expect, it } from "vitest";
import {
  appendAttachmentRestoreHistoryRecord,
  clearAttachmentRestoreHistory,
  formatAttachmentRestoreSourceLabel,
  parseAttachmentRestoreHistory,
  resolveAttachmentRestoreReplayCategories,
  resolveAttachmentRestoreReplaySelection,
  serializeAttachmentRestoreHistory,
  summarizeAttachmentRestoreHistoryRecord,
  trimAttachmentRestoreHistory,
} from "./dataSafety";
import { planUserFilePackageImport } from "./filePackages";

describe("dataSafety", () => {
  it("appends and round-trips attachment restore history", () => {
    const history = appendAttachmentRestoreHistoryRecord([], {
      sourceFileName: "bundle.json",
      packageSource: "bundle",
      restoredCount: 3,
      skippedCount: 1,
      failedCount: 0,
      selectedCategories: ["notes", "screenshots"],
      restoredFiles: ["a.txt", "b.txt"],
      restoredFingerprints: [
        "a::text/plain::1::notes::",
        "b::text/plain::2::::",
      ],
      restoredAiArtifactSources: [
        {
          filename: "a.txt",
          runId: "run_artifact_1",
          step: 2,
          title: "执行摘要",
        },
      ],
      createdAt: "2026-04-14T08:00:00.000Z",
    });

    expect(history[0]).toMatchObject({
      sourceFileName: "bundle.json",
      packageSource: "bundle",
      restoredCount: 3,
      skippedCount: 1,
      failedCount: 0,
      restoredFingerprints: [
        "a::text/plain::1::notes::",
        "b::text/plain::2::::",
      ],
      restoredAiArtifactSources: [
        {
          filename: "a.txt",
          runId: "run_artifact_1",
          step: 2,
          title: "执行摘要",
        },
      ],
    });
    expect(
      parseAttachmentRestoreHistory(serializeAttachmentRestoreHistory(history))
    ).toEqual(history);
  });

  it("parses old attachment restore history without replay fingerprints", () => {
    const parsed = parseAttachmentRestoreHistory(
      JSON.stringify([
        {
          id: "attachment_restore_1",
          sourceFileName: "bundle.json",
          packageSource: "bundle",
          restoredCount: 2,
          skippedCount: 0,
          failedCount: 0,
          selectedCategories: ["notes"],
          restoredFiles: ["a.txt", "b.txt"],
          createdAt: "2026-04-14T08:00:00.000Z",
        },
      ])
    );

    expect(parsed[0]?.restoredFingerprints).toEqual([]);
  });

  it("formats attachment restore source labels", () => {
    expect(formatAttachmentRestoreSourceLabel("bundle")).toBe("多文件备份包");
    expect(formatAttachmentRestoreSourceLabel("single")).toBe("单文件备份包");
  });

  it("summarizes attachment restore history with replay mode and status", () => {
    expect(
      summarizeAttachmentRestoreHistoryRecord({
        id: "attachment_restore_1",
        sourceFileName: "bundle.json",
        packageSource: "bundle",
        restoredCount: 2,
        skippedCount: 1,
        failedCount: 0,
        selectedCategories: ["notes"],
        restoredFiles: ["a.txt", "b.txt"],
        restoredFingerprints: [
          "a.txt::text/plain::1::notes::::1111111111111111",
          "b.txt::text/plain::1::notes::::2222222222222222",
        ],
        createdAt: "2026-04-14T08:00:00.000Z",
      })
    ).toEqual({
      replayMode: "fingerprint",
      replayModeLabel: "内容指纹回放",
      riskLevel: "warning",
      riskLabel: "需复核",
      advice: [
        "可优先使用内容指纹回放，能降低重名文件误选风险。",
        "存在跳过项，回放前确认是否因为重复文件、分类筛选或手动取消造成。",
      ],
      statusLabel: "部分跳过",
      statusDescription: "共处理 3 个，恢复 2 个，跳过 1 个，失败 0 个。",
      restoredFileLabel: "a.txt 等 2 个文件",
      totalAttempted: 3,
    });

    expect(
      summarizeAttachmentRestoreHistoryRecord({
        id: "attachment_restore_2",
        sourceFileName: "legacy.json",
        packageSource: "single",
        restoredCount: 0,
        skippedCount: 0,
        failedCount: 1,
        selectedCategories: [],
        restoredFiles: [],
        restoredFingerprints: [],
        createdAt: "2026-04-14T09:00:00.000Z",
      })
    ).toMatchObject({
      replayMode: "filename",
      replayModeLabel: "文件名回放",
      riskLevel: "action",
      riskLabel: "需处理",
      advice: expect.arrayContaining([
        "只能按文件名回放，遇到重名文件或旧备份包时需要人工复核。",
        "存在恢复失败项，建议重新检查备份包、附件目录权限和浏览器下载限制。",
      ]),
      statusLabel: "恢复失败",
      restoredFileLabel: "未保存文件名",
    });
  });

  it("normalizes replay categories against the currently available category keys", () => {
    expect(
      resolveAttachmentRestoreReplayCategories({
        selectedCategories: ["notes", "screenshots"],
        availableCategoryKeys: ["notes", "__uncategorized__"],
      })
    ).toEqual({
      selectedCategories: ["notes"],
      hasExplicitCategoryFilter: true,
      hasAnyMatchedCategory: true,
      missingCount: 1,
    });
    expect(
      resolveAttachmentRestoreReplayCategories({
        selectedCategories: [],
        availableCategoryKeys: ["notes"],
      })
    ).toEqual({
      selectedCategories: [],
      hasExplicitCategoryFilter: false,
      hasAnyMatchedCategory: false,
      missingCount: 0,
    });
  });

  it("trims and clears attachment restore history", () => {
    const history = [
      ...appendAttachmentRestoreHistoryRecord([], {
        sourceFileName: "b.json",
        packageSource: "single",
        restoredCount: 1,
        skippedCount: 0,
        failedCount: 0,
        selectedCategories: [],
        restoredFiles: ["b.txt"],
        restoredFingerprints: ["b::text/plain::1::::"],
        createdAt: "2026-04-14T09:00:00.000Z",
      }),
      ...appendAttachmentRestoreHistoryRecord([], {
        sourceFileName: "a.json",
        packageSource: "bundle",
        restoredCount: 2,
        skippedCount: 1,
        failedCount: 0,
        selectedCategories: ["notes"],
        restoredFiles: ["a.txt"],
        restoredFingerprints: ["a::text/plain::1::notes::"],
        createdAt: "2026-04-14T08:00:00.000Z",
      }),
    ];

    expect(trimAttachmentRestoreHistory(history, 1)).toHaveLength(1);
    expect(clearAttachmentRestoreHistory()).toEqual([]);
  });

  it("caps attachment restore history to the maximum length", () => {
    let history = clearAttachmentRestoreHistory();

    for (let index = 0; index < 25; index += 1) {
      history = appendAttachmentRestoreHistoryRecord(history, {
        sourceFileName: `bundle-${index}.json`,
        packageSource: "bundle",
        restoredCount: 1,
        skippedCount: 0,
        failedCount: 0,
        selectedCategories: [],
        restoredFiles: [`file-${index}.txt`],
        restoredFingerprints: [`file-${index}.txt::text/plain::1::::`],
        createdAt: `2026-04-14T08:${String(index).padStart(2, "0")}:00.000Z`,
      });
    }

    expect(history).toHaveLength(20);
    expect(history[0]?.sourceFileName).toBe("bundle-24.json");
  });

  it("replays attachment selection by fingerprint for duplicate filenames", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: [
        {
          filename: "report.pdf",
          mimeType: "application/pdf",
          size: 10,
          category: "notes",
          notes: "first::with delimiter",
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

    const replay = resolveAttachmentRestoreReplaySelection({
      plan,
      replay: {
        sourceFileName: "bundle.json",
        restoredFiles: ["report.pdf"],
        restoredFingerprints: [plan.items[1]!.replayFingerprint],
      },
      skipDuplicateImports: true,
      currentSourceFileName: "bundle.json",
    });

    expect(replay).toMatchObject({
      selectedSelectionKeys: [plan.items[1]!.selectionKey],
      duplicateBlockedCount: 0,
      missingCount: 0,
      sourceMismatch: false,
      matchMode: "fingerprint",
    });
  });

  it("falls back to filename replay for legacy history and reports mismatch details", () => {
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
      deduplicate: true,
    });

    const replay = resolveAttachmentRestoreReplaySelection({
      plan,
      replay: {
        sourceFileName: "old-bundle.json",
        restoredFiles: ["a.txt", "missing.txt"],
        restoredFingerprints: [],
      },
      skipDuplicateImports: true,
      currentSourceFileName: "current-bundle.json",
    });

    expect(replay).toMatchObject({
      selectedSelectionKeys: [],
      duplicateBlockedCount: 1,
      missingCount: 1,
      sourceMismatch: true,
      matchMode: "filename",
    });
  });

  it("falls back to filename replay when legacy metadata-only fingerprints are present", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: [
        {
          filename: "legacy.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "YQ==",
        },
      ],
      deduplicate: false,
    });

    const replay = resolveAttachmentRestoreReplaySelection({
      plan,
      replay: {
        sourceFileName: "legacy-bundle.json",
        restoredFiles: ["legacy.txt"],
        restoredFingerprints: [plan.items[0]!.fingerprint],
      },
      skipDuplicateImports: true,
      currentSourceFileName: "legacy-bundle.json",
    });

    expect(replay).toMatchObject({
      selectedSelectionKeys: [plan.items[0]!.selectionKey],
      duplicateBlockedCount: 0,
      missingCount: 0,
      matchMode: "filename",
    });
  });

  it("uses content-aware replay fingerprints for same metadata files", () => {
    const plan = planUserFilePackageImport({
      existingFiles: [],
      importedFiles: [
        {
          filename: "same.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: "same-meta",
          createdAt: null,
          contentBase64: "YQ==",
        },
        {
          filename: "same.txt",
          mimeType: "text/plain",
          size: 1,
          category: "notes",
          notes: "same-meta",
          createdAt: null,
          contentBase64: "Yg==",
        },
      ],
      deduplicate: false,
    });

    const replay = resolveAttachmentRestoreReplaySelection({
      plan,
      replay: {
        sourceFileName: "bundle.json",
        restoredFiles: ["same.txt"],
        restoredFingerprints: [plan.items[1]!.replayFingerprint],
      },
      skipDuplicateImports: true,
      currentSourceFileName: "bundle.json",
    });

    expect(replay.selectedSelectionKeys).toEqual([plan.items[1]!.selectionKey]);
    expect(plan.items[0]!.fingerprint).toBe(plan.items[1]!.fingerprint);
    expect(plan.items[0]!.replayFingerprint).not.toBe(
      plan.items[1]!.replayFingerprint
    );
  });
});
