import * as React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Notifications from "./Notifications";

const mocks = vi.hoisted(() => ({
  useNotificationCenter: vi.fn(),
  customRecords: [] as unknown[],
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  markManyRead: vi.fn(),
  retryRuleMutateAsync: vi.fn(),
  confirmRunMutateAsync: vi.fn(),
  confirmRunsBatchMutateAsync: vi.fn(),
  invalidateContests: vi.fn(),
  invalidateProblems: vi.fn(),
  invalidateCustomRecords: vi.fn(),
  invalidatePomodoros: vi.fn(),
  invalidateSleep: vi.fn(),
  invalidateSchedule: vi.fn(),
  invalidateDailyGoals: vi.fn(),
  invalidateRuns: vi.fn(),
  invalidateAutomationJobs: vi.fn(),
  invalidateAutomationEvaluations: vi.fn(),
  invalidateAutomationDiagnostics: vi.fn(),
  invalidateAutomationRules: vi.fn(),
  setLocation: vi.fn(),
  scrollIntoView: vi.fn(),
  scrolledElementIds: [] as string[],
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ loading: false }),
}));

vi.mock("@/hooks/useNotificationCenter", () => ({
  useNotificationCenter: (...args: unknown[]) =>
    mocks.useNotificationCenter(...args),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/notifications", mocks.setLocation] as const,
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: mocks.invalidateContests } },
      problem: { list: { invalidate: mocks.invalidateProblems } },
      customRecord: { list: { invalidate: mocks.invalidateCustomRecords } },
      pomodoro: { list: { invalidate: mocks.invalidatePomodoros } },
      sleep: { list: { invalidate: mocks.invalidateSleep } },
      schedule: { list: { invalidate: mocks.invalidateSchedule } },
      dailyGoal: { list: { invalidate: mocks.invalidateDailyGoals } },
      ai: { listRuns: { invalidate: mocks.invalidateRuns } },
      automation: {
        listJobs: { invalidate: mocks.invalidateAutomationJobs },
        listEvaluations: { invalidate: mocks.invalidateAutomationEvaluations },
        getDiagnostics: { invalidate: mocks.invalidateAutomationDiagnostics },
        listRules: { invalidate: mocks.invalidateAutomationRules },
      },
    }),
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
    },
    ai: {
      confirmRun: {
        useMutation: (options: {
          onSuccess?: (result: any) => void | Promise<void>;
          onError?: (error: Error) => void;
        }) => ({
          isPending: false,
          mutateAsync: async (input: { runId: string }) => {
            try {
              const result = await mocks.confirmRunMutateAsync(input);
              await options.onSuccess?.(result);
              return result;
            } catch (error) {
              options.onError?.(
                error instanceof Error ? error : new Error("confirm failed")
              );
              throw error;
            }
          },
        }),
      },
      confirmRunsBatch: {
        useMutation: (options: {
          onSuccess?: (result: {
            confirmedCount: number;
            totalAppliedOperations: number;
            confirmedRuns: Array<{
              runId: string;
              appliedOperations: number;
              firstAppliedOperation: {
                kind:
                  | "addContest"
                  | "addProblem"
                  | "addPomodoroSession"
                  | "addSleepRecord"
                  | "addCustomRecord"
                  | "addScheduleBlock"
                  | "setDailyGoal";
                entityId: number;
                label: string;
                undoSnapshot: null;
              } | null;
            }>;
          }) => void | Promise<void>;
          onError?: (error: Error) => void;
        }) => ({
          isPending: false,
          mutateAsync: async (input: { runIds: string[] }) => {
            try {
              const result = await mocks.confirmRunsBatchMutateAsync(input);
              await options.onSuccess?.(result);
              return result;
            } catch (error) {
              options.onError?.(
                error instanceof Error
                  ? error
                  : new Error("batch confirm failed")
              );
              throw error;
            }
          },
        }),
      },
    },
    automation: {
      runRuleNow: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.retryRuleMutateAsync,
        }),
      },
    },
  },
}));

describe("Notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/notifications");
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
        recordType: "project",
        title: "项目目标页",
      },
      {
        id: 22,
        recordType: "project",
        title: "睡眠守护项目",
      },
    ];
    mocks.markRead.mockResolvedValue(undefined);
    mocks.markAllRead.mockResolvedValue(undefined);
    mocks.markManyRead.mockResolvedValue(undefined);
    mocks.retryRuleMutateAsync.mockResolvedValue({
      id: "job_retry_1",
      ruleId: "rule_1",
    });
    mocks.confirmRunMutateAsync.mockResolvedValue({
      id: "run_1",
      appliedOperations: [
        {
          kind: "addCustomRecord",
          entityId: 21,
          label: "保存项目节点",
          undoSnapshot: null,
        },
      ],
    });
    mocks.confirmRunsBatchMutateAsync.mockResolvedValue({
      confirmedCount: 1,
      totalAppliedOperations: 1,
      confirmedRuns: [
        {
          runId: "run_1",
          appliedOperations: 1,
          firstAppliedOperation: {
            kind: "addCustomRecord",
            entityId: 21,
            label: "保存项目节点",
            undoSnapshot: null,
          },
        },
      ],
    });
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_1",
          kind: "automation-failed",
          title: "每日提醒执行失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed",
          actions: [
            {
              key: "job",
              label: "看任务",
              href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed",
            },
            {
              key: "run",
              label: "看运行",
              href: "/ai?runId=run_1&section=ai-run-log",
            },
            {
              key: "rule",
              label: "看规则",
              href: "/ai?section=ai-automation-rules&automationRuleView=list&automationRuleId=rule_1",
            },
            {
              key: "project",
              label: "看项目",
              href: "/records?recordId=21",
            },
          ],
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: "run_1",
          ruleId: "rule_1",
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

  it("renders automation actions and marks notifications read before navigation", async () => {
    render(<Notifications />);

    expect(screen.getByRole("button", { name: /看任务/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /看运行/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /看规则/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /看项目/ })).toBeTruthy();
    expect(screen.getByText("项目：项目目标页")).toBeTruthy();
    expect(
      screen
        .getAllByRole("button", { name: /重试/ })
        .some(button => button.textContent?.includes("重试"))
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /看运行/ }));

    await waitFor(() => {
      expect(mocks.markRead).toHaveBeenCalledWith("automation-failed:job_1");
      expect(mocks.setLocation).toHaveBeenCalledWith(
        "/ai?runId=run_1&section=ai-run-log"
      );
    });
  });

  it("turns empty notification states into direct next actions", async () => {
    window.history.replaceState({}, "", "/notifications?scope=unread");
    mocks.useNotificationCenter.mockReturnValue({
      items: [],
      unreadCount: 0,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    const emptyState = screen.getByTestId("notifications-empty-state");
    expect(emptyState.textContent).toContain("当前没有未读通知。");
    fireEvent.click(
      within(emptyState).getByRole("button", { name: "查看全部通知" })
    );
    expect(
      screen.getByTestId("notifications-empty-state").textContent
    ).toContain("当前没有通知。");

    fireEvent.click(
      within(screen.getByTestId("notifications-empty-state")).getByRole(
        "button",
        { name: "打开 AI 工作台" }
      )
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/ai");

    fireEvent.click(
      within(screen.getByTestId("notifications-empty-state")).getByRole(
        "button",
        { name: "查看项目目标" }
      )
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/projects");
  });

  it("opens the linked project record and marks the notification read before navigation", async () => {
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: /看项目/ }));

    await waitFor(() => {
      expect(mocks.markRead).toHaveBeenCalledWith("automation-failed:job_1");
      expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=21");
    });
  });

  it("quick confirms an approval, refreshes dependent data, and only then marks it read", async () => {
    const deferred = createDeferred<{
      id: string;
      appliedOperations: Array<{
        kind: "addCustomRecord";
        entityId: number;
        label: string;
        undoSnapshot: null;
      }>;
    }>();
    mocks.confirmRunMutateAsync.mockImplementationOnce(() => deferred.promise);
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "approval:run_1",
          kind: "approval",
          title: "AI 项目草稿待确认",
          body: "将写入项目节点与行动项",
          href: "/ai?runId=run_1&section=ai-approval-inbox",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "info",
          unread: true,
          sourceLabel: "AI 草稿",
          runId: "run_1",
          ruleId: null,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "快速确认" }));

    expect(mocks.confirmRunMutateAsync).toHaveBeenCalledWith({
      runId: "run_1",
    });
    expect(mocks.markRead).not.toHaveBeenCalled();
    expect(mocks.setLocation).not.toHaveBeenCalled();

    deferred.resolve({
      id: "run_1",
      appliedOperations: [
        {
          kind: "addCustomRecord",
          entityId: 21,
          label: "保存项目节点",
          undoSnapshot: null,
        },
      ],
    });

    await waitFor(() => {
      expect(mocks.invalidateCustomRecords).toHaveBeenCalled();
      expect(mocks.invalidateRuns).toHaveBeenCalled();
      expect(mocks.invalidateAutomationJobs).toHaveBeenCalled();
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "审批草稿已直接写入系统，正在打开结果"
      );
      expect(mocks.markRead).toHaveBeenCalledWith("approval:run_1");
      expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=21");
    });
  });

  it("does not mark an approval notification read when quick confirm fails", async () => {
    mocks.confirmRunMutateAsync.mockRejectedValueOnce(
      new Error("confirm failed")
    );
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "approval:run_1",
          kind: "approval",
          title: "AI 项目草稿待确认",
          body: "将写入项目节点与行动项",
          href: "/ai?runId=run_1&section=ai-approval-inbox",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "info",
          unread: true,
          sourceLabel: "AI 草稿",
          runId: "run_1",
          ruleId: null,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "快速确认" }));

    await waitFor(() => {
      expect(mocks.confirmRunMutateAsync).toHaveBeenCalledWith({
        runId: "run_1",
      });
      expect(mocks.toast.error).toHaveBeenCalledWith("confirm failed");
    });

    expect(mocks.markRead).not.toHaveBeenCalled();
    expect(mocks.invalidateCustomRecords).not.toHaveBeenCalled();
    expect(mocks.invalidateRuns).not.toHaveBeenCalled();
    expect(mocks.invalidateAutomationJobs).not.toHaveBeenCalled();
    expect(mocks.setLocation).not.toHaveBeenCalled();
  });

  it("shows a toast when quick confirm succeeds but saving read state fails", async () => {
    mocks.markRead.mockRejectedValueOnce(new Error("save failed"));
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "approval:run_1",
          kind: "approval",
          title: "AI 项目草稿待确认",
          body: "将写入项目节点与行动项",
          href: "/ai?runId=run_1&section=ai-approval-inbox",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "info",
          unread: true,
          sourceLabel: "AI 草稿",
          runId: "run_1",
          ruleId: null,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "快速确认" }));

    await waitFor(() => {
      expect(mocks.confirmRunMutateAsync).toHaveBeenCalledWith({
        runId: "run_1",
      });
      expect(mocks.invalidateCustomRecords).toHaveBeenCalled();
      expect(mocks.invalidateRuns).toHaveBeenCalled();
      expect(mocks.invalidateAutomationJobs).toHaveBeenCalled();
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "审批草稿已直接写入系统，正在打开结果"
      );
      expect(mocks.markRead).toHaveBeenCalledWith("approval:run_1");
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "审批已写入系统，但保存已读状态失败：save failed"
      );
      expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=21");
    });
  });

  it("shows a toast when batch confirm succeeds but saving read state fails", async () => {
    mocks.markManyRead.mockRejectedValueOnce(new Error("save failed"));
    mocks.confirmRunsBatchMutateAsync.mockResolvedValueOnce({
      confirmedCount: 1,
      totalAppliedOperations: 2,
      confirmedRuns: [
        {
          runId: "run_1",
          appliedOperations: 2,
          firstAppliedOperation: {
            kind: "addCustomRecord",
            entityId: 21,
            label: "保存项目节点",
            undoSnapshot: null,
          },
        },
      ],
    });
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "approval:run_1",
          kind: "approval",
          title: "AI 项目草稿待确认",
          body: "将写入项目节点与行动项",
          href: "/ai?runId=run_1&section=ai-approval-inbox",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "info",
          unread: true,
          sourceLabel: "AI 草稿",
          runId: "run_1",
          ruleId: null,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "批量审批" }));

    await waitFor(() => {
      expect(mocks.confirmRunsBatchMutateAsync).toHaveBeenCalledWith({
        runIds: ["run_1"],
      });
      expect(mocks.invalidateCustomRecords).toHaveBeenCalled();
      expect(mocks.invalidateRuns).toHaveBeenCalled();
      expect(mocks.invalidateAutomationJobs).toHaveBeenCalled();
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "已批量确认 1 份审批草稿，正在打开结果"
      );
      expect(mocks.markManyRead).toHaveBeenCalledWith(["approval:run_1"]);
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "批量审批已写入系统，但保存已读状态失败：save failed"
      );
      expect(screen.getByText("已选 0 条通知")).toBeTruthy();
      expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=21");
    });
  });

  it("marks only the currently filtered unread notifications as read", async () => {
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "当前列表全已读" }));

    await waitFor(() => {
      expect(mocks.markAllRead).toHaveBeenCalledWith([
        "automation-failed:job_1",
      ]);
    });
  });

  it("keeps the selection and shows a toast when batch mark read fails", async () => {
    mocks.markManyRead.mockRejectedValueOnce(new Error("save failed"));

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "批量已读" }));

    await waitFor(() => {
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_1",
      ]);
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "批量已读保存失败：save failed"
      );
    });

    expect(screen.getByText("已选 1 条通知")).toBeTruthy();
  });

  it("shows a success toast after batch mark read completes", async () => {
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "批量已读" }));

    await waitFor(() => {
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_1",
      ]);
      expect(mocks.toast.success).toHaveBeenCalledWith("已将1条通知标记为已读");
      expect(screen.getByText("已选 0 条通知")).toBeTruthy();
    });
  });

  it("returns unread scope back to all after marking the current list read", async () => {
    window.history.replaceState({}, "", "/notifications?scope=unread");
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "当前列表全已读" }));

    await waitFor(() => {
      expect(mocks.markAllRead).toHaveBeenCalledWith([
        "automation-failed:job_1",
      ]);
      expect(window.location.search).toBe("");
    });
  });

  it("offers project-by-project AI triage for selected notifications across multiple projects", async () => {
    window.history.replaceState({}, "", "/notifications?scope=failed");
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_21",
          kind: "automation-failed",
          title: "项目 21 失败",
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
        {
          id: "automation-failed:job_22",
          kind: "automation-failed",
          title: "项目 22 失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_22&automationJobId=job_22&automationJobStatus=failed",
          createdAt: "2026-04-17T10:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_22",
          sourceRecordId: 22,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));

    expect(
      screen.getByText("当前选择涉及 2 个项目，可直接进入 AI 逐个分诊。")
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "分诊 项目目标页" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "分诊 睡眠守护项目" })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "分诊 睡眠守护项目" }));

    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/ai?section=ai-automation-jobs&automationSourceKind=project&automationSourceRecordId=22&automationJobStatus=failed&automationJobSource=project"
    );
  });

  it("hydrates skipped scope and project filter from the url", () => {
    window.history.replaceState(
      {},
      "",
      "/notifications?scope=skipped&projectId=21"
    );
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-skipped:evaluation_21",
          kind: "automation-skipped",
          title: "项目目标页规则已跳过",
          body: "条件未满足",
          href: "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=rule_21&automationEvaluationId=evaluation_21&automationEvaluationScope=skipped",
          actions: [
            {
              key: "evaluation",
              label: "看评估",
              href: "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=rule_21&automationEvaluationId=evaluation_21&automationEvaluationScope=skipped",
            },
          ],
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化评估",
          runId: null,
          ruleId: "rule_21",
          sourceRecordId: 21,
        },
        {
          id: "automation-skipped:evaluation_22",
          kind: "automation-skipped",
          title: "其他项目规则已跳过",
          body: "条件未满足",
          href: "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=rule_22&automationEvaluationId=evaluation_22&automationEvaluationScope=skipped",
          actions: [
            {
              key: "evaluation",
              label: "看评估",
              href: "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=rule_22&automationEvaluationId=evaluation_22&automationEvaluationScope=skipped",
            },
          ],
          createdAt: "2026-04-17T10:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化评估",
          runId: null,
          ruleId: "rule_22",
          sourceRecordId: 22,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    expect(window.location.search).toBe("?scope=skipped&projectId=21");
    expect(screen.getByText("当前仅显示项目目标页 (#21) 的通知")).toBeTruthy();
    expect(screen.getByText("当前筛选未读 1")).toBeTruthy();
    expect(screen.getByText("项目目标页规则已跳过")).toBeTruthy();
    expect(screen.queryByText("其他项目规则已跳过")).toBeNull();
    expect(screen.getByRole("button", { name: "已跳过" })).toBeTruthy();
  });

  it("opens a project-scoped AI triage link from the active project filter", () => {
    window.history.replaceState(
      {},
      "",
      "/notifications?scope=failed&projectId=21"
    );

    render(<Notifications />);

    fireEvent.click(
      screen.getByRole("button", { name: "在 AI 中排查该项目失败任务" })
    );

    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/ai?section=ai-automation-jobs&automationSourceKind=project&automationSourceRecordId=21&automationJobStatus=failed&automationJobSource=project"
    );
  });

  it("re-hydrates filters when the notifications query changes after mount", async () => {
    window.history.replaceState(
      {},
      "",
      "/notifications?scope=failed&projectId=21"
    );
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_21",
          kind: "automation-failed",
          title: "项目 21 失败",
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
        {
          id: "automation-skipped:evaluation_22",
          kind: "automation-skipped",
          title: "项目 22 跳过",
          body: "条件未满足",
          href: "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=rule_22&automationEvaluationId=evaluation_22&automationEvaluationScope=skipped",
          createdAt: "2026-04-17T10:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化评估",
          runId: null,
          ruleId: "rule_22",
          sourceRecordId: 22,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    expect(screen.getByText("项目 21 失败")).toBeTruthy();
    expect(screen.queryByText("项目 22 跳过")).toBeNull();

    window.history.pushState(
      {},
      "",
      "/notifications?scope=skipped&projectId=22"
    );
    window.dispatchEvent(new PopStateEvent("popstate"));

    await waitFor(() => {
      expect(screen.getByText("项目 22 跳过")).toBeTruthy();
    });
    expect(screen.queryByText("项目 21 失败")).toBeNull();
    expect(
      screen.getByText("当前仅显示睡眠守护项目 (#22) 的通知")
    ).toBeTruthy();
    expect(screen.getByText("当前筛选未读 1")).toBeTruthy();
  });

  it("hydrates notification focus from the url, clears notificationId, and removes the highlight after timeout", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState(
        {},
        "",
        "/notifications?scope=failed&projectId=21&notificationId=automation-failed%3Ajob_1"
      );

      render(<Notifications />);

      expect(window.location.search).toBe("?scope=failed&projectId=21");
      expect(
        screen.getByText("当前仅显示项目目标页 (#21) 的通知")
      ).toBeTruthy();

      const notificationElement = screen.getByTestId(
        "notification-item-automation-failed:job_1"
      );
      expect(notificationElement?.getAttribute("data-highlighted")).toBe(
        "true"
      );

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain(
        "notification-item-automation-failed:job_1"
      );

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(notificationElement?.getAttribute("data-highlighted")).toBe(
        "false"
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps a pending notification highlight until matching data arrives", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState(
        {},
        "",
        "/notifications?scope=failed&projectId=21&notificationId=automation-failed%3Ajob_late"
      );
      mocks.useNotificationCenter.mockReturnValue({
        items: [],
        unreadCount: 0,
        isLoading: false,
        isSaving: false,
        markRead: mocks.markRead,
        markAllRead: mocks.markAllRead,
        markManyRead: mocks.markManyRead,
      });

      const { rerender } = render(<Notifications />);

      expect(window.location.search).toBe("?scope=failed&projectId=21");
      expect(
        screen.queryByTestId("notification-item-automation-failed:job_late")
      ).toBeNull();

      mocks.useNotificationCenter.mockReturnValue({
        items: [
          {
            id: "automation-failed:job_late",
            kind: "automation-failed",
            title: "延迟到达的失败通知",
            body: "模型调用失败",
            href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_late&automationJobId=job_late&automationJobStatus=failed",
            createdAt: "2026-04-17T09:00:00.000Z",
            severity: "warning",
            unread: true,
            sourceLabel: "自动化任务",
            runId: null,
            ruleId: "rule_late",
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

      rerender(<Notifications />);

      const notificationElement = screen.getByTestId(
        "notification-item-automation-failed:job_late"
      );
      expect(notificationElement?.getAttribute("data-highlighted")).toBe(
        "true"
      );

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain(
        "notification-item-automation-failed:job_late"
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears a consumed notification highlight when filters hide the target and does not revive it later", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState(
        {},
        "",
        "/notifications?scope=failed&projectId=21&notificationId=automation-failed%3Ajob_1"
      );

      render(<Notifications />);

      act(() => {
        vi.advanceTimersByTime(150);
      });

      const notificationElement = screen.getByTestId(
        "notification-item-automation-failed:job_1"
      );
      expect(notificationElement?.getAttribute("data-highlighted")).toBe(
        "true"
      );
      const initialScrollCount = mocks.scrolledElementIds.length;

      fireEvent.click(screen.getByRole("button", { name: "已跳过" }));

      expect(
        screen.queryByTestId("notification-item-automation-failed:job_1")
      ).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "失败任务" }));

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(
        screen
          .getByTestId("notification-item-automation-failed:job_1")
          .getAttribute("data-highlighted")
      ).toBe("false");
      expect(mocks.scrolledElementIds.length).toBe(initialScrollCount);
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks only the latest selected failure notification per rule as read after batch retry", async () => {
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_old",
          kind: "automation-failed",
          title: "项目目标页旧失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_old&automationJobStatus=failed",
          createdAt: "2026-04-17T08:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
        {
          id: "automation-failed:job_new",
          kind: "automation-failed",
          title: "项目目标页新失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_new&automationJobStatus=failed",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));
    expect(
      screen.getByText(
        "同一规则的多条失败通知会合并重试；本次只会把每条规则最新一条失败通知标为已读。"
      )
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "批量重试" }));

    await waitFor(() => {
      expect(mocks.retryRuleMutateAsync).toHaveBeenCalledTimes(1);
      expect(mocks.retryRuleMutateAsync).toHaveBeenCalledWith({
        ruleId: "rule_1",
      });
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "已将1条规则重新加入执行队列，正在打开任务"
      );
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_new",
      ]);
      expect(mocks.setLocation).toHaveBeenCalledWith(
        "/ai?section=ai-automation-jobs&automationRuleId=rule_1&automationJobId=job_retry_1"
      );
    });
  });

  it("shows a toast when batch retry succeeds but saving read state fails", async () => {
    mocks.markManyRead.mockRejectedValueOnce(new Error("save failed"));
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_old",
          kind: "automation-failed",
          title: "项目目标页旧失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_old&automationJobStatus=failed",
          createdAt: "2026-04-17T08:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
        {
          id: "automation-failed:job_new",
          kind: "automation-failed",
          title: "项目目标页新失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_new&automationJobStatus=failed",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "批量重试" }));

    await waitFor(() => {
      expect(mocks.retryRuleMutateAsync).toHaveBeenCalledWith({
        ruleId: "rule_1",
      });
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_new",
      ]);
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "批量重试已加入执行队列，但保存已读状态失败：save failed"
      );
      expect(screen.getByText("已选 0 条通知")).toBeTruthy();
    });
  });

  it("marks the latest visible failure notification for a rule even when only an older one was selected", async () => {
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_old",
          kind: "automation-failed",
          title: "项目目标页旧失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_old&automationJobStatus=failed",
          createdAt: "2026-04-17T08:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
        {
          id: "automation-failed:job_new",
          kind: "automation-failed",
          title: "项目目标页新失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_new&automationJobStatus=failed",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "选择通知 项目目标页旧失败" })
    );
    fireEvent.click(screen.getByRole("button", { name: "批量重试" }));

    await waitFor(() => {
      expect(mocks.retryRuleMutateAsync).toHaveBeenCalledWith({
        ruleId: "rule_1",
      });
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_new",
      ]);
    });
  });

  it("keeps single retry aligned with batch retry semantics for the same rule", async () => {
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_old",
          kind: "automation-failed",
          title: "项目目标页旧失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_old&automationJobStatus=failed",
          createdAt: "2026-04-17T08:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
        {
          id: "automation-failed:job_new",
          kind: "automation-failed",
          title: "项目目标页新失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_new&automationJobStatus=failed",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(
      screen.getByRole("button", { name: "重试通知 项目目标页旧失败" })
    );

    await waitFor(() => {
      expect(mocks.retryRuleMutateAsync).toHaveBeenCalledWith({
        ruleId: "rule_1",
      });
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "自动化任务已重新加入执行队列，正在打开任务"
      );
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_new",
      ]);
      expect(mocks.markRead).not.toHaveBeenCalled();
      expect(mocks.setLocation).toHaveBeenCalledWith(
        "/ai?section=ai-automation-jobs&automationRuleId=rule_1&automationJobId=job_retry_1"
      );
    });
  });

  it("shows a toast when single retry succeeds but saving read state fails", async () => {
    mocks.markManyRead.mockRejectedValueOnce(new Error("save failed"));
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_old",
          kind: "automation-failed",
          title: "项目目标页旧失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_old&automationJobStatus=failed",
          createdAt: "2026-04-17T08:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
        {
          id: "automation-failed:job_new",
          kind: "automation-failed",
          title: "项目目标页新失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_new&automationJobStatus=failed",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 2,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(
      screen.getByRole("button", { name: "重试通知 项目目标页旧失败" })
    );

    await waitFor(() => {
      expect(mocks.retryRuleMutateAsync).toHaveBeenCalledWith({
        ruleId: "rule_1",
      });
      expect(mocks.markManyRead).toHaveBeenCalledWith([
        "automation-failed:job_new",
      ]);
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "重试已加入执行队列，但保存已读状态失败：save failed"
      );
    });
  });

  it("returns unread scope back to all after batch approval succeeds", async () => {
    window.history.replaceState({}, "", "/notifications?scope=unread");
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "approval:run_1",
          kind: "approval",
          title: "AI 项目草稿待确认",
          body: "将写入项目节点与行动项",
          href: "/ai?runId=run_1&section=ai-approval-inbox",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "info",
          unread: true,
          sourceLabel: "AI 草稿",
          runId: "run_1",
          ruleId: null,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: "全选当前筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "批量审批" }));

    await waitFor(() => {
      expect(mocks.confirmRunsBatchMutateAsync).toHaveBeenCalledWith({
        runIds: ["run_1"],
      });
      expect(window.location.search).toBe("");
    });
  });

  it("still navigates when persisting read state fails", async () => {
    mocks.markRead.mockRejectedValueOnce(new Error("save failed"));

    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: /看任务/ }));

    await waitFor(() => {
      expect(mocks.setLocation).toHaveBeenCalledWith(
        "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed"
      );
    });
    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith(
        expect.stringContaining("保存已读状态失败")
      );
    });
  });

  it("falls back to a generic open button when no explicit actions are provided", async () => {
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "approval:run_1",
          kind: "approval",
          title: "AI 规划待审批",
          body: "计划草稿等待确认",
          href: "/ai?runId=run_1&section=ai-approval-inbox",
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "info",
          unread: true,
          sourceLabel: "AI 草稿",
          runId: "run_1",
          ruleId: null,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });

    render(<Notifications />);

    expect(screen.getByRole("button", { name: /打开/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /看运行/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /打开/ }));

    await waitFor(() => {
      expect(mocks.markRead).toHaveBeenCalledWith("approval:run_1");
      expect(mocks.setLocation).toHaveBeenCalledWith(
        "/ai?runId=run_1&section=ai-approval-inbox"
      );
    });
  });

  it("offers a project-center handoff for project-filtered notifications", () => {
    window.history.replaceState(
      {},
      "",
      "/notifications?scope=failed&projectId=21"
    );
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

    render(<Notifications />);

    expect(screen.getByText("当前仅显示项目目标页 (#21) 的通知")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "回项目中心看该项目" }));

    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/projects?projectId=21&section=automation"
    );
  });
});
