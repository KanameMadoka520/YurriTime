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
import Notifications from "./Notifications";
import ProjectsHub from "./ProjectsHub";

const mocks = vi.hoisted(() => ({
  useNotificationCenter: vi.fn(),
  customRecords: [] as unknown[],
  files: [] as unknown[],
  dailyGoals: [] as unknown[],
  automationRules: [] as unknown[],
  automationJobs: [] as unknown[],
  automationEvaluations: [] as unknown[],
  invalidateDailyGoals: vi.fn(),
  invalidateAutomationRules: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  markManyRead: vi.fn(),
  retryRuleMutateAsync: vi.fn(),
  confirmRunMutateAsync: vi.fn(),
  confirmRunsBatchMutateAsync: vi.fn(),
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

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ loading: false }),
}));

vi.mock("@/hooks/useNotificationCenter", () => ({
  useNotificationCenter: (...args: unknown[]) =>
    mocks.useNotificationCenter(...args),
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

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: vi.fn() } },
      problem: { list: { invalidate: vi.fn() } },
      customRecord: { list: { invalidate: vi.fn() } },
      pomodoro: { list: { invalidate: vi.fn() } },
      sleep: { list: { invalidate: vi.fn() } },
      schedule: { list: { invalidate: vi.fn() } },
      dailyGoal: { list: { invalidate: mocks.invalidateDailyGoals } },
      ai: { listRuns: { invalidate: vi.fn() } },
      automation: {
        listJobs: { invalidate: vi.fn() },
        listEvaluations: { invalidate: vi.fn() },
        getDiagnostics: { invalidate: vi.fn() },
        listRules: { invalidate: mocks.invalidateAutomationRules },
      },
    }),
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
    ai: {
      confirmRun: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.confirmRunMutateAsync,
        }),
      },
      confirmRunsBatch: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.confirmRunsBatchMutateAsync,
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
      runRuleNow: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.retryRuleMutateAsync,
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

describe("NotificationsProjectsFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/notifications?scope=failed&projectId=21");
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
            next_step: "补通知回流测试",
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
    mocks.markRead.mockResolvedValue(undefined);
    mocks.markAllRead.mockResolvedValue(undefined);
    mocks.markManyRead.mockResolvedValue(undefined);
    mocks.retryRuleMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunsBatchMutateAsync.mockResolvedValue({
      confirmedCount: 1,
    });
    mocks.invalidateDailyGoals.mockResolvedValue(undefined);
    mocks.invalidateAutomationRules.mockResolvedValue(undefined);
    mocks.setDailyGoalMutateAsync.mockResolvedValue(undefined);
    mocks.saveRulesMutateAsync.mockResolvedValue(undefined);
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_21",
          kind: "automation-failed",
          title: "项目目标页失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_21&automationJobId=job_21&automationJobStatus=failed",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_21",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });
  });

  it("hands off project-filtered notifications into the projects automation focus and keeps ai drill-downs available", async () => {
    render(<Notifications />);

    expect(screen.getByText("当前仅显示项目目标页 (#21) 的通知")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "回项目中心看该项目" }));

    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/projects?projectId=21&section=automation"
    );

    cleanup();
    mocks.setLocation.mockClear();
    mocks.scrolledElementIds = [];
    window.history.replaceState(
      {},
      "",
      "/projects?projectId=21&section=automation"
    );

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
});
