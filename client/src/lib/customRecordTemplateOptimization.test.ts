import { describe, expect, it } from "vitest";
import { getStarterCustomRecordTemplates } from "./customRecordTemplates";
import {
  buildCustomRecordTemplateOptimizationHref,
  formatCustomRecordTemplateOptimizationDraftText,
} from "./customRecordTemplateOptimization";

describe("customRecordTemplateOptimization", () => {
  it("formats a template improvement prompt with quality context", () => {
    const template = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_reading_note"
    );
    expect(template).toBeTruthy();

    const draft = formatCustomRecordTemplateOptimizationDraftText(template!);
    expect(draft).toContain("优化 YurriTime 自定义记录模板「阅读笔记」");
    expect(draft).toContain("当前质量评分");
    expect(draft).toContain("现有字段");
    expect(draft).toContain("等待我审批");
  });

  it("builds an approval-first optimization href", () => {
    const template = getStarterCustomRecordTemplates()[0];
    const href = buildCustomRecordTemplateOptimizationHref(template);
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/ai");
    expect(url.searchParams.get("action")).toBe("inbox-preview");
    expect(url.searchParams.get("autoRun")).toBe("1");
    expect(url.searchParams.get("draftText")).toContain(template.name);
    expect(url.searchParams.get("draftText")).toContain("可导入模板 JSON");
  });
});
