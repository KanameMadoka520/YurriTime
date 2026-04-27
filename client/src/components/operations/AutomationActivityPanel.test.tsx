import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AutomationActivityOverview } from "@shared/automation";
import { AutomationActivityPanel } from "./AutomationActivityPanel";

vi.mock("@/components/ui/sheet", () => ({
  Sheet: ({
    children,
    open,
  }: {
    children: React.ReactNode;
    open?: boolean;
  }) => (open ? <div>{children}</div> : <>{children}</>),
  SheetContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SheetHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SheetTitle: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SheetDescription: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SheetFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

function createActivity(): AutomationActivityOverview {
  return {
    windows: [
      {
        key: "24h" as const,
        title: "24 小时",
        granularity: "hour" as const,
        buckets: [
          {
            bucketStartAt: "2026-04-17T04:00:00.000Z",
            granularity: "hour" as const,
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
        key: "7d" as const,
        title: "7 天",
        granularity: "day" as const,
        buckets: [
          {
            bucketStartAt: "2026-04-17T00:00:00.000Z",
            granularity: "day" as const,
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
        key: "30d" as const,
        title: "30 天",
        granularity: "day" as const,
        buckets: [
          {
            bucketStartAt: "2026-04-17T00:00:00.000Z",
            granularity: "day" as const,
            activeUsers: 4,
            scanOkCount: 6,
            scanErrorCount: 2,
            enqueuedEvaluations: 8,
            skippedEvaluations: 3,
            completedJobs: 7,
            failedJobs: 2,
          },
        ],
      },
    ],
    recentEvents: [
      {
        id: "event-success",
        kind: "job-completed" as const,
        severity: "success" as const,
        userId: 1,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-success",
        jobId: "job-success",
        evaluationId: null,
        runId: "run-success",
        sourceRecordId: null,
        sourceRecordTitle: null,
        sourceRecordType: null,
        label: "成功任务",
        summary: "任务已完成",
        occurredAt: "2026-04-17T04:05:00.000Z",
      },
      {
        id: "event-error",
        kind: "job-failed" as const,
        severity: "error" as const,
        userId: 2,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-failed",
        jobId: "job-failed",
        evaluationId: null,
        runId: "run-failed",
        sourceRecordId: 21,
        sourceRecordTitle: "项目目标页",
        sourceRecordType: "project",
        sourceRuleKind: "workflow",
        label: "失败任务",
        summary: "任务执行失败",
        occurredAt: "2026-04-17T03:50:00.000Z",
      },
      {
        id: "event-warning",
        kind: "evaluation-skipped" as const,
        severity: "warning" as const,
        userId: 2,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-warning",
        jobId: null,
        evaluationId: "evaluation-warning",
        runId: null,
        sourceRecordId: 21,
        sourceRecordTitle: "项目目标页",
        sourceRecordType: "project",
        sourceRuleKind: "planning",
        label: "条件跳过",
        summary: "条件未满足",
        occurredAt: "2026-04-17T03:55:00.000Z",
      },
      {
        id: "event-scan-error",
        kind: "scan-error" as const,
        severity: "error" as const,
        userId: 3,
        scanSource: "worker" as const,
        ownerStatus: "other" as const,
        ownerSource: "worker" as const,
        ruleId: null,
        jobId: null,
        evaluationId: null,
        runId: null,
        sourceRecordId: null,
        sourceRecordTitle: null,
        sourceRecordType: null,
        label: "扫描失败",
        summary: "最近一次扫描失败：数据库超时",
        occurredAt: "2026-04-17T03:40:00.000Z",
      },
      {
        id: "event-enqueued",
        kind: "evaluation-enqueued" as const,
        severity: "info" as const,
        userId: 2,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-enqueued",
        jobId: null,
        evaluationId: "evaluation-enqueued",
        runId: null,
        sourceRecordId: 21,
        sourceRecordTitle: "项目目标页",
        sourceRecordType: "project",
        sourceRuleKind: "workflow",
        label: "入队评估",
        summary: "已加入执行队列",
        occurredAt: "2026-04-17T03:35:00.000Z",
      },
      {
        id: "event-scan-ok",
        kind: "scan-ok" as const,
        severity: "success" as const,
        userId: 3,
        scanSource: "manual-scan" as const,
        ownerStatus: "self" as const,
        ownerSource: "manual-scan" as const,
        ruleId: null,
        jobId: null,
        evaluationId: null,
        runId: null,
        sourceRecordId: null,
        sourceRecordTitle: null,
        sourceRecordType: null,
        label: "扫描完成",
        summary: "最近一次自动化扫描完成",
        occurredAt: "2026-04-17T03:30:00.000Z",
      },
    ],
  };
}

describe("AutomationActivityPanel", () => {
  it("switches between activity windows and filters to failures only", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    expect(screen.getByText("扫描 2/1 · 入队 3 · 跳过 1 · 完成 2 · 失败 1")).toBeTruthy();
    expect(screen.getByText("扫描/值守摘要")).toBeTruthy();
    expect(screen.getAllByText("最近一次扫描失败：数据库超时").length).toBeGreaterThan(0);
    expect(screen.getByText("当前时间窗扫描：成功 2 / 失败 1")).toBeTruthy();
    expect(screen.getByText("成功任务")).toBeTruthy();
    expect(screen.getByText("失败任务")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "24 小时" }));
    expect(screen.getByText("扫描 1/0 · 入队 1 · 跳过 0 · 完成 1 · 失败 0")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "仅看失败/告警" }));
    expect(screen.getByText("当前时间窗内没有失败或告警事件。")).toBeTruthy();
    expect(screen.getByText("当前时间窗内没有失败或告警事件时间线。")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "7 天" }));
    expect(screen.getByText("扫描 2/1 · 入队 3 · 跳过 1 · 完成 2 · 失败 1")).toBeTruthy();
    expect(screen.queryByText("成功任务")).toBeNull();
    expect(screen.getByText("失败任务")).toBeTruthy();
    expect(screen.getByText("条件跳过")).toBeTruthy();
  });

  it("opens a failure detail drawer and closes it when the active window no longer contains the event", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    fireEvent.click(screen.getByRole("button", { name: /失败任务/ }));

    expect(screen.getByText("失败事件详情")).toBeTruthy();
    expect(screen.getAllByText("任务执行失败").length).toBeGreaterThan(1);
    expect(screen.getAllByText("用户 #2").length).toBeGreaterThan(1);
    const jobHref = new URL(
      screen.getByRole("link", { name: "去 AI 自动化面板排查任务" }).getAttribute("href")!,
      "https://example.test"
    );
    expect(jobHref.searchParams.get("runId")).toBe("run-failed");
    expect(jobHref.searchParams.get("section")).toBe("ai-automation-jobs");
    expect(jobHref.searchParams.get("automationSourceKind")).toBe("project");
    expect(jobHref.searchParams.get("automationSourceRecordId")).toBe("21");
    expect(jobHref.searchParams.get("automationSourceRuleKind")).toBe("workflow");
    expect(jobHref.searchParams.get("automationRuleView")).toBe("failures");
    expect(jobHref.searchParams.get("automationRuleId")).toBe("rule-failed");
    expect(jobHref.searchParams.get("automationJobId")).toBe("job-failed");
    expect(jobHref.searchParams.get("automationJobStatus")).toBe("failed");
    expect(
      screen.getByRole("link", { name: "定位对应运行" }).getAttribute("href")
    ).toBe("/ai?runId=run-failed&section=ai-run-log");
    expect(
      screen.getByRole("link", { name: "打开关联记录" }).getAttribute("href")
    ).toBe("/records?recordId=21");
    expect(
      screen.getByRole("link", { name: "回项目中心" }).getAttribute("href")
    ).toBe("/projects?projectId=21&section=automation");
    expect(
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href")
    ).toBe(
      "/notifications?scope=failed&notificationId=automation-failed%3Ajob-failed&projectId=21"
    );
    expect(screen.getByText("关联记录")).toBeTruthy();
    expect(screen.getAllByText("项目目标页").length).toBeGreaterThan(0);
    expect(screen.getByText("类型：项目记录")).toBeTruthy();
    expect(screen.getByText("ID #21")).toBeTruthy();
    expect(screen.getByText("规则：项目工作流规则")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "24 小时" }));

    expect(screen.queryByText("失败事件详情")).toBeNull();
  });

  it("opens success and info events with consistent drill-downs", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    fireEvent.click(screen.getByRole("button", { name: /成功任务/ }));

    expect(screen.getByText("成功事件详情")).toBeTruthy();
    const successHref = new URL(
      screen.getByRole("link", { name: "去 AI 自动化面板看完成任务" }).getAttribute("href")!,
      "https://example.test"
    );
    expect(successHref.searchParams.get("section")).toBe("ai-automation-jobs");
    expect(successHref.searchParams.get("automationRuleView")).toBe("failures");
    expect(successHref.searchParams.get("runId")).toBe("run-success");
    expect(successHref.searchParams.get("automationRuleId")).toBe("rule-success");
    expect(successHref.searchParams.get("automationJobId")).toBe("job-success");
    expect(successHref.searchParams.get("automationJobStatus")).toBe("completed");
    expect(screen.getByRole("link", { name: "定位对应运行" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href")
    ).toBe(
      "/notifications?scope=completed&notificationId=automation-completed%3Ajob-success"
    );

    fireEvent.click(screen.getByRole("button", { name: /入队评估/ }));

    expect(screen.getByText("运行事件详情")).toBeTruthy();
    const infoHref = new URL(
      screen.getByRole("link", { name: "去 AI 自动化面板看入队记录" }).getAttribute("href")!,
      "https://example.test"
    );
    expect(infoHref.searchParams.get("section")).toBe("ai-automation-evaluations");
    expect(infoHref.searchParams.get("automationSourceKind")).toBe("project");
    expect(infoHref.searchParams.get("automationSourceRecordId")).toBe("21");
    expect(infoHref.searchParams.get("automationSourceRuleKind")).toBe("workflow");
    expect(infoHref.searchParams.get("automationRuleView")).toBe("list");
    expect(infoHref.searchParams.get("automationRuleId")).toBe("rule-enqueued");
    expect(infoHref.searchParams.get("automationEvaluationId")).toBe(
      "evaluation-enqueued"
    );
    expect(infoHref.searchParams.get("automationEvaluationScope")).toBe("enqueued");
    expect(
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href")
    ).toBe("/notifications?projectId=21");
    expect(
      screen.getByRole("link", { name: "查看该项目运行健康" }).getAttribute("href")
    ).toBe("/operations?projectId=21&projectsSection=automation");

    fireEvent.click(screen.getByRole("button", { name: /扫描完成/ }));

    expect(screen.getByText("成功事件详情")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "去 AI 自动化面板看运行态势" }).getAttribute("href")
    ).toBe("/ai?section=ai-automation-operations");
    expect(screen.getByText("手动扫描")).toBeTruthy();
    expect(screen.getByText("当前实例值守 · 手动扫描")).toBeTruthy();
  });

  it("maps warning events to evaluation drill-down links", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    fireEvent.click(screen.getByRole("button", { name: /条件跳过/ }));

    expect(screen.getByText("告警事件详情")).toBeTruthy();
    const evaluationHref = new URL(
      screen
        .getByRole("link", { name: "去 AI 自动化面板看规则条件" })
        .getAttribute("href")!,
      "https://example.test"
    );
    expect(evaluationHref.searchParams.get("section")).toBe(
      "ai-automation-evaluations"
    );
    expect(evaluationHref.searchParams.get("automationSourceKind")).toBe(
      "project"
    );
    expect(evaluationHref.searchParams.get("automationSourceRecordId")).toBe(
      "21"
    );
    expect(evaluationHref.searchParams.get("automationSourceRuleKind")).toBe(
      "planning"
    );
    expect(evaluationHref.searchParams.get("automationRuleView")).toBe("list");
    expect(evaluationHref.searchParams.get("automationRuleId")).toBe(
      "rule-warning"
    );
    expect(evaluationHref.searchParams.get("automationEvaluationId")).toBe(
      "evaluation-warning"
    );
    expect(evaluationHref.searchParams.get("automationEvaluationScope")).toBe(
      "skipped"
    );
    expect(
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href")
    ).toBe(
      "/notifications?scope=skipped&notificationId=automation-skipped%3Aevaluation-warning&projectId=21"
    );
  });

  it("shows scan context for scan-error events", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    fireEvent.click(screen.getByRole("button", { name: /扫描失败/ }));

    expect(screen.getByText("失败事件详情")).toBeTruthy();
    expect(screen.getByText("扫描来源")).toBeTruthy();
    expect(screen.getAllByText("独立 Worker").length).toBeGreaterThan(0);
    expect(screen.getByText("值守状态")).toBeTruthy();
    expect(
      screen.getAllByText("其他实例值守 · 独立 Worker").length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href")
    ).toBe("/notifications");
  });

  it("preserves project context for project-scoped scan events", () => {
    const activity = createActivity();
    activity.recentEvents = activity.recentEvents.map(event =>
      event.id === "event-scan-error"
        ? {
            ...event,
            sourceRecordId: 21,
            sourceRecordTitle: "项目目标页",
            sourceRecordType: "project",
            sourceRuleKind: "workflow",
          }
        : event
    );

    render(<AutomationActivityPanel activity={activity} />);

    expect(
      screen.getByRole("link", { name: "打开失败通知" }).getAttribute("href")
    ).toBe("/notifications?scope=failed&projectId=21");

    fireEvent.click(screen.getByRole("button", { name: /扫描失败/ }));

    expect(screen.getByText("失败事件详情")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "去 AI 自动化面板看运行态势" })
        .getAttribute("href")
    ).toBe(
      "/ai?section=ai-automation-operations&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );
    expect(
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href")
    ).toBe("/notifications?projectId=21");
    expect(
      screen.getByRole("link", { name: "查看该项目运行健康" }).getAttribute("href")
    ).toBe("/operations?projectId=21&projectsSection=automation");
    expect(
      screen.getByRole("link", { name: "返回运行健康总览" }).getAttribute("href")
    ).toBe("/operations?projectId=21&projectsSection=automation");
  });

  it("opens the latest scan detail from the summary shortcut", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    expect(
      screen.getByRole("link", { name: "打开失败通知" }).getAttribute("href")
    ).toBe("/notifications?scope=failed");

    fireEvent.click(
      screen.getByRole("button", { name: "查看最近扫描详情" })
    );

    expect(screen.getByText("失败事件详情")).toBeTruthy();
    expect(screen.getAllByText("扫描失败").length).toBeGreaterThan(0);
    expect(
      screen
        .getByRole("link", { name: "返回运行健康总览" })
        .getAttribute("href")
    ).toBe("/operations");
    expect(
      screen
        .getByRole("link", { name: "去 AI 自动化面板看运行态势" })
        .getAttribute("href")
    ).toBe("/ai?section=ai-automation-operations");
  });

  it("opens a successful latest scan even when the timeline is filtered to failures only", () => {
    const activity = createActivity();
    activity.recentEvents = activity.recentEvents.map(event =>
      event.id === "event-scan-ok"
        ? {
            ...event,
            occurredAt: "2026-04-17T04:10:00.000Z",
          }
        : event
    );

    render(<AutomationActivityPanel activity={activity} />);

    fireEvent.click(
      screen.getByRole("button", { name: "只看失败/告警时间线" })
    );
    expect(screen.queryByText("成功任务")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "查看最近扫描详情" })
    );

    expect(screen.getByText("成功事件详情")).toBeTruthy();
    expect(screen.getAllByText("扫描完成").length).toBeGreaterThan(0);
    expect(
      screen
        .getByRole("link", { name: "返回运行健康总览" })
        .getAttribute("href")
    ).toBe("/operations");
  });

  it("switches to the failure timeline from the summary shortcut", () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    fireEvent.click(
      screen.getByRole("button", { name: "只看失败/告警时间线" })
    );

    expect(screen.getByText("扫描/值守摘要")).toBeTruthy();
    expect(screen.queryByText("成功任务")).toBeNull();
    expect(screen.getByText("失败任务")).toBeTruthy();
    expect(screen.getByText("条件跳过")).toBeTruthy();
  });

  it("keeps unsorted buckets usable for filtering and drawer lifecycle", () => {
    const activity = createActivity();
    activity.windows = [
      activity.windows[0]!,
      {
        key: "7d",
        title: "7 天",
        granularity: "day",
        buckets: [
          {
            bucketStartAt: "2026-04-17T00:00:00.000Z",
            granularity: "day",
            activeUsers: 1,
            scanOkCount: 1,
            scanErrorCount: 0,
            enqueuedEvaluations: 1,
            skippedEvaluations: 0,
            completedJobs: 1,
            failedJobs: 0,
          },
          {
            bucketStartAt: "2026-04-11T00:00:00.000Z",
            granularity: "day",
            activeUsers: 2,
            scanOkCount: 1,
            scanErrorCount: 1,
            enqueuedEvaluations: 2,
            skippedEvaluations: 1,
            completedJobs: 1,
            failedJobs: 1,
          },
        ],
      },
      activity.windows[2]!,
    ];
    activity.recentEvents = [
      ...activity.recentEvents,
      {
        id: "event-within-window",
        kind: "job-failed" as const,
        severity: "error" as const,
        userId: 5,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-within-window",
        jobId: "job-within-window",
        evaluationId: null,
        runId: null,
        sourceRecordId: null,
        sourceRecordTitle: null,
        sourceRecordType: null,
        label: "窗口内旧事件",
        summary: "仍属于 7 天窗口",
        occurredAt: "2026-04-12T03:10:00.000Z",
      },
      {
        id: "event-outside-window",
        kind: "job-failed" as const,
        severity: "error" as const,
        userId: 6,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-outside-window",
        jobId: "job-outside-window",
        evaluationId: null,
        runId: null,
        sourceRecordId: null,
        sourceRecordTitle: null,
        sourceRecordType: null,
        label: "窗口外旧事件",
        summary: "不应落在当前 7 天窗口",
        occurredAt: "2026-04-10T23:59:59.000Z",
      },
      {
        id: "event-future-window",
        kind: "job-failed" as const,
        severity: "error" as const,
        userId: 7,
        scanSource: null,
        ownerStatus: null,
        ownerSource: null,
        ruleId: "rule-future-window",
        jobId: "job-future-window",
        evaluationId: null,
        runId: null,
        sourceRecordId: null,
        sourceRecordTitle: null,
        sourceRecordType: null,
        label: "窗口外未来事件",
        summary: "不应超出当前 7 天窗口上界",
        occurredAt: "2026-04-18T00:00:00.000Z",
      },
    ];

    render(<AutomationActivityPanel activity={activity} />);

    expect(screen.getByText("窗口内旧事件")).toBeTruthy();
    expect(screen.queryByText("窗口外旧事件")).toBeNull();
    expect(screen.queryByText("窗口外未来事件")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /窗口内旧事件/ }));
    expect(screen.getByText("失败事件详情")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "仅看失败/告警" }));
    expect(screen.getByText("扫描/值守摘要")).toBeTruthy();
    expect(screen.getByText("当前时间窗扫描：成功 2 / 失败 1")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "24 小时" }));
    expect(screen.queryByText("失败事件详情")).toBeNull();
  });
});
