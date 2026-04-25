import * as React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildStructuredCustomRecordNotes } from "@/lib/customRecordTemplates";
import type { CustomRecordTemplate } from "@/lib/customRecordTemplates";
import type { AutomationSystemHealth } from "@shared/automation";
import type { SystemServicesHealth } from "@shared/system";
import OperationsHealth from "./OperationsHealth";
import ProjectsHub from "./ProjectsHub";

const mocks = vi.hoisted(() => ({
  systemHealthUseQuery: vi.fn(),
  customRecords: [] as unknown[],
  files: [] as unknown[],
  dailyGoals: [] as unknown[],
  automationRules: [] as unknown[],
  automationJobs: [] as unknown[],
  automationEvaluations: [] as unknown[],
  invalidateDailyGoals: vi.fn(),
  invalidateAutomationRules: vi.fn(),
  setDailyGoalMutateAsync: vi.fn(),
  saveRulesMutateAsync: vi.fn(),
  setLocation: vi.fn(),
  scrollIntoView: vi.fn(),
  scrolledElementIds: [] as string[],
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get: () =>
        ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) =>
          React.createElement("div", props, children),
    }
  ),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
  useLocation: () => [window.location.pathname, mocks.setLocation] as const,
  useSearch: () => window.location.search,
}));

vi.mock("@/components/ai/AutomationSystemHealthStrip", () => ({
  AutomationSystemHealthStrip: () => (
    <div data-testid="automation-health-strip">automation health strip</div>
  ),
}));

vi.mock("@/components/operations/AutomationActivityPanel", () => ({
  AutomationActivityPanel: () => (
    <div data-testid="automation-activity-panel">automation activity panel</div>
  ),
}));

vi.mock("@/components/operations/ServiceHealthCard", () => ({
  ServiceHealthCard: () => (
    <div data-testid="service-health-card">service health card</div>
  ),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      dailyGoal: {
        list: {
          invalidate: mocks.invalidateDailyGoals,
        },
      },
      automation: {
        listRules: {
          invalidate: mocks.invalidateAutomationRules,
        },
      },
    }),
    system: {
      health: {
        useQuery: (...args: unknown[]) => mocks.systemHealthUseQuery(...args),
      },
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
    },
    file: {
      list: {
        useQuery: () => ({ data: mocks.files }),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => ({ data: mocks.dailyGoals }),
      },
      set: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.setDailyGoalMutateAsync,
        }),
      },
    },
    automation: {
      listRules: {
        useQuery: () => ({ data: mocks.automationRules }),
      },
      listJobs: {
        useQuery: () => ({ data: mocks.automationJobs }),
      },
      listEvaluations: {
        useQuery: () => ({ data: mocks.automationEvaluations }),
      },
      saveRules: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.saveRulesMutateAsync,
        }),
      },
    },
  },
}));

const projectTemplate: CustomRecordTemplate = {
  id: "starter_project",
  name: "项目节点",
  description: "",
  recordType: "project",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: ["project"],
  fields: [],
};

function createHealth(
  overrides?: Partial<AutomationSystemHealth>
): AutomationSystemHealth {
  return {
    runtime: {
      embeddedEnabled: false,
      started: true,
      busy: false,
      tickIntervalMs: 60_000,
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
    okUsers: 1,
    errorUsers: 1,
    idleUsers: 0,
    neverScannedUsers: 1,
    staleUsers: 1,
    latestTick: {
      userId: 1,
      source: "worker",
      status: "error",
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
              scanOkCount: 0,
              scanErrorCount: 1,
              enqueuedEvaluations: 1,
              skippedEvaluations: 1,
              completedJobs: 0,
              failedJobs: 1,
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
          ruleId: "project-workflow-21",
          jobId: "job_project_21_failed",
          evaluationId: null,
          runId: null,
          sourceRecordId: 21,
          sourceRecordTitle: "项目目标页",
          sourceRecordType: "project",
          label: "项目目标页 · 工作流规则",
          summary: "任务执行失败",
          occurredAt: "2026-04-17T04:01:00.000Z",
        },
      ],
    },
    ...overrides,
  };
}

function createServices(): SystemServicesHealth {
  return {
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
}

describe("OperationsProjectsFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/operations");
    mocks.scrolledElementIds = [];
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
        mocks.scrollIntoView();
      },
    });

    mocks.customRecords = [
      {
        id: 21,
        date: "2026-04-17",
        title: "项目目标页",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "backend", "doing"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          {
            status: "doing",
            impact: "统一推进动作入口",
            next_step: "补自动化诊断测试",
          },
          ""
        ),
        createdAt: "2026-04-17T09:00:00.000Z",
      },
    ];
    mocks.files = [];
    mocks.dailyGoals = [];
    mocks.automationRules = [
      {
        id: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        enabled: true,
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
        feature: "workflow",
        scheduleType: "weekly",
        time: "21:00",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "推进项目目标页收口",
        createdAt: "2026-04-16T09:00:00.000Z",
        updatedAt: "2026-04-16T09:00:00.000Z",
        lastTriggeredAt: "2026-04-16T21:00:00.000Z",
        lastCompletedAt: null,
      },
    ];
    mocks.automationJobs = [
      {
        id: "job_project_21_failed",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
        triggerSource: "schedule",
        triggerKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        status: "failed",
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:03:00.000Z",
        startedAt: "2026-04-16T21:00:10.000Z",
        completedAt: "2026-04-16T21:03:00.000Z",
        error: "模型连接失败",
        runId: null,
        resultSummary: "",
      },
    ];
    mocks.automationEvaluations = [];
    mocks.invalidateDailyGoals.mockResolvedValue(undefined);
    mocks.invalidateAutomationRules.mockResolvedValue(undefined);
    mocks.setDailyGoalMutateAsync.mockResolvedValue(undefined);
    mocks.saveRulesMutateAsync.mockResolvedValue(undefined);
    mocks.systemHealthUseQuery.mockReturnValue({
      data: {
        ok: true,
        serverTime: "2026-04-17T04:02:00.000Z",
        automation: createHealth(),
        services: createServices(),
      },
      isPending: false,
      isFetching: false,
      refetch: vi.fn(),
    });
  });

  it("hands off the project risk route from operations into projects automation focus and keeps ai drill-downs available", async () => {
    render(<OperationsHealth />);

    const projectRiskHref =
      screen.getByRole("link", { name: "看项目风险" }).getAttribute("href") ?? "";
    expect(projectRiskHref).toBe("/projects?section=automation");

    cleanup();
    mocks.setLocation.mockClear();
    mocks.scrolledElementIds = [];
    window.history.replaceState({}, "", projectRiskHref);

    render(<ProjectsHub />);

    expect(mocks.setLocation).toHaveBeenCalledWith("/projects", {
      replace: true,
    });
    expect(
      screen.getByText(
        "已定位到项目自动化总览，可继续筛选项目、批量生成规则或跳到全局巡检。"
      )
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "打开自动化诊断" }).getAttribute("href")
    ).toBe("/ai?section=ai-automation-panel");

    fireEvent.click(
      screen.getByRole("checkbox", { name: "选择项目 项目目标页" })
    );

    expect(
      screen.getByRole("link", { name: "诊断所选项目" }).getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21"
    );
    expect(
      screen.getByRole("link", { name: "查看运行健康" }).getAttribute("href")
    ).toBe("/operations?projectId=21&projectsSection=automation");

    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("project-automation-overview");
    });
  });

  it("keeps the project automation return target when moving from projects into operations and back again", () => {
    window.history.replaceState(
      {},
      "",
      "/projects?projectId=21&section=automation"
    );

    render(<ProjectsHub />);

    const operationsHref =
      screen.getByRole("link", { name: "查看运行健康" }).getAttribute("href") ?? "";
    expect(operationsHref).toBe(
      "/operations?projectId=21&projectsSection=automation"
    );

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", operationsHref);

    render(<OperationsHealth />);

    expect(mocks.setLocation).toHaveBeenCalledWith("/operations", {
      replace: true,
    });
    expect(
      screen.getByRole("link", { name: /回项目中心看项目风险/ }).getAttribute("href")
    ).toBe("/projects?projectId=21&section=automation");
  });
});
