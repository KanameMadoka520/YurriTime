import { describe, expect, it } from "vitest";
import {
  buildCustomRecordSearchText,
  buildCustomRecordsAiReviewHref,
  filterCustomRecordsForView,
  formatCustomRecordPeriodFilterLabel,
  formatCustomRecordsCsv,
  matchesCustomRecordQuery,
  type CustomRecordActionRecord,
} from "./customRecordActions";

const records: CustomRecordActionRecord[] = [
  {
    id: 1,
    date: "2026-05-04",
    createdAt: "2026-05-04T08:00:00.000Z",
    title: "阅读系统设计论文",
    recordType: "reading",
    value: 18,
    unit: "pages",
    tags: ["learning", "paper"],
    notes: "",
    plainNotes: "摘录了一段缓存一致性内容。",
    structuredFields: [{ key: "excerpt", label: "摘录", text: "缓存一致性" }],
    template: { name: "阅读笔记" },
  },
  {
    id: 2,
    date: "2026-04-12",
    createdAt: "2026-04-12T08:00:00.000Z",
    title: "夜跑",
    recordType: "workout",
    value: 5,
    unit: "km",
    tags: ["health"],
    notes: "配速稳定",
  },
];

describe("customRecordActions", () => {
  it("builds searchable text from core fields, tags, notes, and structured fields", () => {
    const searchText = buildCustomRecordSearchText(records[0]);

    expect(searchText).toContain("阅读系统设计论文");
    expect(searchText).toContain("learning");
    expect(searchText).toContain("缓存一致性");
    expect(matchesCustomRecordQuery(records[0], "学习")).toBe(false);
    expect(matchesCustomRecordQuery(records[0], "reading 缓存")).toBe(true);
  });

  it("searches custom records by AI artifact source metadata", () => {
    const aiRecord: CustomRecordActionRecord = {
      id: 9,
      date: "2026-05-05",
      title: "AI 执行计划",
      recordType: "planning",
      value: null,
      unit: "",
      tags: [],
      notes:
        "AI 运行产物：runId=run_artifact_source，feature=file-workflow，step=2，title=执行计划\n正文",
      plainNotes: "正文",
      aiArtifactSource: {
        runId: "run_artifact_source",
        feature: "file-workflow",
        step: 2,
        title: "执行计划",
      },
    };

    expect(matchesCustomRecordQuery(aiRecord, "run_artifact_source")).toBe(
      true
    );
    expect(matchesCustomRecordQuery(aiRecord, "file-workflow 执行计划")).toBe(
      true
    );
    expect(
      filterCustomRecordsForView([records[0], aiRecord], {
        query: "run_artifact_source",
      }).map(record => record.id)
    ).toEqual([9]);
  });

  it("filters by type, query, and relative period", () => {
    const backfilledRecord: CustomRecordActionRecord = {
      id: 3,
      date: "2026-02-01",
      createdAt: "2026-05-04T08:00:00.000Z",
      title: "补录春节项目",
      recordType: "project",
      value: null,
      unit: "",
      tags: ["backfill"],
      notes: "今天录入，但记录日期是历史日期",
    };

    expect(
      filterCustomRecordsForView([...records, backfilledRecord], {
        type: "reading",
        query: "缓存",
        period: "7d",
        now: "2026-05-04T12:00:00.000Z",
      }).map(record => record.id)
    ).toEqual([1]);

    expect(
      filterCustomRecordsForView([...records, backfilledRecord], {
        type: "all",
        period: "7d",
        now: "2026-05-04T12:00:00.000Z",
      }).map(record => record.id)
    ).toEqual([1]);

    expect(
      filterCustomRecordsForView([...records, backfilledRecord], {
        type: "all",
        period: "30d",
        now: "2026-05-04T12:00:00.000Z",
      }).map(record => record.id)
    ).toEqual([1, 2]);
  });

  it("falls back to createdAt only when the record date is invalid", () => {
    const invalidDateRecord: CustomRecordActionRecord = {
      id: 4,
      date: "not-a-date",
      createdAt: "2026-05-04T08:00:00.000Z",
      title: "导入的旧格式记录",
      recordType: "legacy",
      value: null,
      unit: "",
      tags: ["legacy"],
      notes: null,
    };

    expect(
      filterCustomRecordsForView([invalidDateRecord], {
        period: "7d",
        now: "2026-05-04T12:00:00.000Z",
      }).map(record => record.id)
    ).toEqual([4]);
  });

  it("formats period labels for the record toolbar", () => {
    expect(formatCustomRecordPeriodFilterLabel("all")).toBe("全部时间");
    expect(formatCustomRecordPeriodFilterLabel("30d")).toBe("近30天");
    expect(formatCustomRecordPeriodFilterLabel("year")).toBe("今年");
  });

  it("exports records to csv with escaped cells", () => {
    const csv = formatCustomRecordsCsv([
      {
        ...records[0],
        title: '阅读 "DDIA"',
        plainNotes: "第一行\n第二行",
      },
    ]);

    expect(csv.split("\n")[0]).toContain('"recordType"');
    expect(csv).toContain('"阅读 ""DDIA"""');
    expect(csv).toContain('"第一行\n第二行"');
  });

  it("exports AI artifact source columns without re-exposing metadata notes", () => {
    const csv = formatCustomRecordsCsv([
      {
        ...records[0],
        notes:
          "AI 运行产物：runId=run_artifact_source，feature=file-workflow，step=2，title=执行计划\n正文",
        plainNotes: "正文",
        aiArtifactSource: {
          runId: "run_artifact_source",
          feature: "file-workflow",
          step: 2,
          title: "执行计划",
        },
      },
    ]);

    expect(csv.split("\n")[0]).toContain('"sourceRunId"');
    expect(csv).toContain('"run_artifact_source"');
    expect(csv).toContain('"file-workflow"');
    expect(csv).toContain('"执行计划"');
    expect(csv).toContain('"正文"');
    expect(csv).not.toContain("AI 运行产物：");
  });

  it("builds a memory-query AI review href from current records", () => {
    const href = buildCustomRecordsAiReviewHref(records, {
      type: "reading",
      query: "缓存",
      period: "30d",
    });
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/ai");
    expect(url.searchParams.get("action")).toBe("memory-query");
    expect(url.searchParams.get("autoRun")).toBe("1");
    expect(url.searchParams.get("draftText")).toBeNull();
    expect(url.searchParams.get("memoryQuestion")).toContain("记录数量：2 条");
    expect(url.searchParams.get("memoryQuestion")).toContain("关键词：缓存");
    expect(url.searchParams.get("memoryQuestion")).toContain("不要直接写入");
  });

  it("includes AI artifact source context in the AI review prompt", () => {
    const href = buildCustomRecordsAiReviewHref([
      {
        ...records[0],
        aiArtifactSource: {
          runId: "run_artifact_source",
          feature: "file-workflow",
          step: 2,
          title: "执行计划",
        },
      },
    ]);
    const url = new URL(href, "https://example.test");

    expect(url.searchParams.get("memoryQuestion")).toContain(
      "来源 AI Run run_artifact_source / file-workflow / 步骤 2 / 执行计划"
    );
  });
});
