import { describe, expect, it } from "vitest";
import {
  buildUserFileInventoryAiBackupPlanHref,
  formatUserFileInventoryCsv,
  formatUserFileInventoryJson,
  formatUserFileInventoryMarkdown,
} from "./userFileInventory";

describe("userFileInventory", () => {
  const files = [
    {
      id: 7,
      filename: 'review "notes".md',
      mimeType: "text/markdown",
      size: 2048,
      category: "notes",
      notes: "周复盘附件",
      createdAt: "2026-05-04T08:00:00.000Z",
    },
    {
      id: 8,
      filename: "screenshot.png",
      mimeType: "image/png",
      size: 1024,
      category: null,
      notes: "",
      createdAt: "2026-05-04T09:00:00.000Z",
    },
    {
      id: 9,
      filename: "ai-artifact.md",
      mimeType: "text/markdown",
      size: 512,
      category: "ai-artifact",
      notes:
        "AI 运行产物：runId=run_artifact_1，feature=file-workflow，step=2，title=执行摘要",
      createdAt: "2026-05-04T10:00:00.000Z",
    },
  ];

  it("formats attachment inventory as csv and markdown", () => {
    const csv = formatUserFileInventoryCsv(files);
    const markdown = formatUserFileInventoryMarkdown(files);

    expect(csv.split("\n")[0]).toContain('"filename"');
    expect(csv.split("\n")[0]).toContain('"sourceRunId"');
    expect(csv).toContain('"review ""notes"".md"');
    expect(csv).toContain('"notes"');
    expect(csv).toContain('"run_artifact_1"');
    expect(csv).toContain('"2"');
    expect(markdown).toContain("# YurriTime 附件清单");
    expect(markdown).toContain("- 附件数量：3 个");
    expect(markdown).toContain("- AI 来源附件：1 个");
    expect(markdown).toContain("未分类：1 个");
    expect(markdown).toContain('review "notes".md');
    expect(markdown).toContain("来源：ai-artifact / run_artifact_1");
  });

  it("can redact attachment notes from markdown diagnostics", () => {
    const markdown = formatUserFileInventoryMarkdown(files, {
      includeNotes: false,
    });

    expect(markdown).toContain("有备注");
    expect(markdown).not.toContain("周复盘附件");
  });

  it("formats attachment inventory as JSON without full notes", () => {
    const json = JSON.parse(
      formatUserFileInventoryJson(files, {
        generatedAt: "2026-05-04T10:00:00.000Z",
      })
    );

    expect(json).toMatchObject({
      schema: "yurritime.userFileInventory.v1",
      generatedAt: "2026-05-04T10:00:00.000Z",
      summary: {
        totalCount: 3,
        totalBytes: 3584,
        uncategorizedCount: 1,
        aiSourceCount: 1,
      },
      files: [
        expect.objectContaining({
          filename: 'review "notes".md',
          hasNotes: true,
        }),
        expect.objectContaining({
          filename: "screenshot.png",
          category: null,
          hasNotes: false,
        }),
        expect.objectContaining({
          filename: "ai-artifact.md",
          source: {
            kind: "ai-artifact",
            runId: "run_artifact_1",
            feature: "file-workflow",
            step: 2,
            title: "执行摘要",
          },
        }),
      ],
    });
    expect(formatUserFileInventoryJson(files)).not.toContain("周复盘附件");
  });

  it("builds an AI backup plan href for current attachments", () => {
    const href = buildUserFileInventoryAiBackupPlanHref(files);
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/ai");
    expect(url.searchParams.get("action")).toBe("inbox-preview");
    expect(url.searchParams.get("autoRun")).toBe("1");
    expect(url.searchParams.get("draftText")).toContain("附件备份与整理计划");
    expect(url.searchParams.get("draftText")).toContain("frp 外部访问");
  });
});
