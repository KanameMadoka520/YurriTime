import { describe, expect, it } from "vitest";
import { getStarterCustomRecordTemplates } from "./customRecordTemplates";
import {
  buildCustomRecordTemplateAiDraftHref,
  buildCustomRecordTemplateEntryHref,
  formatCustomRecordTemplateAiDraftText,
} from "./customRecordTemplateActions";

function getStarterTemplate(id: string) {
  const template = getStarterCustomRecordTemplates().find(
    item => item.id === id
  );
  if (!template) throw new Error(`Missing starter template ${id}`);
  return template;
}

describe("customRecordTemplateActions", () => {
  it("builds a local template entry href", () => {
    expect(
      buildCustomRecordTemplateEntryHref(
        getStarterTemplate("starter_reading_note")
      )
    ).toBe("/records?templateId=starter_reading_note");
  });

  it("formats an approval-first AI draft prompt from a record template", () => {
    const draftText = formatCustomRecordTemplateAiDraftText(
      getStarterTemplate("starter_reading_note")
    );

    expect(draftText).toContain("阅读笔记");
    expect(draftText).toContain("记录类型：reading");
    expect(draftText).toContain("书名/文章（title）");
    expect(draftText).toContain("摘录/启发（excerpt）");
    expect(draftText).toContain("生成后仍需我审批确认再写入");
  });

  it("builds an AI inbox-preview href without directly writing records", () => {
    const href = buildCustomRecordTemplateAiDraftHref(
      getStarterTemplate("starter_ai_plan_evidence")
    );
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/ai");
    expect(url.searchParams.get("section")).toBe("ai-natural-language-draft");
    expect(url.searchParams.get("action")).toBe("inbox-preview");
    expect(url.searchParams.get("autoRun")).toBe("1");
    expect(url.searchParams.get("draftText")).toContain("AI 计划执行证据");
    expect(url.searchParams.get("draftText")).toContain("审批确认");
  });
});
