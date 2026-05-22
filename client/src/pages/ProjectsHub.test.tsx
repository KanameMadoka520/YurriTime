import * as React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildStructuredCustomRecordNotes } from "@/lib/customRecordTemplates";
import type { CustomRecordTemplate } from "@/lib/customRecordTemplates";
import ProjectsHub from "./ProjectsHub";

const mocks = vi.hoisted(() => ({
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
  useLocation: () => ["/projects", mocks.setLocation] as const,
  useSearch: () => window.location.search,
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

describe("ProjectsHub", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/projects");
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
      {
        id: "project-planning-21",
        label: "项目目标页 · 规划规则",
        enabled: true,
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "planning",
        feature: "planning",
        scheduleType: "daily",
        time: "08:30",
        weekday: null,
        conditionType: "completed-pomodoros-below",
        conditionThreshold: 2,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "整理项目目标页后续计划",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T09:30:00.000Z",
        updatedAt: "2026-04-16T09:30:00.000Z",
        lastTriggeredAt: "2026-04-17T08:30:00.000Z",
        lastCompletedAt: "2026-04-17T08:34:00.000Z",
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
      {
        id: "job_project_21_completed",
        ruleId: "project-planning-21",
        label: "项目目标页 · 规划规则",
        feature: "planning",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "planning",
        triggerSource: "schedule",
        triggerKey: "daily:2026-04-17T08:30",
        scheduledFor: "2026-04-17T08:30:00.000Z",
        status: "completed",
        createdAt: "2026-04-17T08:30:00.000Z",
        updatedAt: "2026-04-17T08:34:00.000Z",
        startedAt: "2026-04-17T08:30:05.000Z",
        completedAt: "2026-04-17T08:34:00.000Z",
        error: "",
        runId: "run-project-21-planning",
        resultSummary: "已生成本周计划",
      },
    ];
    mocks.automationEvaluations = [
      {
        id: "eval_project_21_workflow",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
        triggerSource: "schedule",
        outcome: "enqueued",
        eventKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        reasonCode: "enqueued",
        details: {},
        summary: "已入队",
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:01:00.000Z",
      },
      {
        id: "eval_project_21_planning",
        ruleId: "project-planning-21",
        label: "项目目标页 · 规划规则",
        feature: "planning",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "planning",
        triggerSource: "schedule",
        outcome: "enqueued",
        eventKey: "daily:2026-04-17T08:30",
        scheduledFor: "2026-04-17T08:30:00.000Z",
        reasonCode: "enqueued",
        details: {},
        summary: "已入队",
        createdAt: "2026-04-17T08:30:00.000Z",
        updatedAt: "2026-04-17T08:30:00.000Z",
      },
    ];
    mocks.invalidateDailyGoals.mockResolvedValue(undefined);
    mocks.invalidateAutomationRules.mockResolvedValue(undefined);
    mocks.setDailyGoalMutateAsync.mockResolvedValue(undefined);
    mocks.saveRulesMutateAsync.mockResolvedValue(undefined);
  });

  it("surfaces the primary project automation attention state and keeps the diagnostics deep link", () => {
    render(<ProjectsHub />);

    expect(screen.getByText("需关注 1 个")).toBeTruthy();
    expect(screen.getAllByText("项目目标页").length).toBeGreaterThan(0);
    const failureBadge = screen.getByTestId("project-automation-badge-21");
    expect(failureBadge.textContent).toContain("最近执行失败");
    expect(failureBadge.getAttribute("data-automation-health")).toBe(
      "attention-failed"
    );
    expect(screen.getAllByText("模型连接失败").length).toBeGreaterThan(0);
    expect(screen.getByText("最近完成")).toBeTruthy();
    expect(screen.getAllByText("工作流").length).toBeGreaterThan(0);
    expect(screen.getAllByText("规划").length).toBeGreaterThan(0);
    expect(screen.getByText("最近一次项目自动化已顺利完成。")).toBeTruthy();

    const diagnosticsLink = screen.getByRole("link", {
      name: "打开自动化诊断",
    });
    expect(diagnosticsLink.getAttribute("href")).toContain(
      "section=ai-automation-panel"
    );

    for (const planningRuleLink of screen.getAllByRole("link", {
      name: "规划规则",
    })) {
      expect(planningRuleLink.getAttribute("href")).toContain(
        "section=ai-automation-operations"
      );
      expect(planningRuleLink.getAttribute("href")).toContain(
        "automationSourceRecordId=21"
      );
      expect(planningRuleLink.getAttribute("href")).toContain(
        "automationRuleView=health"
      );
      expect(planningRuleLink.getAttribute("href")).toContain(
        "automationRuleId=project-planning-21"
      );
    }

    for (const workflowRuleLink of screen.getAllByRole("link", {
      name: "工作流规则",
    })) {
      expect(workflowRuleLink.getAttribute("href")).toContain(
        "section=ai-automation-jobs"
      );
      expect(workflowRuleLink.getAttribute("href")).toContain(
        "automationSourceRecordId=21"
      );
      expect(workflowRuleLink.getAttribute("href")).toContain(
        "automationRuleView=failures"
      );
      expect(workflowRuleLink.getAttribute("href")).toContain(
        "automationRuleId=project-workflow-21"
      );
    }

    const primaryRuleLink = screen.getByRole("link", {
      name: "查看主规则诊断",
    });
    expect(primaryRuleLink.getAttribute("href")).toContain(
      "section=ai-automation-jobs"
    );
    expect(primaryRuleLink.getAttribute("href")).toContain(
      "automationSourceRecordId=21"
    );
    expect(primaryRuleLink.getAttribute("href")).toContain(
      "automationRuleView=failures"
    );
    expect(primaryRuleLink.getAttribute("href")).toContain(
      "automationRuleId=project-workflow-21"
    );
    const notificationLink = screen.getByRole("link", {
      name: "查看失败通知",
    });
    expect(notificationLink.getAttribute("href")).toBe(
      "/notifications?scope=failed&projectId=21"
    );

    const directRuleLink = screen.getAllByRole("link", {
      name: "打开 AI 诊断",
    })[0];
    const params = new URL(
      directRuleLink?.getAttribute("href") ?? "/ai",
      "https://example.test"
    ).searchParams;
    expect(params.get("section")).toBe("ai-automation-jobs");
    expect(params.get("automationSourceKind")).toBe("project");
    expect(params.get("automationSourceRecordId")).toBe("21");
    expect(params.get("automationRuleView")).toBe("failures");
    expect(params.get("automationRuleId")).toBe("project-workflow-21");
  });

  it("uses canonical custom record deep-links for project record actions", () => {
    render(<ProjectsHub />);

    const recordLinks = screen.getAllByRole("link", { name: "查看记录" });
    expect(recordLinks.length).toBeGreaterThan(0);
    expect(
      recordLinks.every(
        link => link.getAttribute("href") === "/records?recordId=21"
      )
    ).toBe(true);
  });

  it("turns empty project and file states into direct next actions", () => {
    mocks.customRecords = [];
    mocks.files = [];
    mocks.automationRules = [];
    mocks.automationJobs = [];
    mocks.automationEvaluations = [];

    render(<ProjectsHub />);

    const fileEmptyState = screen.getByTestId("projects-files-empty-state");
    expect(
      within(fileEmptyState)
        .getByRole("link", { name: "上传项目文件" })
        .getAttribute("href")
    ).toBe("/files?upload=1");
    expect(
      within(fileEmptyState)
        .getByRole("link", { name: "新建项目节点" })
        .getAttribute("href")
    ).toBe("/records?templateId=starter_project");

    const boardEmptyState = screen.getByTestId("projects-board-empty-state");
    expect(
      within(boardEmptyState)
        .getByRole("link", { name: "新建项目节点" })
        .getAttribute("href")
    ).toBe("/records?templateId=starter_project");
    expect(
      within(boardEmptyState)
        .getByRole("link", { name: "上传项目文件" })
        .getAttribute("href")
    ).toBe("/files?upload=1");
  });

  it("offers a project-scoped automation diagnosis link when exactly one project is selected", () => {
    render(<ProjectsHub />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "选择项目 项目目标页" })
    );

    const selectedDiagnosticsLink = screen.getByRole("link", {
      name: "诊断所选项目",
    });
    expect(selectedDiagnosticsLink.getAttribute("href")).toBe(
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21"
    );
    expect(
      screen.getByRole("link", { name: "查看运行健康" }).getAttribute("href")
    ).toBe("/operations?projectId=21&projectsSection=automation");
  });

  it("hydrates a project focus from the route and clears the query", async () => {
    window.history.replaceState({}, "", "/projects?projectId=21");

    render(<ProjectsHub />);

    expect(mocks.setLocation).toHaveBeenCalledWith("/projects", {
      replace: true,
    });
    expect(screen.getByRole("link", { name: "诊断所选项目" })).toBeTruthy();
    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("project-board-record-21");
    });
    expect(mocks.scrolledElementIds).not.toContain("project-automation-overview");
  });

  it("hydrates the automation overview focus from the route and clears the query", async () => {
    window.history.replaceState({}, "", "/projects?section=automation");

    render(<ProjectsHub />);

    expect(mocks.setLocation).toHaveBeenCalledWith("/projects", {
      replace: true,
    });
    expect(
      screen.getByText(
        "已定位到项目自动化总览，可继续筛选项目、批量生成规则或跳到全局巡检。"
      )
    ).toBeTruthy();

    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalled();
    });
    expect(mocks.scrolledElementIds).toContain("project-automation-overview");
    expect(mocks.scrolledElementIds).not.toContain("project-board-record-21");
    expect(
      screen.getByRole("link", { name: "查看运行健康" }).getAttribute("href")
    ).toBe("/operations?projectsSection=automation");
  });

  it("re-consumes same-page project route changes", async () => {
    const view = render(<ProjectsHub />);

    mocks.scrolledElementIds = [];
    window.history.replaceState({}, "", "/projects?projectId=21");
    view.rerender(<ProjectsHub />);

    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("project-board-record-21");
    });

    mocks.scrolledElementIds = [];
    window.history.replaceState({}, "", "/projects?section=automation");
    view.rerender(<ProjectsHub />);

    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("project-automation-overview");
    });
  });

  it("clears the automation overview highlight after the focus timeout", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/projects?section=automation");

      render(<ProjectsHub />);

      expect(
        screen.getByText(
          "已定位到项目自动化总览，可继续筛选项目、批量生成规则或跳到全局巡检。"
        )
      ).toBeTruthy();
      expect(
        screen
          .getByTestId("project-automation-overview")
          .getAttribute("data-focus-target")
      ).toBe("true");

      act(() => {
        vi.advanceTimersByTime(4_200);
      });

      expect(
        screen.queryByText(
          "已定位到项目自动化总览，可继续筛选项目、批量生成规则或跳到全局巡检。"
        )
      ).toBeNull();
      expect(
        screen
          .getByTestId("project-automation-overview")
          .getAttribute("data-focus-target")
      ).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("hydrates both project focus and automation overview when both route params are present", async () => {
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
    expect(screen.getByRole("link", { name: "诊断所选项目" })).toBeTruthy();

    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalled();
    });
    expect(mocks.scrolledElementIds).toContain("project-automation-overview");
    expect(mocks.scrolledElementIds).not.toContain("project-board-record-21");
  });

  it("offers project-by-project automation diagnosis links when multiple projects are selected", async () => {
    mocks.customRecords = [
      ...mocks.customRecords,
      {
        id: 22,
        date: "2026-04-18",
        title: "睡眠守护项目",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "health", "todo"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          {
            status: "todo",
            impact: "补恢复节奏",
            next_step: "确认睡眠自动化兜底",
          },
          ""
        ),
        createdAt: "2026-04-18T09:00:00.000Z",
      },
    ];
    mocks.automationRules = [
      ...mocks.automationRules,
      {
        id: "project-workflow-22",
        label: "睡眠守护项目 · 工作流规则",
        enabled: true,
        sourceKind: "project",
        sourceRecordId: 22,
        sourceRuleKind: "workflow",
        feature: "workflow",
        scheduleType: "weekly",
        time: "20:00",
        weekday: 1,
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
        workflowObjective: "推进睡眠恢复",
        createdAt: "2026-04-18T09:00:00.000Z",
        updatedAt: "2026-04-18T09:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ];

    render(<ProjectsHub />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));

    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "诊断所选项目" })).toBeNull();
    });
    expect(
      screen
        .getByRole("link", { name: "查看自动化总览风险" })
        .getAttribute("href")
    ).toBe("/ai?section=ai-automation-operations");
    expect(
      screen.getByRole("link", { name: "诊断 项目目标页" }).getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21"
    );
    expect(
      screen.getByRole("link", { name: "诊断 睡眠守护项目" }).getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=22"
    );
  });

  it("reveals the automation overview after saving bulk project rules", async () => {
    render(<ProjectsHub />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "选择项目 项目目标页" })
    );
    fireEvent.click(screen.getByRole("button", { name: "生成规划规则" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "保存草稿",
      })
    );

    await waitFor(() => {
      expect(mocks.saveRulesMutateAsync).toHaveBeenCalledTimes(1);
    });

    const successMessage = mocks.toast.success.mock.calls.at(-1)?.[0];
    expect(successMessage).toContain("已保存 1 条项目自动化规则");
    expect(successMessage).toContain("已定位到项目自动化总览");
    expect(
      screen
        .getByTestId("project-automation-overview")
        .getAttribute("data-focus-target")
    ).toBe("true");

    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("project-automation-overview");
    });
    expect(mocks.setLocation).not.toHaveBeenCalled();
  });

  it("opens the AI automation panel after saving bulk rules when requested", async () => {
    render(<ProjectsHub />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "选择项目 项目目标页" })
    );
    fireEvent.click(screen.getByRole("button", { name: "生成规划规则" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "保存并打开 AI 自动化",
      })
    );

    await waitFor(() => {
      expect(mocks.saveRulesMutateAsync).toHaveBeenCalledTimes(1);
      expect(mocks.setLocation).toHaveBeenCalledWith(
        "/ai?section=ai-automation-panel"
      );
    });

    const successMessage = mocks.toast.success.mock.calls.at(-1)?.[0];
    expect(successMessage).toContain("已保存 1 条项目自动化规则");
    expect(successMessage).toContain("正在打开 AI 自动化面板");
  });

  it("surfaces hidden selected projects after filtering and lets the user keep only visible selections", () => {
    mocks.customRecords = [
      ...mocks.customRecords,
      {
        id: 22,
        date: "2026-04-18",
        title: "睡眠守护项目",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "health", "todo"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          {
            status: "todo",
            impact: "补恢复节奏",
            next_step: "确认睡眠自动化兜底",
          },
          ""
        ),
        createdAt: "2026-04-18T09:00:00.000Z",
      },
    ];

    render(<ProjectsHub />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "选择项目 项目目标页" })
    );
    fireEvent.click(screen.getByRole("button", { name: /health/ }));

    expect(
      screen.getByText(
        "另有 1 个已选项目不在当前筛选内，批量动作仍会包含它们。"
      )
    ).toBeTruthy();
    expect(screen.getByText("已选 1 个项目")).toBeTruthy();
    expect(
      screen.getByText(/当前筛选命中 1 个项目，本筛选内已选 0 个。/)
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "只保留当前筛选内选择" }));

    expect(screen.queryByText("已选 1 个项目")).toBeNull();
    expect(screen.getByText("已选 0 个项目")).toBeTruthy();
    expect(
      screen.queryByText(
        "另有 1 个已选项目不在当前筛选内，批量动作仍会包含它们。"
      )
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "清空选择" }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "生成规划规则" })
        .hasAttribute("disabled")
    ).toBe(true);
  });
});
