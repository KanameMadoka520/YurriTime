import { describe, expect, it } from "vitest";
import {
  buildLocalBackupRetentionReport,
  classifyBackupKind,
  extractBackupLabel,
  formatBackupAge,
  formatBackupRecommendationLabel,
  formatLocalBackupRetentionReportJson,
  formatLocalBackupRetentionReportMarkdown,
} from "./localBackupRetention";

const now = new Date("2026-04-26T12:00:00.000Z");

describe("local backup retention helpers", () => {
  it("extracts readable labels from timestamped backup filenames", () => {
    expect(
      extractBackupLabel("2026-04-26T05-20-30-123Z-before-import-ai.json")
    ).toBe("before-import-ai");
    expect(extractBackupLabel("2026-04-26T05-20-30-123Z-导入前-ai.json")).toBe(
      "导入前-ai"
    );
    expect(extractBackupLabel("legacy.json")).toBe("legacy");
  });

  it("classifies automatic and manual backup labels", () => {
    expect(classifyBackupKind("pre-import")).toBe("automatic");
    expect(classifyBackupKind("pre-restore")).toBe("automatic");
    expect(classifyBackupKind("before-import")).toBe("manual");
    expect(classifyBackupKind("unknown")).toBe("unknown");
  });

  it("returns an empty report with a first-snapshot suggestion", () => {
    const report = buildLocalBackupRetentionReport([], { now });

    expect(report.status).toBe("empty");
    expect(report.summary).toContain("还没有本地快照");
    expect(report.totalCount).toBe(0);
  });

  it("keeps recent manual and automatic snapshots", () => {
    const report = buildLocalBackupRetentionReport(
      [
        {
          filename: "2026-04-26T08-00-00-000Z-snapshot.json",
          createdAt: "2026-04-26T08:00:00.000Z",
          size: 100,
        },
        {
          filename: "2026-04-20T08-00-00-000Z-pre-import.json",
          createdAt: "2026-04-20T08:00:00.000Z",
          size: 200,
        },
      ],
      { now }
    );

    expect(report.status).toBe("ok");
    expect(report.totalBytes).toBe(300);
    expect(report.automaticCount).toBe(1);
    expect(report.manualCount).toBe(1);
    expect(report.items.every(item => item.recommendation === "keep")).toBe(
      true
    );
  });

  it("marks stale automatic snapshots as cleanup candidates", () => {
    const report = buildLocalBackupRetentionReport(
      [
        {
          filename: "2026-04-01T08-00-00-000Z-pre-restore.json",
          createdAt: "2026-04-01T08:00:00.000Z",
          size: 1024,
        },
      ],
      { now, automaticReviewDays: 14 }
    );

    expect(report.status).toBe("warning");
    expect(report.deleteCandidateCount).toBe(1);
    expect(report.items[0]).toMatchObject({
      kind: "automatic",
      recommendation: "delete-candidate",
      ageDays: 25,
    });
  });

  it("marks stale manual snapshots for review instead of cleanup", () => {
    const report = buildLocalBackupRetentionReport(
      [
        {
          filename: "2026-01-01T08-00-00-000Z-important.json",
          createdAt: "2026-01-01T08:00:00.000Z",
          size: 1024,
        },
      ],
      { now, manualReviewDays: 30 }
    );

    expect(report.status).toBe("review");
    expect(report.reviewCount).toBe(1);
    expect(report.deleteCandidateCount).toBe(0);
    expect(report.items[0]).toMatchObject({
      kind: "manual",
      recommendation: "review",
    });
  });

  it("handles invalid dates without crashing", () => {
    const report = buildLocalBackupRetentionReport(
      [
        {
          filename: "bad-date-snapshot.json",
          createdAt: "not-a-date",
          size: 10,
        },
      ],
      { now }
    );

    expect(report.status).toBe("warning");
    expect(report.items[0]).toMatchObject({
      ageDays: null,
      recommendation: "review",
    });
  });

  it("formats age and recommendation labels for the UI", () => {
    expect(formatBackupAge(null)).toBe("时间未知");
    expect(formatBackupAge(0)).toBe("今天");
    expect(formatBackupAge(1)).toBe("1 天前");
    expect(formatBackupAge(9)).toBe("9 天前");
    expect(formatBackupRecommendationLabel("keep")).toBe("建议保留");
    expect(formatBackupRecommendationLabel("review")).toBe("建议复核");
    expect(formatBackupRecommendationLabel("delete-candidate")).toBe(
      "可预览后清理"
    );
  });

  it("formats retention reports for copy and diagnostics", () => {
    const report = buildLocalBackupRetentionReport(
      [
        {
          filename: "2026-04-01T08-00-00-000Z-pre-restore.json",
          createdAt: "2026-04-01T08:00:00.000Z",
          size: 1024,
        },
      ],
      { now, automaticReviewDays: 14 }
    );
    const markdown = formatLocalBackupRetentionReportMarkdown(report, {
      generatedAt: "2026-04-26T12:00:00.000Z",
    });
    const json = JSON.parse(
      formatLocalBackupRetentionReportJson(report, {
        generatedAt: "2026-04-26T12:00:00.000Z",
      })
    );

    expect(markdown).toContain("# YurriTime 本地快照保留报告");
    expect(markdown).toContain("- 可清理候选：1");
    expect(markdown).toContain("2026-04-01T08-00-00-000Z-pre-restore.json");
    expect(json).toMatchObject({
      schema: "yurritime.localBackupRetention.v1",
      generatedAt: "2026-04-26T12:00:00.000Z",
      report: {
        status: "warning",
        deleteCandidateCount: 1,
      },
    });
  });
});
