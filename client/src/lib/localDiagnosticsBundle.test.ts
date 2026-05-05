import { describe, expect, it } from "vitest";
import type { SystemServicesHealth } from "@shared/system";
import type { LocalReadinessReport } from "./localReadiness";
import type { LocalBackupRetentionReport } from "./localBackupRetention";
import {
  formatLocalDiagnosticsBundleJson,
  formatLocalDiagnosticsBundleMarkdown,
} from "./localDiagnosticsBundle";

const readiness: LocalReadinessReport = {
  summary: {
    status: "warning",
    score: 88,
    headline: "核心能力可用，还有建议补齐项。",
    okCount: 7,
    warningCount: 2,
    actionCount: 0,
    unknownCount: 1,
  },
  items: [
    {
      id: "lan-access",
      title: "局域网访问",
      description: "Docker 场景请确认宿主机 IP。",
      status: "warning",
      priority: "recommended",
    },
  ],
};

const services: SystemServicesHealth = {
  status: "unknown",
  database: {
    status: "ok",
    mode: "local-server",
    canConnect: true,
    checkedAt: "2026-05-04T10:00:00.000Z",
  },
  storage: {
    status: "ok",
    driver: "local",
    writable: true,
    probeMode: "filesystem",
    checkedAt: "2026-05-04T10:00:00.000Z",
  },
  ai: {
    status: "unknown",
    checkedAt: "2026-05-04T10:00:00.000Z",
    enabledUsers: 1,
    validConfigUsers: 1,
    invalidConfigUsers: 0,
    unverifiedUsers: 1,
    connectionVerifiedUsers: 0,
    workflowProvenUsers: 0,
    degradedUsers: 0,
    staleUsers: 0,
    latestActivityAt: null,
  },
};

const backupRetention: LocalBackupRetentionReport = {
  status: "ok",
  totalCount: 1,
  totalBytes: 1024,
  automaticCount: 0,
  manualCount: 1,
  unknownCount: 0,
  reviewCount: 0,
  deleteCandidateCount: 0,
  newestAgeDays: 1,
  oldestAgeDays: 1,
  summary: "当前快照保留状态正常。",
  items: [
    {
      filename: "2026-05-04T10-00-00-000Z-snapshot.json",
      label: "snapshot",
      kind: "manual",
      createdAt: "2026-05-04T10:00:00.000Z",
      ageDays: 1,
      size: 1024,
      recommendation: "keep",
      reason: "快照仍在建议保留周期内。",
    },
  ],
};

describe("localDiagnosticsBundle", () => {
  it("combines local diagnostics into JSON without full attachment notes", () => {
    const json = JSON.parse(
      formatLocalDiagnosticsBundleJson({
        localReadiness: readiness,
        services,
        backupRetention,
        attachmentFiles: [
          {
            id: 1,
            filename: "note.md",
            mimeType: "text/markdown",
            size: 12,
            category: "notes",
            notes: "private note body",
            createdAt: "2026-05-04T11:00:00.000Z",
          },
        ],
        generatedAt: "2026-05-05T00:00:00.000Z",
      })
    );

    expect(json).toMatchObject({
      schema: "yurritime.localDiagnosticsBundle.v1",
      generatedAt: "2026-05-05T00:00:00.000Z",
      summary: {
        readinessStatus: "warning",
        readinessScore: 88,
        serviceStatus: "unknown",
        backupStatus: "ok",
        backupCount: 1,
        attachmentCount: 1,
      },
      sections: {
        localReadiness: {
          schema: "yurritime.localReadiness.v1",
        },
        serviceHealth: {
          schema: "yurritime.serviceHealth.v1",
        },
        backupRetention: {
          schema: "yurritime.localBackupRetention.v1",
        },
        attachmentInventory: {
          schema: "yurritime.userFileInventory.v1",
        },
      },
    });
    expect(JSON.stringify(json)).not.toContain("private note body");
  });

  it("combines local diagnostics into one markdown packet", () => {
    const markdown = formatLocalDiagnosticsBundleMarkdown({
      localReadiness: readiness,
      services,
      backupRetention,
      attachmentFiles: [],
      generatedAt: "2026-05-05T00:00:00.000Z",
    });

    expect(markdown).toContain("# YurriTime 本地诊断包");
    expect(markdown).toContain("# YurriTime 本地就绪检查报告");
    expect(markdown).toContain("# YurriTime 服务健康诊断");
    expect(markdown).toContain("# YurriTime 本地快照保留报告");
    expect(markdown).toContain("# YurriTime 附件清单");
  });
});
