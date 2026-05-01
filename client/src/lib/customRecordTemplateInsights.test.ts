import { describe, expect, it } from "vitest";
import {
  buildCustomRecordPayloadFromTemplate,
  getStarterCustomRecordTemplates,
} from "./customRecordTemplates";
import {
  buildCustomRecordTemplateRecommendations,
  getCustomRecordTemplateUsageStats,
  normalizeCustomRecordType,
  summarizeCustomRecordTemplateUsage,
} from "./customRecordTemplateInsights";

const NOW = "2026-05-01T12:00:00.000Z";

function getStarter(id: string) {
  const template = getStarterCustomRecordTemplates().find(
    item => item.id === id
  );
  if (!template) throw new Error(`missing starter ${id}`);
  return template;
}

describe("customRecordTemplateInsights", () => {
  it("normalizes record type keys for matching", () => {
    expect(normalizeCustomRecordType(" Reading ")).toBe("reading");
    expect(normalizeCustomRecordType(null)).toBe("");
  });

  it("counts structured template usage and field coverage", () => {
    const reading = getStarter("starter_reading_note");
    const payload = buildCustomRecordPayloadFromTemplate({
      template: reading,
      date: "2026-04-30",
      values: {
        title: "数据库论文",
        pages: 18,
        topic: "database",
        excerpt: "索引策略值得复盘",
      },
      userNotes: "重点看查询规划",
    });

    const stats = getCustomRecordTemplateUsageStats({
      templates: [reading],
      records: [
        {
          id: 1,
          ...payload,
          createdAt: "2026-04-30T10:00:00.000Z",
        },
      ],
      now: NOW,
    });

    expect(stats[0]).toMatchObject({
      count: 1,
      structuredCount: 1,
      unstructuredCount: 0,
      recentCount: 1,
      lastUsedAt: "2026-04-30",
      fieldCoverageRatio: 1,
      requiredFieldCoverageRatio: 1,
    });
  });

  it("matches legacy unstructured records by record type", () => {
    const mood = getStarter("starter_mood_checkin");
    const stats = getCustomRecordTemplateUsageStats({
      templates: [mood],
      records: [
        {
          id: 2,
          date: "2026-04-28",
          createdAt: "2026-04-28T20:00:00.000Z",
          recordType: "mood",
          title: "情绪记录",
          value: 6,
          unit: "score",
          tags: ["health"],
          notes: "没有结构化元数据",
        },
      ],
      now: NOW,
    });

    expect(stats[0].count).toBe(1);
    expect(stats[0].structuredCount).toBe(0);
    expect(stats[0].unstructuredCount).toBe(1);
  });

  it("summarizes coverage and record types without templates", () => {
    const reading = getStarter("starter_reading_note");
    const summary = summarizeCustomRecordTemplateUsage({
      templates: [reading],
      records: [
        {
          id: 3,
          date: "2026-04-29",
          recordType: "reading",
          title: "读书",
          notes: "legacy",
        },
        {
          id: 4,
          date: "2026-04-29",
          recordType: "garden",
          title: "浇水",
          notes: "没有模板",
        },
      ],
      now: NOW,
    });

    expect(summary.totalTemplates).toBe(1);
    expect(summary.usedTemplates).toBe(1);
    expect(summary.unusedTemplates).toBe(0);
    expect(summary.structuredRecordCount).toBe(0);
    expect(summary.unstructuredRecordCount).toBe(2);
    expect(summary.recordTypesWithoutTemplate).toEqual(["garden"]);
  });

  it("recommends structure, creation, stale reuse, and starter usage", () => {
    const reading = getStarter("starter_reading_note");
    const mood = getStarter("starter_mood_checkin");
    const project = getStarter("starter_project");
    const recommendations = buildCustomRecordTemplateRecommendations({
      templates: [reading, mood, project],
      records: [
        {
          id: 5,
          date: "2026-03-20",
          createdAt: "2026-03-20T10:00:00.000Z",
          recordType: "project",
          title: "旧项目节点",
          notes: buildCustomRecordPayloadFromTemplate({
            template: project,
            date: "2026-03-20",
            values: {
              milestone: "旧项目节点",
              status: "doing",
              impact: "推进过",
              next_step: "继续",
            },
            userNotes: "历史记录",
          }).notes,
        },
        {
          id: 6,
          date: "2026-04-29",
          recordType: "reading",
          title: "读论文",
          notes: "legacy 1",
        },
        {
          id: 7,
          date: "2026-04-30",
          recordType: "reading",
          title: "读书",
          notes: "legacy 2",
        },
        {
          id: 8,
          date: "2026-04-30",
          recordType: "garden",
          title: "浇水",
          notes: "没有模板 1",
        },
        {
          id: 9,
          date: "2026-05-01",
          recordType: "garden",
          title: "施肥",
          notes: "没有模板 2",
        },
      ],
      now: NOW,
      limit: 10,
    });

    expect(
      recommendations.some(item => item.kind === "structure-existing")
    ).toBe(true);
    expect(recommendations.some(item => item.kind === "create-template")).toBe(
      true
    );
    expect(recommendations.some(item => item.kind === "reuse-stale")).toBe(
      true
    );
    expect(
      recommendations.some(
        item => item.kind === "use-starter" && item.templateId === mood.id
      )
    ).toBe(true);
  });
});
