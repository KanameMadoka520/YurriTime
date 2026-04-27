import * as React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_ASSISTANT_ASSETS_KEY,
  getDefaultAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  getStarterCustomRecordTemplates,
  serializeCustomRecordTemplates,
} from "@/lib/customRecordTemplates";
import Notifications from "./Notifications";
import CustomRecords from "./CustomRecords";

const mocks = vi.hoisted(() => ({
  useNotificationCenter: vi.fn(),
  customRecords: [] as unknown[],
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  markManyRead: vi.fn(),
  retryRuleMutateAsync: vi.fn(),
  confirmRunMutateAsync: vi.fn(),
  confirmRunsBatchMutateAsync: vi.fn(),
  invalidateCustomRecords: vi.fn(),
  settingsSetMutateAsync: vi.fn(),
  customRecordAddMutateAsync: vi.fn(),
  customRecordUpdateMutateAsync: vi.fn(),
  customRecordDeleteMutateAsync: vi.fn(),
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

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/CustomRecordsCharts", () => ({
  default: () => <div>charts</div>,
}));

vi.mock("@/components/charts/CustomRecordFieldAnalytics", () => ({
  default: () => <div>field-analytics</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: vi.fn() } },
      problem: { list: { invalidate: vi.fn() } },
      customRecord: {
        list: { invalidate: mocks.invalidateCustomRecords },
      },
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
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordAddMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordUpdateMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordDeleteMutateAsync,
        }),
      },
    },
    settings: {
      get: {
        useQuery: ({ key }: { key: string }) => ({
          isSuccess: true,
          data:
            key === CUSTOM_RECORD_TEMPLATES_KEY
              ? serializeCustomRecordTemplates(getStarterCustomRecordTemplates())
              : key === AI_ASSISTANT_ASSETS_KEY
                ? serializeAiWorkspaceAssets(getDefaultAiWorkspaceAssets())
                : null,
        }),
      },
      set: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.settingsSetMutateAsync,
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
      runRuleNow: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.retryRuleMutateAsync,
        }),
      },
    },
  },
}));

describe("NotificationsRecordsFlow", () => {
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
        date: "2026-04-17",
        createdAt: "2026-04-17T09:00:00.000Z",
        title: "项目目标页",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project"],
        notes: "",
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
          id: "automation-failed:job_1",
          kind: "automation-failed",
          title: "每日提醒执行失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed",
          actions: [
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

  it("hands off a project notification into custom records focus and consumes the record query", async () => {
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: /看项目/ }));

    await waitFor(() => {
      expect(mocks.markRead).toHaveBeenCalledWith("automation-failed:job_1");
      expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=21");
    });

    cleanup();
    mocks.setLocation.mockClear();
    mocks.scrolledElementIds = [];
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/records?recordId=21");

      render(<CustomRecords />);

      expect(window.location.search).toBe("");

      const recordElement = screen.getByTestId("custom-record-item-21");
      expect(recordElement?.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("custom-record-21");

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(recordElement?.getAttribute("data-highlighted")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });
});
