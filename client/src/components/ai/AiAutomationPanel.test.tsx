import * as React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { AiAutomationPanel } from "./AiAutomationPanel";

const mocks = vi.hoisted(() => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
  scrollIntoView: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

vi.mock("@/components/ui/dialog", () => ({
  useDialogComposition: () => ({
    isComposing: () => false,
    setComposing: () => {},
    justEndedComposing: () => false,
    markCompositionEnd: () => {},
  }),
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SelectItem: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SelectValue: () => null,
}));

beforeEach(() => {
  mocks.scrollIntoView.mockReset();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: mocks.scrollIntoView,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

function createBaseProps(
  overrides?: Partial<ComponentProps<typeof AiAutomationPanel>>
): ComponentProps<typeof AiAutomationPanel> {
  return {
    rules: [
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
        workflowObjective: "围绕项目目标页推进收口动作",
        createdAt: "2026-04-16T09:00:00.000Z",
        updatedAt: "2026-04-16T09:00:00.000Z",
        lastTriggeredAt: "2026-04-16T21:00:00.000Z",
        lastCompletedAt: null,
      },
      {
        id: "rule_manual_review",
        label: "手动复盘规则",
        enabled: false,
        feature: "review",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "检查本周推进质量",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T09:00:00.000Z",
        updatedAt: "2026-04-16T09:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: "2026-04-16T20:31:00.000Z",
      },
    ],
    jobs: [
      {
        id: "job_failed_latest",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow",
        triggerSource: "schedule",
        triggerKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        triggeredAt: "2026-04-16T21:00:05.000Z",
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
        id: "job_failed_older",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow",
        triggerSource: "schedule",
        triggerKey: "weekly:2026-04-09",
        scheduledFor: "2026-04-09T21:00:00.000Z",
        triggeredAt: "2026-04-09T21:00:04.000Z",
        status: "failed",
        createdAt: "2026-04-09T21:00:00.000Z",
        updatedAt: "2026-04-09T21:02:00.000Z",
        startedAt: "2026-04-09T21:00:10.000Z",
        completedAt: "2026-04-09T21:02:00.000Z",
        error: "上周失败",
        runId: null,
        resultSummary: "",
      },
      {
        id: "job_completed_manual",
        ruleId: "rule_manual_review",
        label: "一次性周复盘任务",
        feature: "review",
        triggerSource: "manual",
        triggerKey: "manual:1",
        scheduledFor: "2026-04-16T20:30:00.000Z",
        triggeredAt: "2026-04-16T20:30:00.000Z",
        status: "completed",
        createdAt: "2026-04-16T20:30:00.000Z",
        updatedAt: "2026-04-16T20:31:00.000Z",
        startedAt: "2026-04-16T20:30:05.000Z",
        completedAt: "2026-04-16T20:31:00.000Z",
        error: null,
        runId: "run_review_1",
        resultSummary: "已生成复盘草稿",
      },
    ],
    evaluationEvents: [
      {
        id: "eval_project_failed",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
        triggerSource: "schedule",
        outcome: "skipped-condition-failed",
        eventKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        triggeredAt: "2026-04-16T21:00:05.000Z",
        reasonCode: "condition-not-met",
        details: {
          conditionType: "pending-ai-approvals-at-least",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
        },
        summary: "条件未满足：pending-ai-approvals-at-least",
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:03:00.000Z",
      },
      {
        id: "eval_manual_other",
        ruleId: "rule_manual_review",
        label: "手动复盘规则",
        feature: "review",
        triggerSource: "manual",
        outcome: "enqueued",
        eventKey: "manual:1",
        scheduledFor: null,
        triggeredAt: "2026-04-16T20:30:00.000Z",
        reasonCode: null,
        details: {},
        summary: "已加入执行队列",
        createdAt: "2026-04-16T20:30:00.000Z",
        updatedAt: "2026-04-16T20:30:00.000Z",
      },
      {
        id: "eval_project_enqueued_previous",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
        triggerSource: "schedule",
        outcome: "enqueued",
        eventKey: "weekly:2026-04-09",
        scheduledFor: "2026-04-09T21:00:00.000Z",
        triggeredAt: "2026-04-09T21:00:04.000Z",
        reasonCode: null,
        details: {},
        summary: "已加入执行队列",
        createdAt: "2026-04-09T21:00:00.000Z",
        updatedAt: "2026-04-09T21:00:00.000Z",
      },
    ],
    projectSources: [{ id: 21, title: "项目目标页" }],
    diagnostics: {
      snapshot: {
        lastTickSource: "worker",
        lastTickStatus: "ok",
        lastTickStartedAt: "2026-04-16T21:00:00.000Z",
        lastTickCompletedAt: "2026-04-16T21:03:00.000Z",
        lastTickError: null,
        lastTickSummary: {
          scannedRules: 2,
          dueRules: 1,
          enqueuedJobs: 1,
          skippedDisabled: 0,
          skippedConditionFailed: 1,
          skippedDuplicate: 0,
          completedJobs: 1,
          failedJobs: 1,
        },
        updatedAt: "2026-04-16T21:03:00.000Z",
      },
      runtime: {
        embeddedEnabled: false,
        started: false,
        busy: false,
        tickIntervalMs: 60000,
        storageMode: "database",
        owner: {
          status: "other",
          source: "worker",
          observedAt: "2026-04-16T21:03:10.000Z",
          label: null,
          connectionId: "41",
        },
        ownershipStatus: "other",
        ownerSource: "worker",
        ownerObservedAt: "2026-04-16T21:03:10.000Z",
        ownerLabel: null,
      },
    },
    isSavingRules: false,
    isRunningRule: false,
    isTicking: false,
    editorSeed: null,
    routeSeed: null,
    onSaveRules: vi.fn(),
    onRunNow: vi.fn(),
    onTickNow: vi.fn(),
    onViewRun: vi.fn(),
    onOpenSourceRecord: vi.fn(),
    onConsumeEditorSeed: vi.fn(),
    ...overrides,
  };
}

describe("AiAutomationPanel", () => {
  it("shows failed and paused health summaries and can jump to source project", async () => {
    const user = userEvent.setup();
    const onOpenSourceRecord = vi.fn();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          onOpenSourceRecord,
        })}
      />
    );

    const healthRegion = screen.getByRole("region", { name: "规则健康" });
    const failedHealthCard = within(healthRegion).getByRole("group", {
      name: "规则健康卡片 · 项目目标页 · 工作流规则",
    });
    const pausedHealthCard = within(healthRegion).getByRole("group", {
      name: "规则健康卡片 · 手动复盘规则",
    });

    expect(screen.getByText("失败复盘")).toBeTruthy();
    expect(screen.getByText("运行态势")).toBeTruthy();
    expect(screen.getByText("规则健康")).toBeTruthy();
    expect(screen.getByText("触发评估")).toBeTruthy();
    expect(screen.getByText("独立 Worker")).toBeTruthy();
    expect(screen.getByText("最近一次扫描成功")).toBeTruthy();
    expect(within(failedHealthCard).getByText("最近执行失败")).toBeTruthy();
    expect(within(failedHealthCard).getByText("最近触发评估")).toBeTruthy();
    expect(within(failedHealthCard).getByText("任务历史摘要")).toBeTruthy();
    expect(
      within(failedHealthCard).getByText(
        "评估窗口（按槽位去重）：已入队 1 次 · 已跳过 1 次"
      )
    ).toBeTruthy();
    expect(
      within(failedHealthCard).getByText("任务日志：执行失败 2 次")
    ).toBeTruthy();
    expect(
      within(failedHealthCard).getByText("条件配置：待审批草稿达到 1 条")
    ).toBeTruthy();
    expect(within(pausedHealthCard).getByText("规则已停用")).toBeTruthy();
    expect(
      within(pausedHealthCard).getByText(/最近完成：.*2026/)
    ).toBeTruthy();
    expect(screen.getByText("失败记录 2 次")).toBeTruthy();
    expect(screen.getAllByText("项目来源：项目目标页").length).toBeGreaterThan(0);

    await user.click(
      within(failedHealthCard).getByRole("button", { name: "查看项目" })
    );

    expect(onOpenSourceRecord).toHaveBeenCalledWith(21);
  });

  it("shows skipped-only health state from evaluation summaries without inventing job history", () => {
    render(
      <AiAutomationPanel
        {...createBaseProps({
          rules: [
            {
              id: "rule_skipped_only",
              label: "待审批提醒",
              enabled: true,
              feature: "alerts",
              scheduleType: "daily",
              time: "21:00",
              weekday: null,
              conditionType: "pending-ai-approvals-at-least",
              conditionThreshold: 2,
              conditionWindow: "today",
              conditionTag: "",
              reviewPeriod: "week",
              focus: "",
              planHorizon: "week",
              planGoal: "",
              workflowPeriod: "week",
              workflowHorizon: "week",
              workflowObjective: "",
              createdAt: "2026-04-16T09:00:00.000Z",
              updatedAt: "2026-04-16T09:00:00.000Z",
              lastTriggeredAt: null,
              lastCompletedAt: null,
            },
          ],
          jobs: [],
          evaluationEvents: [
            {
              id: "eval_skipped_only",
              ruleId: "rule_skipped_only",
              label: "待审批提醒",
              feature: "alerts",
              triggerSource: "schedule",
              outcome: "skipped-condition-failed",
              eventKey: "daily:2026-04-16",
              scheduledFor: "2026-04-16T21:00:00.000Z",
              reasonCode: "condition-not-met",
              details: {
                conditionType: "pending-ai-approvals-at-least",
                conditionThreshold: 2,
                conditionWindow: "today",
                conditionTag: "",
              },
              summary: "条件未满足：pending-ai-approvals-at-least",
              createdAt: "2026-04-16T21:00:00.000Z",
              updatedAt: "2026-04-16T21:03:00.000Z",
            },
          ],
          projectSources: [],
        })}
      />
    );

    const healthCard = screen.getByRole("group", {
      name: "规则健康卡片 · 待审批提醒",
    });
    const ruleCard = screen.getByRole("group", {
      name: "规则概览卡片 · 待审批提醒",
    });
    const jobHistoryRegion = screen.getByRole("region", { name: "任务历史" });

    expect(within(healthCard).getByText("最近评估跳过")).toBeTruthy();
    expect(
      within(healthCard).getByText(/已跳过 · 条件未满足/)
    ).toBeTruthy();
    expect(within(healthCard).getByText("最近任务：暂无任务记录")).toBeTruthy();
    expect(
      within(healthCard).getByText("最近完成：暂无完成记录")
    ).toBeTruthy();
    expect(
      within(healthCard).getByText("条件配置：待审批草稿达到 2 条")
    ).toBeTruthy();
    expect(within(ruleCard).getByText("最近评估跳过")).toBeTruthy();
    expect(
      within(ruleCard).getByText(
        /最近触发评估：.*已跳过 · 条件未满足/
      )
    ).toBeTruthy();
    expect(
      within(jobHistoryRegion).getByText("当前筛选下还没有自动化任务执行记录。")
    ).toBeTruthy();
  });

  it("filters job history by search text and project source scope", async () => {
    const user = userEvent.setup();

    render(<AiAutomationPanel {...createBaseProps()} />);

    const jobHistoryRegion = screen.getByRole("region", { name: "任务历史" });

    expect(screen.getByText("一次性周复盘任务")).toBeTruthy();

    await user.type(
      screen.getByLabelText("历史搜索"),
      "项目目标页"
    );

    await waitFor(() => {
      expect(screen.queryByText("一次性周复盘任务")).toBeNull();
    });

    await user.clear(screen.getByLabelText("历史搜索"));
    await user.click(
      within(jobHistoryRegion).getByRole("button", {
        name: "任务历史 项目来源 2",
      })
    );

    await waitFor(() => {
      expect(screen.queryByText("一次性周复盘任务")).toBeNull();
    });
    expect(screen.getAllByText("项目目标页 · 工作流规则").length).toBeGreaterThan(0);
  });

  it("filters evaluation history without mixing it into job history", async () => {
    const user = userEvent.setup();

    render(<AiAutomationPanel {...createBaseProps()} />);

    const evaluationRegion = screen.getByRole("region", { name: "触发评估" });

    expect(
      within(evaluationRegion).getByText(
        "条件未满足：pending-ai-approvals-at-least"
      )
    ).toBeTruthy();
    expect(
      within(evaluationRegion).getAllByText("已加入执行队列").length
    ).toBeGreaterThan(0);

    await user.click(
      within(evaluationRegion).getByRole("button", { name: /已跳过 1/ })
    );

    await waitFor(() => {
      expect(
        within(evaluationRegion).queryByText("已加入执行队列")
      ).toBeNull();
    });

    expect(
      within(evaluationRegion).getByText(
        "条件未满足：pending-ai-approvals-at-least"
      )
    ).toBeTruthy();
    expect(screen.getByText("一次性周复盘任务")).toBeTruthy();
  });

  it("shows manual evaluation trigger badges in evaluation history", () => {
    render(<AiAutomationPanel {...createBaseProps()} />);

    const evaluationRegion = screen.getByRole("region", { name: "触发评估" });
    const manualLabel = within(evaluationRegion).getByText("手动复盘规则");
    const manualRow = manualLabel.parentElement?.parentElement;

    expect(manualRow).toBeTruthy();
    expect(within(manualRow as HTMLElement).getByText("手动触发")).toBeTruthy();
    expect((manualRow as HTMLElement).textContent).toContain("触发时间：");
    expect((manualRow as HTMLElement).textContent).toContain("最近评估：");
    expect((manualRow as HTMLElement).textContent).toContain("已加入执行队列");
  });

  it("hydrates and reapplies automation drill-down filters from route seeds", async () => {
    const { rerender } = render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_failed_project",
            ruleId: "project-workflow-21",
            jobId: "job_failed_latest",
            evaluationId: "eval_project_failed",
            evaluationScope: "skipped",
            jobStatusScope: "failed",
            jobSourceScope: "project",
            searchQuery: "项目目标页",
          },
        })}
      />
    );

    const evaluationRegion = screen.getByRole("region", { name: "触发评估" });
    const jobHistoryRegion = screen.getByRole("region", { name: "任务历史" });

    expect(
      (screen.getByLabelText("历史搜索") as HTMLInputElement).value
    ).toBe("项目目标页");
    expect(
      within(evaluationRegion).getByText(
        "当前已按关键词“项目目标页”过滤规则名、摘要与项目来源。"
      )
    ).toBeTruthy();
    expect(
      within(evaluationRegion).getByText(
        "条件未满足：pending-ai-approvals-at-least"
      )
    ).toBeTruthy();
    expect(
      within(evaluationRegion).queryByText("已加入执行队列")
    ).toBeNull();
    expect(screen.queryByText("一次性周复盘任务")).toBeNull();
    expect(
      within(jobHistoryRegion).getAllByText("项目目标页 · 工作流规则").length
    ).toBeGreaterThan(0);
    expect(
      evaluationRegion.querySelector(
        '[data-focus-evaluation-id="eval_project_failed"][data-focus-target="true"]'
      )
    ).toBeTruthy();
    expect(
      jobHistoryRegion.querySelector(
        '[data-focus-job-id="job_failed_latest"][data-focus-target="true"]'
      )
    ).toBeTruthy();
    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalled();
    });

    rerender(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_completed_all",
            ruleId: "rule_manual_review",
            jobId: "job_completed_manual",
            evaluationScope: "enqueued",
            jobStatusScope: "completed",
            jobSourceScope: "all",
            searchQuery: "一次性周复盘",
          },
        })}
      />
    );

    await waitFor(() => {
      expect(
        (screen.getByLabelText("历史搜索") as HTMLInputElement).value
      ).toBe("一次性周复盘");
    });
    expect(
      within(evaluationRegion).getByText("当前筛选下还没有触发评估记录。")
    ).toBeTruthy();
    expect(
      within(evaluationRegion).queryByText(
        "条件未满足：pending-ai-approvals-at-least"
      )
    ).toBeNull();
    expect(screen.getByText("一次性周复盘任务")).toBeTruthy();
    expect(within(jobHistoryRegion).getAllByText("模型连接失败").length).toBeGreaterThan(0);
    expect(
      screen
        .getByText("一次性周复盘任务")
        .closest('[data-focus-target="true"]')
    ).toBeTruthy();
  });

  it("lets users clear drill-down highlights manually", async () => {
    const user = userEvent.setup();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_clear_focus",
            ruleId: "project-workflow-21",
            jobId: "job_failed_latest",
            evaluationId: "eval_project_failed",
            evaluationScope: "skipped",
            jobStatusScope: "failed",
            jobSourceScope: "project",
            searchQuery: "项目目标页",
          },
        })}
      />
    );

    expect(screen.getByText("正在查看深链定位结果")).toBeTruthy();
    expect(screen.getByRole("button", { name: "清除高亮" })).toBeTruthy();
    expect(
      screen
        .getByRole("region", { name: "触发评估" })
        .querySelector(
          '[data-focus-evaluation-id="eval_project_failed"][data-focus-target="true"]'
        )
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "清除高亮" }));

    expect(screen.queryByText("正在查看深链定位结果")).toBeNull();
    expect(screen.queryByRole("button", { name: "清除高亮" })).toBeNull();
    expect(
      screen
        .getByRole("region", { name: "触发评估" })
        .querySelector(
          '[data-focus-evaluation-id="eval_project_failed"][data-focus-target="true"]'
        )
    ).toBeNull();
    expect(
      screen
        .getAllByText("项目目标页 · 工作流规则")[0]
        ?.closest('[data-focus-target="true"]')
    ).toBeNull();
  });

  it("auto clears drill-down highlights after a short timeout", async () => {
    vi.useFakeTimers();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_auto_clear_focus",
            ruleId: "project-workflow-21",
            jobId: "job_failed_latest",
            evaluationId: "eval_project_failed",
            evaluationScope: "skipped",
            jobStatusScope: "failed",
            jobSourceScope: "project",
            searchQuery: "项目目标页",
          },
        })}
      />
    );

    expect(screen.getByRole("button", { name: "清除高亮" })).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_100);
    });

    expect(screen.queryByRole("button", { name: "清除高亮" })).toBeNull();
    expect(screen.queryByText("正在查看深链定位结果")).toBeNull();
    expect(
      screen
        .getByRole("region", { name: "触发评估" })
        .querySelector(
          '[data-focus-evaluation-id="eval_project_failed"][data-focus-target="true"]'
        )
    ).toBeNull();
  });

  it("keeps an older focused job visible even when it falls outside the default history limit", () => {
    const jobs = Array.from({ length: 13 }, (_, index) => ({
      id: `job_project_failed_${index + 1}`,
      ruleId: "project-workflow-21",
      label: `项目失败任务 ${index + 1}`,
      feature: "workflow" as const,
      sourceKind: "project" as const,
      sourceRecordId: 21,
      sourceRuleKind: "workflow" as const,
      triggerSource: "schedule" as const,
      triggerKey: `weekly:2026-04-${String(index + 1).padStart(2, "0")}`,
      scheduledFor: `2026-04-${String(index + 1).padStart(2, "0")}T21:00:00.000Z`,
      triggeredAt: `2026-04-${String(index + 1).padStart(2, "0")}T21:00:05.000Z`,
      status: "failed" as const,
      createdAt: `2026-04-${String(index + 1).padStart(2, "0")}T21:00:00.000Z`,
      updatedAt: `2026-04-${String(index + 1).padStart(2, "0")}T21:03:00.000Z`,
      startedAt: `2026-04-${String(index + 1).padStart(2, "0")}T21:00:10.000Z`,
      completedAt: `2026-04-${String(index + 1).padStart(2, "0")}T21:03:00.000Z`,
      error: `失败原因 ${index + 1}`,
      runId: null,
      resultSummary: "",
    }));

    render(
      <AiAutomationPanel
        {...createBaseProps({
          jobs,
          routeSeed: {
            key: "seed_old_job_focus",
            ruleId: "project-workflow-21",
            jobId: "job_project_failed_13",
            jobStatusScope: "failed",
            jobSourceScope: "project",
            searchQuery: "",
          },
        })}
      />
    );

    expect(screen.getByText("项目失败任务 13")).toBeTruthy();
    expect(
      screen
        .getByText("项目失败任务 13")
        .closest('[data-focus-target="true"]')
    ).toBeTruthy();
  });

  it("can focus a rule in the requested rule view without highlighting every rule card", async () => {
    const { rerender } = render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_rule_failures_focus",
            sectionId: "ai-automation-jobs",
            ruleView: "failures",
            ruleId: "project-workflow-21",
            jobStatusScope: "failed",
            jobSourceScope: "project",
          },
        })}
      />
    );

    const healthCard = screen.getByRole("group", {
      name: "规则健康卡片 · 项目目标页 · 工作流规则",
    });
    const ruleCard = screen.getByRole("group", {
      name: "规则概览卡片 · 项目目标页 · 工作流规则",
    });
    const failureCard = screen
      .getByText("失败记录 2 次")
      .closest('[data-focus-target="true"]');

    expect(healthCard.getAttribute("data-focus-target")).toBe("false");
    expect(ruleCard.getAttribute("data-focus-target")).toBe("false");
    expect(failureCard).toBeTruthy();
    expect(
      screen.queryByText("首选“失败复盘”暂无该规则，已改为定位到“规则健康”。")
    ).toBeNull();

    rerender(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_rule_list_focus",
            sectionId: "ai-automation-rules",
            ruleView: "list",
            ruleId: "project-workflow-21",
          },
        })}
      />
    );

    await waitFor(() => {
      const nextHealthCard = screen.getByRole("group", {
        name: "规则健康卡片 · 项目目标页 · 工作流规则",
      });
      const nextRuleCard = screen.getByRole("group", {
        name: "规则概览卡片 · 项目目标页 · 工作流规则",
      });

      expect(nextHealthCard.getAttribute("data-focus-target")).toBe("false");
      expect(nextRuleCard.getAttribute("data-focus-target")).toBe("true");
      expect(
        screen
          .getByText("失败记录 2 次")
          .closest('[data-focus-target="true"]')
      ).toBeNull();
    });
  });

  it("shows a fallback notice when the preferred rule view is missing", async () => {
    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_rule_fallback_health",
            sectionId: "ai-automation-jobs",
            ruleView: "failures",
            ruleId: "rule_manual_review",
          },
        })}
      />
    );

    await waitFor(() => {
      expect(
        screen.getAllByText(
          "首选“失败复盘”暂无该规则，已改为定位到“规则健康”。"
        ).length
      ).toBeGreaterThan(0);
    });

    expect(
      screen.getByRole("group", {
        name: "规则健康卡片 · 手动复盘规则",
      }).getAttribute("data-focus-target")
    ).toBe("true");
    expect(
      screen.getByRole("group", {
        name: "规则概览卡片 · 手动复盘规则",
      }).getAttribute("data-focus-target")
    ).toBe("false");
  });

  it("keeps deep-link quick actions after focus highlight clears", async () => {
    vi.useFakeTimers();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_job_quick_links",
            sectionId: "ai-automation-jobs",
            ruleView: "failures",
            ruleId: "project-workflow-21",
            jobId: "job_failed_latest",
            runId: "run_job_42",
            sourceRecordId: 21,
            sourceRuleKind: "workflow",
            jobStatusScope: "failed",
            jobSourceScope: "project",
            searchQuery: "项目目标页",
          },
        })}
      />
    );

    const quickActions = screen.getByLabelText("深链快捷入口");
    expect(within(quickActions).getByText("任务上下文")).toBeTruthy();
    expect(
      within(quickActions)
        .getByRole("link", { name: "看任务" })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-jobs&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow&automationRuleId=project-workflow-21&automationJobId=job_failed_latest&automationJobStatus=failed&automationJobSource=project&automationSearch=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5"
    );
    expect(
      within(quickActions)
        .getByRole("link", { name: "看运行" })
        .getAttribute("href")
    ).toBe("/ai?runId=run_job_42&section=ai-run-log");
    expect(
      within(quickActions).getByRole("link", { name: "看规则健康" })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-operations&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow&automationRuleView=health&automationRuleId=project-workflow-21"
    );
    expect(
      within(quickActions).getByRole("link", { name: "看失败复盘" })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-jobs&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow&automationRuleView=failures&automationRuleId=project-workflow-21&automationJobStatus=failed&automationJobSource=project"
    );
    expect(screen.getByText("正在查看深链定位结果")).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(8_200);
    });

    expect(screen.queryByText("正在查看深链定位结果")).toBeNull();
    expect(screen.getByLabelText("深链快捷入口")).toBeTruthy();
  });

  it("applies and clears a project-scoped automation filter from route seeds", async () => {
    const user = userEvent.setup();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_project_scope",
            sectionId: "ai-automation-panel",
            sourceRecordId: 21,
            sourceRuleKind: "workflow",
          },
        })}
      />
    );

    expect(screen.getAllByText("项目来源：项目目标页").length).toBeGreaterThan(0);
    expect(screen.getByText("仅工作流规则")).toBeTruthy();
    expect(screen.getAllByText("项目目标页 · 工作流规则").length).toBeGreaterThan(0);
    expect(screen.queryByText("手动复盘规则")).toBeNull();

    await user.click(screen.getByRole("button", { name: "清除项目过滤" }));

    expect(screen.queryByText("仅工作流规则")).toBeNull();
    expect(screen.getAllByText("手动复盘规则").length).toBeGreaterThan(0);
  });

  it("can quickly switch between project sources from the automation panel", async () => {
    const user = userEvent.setup();
    const baseProps = createBaseProps();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          rules: [
            ...baseProps.rules,
            {
              id: "project-planning-22",
              label: "睡眠守护项目 · 规划规则",
              enabled: true,
              sourceKind: "project",
              sourceRecordId: 22,
              sourceRuleKind: "planning",
              feature: "planning",
              scheduleType: "daily",
              time: "08:30",
              weekday: null,
              conditionType: "none",
              conditionThreshold: 1,
              conditionWindow: "today",
              conditionTag: "",
              reviewPeriod: "week",
              focus: "",
              planHorizon: "week",
              planGoal: "推进睡眠守护恢复计划",
              workflowPeriod: "week",
              workflowHorizon: "week",
              workflowObjective: "",
              createdAt: "2026-04-16T09:00:00.000Z",
              updatedAt: "2026-04-16T09:00:00.000Z",
              lastTriggeredAt: null,
              lastCompletedAt: null,
            },
          ],
          jobs: [
            ...baseProps.jobs,
            {
              id: "job_planning_22",
              ruleId: "project-planning-22",
              label: "睡眠守护项目 · 规划规则",
              feature: "planning",
              sourceKind: "project",
              sourceRecordId: 22,
              sourceRuleKind: "planning",
              triggerSource: "schedule",
              triggerKey: "daily:2026-04-16",
              scheduledFor: "2026-04-16T08:30:00.000Z",
              triggeredAt: "2026-04-16T08:30:05.000Z",
              status: "completed",
              createdAt: "2026-04-16T08:30:00.000Z",
              updatedAt: "2026-04-16T08:33:00.000Z",
              startedAt: "2026-04-16T08:30:10.000Z",
              completedAt: "2026-04-16T08:33:00.000Z",
              error: null,
              runId: "run_planning_22",
              resultSummary: "已输出恢复计划",
            },
          ],
          evaluationEvents: [
            ...baseProps.evaluationEvents,
            {
              id: "eval_project_22",
              ruleId: "project-planning-22",
              label: "睡眠守护项目 · 规划规则",
              feature: "planning",
              sourceKind: "project",
              sourceRecordId: 22,
              sourceRuleKind: "planning",
              triggerSource: "schedule",
              outcome: "enqueued",
              eventKey: "daily:2026-04-16T08:30",
              scheduledFor: "2026-04-16T08:30:00.000Z",
              triggeredAt: "2026-04-16T08:30:05.000Z",
              reasonCode: null,
              details: {},
              summary: "已加入执行队列",
              createdAt: "2026-04-16T08:30:00.000Z",
              updatedAt: "2026-04-16T08:31:00.000Z",
            },
          ],
          projectSources: [
            { id: 21, title: "项目目标页" },
            { id: 22, title: "睡眠守护项目" },
          ],
        })}
      />
    );

    expect(screen.getByLabelText("项目快速切换")).toBeTruthy();
    expect(screen.getByRole("button", { name: "项目目标页" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "睡眠守护项目" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "睡眠守护项目" }));

    expect(screen.getAllByText("项目来源：睡眠守护项目").length).toBeGreaterThan(0);
    expect(screen.getAllByText("睡眠守护项目 · 规划规则").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("项目目标页 · 工作流规则").length).toBe(0);
  });

  it("shows evaluation quick actions without a run shortcut", () => {
    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_evaluation_quick_links",
            sectionId: "ai-automation-evaluations",
            ruleId: "project-workflow-21",
            evaluationId: "eval_project_failed",
            evaluationScope: "enqueued",
            searchQuery: "项目目标页",
          },
        })}
      />
    );

    const quickActions = screen.getByLabelText("深链快捷入口");
    expect(within(quickActions).getByText("评估上下文")).toBeTruthy();
    expect(
      within(quickActions)
        .getByRole("link", { name: "看评估" })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=project-workflow-21&automationEvaluationId=eval_project_failed&automationEvaluationScope=enqueued&automationSearch=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5"
    );
    expect(
      within(quickActions).queryByRole("link", { name: "看运行" })
    ).toBeNull();
  });

  it("can close the persistent deep-link quick actions", async () => {
    const user = userEvent.setup();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          routeSeed: {
            key: "seed_rule_quick_links",
            sectionId: "ai-automation-rules",
            ruleView: "list",
            ruleId: "rule_manual_review",
          },
        })}
      />
    );

    const quickActions = screen.getByLabelText("深链快捷入口");
    expect(within(quickActions).getByText("规则上下文")).toBeTruthy();
    expect(
      within(quickActions)
        .getByRole("link", { name: "看规则" })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-rules&automationRuleView=list&automationRuleId=rule_manual_review"
    );

    await user.click(screen.getByRole("button", { name: "关闭快捷入口" }));

    expect(screen.queryByLabelText("深链快捷入口")).toBeNull();
  });

  it("coerces malformed project rule seeds back to their source feature on save", async () => {
    const user = userEvent.setup();
    const onSaveRules = vi.fn();
    const onConsumeEditorSeed = vi.fn();

    render(
      <AiAutomationPanel
        {...createBaseProps({
          rules: [],
          jobs: [],
          evaluationEvents: [],
          projectSources: [{ id: 21, title: "项目目标页" }],
          onSaveRules,
          onConsumeEditorSeed,
          editorSeed: {
            key: "project-workflow-21-seed",
            rule: {
              id: "project-workflow-21",
              label: "项目目标页 · 工作流规则",
              enabled: true,
              sourceKind: "project",
              sourceRecordId: 21,
              sourceRuleKind: "workflow",
              feature: "alerts",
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
              workflowObjective: "围绕项目目标页推进收口动作",
              createdAt: "2026-04-16T09:00:00.000Z",
              updatedAt: "2026-04-16T09:00:00.000Z",
              lastTriggeredAt: null,
              lastCompletedAt: null,
            },
          },
        })}
      />
    );

    await waitFor(() => {
      expect(onConsumeEditorSeed).toHaveBeenCalledTimes(1);
    });
    expect(
      screen.getByText(
        "项目来源规则会固定使用其来源类型，只允许继续调整时间、条件和启用状态。"
      )
    ).toBeTruthy();

    fireEvent.submit(screen.getByTestId("ai-automation-rule-form"));

    await waitFor(() => {
      expect(onSaveRules).toHaveBeenCalledTimes(1);
    });

    const savedRules = onSaveRules.mock.calls[0]?.[0];
    expect(savedRules).toHaveLength(1);
    expect(savedRules[0]).toMatchObject({
      id: "project-workflow-21",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
      feature: "workflow",
    });
  });

  it("focuses the saved rule after the parent rerenders with the persisted rule list", async () => {
    const onSaveRules = vi.fn();
    const onConsumeEditorSeed = vi.fn();

    const view = render(
      <AiAutomationPanel
        {...createBaseProps({
          rules: [],
          jobs: [],
          evaluationEvents: [],
          projectSources: [{ id: 21, title: "项目目标页" }],
          onSaveRules,
          onConsumeEditorSeed,
          editorSeed: {
            key: "project-workflow-21-seed",
            rule: {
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
              workflowObjective: "围绕项目目标页推进收口动作",
              createdAt: "2026-04-16T09:00:00.000Z",
              updatedAt: "2026-04-16T09:00:00.000Z",
              lastTriggeredAt: null,
              lastCompletedAt: null,
            },
          },
        })}
      />
    );

    await waitFor(() => {
      expect(onConsumeEditorSeed).toHaveBeenCalledTimes(1);
    });

    fireEvent.submit(screen.getByTestId("ai-automation-rule-form"));

    await waitFor(() => {
      expect(onSaveRules).toHaveBeenCalledTimes(1);
    });

    const savedRules = onSaveRules.mock.calls[0]?.[0] ?? [];
    view.rerender(
      <AiAutomationPanel
        {...createBaseProps({
          rules: savedRules,
          jobs: [],
          evaluationEvents: [],
          projectSources: [{ id: 21, title: "项目目标页" }],
          onSaveRules,
          onConsumeEditorSeed,
          editorSeed: null,
        })}
      />
    );

    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
    });

    expect(
      screen
        .getByRole("group", { name: "规则概览卡片 · 项目目标页 · 工作流规则" })
        .getAttribute("data-focus-target")
    ).toBe("true");
  });
});
