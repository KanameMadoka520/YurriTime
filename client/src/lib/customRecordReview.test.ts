import { describe, expect, it } from "vitest";
import type { CustomRecordTemplate } from "./customRecordTemplates";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildCurrentCustomTagDistribution,
  buildCurrentCustomTemplateDistribution,
  buildCurrentCustomTypeDistribution,
  buildCustomRecordReviewInsights,
  buildCustomRecordReviewSeries,
} from "./customRecordReview";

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

const moodTemplate: CustomRecordTemplate = {
  id: "template_mood",
  name: "心情签到",
  description: "",
  recordType: "mood",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: [],
  fields: [],
};

describe("custom record review analytics", () => {
  it("builds per-bucket series with active days and template coverage", () => {
    const rows = buildCustomRecordReviewSeries(
      [
        {
          date: "2026-04-02",
          recordType: "mood",
          value: 4,
          tags: ["journal", "happy"],
          notes: buildStructuredCustomRecordNotes(
            moodTemplate,
            { mood: "good" },
            "状态不错"
          ),
        },
        {
          date: "2026-04-02",
          recordType: "mood",
          value: null,
          tags: ["journal"],
          notes: "普通记录",
        },
        {
          date: "2026-04-10",
          recordType: "workout",
          value: 8,
          tags: ["health"],
          notes: "",
        },
      ],
      buckets,
      "all"
    );

    expect(rows[0]).toMatchObject({
      entries: 2,
      numericCount: 1,
      numericTotal: 4,
      avgValue: 4,
      activeDays: 1,
      templateEntries: 1,
      freeformEntries: 1,
    });
    expect(rows[1]).toMatchObject({
      entries: 1,
      numericCount: 1,
      numericTotal: 8,
      avgValue: 8,
      activeDays: 1,
      templateEntries: 0,
      freeformEntries: 1,
    });
  });

  it("builds current-period type, tag, and template distributions", () => {
    const records = [
      {
        date: "2026-04-09",
        recordType: "mood",
        value: 3,
        tags: ["journal", "sleep"],
        notes: buildStructuredCustomRecordNotes(
          moodTemplate,
          { mood: "ok" },
          ""
        ),
      },
      {
        date: "2026-04-10",
        recordType: "mood",
        value: 5,
        tags: ["journal"],
        notes: "自由记录",
      },
      {
        date: "2026-04-11",
        recordType: "workout",
        value: 10,
        tags: ["health"],
        notes: "",
      },
    ];

    expect(buildCurrentCustomTypeDistribution(records, buckets)).toEqual([
      { recordType: "mood", count: 2 },
      { recordType: "workout", count: 1 },
    ]);
    expect(buildCurrentCustomTagDistribution(records, buckets, "mood")).toEqual(
      [
        { tag: "journal", count: 2 },
        { tag: "sleep", count: 1 },
      ]
    );
    expect(
      buildCurrentCustomTemplateDistribution(records, buckets, "all")
    ).toEqual([{ templateName: "心情签到", count: 1 }]);
  });

  it("builds AI review hints from custom record template coverage", () => {
    const records = [
      {
        date: "2026-04-09",
        recordType: "mood",
        value: 3,
        tags: ["journal", "sleep"],
        notes: buildStructuredCustomRecordNotes(
          moodTemplate,
          { mood: "ok" },
          ""
        ),
      },
      {
        date: "2026-04-10",
        recordType: "mood",
        value: 5,
        tags: ["journal"],
        notes: "自由记录",
      },
      {
        date: "2026-04-11",
        recordType: "workout",
        value: 10,
        tags: ["health"],
        notes: "",
      },
    ];

    const insights = buildCustomRecordReviewInsights(records, buckets, "all");

    expect(insights.currentTemplateCoverage).toBeCloseTo(33.33, 1);
    expect(insights.freeformEntries).toBe(2);
    expect(insights.templateEntries).toBe(1);
    expect(insights.topRecordType).toEqual({ recordType: "mood", count: 2 });
    expect(insights.topTemplate).toEqual({
      templateName: "心情签到",
      count: 1,
    });
    expect(insights.suggestedFocuses.join("\n")).toContain("模板覆盖率");
    expect(insights.suggestedFocuses.join("\n")).toContain("热门标签");
  });
});
