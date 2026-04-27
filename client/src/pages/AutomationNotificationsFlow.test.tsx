import * as React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AutomationActivityOverview } from "@shared/automation";
import { AutomationActivityPanel } from "@/components/operations/AutomationActivityPanel";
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

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: vi.fn() } },
      problem: { list: { invalidate: vi.fn() } },
      customRecord: { list: { invalidate: vi.fn() } },
      pomodoro: { list: { invalidate: vi.fn() } },
      sleep: { list: { invalidate: vi.fn() } },
      schedule: { list: { invalidate: vi.fn() } },
      dailyGoal: { list: { invalidate: vi.fn() } },
      ai: { listRuns: { invalidate: vi.fn() } },
      automation: {
        listJobs: { invalidate: vi.fn() },
        listEvaluations: { invalidate: vi.fn() },
        getDiagnostics: { invalidate: vi.fn() },
        listRules: { invalidate: vi.fn() },
      },
    }),
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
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
      runRuleNow: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.retryRuleMutateAsync,
        }),
      },
    },
  },
}));

function createActivity(): AutomationActivityOverview {
  return {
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
        id: "event-error",
        kind: "job-failed",
        severity: "error",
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
        label: "失败任务",
        summary: "任务执行失败",
        occurredAt: "2026-04-17T03:50:00.000Z",
      },
    ],
  };
}

describe("AutomationNotificationsFlow", () => {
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
        recordType: "project",
        title: "项目目标页",
      },
    ];
    mocks.markRead.mockResolvedValue(undefined);
    mocks.markAllRead.mockResolvedValue(undefined);
    mocks.markManyRead.mockResolvedValue(undefined);
    mocks.retryRuleMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunsBatchMutateAsync.mockResolvedValue({
      confirmedCount: 1,
    });
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job-failed",
          kind: "automation-failed",
          title: "失败任务",
          body: "任务执行失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule-failed&automationJobId=job-failed&automationJobStatus=failed",
          createdAt: "2026-04-17T03:50:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: "run-failed",
          ruleId: "rule-failed",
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

  it("hands off a failed automation event into a focused notifications view", async () => {
    render(<AutomationActivityPanel activity={createActivity()} />);

    fireEvent.click(screen.getByRole("button", { name: /失败任务/ }));

    const notificationsHref =
      screen.getByRole("link", { name: "打开通知中心" }).getAttribute("href") ?? "";
    expect(notificationsHref).toBe(
      "/notifications?scope=failed&notificationId=automation-failed%3Ajob-failed&projectId=21"
    );

    cleanup();
    mocks.scrolledElementIds = [];
    window.history.replaceState({}, "", notificationsHref);

    render(<Notifications />);

    expect(window.location.search).toBe("?scope=failed&projectId=21");
    expect(screen.getByText("当前仅显示项目目标页 (#21) 的通知")).toBeTruthy();
    expect(
      screen
        .getByTestId("notification-item-automation-failed:job-failed")
        .getAttribute("data-highlighted")
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "在 AI 中排查该项目失败任务" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "回项目中心看该项目" })
    ).toBeTruthy();

    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain(
        "notification-item-automation-failed:job-failed"
      );
    });
  });
});
