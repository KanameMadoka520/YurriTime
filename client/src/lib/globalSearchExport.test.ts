import { describe, expect, it } from "vitest";
import { getStarterCustomRecordTemplates } from "./customRecordTemplates";
import { buildGlobalSearchSections } from "./globalSearch";
import {
  buildGlobalSearchAiSummaryHref,
  formatGlobalSearchResultsCsv,
  formatGlobalSearchSummaryMarkdown,
} from "./globalSearchExport";

describe("globalSearchExport", () => {
  it("formats markdown, csv, and an approval-first AI summary href", () => {
    const sections = buildGlobalSearchSections({
      query: "阅读",
      runs: [],
      customRecords: [
        {
          id: 9,
          date: "2026-05-04",
          createdAt: "2026-05-04T08:00:00.000Z",
          title: "阅读论文",
          recordType: "reading",
          value: 12,
          unit: "pages",
          tags: ["learning"],
          notes: "缓存一致性摘录",
        },
      ],
      templates: getStarterCustomRecordTemplates(),
      files: [
        {
          id: 3,
          filename: "reading-notes.md",
          mimeType: "text/markdown",
          category: "notes",
          notes: "阅读摘录",
          createdAt: "2026-05-04T08:00:00.000Z",
        },
      ],
      problems: [],
      contests: [],
    });
    const totalCount = sections.reduce(
      (total, section) => total + section.items.length,
      0
    );

    const markdown = formatGlobalSearchSummaryMarkdown({
      query: "阅读",
      sections,
      totalCount,
    });
    const csv = formatGlobalSearchResultsCsv({
      query: "阅读",
      sections,
      totalCount,
    });
    const href = buildGlobalSearchAiSummaryHref({
      query: "阅读",
      sections,
      totalCount,
    });
    const url = new URL(href, "https://example.test");

    expect(markdown).toContain("# YurriTime 搜索结果摘要");
    expect(markdown).toContain("- 关键词：阅读");
    expect(markdown).toContain("阅读论文");
    expect(markdown).toContain("动作：AI 复盘");
    expect(csv.split("\n")[0]).toContain('"section"');
    expect(csv).toContain('"阅读论文"');
    expect(csv).toContain('"AI 复盘"');
    expect(url.pathname).toBe("/ai");
    expect(url.searchParams.get("action")).toBe("inbox-preview");
    expect(url.searchParams.get("autoRun")).toBe("1");
    expect(url.searchParams.get("draftText")).toContain("搜索结果摘要");
    expect(url.searchParams.get("draftText")).toContain("不要臆造");
  });

  it("includes the active section title in markdown summaries when provided", () => {
    const markdown = formatGlobalSearchSummaryMarkdown({
      query: "",
      sections: [
        {
          key: "runs",
          title: "AI Runs",
          items: [
            {
              id: "run_1",
              kind: "ai-run",
              title: "运行一",
              subtitle: "测试",
              href: "/ai?runId=run_1",
              badge: "AI Runs",
            },
          ],
        },
      ],
      totalCount: 1,
      activeSectionTitle: "AI Runs",
    });

    expect(markdown).toContain("- 当前分组：AI Runs");
  });
});
