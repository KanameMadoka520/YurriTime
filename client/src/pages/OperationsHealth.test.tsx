import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AutomationSystemHealth } from "@shared/automation";
import type { SystemServicesHealth } from "@shared/system";
import OperationsHealth from "./OperationsHealth";

const mocks = vi.hoisted(() => ({
  systemHealthUseQuery: vi.fn(),
  setLocation: vi.fn(),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
  useLocation: () => ["/operations", mocks.setLocation] as const,
  useSearch: () => window.location.search,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    system: {
      health: {
        useQuery: (...args: unknown[]) => mocks.systemHealthUseQuery(...args),
      },
    },
  },
}));

function createHealth(
  overrides?: Partial<AutomationSystemHealth>
): AutomationSystemHealth {
  return {
    runtime: {
      embeddedEnabled: false,
      started: true,
      busy: false,
      tickIntervalMs: 60000,
      storageMode: "database",
      owner: {
        status: "other",
        source: "worker",
        observedAt: "2026-04-17T04:00:00.000Z",
        label: null,
        connectionId: "12",
      },
      ownershipStatus: "other",
      ownerSource: "worker",
      ownerObservedAt: "2026-04-17T04:00:00.000Z",
      ownerLabel: null,
    },
    totalUsers: 3,
    trackedUsers: 3,
    okUsers: 3,
    errorUsers: 0,
    idleUsers: 0,
    neverScannedUsers: 0,
    staleUsers: 0,
    latestTick: {
      userId: 1,
      source: "worker",
      status: "ok",
      completedAt: "2026-04-17T04:01:00.000Z",
      updatedAt: "2026-04-17T04:01:00.000Z",
    },
    activity: {
      windows: [
        {
          key: "24h",
          title: "24 小时",
          granularity: "hour",
          buckets: [
            {
              bucketStartAt: "2026-04-17T04:00:00.000Z",
              granularity: "hour",
              activeUsers: 1,
              scanOkCount: 1,
              scanErrorCount: 0,
              enqueuedEvaluations: 1,
              skippedEvaluations: 0,
              completedJobs: 1,
              failedJobs: 0,
            },
          ],
        },
        {
          key: "7d",
          title: "7 天",
          granularity: "day",
          buckets: [
            {
              bucketStartAt: "2026-04-17T00:00:00.000Z",
              granularity: "day",
              activeUsers: 2,
              scanOkCount: 2,
              scanErrorCount: 1,
              enqueuedEvaluations: 3,
              skippedEvaluations: 1,
              completedJobs: 2,
              failedJobs: 1,
            },
          ],
        },
        {
          key: "30d",
          title: "30 天",
          granularity: "day",
          buckets: [
            {
              bucketStartAt: "2026-04-17T00:00:00.000Z",
              granularity: "day",
              activeUsers: 2,
              scanOkCount: 2,
              scanErrorCount: 1,
              enqueuedEvaluations: 3,
              skippedEvaluations: 1,
              completedJobs: 2,
              failedJobs: 1,
            },
          ],
        },
      ],
      recentEvents: [
        {
          id: "job:1",
          kind: "job-failed",
          severity: "error",
          userId: 1,
          scanSource: null,
          ownerStatus: null,
          ownerSource: null,
          ruleId: "rule_daily_reminder",
          jobId: "job_daily_reminder",
          evaluationId: null,
          runId: null,
          sourceRecordId: null,
          sourceRecordTitle: null,
          sourceRecordType: null,
          label: "每日提醒",
          summary: "任务执行失败",
          occurredAt: "2026-04-17T04:01:00.000Z",
        },
      ],
    },
    ...overrides,
  };
}

function mockHealth(health: AutomationSystemHealth | null) {
  const services: SystemServicesHealth = {
    status: "ok",
    database: {
      status: "ok",
      mode: "database",
      canConnect: true,
      checkedAt: "2026-04-17T04:02:00.000Z",
    },
    storage: {
      status: "ok",
      driver: "local",
      writable: true,
      probeMode: "filesystem",
      checkedAt: "2026-04-17T04:02:00.000Z",
    },
    ai: {
      status: "ok",
      checkedAt: "2026-04-17T04:02:00.000Z",
      enabledUsers: 1,
      validConfigUsers: 1,
      invalidConfigUsers: 0,
      unverifiedUsers: 0,
      connectionVerifiedUsers: 1,
      workflowProvenUsers: 1,
      degradedUsers: 0,
      staleUsers: 0,
      latestActivityAt: "2026-04-17T04:01:30.000Z",
    },
  };

  mocks.systemHealthUseQuery.mockReturnValue({
    data: {
      ok: true,
      serverTime: "2026-04-17T04:02:00.000Z",
      automation: health,
      services,
    },
    isPending: false,
    isFetching: false,
    refetch: vi.fn(),
  });
}

describe("OperationsHealth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/operations");
  });

  it("renders the operations overview with owner, latest tick, and drill-down links", () => {
    mockHealth(createHealth());

    render(<OperationsHealth />);

    expect(
      screen.getByRole("heading", { name: "运行健康" })
    ).toBeTruthy();
    expect(screen.getAllByText("其他实例值守 · 独立 Worker").length).toBeGreaterThan(0);
    expect(screen.getByText("核心依赖全部就绪")).toBeTruthy();
    expect(screen.getByText("数据库：正常 · MySQL 连接探测通过。")).toBeTruthy();
    expect(screen.getByText("存储：正常 · 本地附件目录可读可写。")).toBeTruthy();
    expect(
      screen.getByText("AI：正常 · 连接验证 1 · 工作流验证 1 · 已启用 1。")
    ).toBeTruthy();
    expect(screen.getByText("近期运行趋势")).toBeTruthy();
    expect(screen.getByText("最近事件时间线")).toBeTruthy();
    expect(screen.getByText("扫描/值守摘要")).toBeTruthy();
    expect(screen.getByText("当前时间窗内有 1 次扫描失败，建议继续查看时间线。")).toBeTruthy();
    expect(screen.getByText("当前时间窗扫描：成功 2 / 失败 1")).toBeTruthy();
    expect(screen.getByText("7 天")).toBeTruthy();
    expect(screen.getByText("30 天")).toBeTruthy();
    expect(screen.getByText("24 小时")).toBeTruthy();
    expect(screen.getByText("扫描 2/1 · 入队 3 · 跳过 1 · 完成 2 · 失败 1")).toBeTruthy();
    expect(screen.getByText("任务失败")).toBeTruthy();
    expect(
      screen.getByText("MySQL 模式 · 间隔 60000ms · 当前实例待命，由其他实例值守")
    ).toBeTruthy();
    expect(
      screen.getByText(
        "当前没有明显告警。核心依赖全部就绪，值守 owner、最近扫描和用户快照都在正常推进。"
      )
    ).toBeTruthy();
    expect(screen.getByText("异常 0 · 陈旧 0")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /进入 AI 自动化面板/ }).getAttribute("href")
    ).toContain("/ai");
    expect(
      screen.getByRole("link", { name: /回项目中心看项目风险/ }).getAttribute("href")
    ).toBe("/projects?section=automation");
    expect(
      screen.getByRole("link", { name: "查看值守态势" }).getAttribute("href")
    ).toBe("/ai?section=ai-automation-operations");
    expect(
      screen.getByRole("link", { name: "查看最近扫描" }).getAttribute("href")
    ).toBe("/ai?section=ai-automation-operations");
  });

  it("opens event detail drill-downs from the operations timeline", () => {
    mockHealth(createHealth());

    render(<OperationsHealth />);

    fireEvent.click(screen.getByRole("button", { name: /每日提醒/ }));

    expect(screen.getByText("失败事件详情")).toBeTruthy();
    const href = new URL(
      screen
        .getByRole("link", { name: "去 AI 自动化面板排查任务" })
        .getAttribute("href")!,
      "https://example.test"
    );
    expect(href.searchParams.get("section")).toBe("ai-automation-jobs");
    expect(href.searchParams.get("automationRuleView")).toBe("failures");
    expect(href.searchParams.get("automationRuleId")).toBe("rule_daily_reminder");
    expect(href.searchParams.get("automationJobId")).toBe("job_daily_reminder");
    expect(href.searchParams.get("automationJobStatus")).toBe("failed");
  });

  it("opens info events from the operations timeline", () => {
    mockHealth(
      createHealth({
        activity: {
          ...createHealth().activity,
          recentEvents: [
            {
              id: "evaluation:1",
              kind: "evaluation-enqueued",
              severity: "info",
              userId: 1,
              scanSource: null,
              ownerStatus: null,
              ownerSource: null,
              ruleId: "rule_project_queue",
              jobId: null,
              evaluationId: "evaluation_project_queue",
              runId: null,
              sourceRecordId: 21,
              sourceRecordTitle: "项目目标页",
              sourceRecordType: "project",
              label: "项目评估入队",
              summary: "已加入执行队列",
              occurredAt: "2026-04-17T04:01:00.000Z",
            },
          ],
        },
      })
    );

    render(<OperationsHealth />);

    fireEvent.click(screen.getByRole("button", { name: /项目评估入队/ }));

    expect(screen.getByText("运行事件详情")).toBeTruthy();
    const href = new URL(
      screen
        .getByRole("link", { name: "去 AI 自动化面板看入队记录" })
        .getAttribute("href")!,
      "https://example.test"
    );
    expect(href.searchParams.get("section")).toBe("ai-automation-evaluations");
    expect(href.searchParams.get("automationRuleView")).toBe("list");
    expect(href.searchParams.get("automationRuleId")).toBe("rule_project_queue");
    expect(href.searchParams.get("automationEvaluationId")).toBe(
      "evaluation_project_queue"
    );
    expect(href.searchParams.get("automationEvaluationScope")).toBe("enqueued");
  });

  it("opens the latest scan detail from the summary shortcut", () => {
    mockHealth(
      createHealth({
        activity: {
          ...createHealth().activity,
          recentEvents: [
            {
              id: "scan:1",
              kind: "scan-error",
              severity: "error",
              userId: 1,
              scanSource: "worker",
              ownerStatus: "other",
              ownerSource: "worker",
              ruleId: null,
              jobId: null,
              evaluationId: null,
              runId: null,
              sourceRecordId: null,
              sourceRecordTitle: null,
              sourceRecordType: null,
              label: "最近扫描失败",
              summary: "扫描数据库超时",
              occurredAt: "2026-04-17T04:01:00.000Z",
            },
          ],
        },
      })
    );

    render(<OperationsHealth />);

    fireEvent.click(
      screen.getByRole("button", { name: "查看最近扫描详情" })
    );

    expect(screen.getByText("失败事件详情")).toBeTruthy();
    expect(screen.getAllByText("最近扫描失败").length).toBeGreaterThan(0);
    expect(
      screen
        .getByRole("link", { name: "去 AI 自动化面板看运行态势" })
        .getAttribute("href")
    ).toBe("/ai?section=ai-automation-operations");
  });

  it("surfaces operator attention items for missing owner and missing scans", () => {
    mockHealth(
      createHealth({
        runtime: {
          ...createHealth().runtime,
          owner: {
            status: "none",
            source: null,
            observedAt: null,
            label: null,
            connectionId: null,
          },
          ownershipStatus: "none",
          ownerSource: null,
          ownerObservedAt: null,
          ownerLabel: null,
        },
        errorUsers: 2,
        staleUsers: 1,
        neverScannedUsers: 1,
        latestTick: null,
      })
    );

    render(<OperationsHealth />);

    expect(screen.getAllByText("当前无人值守").length).toBeGreaterThan(0);
    expect(
      screen.getByText("当前没有活跃 owner，先检查 worker 或内嵌调度是否在线。")
    ).toBeTruthy();
    expect(
      screen.getByText("还没有最近扫描记录，先确认调度是否真正跑起来。")
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "查看失败通知" }).getAttribute("href")
    ).toBe("/notifications?scope=failed");
    const operationLinks = screen.getAllByRole("link", {
      name: "看运行态势",
    });
    expect(operationLinks.length).toBeGreaterThan(0);
    const operationHref = new URL(
      operationLinks[0]!.getAttribute("href")!,
      "https://example.test"
    );
    expect(operationHref.searchParams.get("section")).toBe(
      "ai-automation-operations"
    );
    const failureHref = new URL(
      screen.getByRole("link", { name: "看失败任务" }).getAttribute("href")!,
      "https://example.test"
    );
    expect(failureHref.searchParams.get("section")).toBe("ai-automation-jobs");
    expect(failureHref.searchParams.get("automationRuleView")).toBe("failures");
    expect(failureHref.searchParams.get("automationJobStatus")).toBe("failed");
    expect(
      screen.getByRole("link", { name: "看项目风险" }).getAttribute("href")
    ).toBe("/projects?section=automation");
    expect(screen.getByText("异常 2 · 陈旧 1")).toBeTruthy();
  });

  it("surfaces service degradation and pending AI configuration in the service card and attention list", () => {
    mockHealth(createHealth());
    mocks.systemHealthUseQuery.mockReturnValue({
      data: {
        ok: true,
        serverTime: "2026-04-17T04:02:00.000Z",
        automation: createHealth(),
        services: {
          status: "degraded",
          database: {
            status: "ok",
            mode: "database",
            canConnect: true,
            checkedAt: "2026-04-17T04:02:00.000Z",
          },
          storage: {
            status: "degraded",
            driver: "local",
            writable: false,
            probeMode: "filesystem",
            checkedAt: "2026-04-17T04:02:00.000Z",
          },
          ai: {
            status: "not-configured",
            checkedAt: "2026-04-17T04:02:00.000Z",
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
        } satisfies SystemServicesHealth,
      },
      isPending: false,
      isFetching: false,
      refetch: vi.fn(),
    });

    render(<OperationsHealth />);

    expect(screen.getByText("部分能力降级")).toBeTruthy();
    expect(screen.getByText("存储：降级 · 本地附件目录不可写。")).toBeTruthy();
    expect(screen.getByText("AI：待配置 · 不影响基础记录与人工巡检。")).toBeTruthy();
    expect(
      screen.getByText("存储状态降级，附件上传、备份与文件分析可能受影响。")
    ).toBeTruthy();
    expect(
      screen.getByText("AI 仍未配置；基础记录可用，但自动化生成与文件分析能力不会生效。")
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "进入 AI 面板" })
        .getAttribute("href")
    ).toBe("/ai?section=ai-automation-panel");
  });

  it("preserves return-to-project context when operations opens from a project-scoped handoff", () => {
    window.history.replaceState(
      {},
      "",
      "/operations?projectId=21&projectsSection=automation"
    );
    mockHealth(
      createHealth({
        errorUsers: 2,
        staleUsers: 1,
        neverScannedUsers: 1,
      })
    );

    render(<OperationsHealth />);

    expect(mocks.setLocation).toHaveBeenCalledWith("/operations", {
      replace: true,
    });
    expect(
      screen
        .getByRole("link", { name: /进入 AI 自动化面板/ })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21"
    );
    expect(
      screen.getByRole("link", { name: "查看失败通知" }).getAttribute("href")
    ).toBe("/notifications?scope=failed&projectId=21");
    expect(
      screen.getByRole("link", { name: "看项目风险" }).getAttribute("href")
    ).toBe("/projects?projectId=21&section=automation");
    expect(
      screen.getByRole("link", { name: /回项目中心看项目风险/ }).getAttribute("href")
    ).toBe("/projects?projectId=21&section=automation");
    expect(
      screen.getByRole("link", { name: /打开通知中心/ }).getAttribute("href")
    ).toBe("/notifications?scope=failed&projectId=21");
  });
});
