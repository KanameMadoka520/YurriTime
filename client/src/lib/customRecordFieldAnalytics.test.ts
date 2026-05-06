import { describe, expect, it } from "vitest";
import type { CustomRecordTemplate } from "./customRecordTemplates";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildTemplateFieldBucketTrend,
  buildTemplateFieldAnalytics,
  countStructuredTemplateRecords,
} from "./customRecordFieldAnalytics";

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

const workoutTemplate: CustomRecordTemplate = {
  id: "template_workout",
  name: "训练记录",
  description: "",
  recordType: "workout",
  defaultTitle: "训练",
  defaultUnit: "km",
  defaultTags: [],
  fields: [
    {
      id: "field_distance",
      key: "distance",
      label: "距离",
      type: "number",
      slot: "value",
      required: false,
      placeholder: "",
      defaultValue: "",
      options: [],
    },
    {
      id: "field_feeling",
      key: "feeling",
      label: "状态",
      type: "select",
      slot: "meta",
      required: false,
      placeholder: "",
      defaultValue: "",
      options: ["轻松", "吃力"],
    },
    {
      id: "field_tags",
      key: "focus_tags",
      label: "关注点",
      type: "tags",
      slot: "meta",
      required: false,
      placeholder: "",
      defaultValue: "",
      options: [],
    },
  ],
};

describe("custom record field analytics", () => {
  it("counts structured records by template", () => {
    const counts = countStructuredTemplateRecords([
      {
        id: 1,
        date: "2026-04-01",
        title: "训练 A",
        notes: buildStructuredCustomRecordNotes(
          workoutTemplate,
          { distance: 5 },
          ""
        ),
      },
      {
        id: 2,
        date: "2026-04-02",
        title: "训练 B",
        notes: "普通备注",
      },
      {
        id: 3,
        date: "2026-04-03",
        title: "训练 C",
        notes: buildStructuredCustomRecordNotes(
          workoutTemplate,
          { distance: 8 },
          ""
        ),
      },
    ]);

    expect(counts.get("template_workout")).toBe(2);
  });

  it("builds numeric trend and recent entries for template fields", () => {
    const analytics = buildTemplateFieldAnalytics(
      [
        {
          id: 1,
          date: "2026-04-01",
          title: "训练 A",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 5, feeling: "轻松" },
            ""
          ),
        },
        {
          id: 2,
          date: "2026-04-02",
          title: "训练 B",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 7, feeling: "吃力" },
            ""
          ),
        },
        {
          id: 3,
          date: "2026-04-02",
          title: "训练 C",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 9, feeling: "吃力" },
            ""
          ),
        },
      ],
      workoutTemplate,
      "distance"
    );

    expect(analytics).not.toBeNull();
    expect(analytics?.totalRecords).toBe(3);
    expect(analytics?.filledCount).toBe(3);
    expect(analytics?.latestValueText).toBe("9");
    expect(analytics?.numericSummary?.average).toBe(7);
    expect(analytics?.numericSummary?.min).toBe(5);
    expect(analytics?.numericSummary?.max).toBe(9);
    expect(analytics?.numericSummary?.points).toEqual([
      { date: "2026-04-01", label: "04-01", value: 5, count: 1 },
      { date: "2026-04-02", label: "04-02", value: 8, count: 2 },
    ]);
    expect(analytics?.quality).toMatchObject({
      status: "ok",
      label: "字段稳定",
      trendLabel: "数值上升 3.0",
    });
  });

  it("builds distribution data for non-numeric fields", () => {
    const analytics = buildTemplateFieldAnalytics(
      [
        {
          id: 1,
          date: "2026-04-01",
          title: "训练 A",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: ["耐力", "节奏"] },
            ""
          ),
        },
        {
          id: 2,
          date: "2026-04-02",
          title: "训练 B",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: ["节奏"] },
            ""
          ),
        },
      ],
      workoutTemplate,
      "focus_tags"
    );

    expect(analytics?.distribution).toEqual([
      { label: "节奏", count: 2 },
      { label: "耐力", count: 1 },
    ]);
    expect(analytics?.recentEntries[0]?.valueText).toBe("节奏");
  });

  it("flags low field coverage before using it in reviews", () => {
    const analytics = buildTemplateFieldAnalytics(
      [
        {
          id: 1,
          date: "2026-04-01",
          title: "训练 A",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 5 },
            ""
          ),
        },
        {
          id: 2,
          date: "2026-04-02",
          title: "训练 B",
          notes: buildStructuredCustomRecordNotes(workoutTemplate, {}, ""),
        },
        {
          id: 3,
          date: "2026-04-03",
          title: "训练 C",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: null },
            ""
          ),
        },
      ],
      workoutTemplate,
      "distance"
    );

    expect(analytics?.coverageRate).toBeCloseTo(33.33, 1);
    expect(analytics?.quality).toMatchObject({
      status: "action",
      label: "覆盖不足",
      trendLabel: null,
    });
    expect(analytics?.quality.summary).toContain("复盘结论容易偏差");
    expect(analytics?.missingEntries).toEqual([
      {
        id: 3,
        date: "2026-04-03",
        title: "训练 C",
      },
      {
        id: 2,
        date: "2026-04-02",
        title: "训练 B",
      },
    ]);
  });

  it("builds weekly/monthly bucket trends for template fields", () => {
    const trend = buildTemplateFieldBucketTrend(
      [
        {
          id: 1,
          date: "2026-04-02",
          title: "训练 A",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 5, feeling: "轻松" },
            ""
          ),
        },
        {
          id: 2,
          date: "2026-04-03",
          title: "训练 B",
          notes: buildStructuredCustomRecordNotes(workoutTemplate, {}, ""),
        },
        {
          id: 3,
          date: "2026-04-09",
          title: "训练 C",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 7, feeling: "吃力" },
            ""
          ),
        },
        {
          id: 4,
          date: "2026-04-10",
          title: "训练 D",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { distance: 9, feeling: "吃力" },
            ""
          ),
        },
      ],
      workoutTemplate,
      "distance",
      buckets
    );

    expect(trend).not.toBeNull();
    expect(trend?.[0]).toMatchObject({
      label: "04/01",
      totalRecords: 2,
      filledCount: 1,
      coverageRate: 50,
      numericCount: 1,
      numericTotal: 5,
      averageValue: 5,
      latestValueText: "5",
    });
    expect(trend?.[1]).toMatchObject({
      label: "04/08",
      totalRecords: 2,
      filledCount: 2,
      coverageRate: 100,
      numericCount: 2,
      numericTotal: 16,
      averageValue: 8,
      latestValueText: "9",
    });
  });

  it("builds non-numeric bucket distributions and ignores empty values", () => {
    const trend = buildTemplateFieldBucketTrend(
      [
        {
          id: 1,
          date: "2026-04-02",
          title: "训练 A",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: ["节奏"] },
            ""
          ),
        },
        {
          id: 2,
          date: "2026-04-03",
          title: "训练 B",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: [] },
            ""
          ),
        },
        {
          id: 3,
          date: "2026-04-09",
          title: "训练 C",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: ["节奏"] },
            ""
          ),
        },
        {
          id: 4,
          date: "2026-04-10",
          title: "训练 D",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: null },
            ""
          ),
        },
        {
          id: 5,
          date: "2026-04-11",
          title: "训练 E",
          notes: buildStructuredCustomRecordNotes(
            workoutTemplate,
            { focus_tags: ["耐力", "节奏"] },
            ""
          ),
        },
      ],
      workoutTemplate,
      "focus_tags",
      buckets
    );

    expect(trend).not.toBeNull();
    expect(trend?.[0]).toMatchObject({
      label: "04/01",
      totalRecords: 2,
      filledCount: 1,
      coverageRate: 50,
      numericCount: 0,
      numericTotal: 0,
      averageValue: null,
      latestValueText: "节奏",
      topDistribution: [{ label: "节奏", count: 1 }],
    });
    expect(trend?.[1]).toMatchObject({
      label: "04/08",
      totalRecords: 3,
      filledCount: 2,
      numericCount: 0,
      numericTotal: 0,
      averageValue: null,
      latestValueText: "耐力, 节奏",
      topDistribution: [
        { label: "节奏", count: 2 },
        { label: "耐力", count: 1 },
      ],
    });
    expect(trend?.[1]?.coverageRate).toBeCloseTo(66.67, 1);
  });
});
