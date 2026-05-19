import { describe, expect, it } from "vitest";
import type {
  SystemLocalAccessInfo,
  SystemServicesHealth,
} from "@shared/system";
import {
  buildLocalReadinessActionPlan,
  buildLocalReadinessReport,
  formatLocalReadinessReportJson,
  formatLocalReadinessReportMarkdown,
} from "./localReadiness";

const healthyServices: SystemServicesHealth = {
  status: "not-configured",
  database: {
    status: "ok",
    mode: "local-server",
    canConnect: true,
    checkedAt: "2026-04-25T00:00:00.000Z",
  },
  storage: {
    status: "ok",
    driver: "local",
    writable: true,
    probeMode: "filesystem",
    checkedAt: "2026-04-25T00:00:00.000Z",
  },
  ai: {
    status: "not-configured",
    checkedAt: "2026-04-25T00:00:00.000Z",
    enabledUsers: 0,
    validConfigUsers: 0,
    invalidConfigUsers: 0,
    unverifiedUsers: 0,
    connectionVerifiedUsers: 0,
    workflowProvenUsers: 0,
    degradedUsers: 0,
    staleUsers: 0,
    latestActivityAt: null,
  },
};

const healthyLocalAccess: SystemLocalAccessInfo = {
  currentOrigin: "http://localhost:5000",
  currentHost: "localhost",
  protocol: "http",
  port: 5000,
  secureContext: true,
  serviceWorkerLikelyAvailable: true,
  loopbackUrl: "http://localhost:5000",
  lanUrls: [
    {
      label: "eth0",
      url: "http://192.168.1.10:5000",
      host: "192.168.1.10",
      port: 5000,
      family: "IPv4",
      scope: "lan",
      secureContext: false,
    },
  ],
  warnings: [],
};

function itemStatus(
  report: ReturnType<typeof buildLocalReadinessReport>,
  id: string
) {
  return report.items.find(item => item.id === id)?.status;
}

describe("buildLocalReadinessReport", () => {
  it("treats a healthy local instance with unconfigured AI as locally ready", () => {
    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: healthyServices,
      localAccess: healthyLocalAccess,
      backupCount: 2,
      attachmentCount: 3,
      attachmentBytes: 2048,
    });

    expect(report.summary.status).toBe("ok");
    expect(report.summary.score).toBeGreaterThanOrEqual(95);
    expect(itemStatus(report, "local-server-mode")).toBe("ok");
    expect(itemStatus(report, "database-health")).toBe("ok");
    expect(itemStatus(report, "storage-health")).toBe("ok");
    expect(itemStatus(report, "local-backups")).toBe("ok");
    expect(itemStatus(report, "ai-readiness")).toBe("warning");
  });

  it("requires local server mode for the intended deployment model", () => {
    const report = buildLocalReadinessReport({
      localServerMode: false,
      isAdmin: true,
      services: healthyServices,
      localAccess: healthyLocalAccess,
      backupCount: null,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("action");
    expect(itemStatus(report, "local-server-mode")).toBe("action");
    expect(itemStatus(report, "local-backups")).toBe("action");
  });

  it("turns missing admin backups into a recommended action", () => {
    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: healthyServices,
      localAccess: healthyLocalAccess,
      backupCount: 0,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("action");
    expect(itemStatus(report, "local-backups")).toBe("action");
  });

  it("reports non-admin backup visibility as a warning instead of a hard failure", () => {
    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: false,
      services: healthyServices,
      localAccess: healthyLocalAccess,
      backupCount: null,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("warning");
    expect(itemStatus(report, "local-backups")).toBe("warning");
  });

  it("makes degraded database and storage required actions", () => {
    const degradedServices: SystemServicesHealth = {
      ...healthyServices,
      status: "degraded",
      database: {
        ...healthyServices.database,
        status: "degraded",
        canConnect: false,
      },
      storage: {
        ...healthyServices.storage,
        status: "degraded",
        writable: false,
      },
    };

    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: degradedServices,
      localAccess: healthyLocalAccess,
      backupCount: 1,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("action");
    expect(itemStatus(report, "database-health")).toBe("action");
    expect(itemStatus(report, "storage-health")).toBe("action");
  });

  it("treats s3 storage as a remote-storage warning instead of unknown", () => {
    const remoteStorageServices: SystemServicesHealth = {
      ...healthyServices,
      storage: {
        status: "unknown",
        driver: "s3",
        writable: null,
        probeMode: "configuration-only",
        checkedAt: "2026-04-25T00:00:00.000Z",
      },
    };

    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: remoteStorageServices,
      localAccess: healthyLocalAccess,
      backupCount: 1,
      attachmentCount: 1,
      attachmentBytes: 1024,
    });

    expect(report.summary.status).toBe("warning");
    expect(itemStatus(report, "storage-health")).toBe("warning");
    expect(
      report.items.find(item => item.id === "storage-health")?.description
    ).toContain("S3 对象存储");
  });

  it("warns about LAN and PWA limitations without blocking core local use", () => {
    const plainLanAccess: SystemLocalAccessInfo = {
      ...healthyLocalAccess,
      currentOrigin: "http://172.17.0.2:5000",
      currentHost: "172.17.0.2",
      secureContext: false,
      serviceWorkerLikelyAvailable: false,
      lanUrls: [],
      warnings: ["Docker 环境下候选地址可能是容器 IP。"],
    };

    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: healthyServices,
      localAccess: plainLanAccess,
      backupCount: 1,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("warning");
    expect(itemStatus(report, "loopback-access")).toBe("ok");
    expect(itemStatus(report, "lan-access")).toBe("warning");
    expect(itemStatus(report, "pwa-install")).toBe("warning");
    expect(itemStatus(report, "frp-exposure")).toBe("action");
  });

  it("returns unknown required items while health and access probes are loading", () => {
    const report = buildLocalReadinessReport({
      localServerMode: null,
      isAdmin: true,
      services: null,
      localAccess: null,
      backupCount: null,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("unknown");
    expect(report.summary.unknownCount).toBeGreaterThan(0);
    expect(itemStatus(report, "database-health")).toBe("unknown");
    expect(itemStatus(report, "loopback-access")).toBe("unknown");
    expect(itemStatus(report, "frp-exposure")).toBe("unknown");
  });

  it("tracks frp exposure readiness separately from local loopback use", () => {
    const loopbackReport = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: healthyServices,
      localAccess: healthyLocalAccess,
      backupCount: 1,
      attachmentCount: 0,
      attachmentBytes: 0,
    });
    const httpsReport = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: healthyServices,
      localAccess: {
        ...healthyLocalAccess,
        currentOrigin: "https://yurri.example.com",
        currentHost: "yurri.example.com",
        protocol: "https",
        secureContext: true,
        serviceWorkerLikelyAvailable: true,
      },
      backupCount: 1,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(itemStatus(loopbackReport, "frp-exposure")).toBe("warning");
    expect(
      loopbackReport.items.find(item => item.id === "frp-exposure")?.description
    ).toContain("frp");
    expect(itemStatus(httpsReport, "frp-exposure")).toBe("ok");
  });

  it("makes configured but degraded AI actionable while keeping it optional", () => {
    const servicesWithDegradedAi: SystemServicesHealth = {
      ...healthyServices,
      status: "degraded",
      ai: {
        ...healthyServices.ai,
        status: "degraded",
        enabledUsers: 1,
        validConfigUsers: 1,
        degradedUsers: 1,
        latestActivityAt: "2026-04-25T00:00:00.000Z",
      },
    };

    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: servicesWithDegradedAi,
      localAccess: healthyLocalAccess,
      backupCount: 1,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(report.summary.status).toBe("warning");
    expect(itemStatus(report, "ai-readiness")).toBe("action");
  });

  it("builds a prioritized local readiness action plan", () => {
    const degradedServices: SystemServicesHealth = {
      ...healthyServices,
      status: "degraded",
      database: {
        ...healthyServices.database,
        status: "degraded",
        canConnect: false,
      },
      ai: {
        ...healthyServices.ai,
        status: "degraded",
        enabledUsers: 1,
        validConfigUsers: 1,
        degradedUsers: 1,
      },
    };
    const plainLanAccess: SystemLocalAccessInfo = {
      ...healthyLocalAccess,
      currentOrigin: "http://172.17.0.2:5000",
      currentHost: "172.17.0.2",
      secureContext: false,
      serviceWorkerLikelyAvailable: false,
      lanUrls: [],
    };
    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: degradedServices,
      localAccess: plainLanAccess,
      backupCount: 0,
      attachmentCount: 0,
      attachmentBytes: 0,
    });

    expect(
      buildLocalReadinessActionPlan(report, 4).map(item => ({
        id: item.id,
        order: item.order,
        actionLabel: item.actionLabel,
      }))
    ).toEqual([
      { id: "database-health", order: 1, actionLabel: "立即处理" },
      { id: "local-backups", order: 2, actionLabel: "立即处理" },
      { id: "lan-access", order: 3, actionLabel: "建议补齐" },
      { id: "pwa-install", order: 4, actionLabel: "建议补齐" },
    ]);
  });

  it("formats local readiness reports for copy and diagnostics", () => {
    const report = buildLocalReadinessReport({
      localServerMode: true,
      isAdmin: true,
      services: healthyServices,
      localAccess: healthyLocalAccess,
      backupCount: 0,
      attachmentCount: 2,
      attachmentBytes: 1024,
    });
    const markdown = formatLocalReadinessReportMarkdown(report, {
      generatedAt: "2026-04-25T10:00:00.000Z",
    });
    const json = JSON.parse(
      formatLocalReadinessReportJson(report, {
        generatedAt: "2026-04-25T10:00:00.000Z",
      })
    );

    expect(markdown).toContain("# YurriTime 本地就绪检查报告");
    expect(markdown).toContain("- 状态：需处理");
    expect(markdown).toContain("本地快照");
    expect(markdown).toContain("附件导出覆盖");
    expect(json).toMatchObject({
      schema: "yurritime.localReadiness.v1",
      generatedAt: "2026-04-25T10:00:00.000Z",
      summary: {
        status: "action",
      },
      actionPlan: expect.arrayContaining([
        expect.objectContaining({
          id: "local-backups",
          actionLabel: "立即处理",
        }),
      ]),
    });
  });
});
