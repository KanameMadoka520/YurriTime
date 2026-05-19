import { describe, expect, it } from "vitest";
import {
  describeAiHealth,
  describeDatabaseHealth,
  describeStorageHealth,
  formatServiceHealthSummary,
  formatServiceHealthJson,
  formatServiceHealthMarkdown,
  formatServiceStatusLabel,
  formatServiceStatusTone,
} from "./serviceHealth";

describe("serviceHealth helpers", () => {
  it("maps service statuses to stable labels and tones", () => {
    expect(formatServiceStatusLabel("ok")).toBe("正常");
    expect(formatServiceStatusLabel("degraded")).toBe("降级");
    expect(formatServiceStatusLabel("not-configured")).toBe("待配置");
    expect(formatServiceStatusLabel("unknown")).toBe("待确认");
    expect(formatServiceStatusTone("degraded")).toContain("rose");
  });

  it("formats the aggregate service summary", () => {
    expect(formatServiceHealthSummary(null)).toBe("服务健康暂不可用");
    expect(
      formatServiceHealthSummary({
        status: "not-configured",
        database: {
          status: "ok",
          mode: "local-server",
          canConnect: true,
          checkedAt: null,
        },
        storage: {
          status: "ok",
          driver: "local",
          writable: true,
          probeMode: "filesystem",
          checkedAt: null,
        },
        ai: {
          status: "not-configured",
          checkedAt: null,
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
      })
    ).toBe("存在待配置项");
    expect(
      formatServiceHealthSummary({
        status: "unknown",
        database: {
          status: "ok",
          mode: "database",
          canConnect: true,
          checkedAt: null,
        },
        storage: {
          status: "unknown",
          driver: "forge",
          writable: null,
          probeMode: "configuration-only",
          checkedAt: null,
        },
        ai: {
          status: "ok",
          checkedAt: null,
          enabledUsers: 1,
          validConfigUsers: 1,
          invalidConfigUsers: 0,
          unverifiedUsers: 0,
          connectionVerifiedUsers: 1,
          workflowProvenUsers: 1,
          degradedUsers: 0,
          staleUsers: 0,
          latestActivityAt: null,
        },
      })
    ).toBe("存在待确认项");
  });

  it("builds operator-friendly service descriptions", () => {
    expect(
      describeDatabaseHealth({
        status: "ok",
        mode: "database",
        canConnect: true,
        checkedAt: null,
      })
    ).toBe("数据库：正常 · MySQL 连接探测通过。");
    expect(
      describeStorageHealth({
        status: "degraded",
        driver: "local",
        writable: false,
        probeMode: "filesystem",
        checkedAt: null,
      })
    ).toBe("存储：降级 · 本地附件目录不可写。");
    expect(
      describeStorageHealth({
        status: "unknown",
        driver: "forge",
        writable: null,
        probeMode: "configuration-only",
        checkedAt: null,
      })
    ).toBe("存储：待确认 · 已配置远端存储，当前只做配置级探测。");
    expect(
      describeStorageHealth({
        status: "unknown",
        driver: "s3",
        writable: null,
        probeMode: "configuration-only",
        checkedAt: null,
      })
    ).toBe("存储：待确认 · 已配置 S3 对象存储，当前只做配置级探测。");
    expect(
      describeAiHealth({
        status: "unknown",
        checkedAt: null,
        enabledUsers: 2,
        validConfigUsers: 2,
        invalidConfigUsers: 0,
        unverifiedUsers: 2,
        connectionVerifiedUsers: 0,
        workflowProvenUsers: 0,
        degradedUsers: 0,
        staleUsers: 0,
        latestActivityAt: null,
      })
    ).toBe("AI：待确认 · 已启用 2 个用户，但仍缺少最新验证。");
    expect(
      describeAiHealth({
        status: "unknown",
        checkedAt: null,
        enabledUsers: 0,
        validConfigUsers: 0,
        invalidConfigUsers: 0,
        unverifiedUsers: 0,
        connectionVerifiedUsers: 0,
        workflowProvenUsers: 0,
        degradedUsers: 0,
        staleUsers: 0,
        latestActivityAt: null,
      })
    ).toBe("AI：待确认 · 当前依赖探针被跳过，需先恢复数据库或服务健康。");
    expect(
      describeAiHealth({
        status: "ok",
        checkedAt: null,
        enabledUsers: 2,
        validConfigUsers: 2,
        invalidConfigUsers: 0,
        unverifiedUsers: 0,
        connectionVerifiedUsers: 1,
        workflowProvenUsers: 1,
        degradedUsers: 0,
        staleUsers: 0,
        latestActivityAt: null,
      })
    ).toBe("AI：正常 · 连接验证 1 · 工作流验证 1 · 已启用 2。");
  });

  it("formats service health diagnostics for copy and export", () => {
    const services = {
      status: "unknown" as const,
      database: {
        status: "ok" as const,
        mode: "local-server" as const,
        canConnect: true,
        checkedAt: "2026-04-25T00:00:00.000Z",
      },
      storage: {
        status: "ok" as const,
        driver: "local" as const,
        writable: true,
        probeMode: "filesystem" as const,
        checkedAt: "2026-04-25T00:00:00.000Z",
      },
      ai: {
        status: "unknown" as const,
        checkedAt: "2026-04-25T00:00:00.000Z",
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
    const markdown = formatServiceHealthMarkdown(services, {
      generatedAt: "2026-04-25T10:00:00.000Z",
    });
    const json = JSON.parse(
      formatServiceHealthJson(services, {
        generatedAt: "2026-04-25T10:00:00.000Z",
      })
    );

    expect(markdown).toContain("# YurriTime 服务健康诊断");
    expect(markdown).toContain("- 总体状态：待确认");
    expect(markdown).toContain("数据库：正常");
    expect(markdown).toContain("AI：待确认");
    expect(json).toMatchObject({
      schema: "yurritime.serviceHealth.v1",
      generatedAt: "2026-04-25T10:00:00.000Z",
      summary: {
        status: "unknown",
        statusLabel: "待确认",
      },
      descriptions: {
        storage: expect.stringContaining("本地附件目录可读可写"),
      },
    });
  });
});
