import { describe, expect, it } from "vitest";
import {
  formatLocalBackupAuditReportJson,
  formatLocalBackupAuditReportMarkdown,
  type LocalBackupAuditReport,
} from "./localBackupAuditReport";

const report: LocalBackupAuditReport = {
  generatedAt: "2026-05-05T10:00:00.000Z",
  total: 3,
  okCount: 1,
  warningCount: 1,
  failedCount: 1,
  items: [
    {
      filename: "2026-05-05T09-00-00-000Z-manual.json",
      createdAt: "2026-05-05T09:00:00.000Z",
      size: 4096,
      status: "ok",
      statusLabel: "通过",
      archiveType: "archive",
      storeVersion: 2,
      structuredRecords: 32,
      userFiles: 8,
      attachmentMode: "embedded",
      warningCount: 0,
      error: null,
    },
    {
      filename: "2026-05-04T09-00-00-000Z-auto.json",
      createdAt: "2026-05-04T09:00:00.000Z",
      size: 2048,
      status: "warning",
      statusLabel: "需复核",
      archiveType: "archive",
      storeVersion: 2,
      structuredRecords: 30,
      userFiles: 6,
      attachmentMode: "metadata-only",
      warningCount: 2,
      error: null,
    },
    {
      filename: "broken.json",
      createdAt: null,
      size: null,
      status: "failed",
      statusLabel: "审计失败",
      archiveType: null,
      storeVersion: null,
      structuredRecords: null,
      userFiles: null,
      attachmentMode: null,
      warningCount: 1,
      error: "Unexpected token",
    },
  ],
};

describe("localBackupAuditReport", () => {
  it("formats batch audit JSON without raw backup payload data", () => {
    const json = formatLocalBackupAuditReportJson(
      report,
      "2026-05-05T10:01:00.000Z"
    );
    const parsed = JSON.parse(json);

    expect(parsed.schema).toBe("yurritime.localBackupAudit.v1");
    expect(parsed.generatedAt).toBe("2026-05-05T10:01:00.000Z");
    expect(parsed.audit.total).toBe(3);
    expect(parsed.audit.failedCount).toBe(1);
    expect(parsed.audit.recommendation).toContain("审计失败");
    expect(parsed.audit.items[2]).toMatchObject({
      filename: "broken.json",
      error: "Unexpected token",
    });
    expect(json).not.toContain("contentBase64");
    expect(json).not.toContain('"store"');
  });

  it("formats batch audit Markdown with read-only operation boundary", () => {
    const markdown = formatLocalBackupAuditReportMarkdown(
      report,
      "2026-05-05T10:01:00.000Z"
    );

    expect(markdown).toContain("# YurriTime 本地快照批量审计报告");
    expect(markdown).toContain("总计 3，通过 1，需复核 1，失败 1");
    expect(markdown).toContain("批量审计是只读摘要");
    expect(markdown).toContain("2026-05-05T09-00-00-000Z-manual.json");
    expect(markdown).toContain("文件大小：4.0 KB");
    expect(markdown).toContain("错误：Unexpected token");
    expect(markdown).not.toContain("contentBase64");
  });
});
