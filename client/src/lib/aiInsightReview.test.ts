import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildAiInsightLoopInsights,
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

  it("builds current-period AI review/plan loop insights", () => {
    const structuredReviewNotes = buildStructuredCustomRecordNotes(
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
      { focus: "睡眠", source_run_id: "run_review_1" },
      "本周睡眠波动较大"
    );

    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周复盘",
          recordType: "ai-weekly-review",
          tags: ["ai", "review", "week", "睡眠"],
          notes: structuredReviewNotes,
        },
        {
          id: 2,
          date: "2026-04-10",
          createdAt: "2026-04-10T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week"],
          notes: "下周把训练提前并保留恢复窗口。",
        },
      ],
      buckets
    );

    expect(insights).toMatchObject({
      status: "balanced",
      reviewEntries: 1,
      planEntries: 1,
      totalEntries: 2,
      structuredEntries: 1,
      freeformEntries: 1,
      latestReview: {
        title: "AI 周复盘",
        summary: "本周睡眠波动较大",
      },
      latestPlan: {
        title: "AI 周计划",
      },
      topFocus: {
        tag: "睡眠",
        count: 1,
      },
    });
    expect(insights.structuredCoverage).toBe(50);
    expect(insights.suggestedFollowUps.join("\n")).toContain("AI 闭环已形成");
    expect(insights.suggestedFollowUps.join("\n")).toContain(
      "结构化覆盖率 50%"
    );
  });

  it("recognizes review-only and plan-only AI loop states", () => {
    expect(
      buildAiInsightLoopInsights(
        [
          {
            id: 1,
            date: "2026-04-09",
            title: "AI 周复盘",
            recordType: "ai-weekly-review",
            tags: ["ai", "review", "week"],
            notes: "本周复盘",
          },
        ],
        buckets
      ).status
    ).toBe("needs-plan");

    expect(
      buildAiInsightLoopInsights(
        [
          {
            id: 2,
            date: "2026-04-09",
            title: "AI 日计划",
            recordType: "ai-daily-plan",
            tags: ["ai", "plan", "day"],
            notes: "今天计划",
          },
        ],
        buckets
      ).status
    ).toBe("needs-review");
  });

  it("tracks follow-up records after the latest AI plan", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "project"],
          notes: "围绕项目推进生成计划",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T09:00:00.000Z",
          title: "完成后端整理",
          recordType: "project",
          tags: ["project", "backend"],
          notes: "按计划完成后端整理。",
        },
        {
          id: 3,
          date: "2026-04-08",
          createdAt: "2026-04-08T09:00:00.000Z",
          title: "计划前记录",
          recordType: "project",
          tags: ["project"],
          notes: "计划前的旧记录不算跟进。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights.planFollowThrough).toMatchObject({
      status: "active",
      planAgeDays: 1,
      followUpRecords: 1,
      followUpActiveDays: 1,
      matchingTags: ["project"],
      latestFollowUp: {
        title: "完成后端整理",
        recordType: "project",
      },
    });
    expect(insights.suggestedFollowUps.join("\n")).toContain(
      "最新 AI 计划后已有 1 条后续记录"
    );
  });

  it("marks new plans as waiting and old plans without follow-up as stale", () => {
    expect(
      buildAiInsightLoopInsights(
        [
          {
            id: 1,
            date: "2026-04-10",
            createdAt: "2026-04-10T08:00:00.000Z",
            title: "AI 日计划",
            recordType: "ai-daily-plan",
            tags: ["ai", "plan", "day"],
            notes: "今天计划",
          },
        ],
        buckets,
        { now: "2026-04-10T12:00:00.000Z" }
      ).planFollowThrough.status
    ).toBe("waiting");

    const staleInsights = buildAiInsightLoopInsights(
      [
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week"],
          notes: "本周计划",
        },
      ],
      buckets,
      { now: "2026-04-12T12:00:00.000Z" }
    );

    expect(staleInsights.planFollowThrough).toMatchObject({
      status: "stale",
      planAgeDays: 3,
      followUpRecords: 0,
    });
    expect(staleInsights.suggestedFollowUps.join("\n")).toContain(
      "建议做一次偏差/风险检查"
    );
  });
});
