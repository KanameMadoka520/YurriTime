import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildAiInsightSeries,
  buildCurrentAiFocusDistribution,
  isAiInsightRecordType,
  listRecentAiInsightRecords,
} from "./aiInsightReview";

const buckets = [
  {
    key: "bucket_1",
    label: "04/01",
    rangeLabel: "04/01 - 04/07",
    start: new Date("2026-04-01T00:00:00.000Z"),
    end: new Date("2026-04-08T00:00:00.000Z"),
  },
  {
    key: "bucket_2",
    label: "04/08",
    rangeLabel: "04/08 - 04/14",
    start: new Date("2026-04-08T00:00:00.000Z"),
    end: new Date("2026-04-15T00:00:00.000Z"),
  },
];

describe("aiInsightReview", () => {
  it("identifies ai insight record types", () => {
    expect(isAiInsightRecordType("ai-weekly-review")).toBe(true);
    expect(isAiInsightRecordType("ai-weekly-plan")).toBe(true);
    expect(isAiInsightRecordType("weight")).toBe(false);
  });

  it("builds review/plan series and focus distribution", () => {
    const records = [
      {
        id: 1,
        date: "2026-04-03",
        title: "AI 周复盘",
        recordType: "ai-weekly-review",
        tags: ["ai", "review", "week", "睡眠", "节奏"],
        notes: buildStructuredCustomRecordNotes(
          {
            id: "starter_ai_weekly_review",
            name: "AI 周复盘",
            description: "",
            recordType: "ai-weekly-review",
            defaultTitle: "AI 周复盘",
            defaultUnit: "",
            defaultTags: ["ai", "review", "week"],
            fields: [],
          },
          {},
          "最近一周整体节奏不错"
        ),
      },
      {
        id: 2,
        date: "2026-04-09",
        title: "AI 周计划",
        recordType: "ai-weekly-plan",
        tags: ["ai", "plan", "week", "算法"],
        notes: "下周计划",
      },
      {
        id: 3,
        date: "2026-04-10",
        title: "AI 月复盘",
        recordType: "ai-monthly-review",
        tags: ["ai", "review", "month", "睡眠"],
        notes: "本月复盘",
      },
    ];

    const series = buildAiInsightSeries(records, buckets);
    expect(series[0]).toMatchObject({
      reviewEntries: 1,
      planEntries: 0,
      totalEntries: 1,
      activeDays: 1,
    });
    expect(series[1]).toMatchObject({
      reviewEntries: 1,
      planEntries: 1,
      totalEntries: 2,
      activeDays: 2,
    });

    expect(buildCurrentAiFocusDistribution(records, buckets)).toEqual([
      { tag: "睡眠", count: 1 },
    ]);
  });

  it("lists recent ai insight records with plain summary", () => {
    const items = listRecentAiInsightRecords([
      {
        id: 1,
        date: "2026-04-08",
        createdAt: "2026-04-08T08:00:00.000Z",
        title: "AI 周计划",
        recordType: "ai-weekly-plan",
        tags: ["ai", "plan"],
        notes: "第一行\n第二行\n第三行",
      },
      {
        id: 2,
        date: "2026-04-09",
        createdAt: "2026-04-09T08:00:00.000Z",
        title: "普通记录",
        recordType: "weight",
        tags: [],
        notes: "",
      },
    ]);

    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe("AI 周计划");
    expect(items[0]?.summary).toContain("第一行");
  });
});
