import * as React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_RUN_LOG_PRESETS_KEY,
  serializeAiRunLogPresets,
} from "@/lib/aiRunLogPresets";
import SearchCenter from "./SearchCenter";
import Notifications from "./Notifications";
import FileManager from "./FileManager";
import Pomodoro from "./Pomodoro";
import SleepHealth from "./SleepHealth";
import Schedule from "./Schedule";

const mocks = vi.hoisted(() => {
  const createQuery = (data: unknown = undefined) => ({
    data,
    isSuccess: true,
    isPending: false,
    isFetching: false,
    refetch: vi.fn(async () => ({ data })),
  });

  const createMutation = (
    mutateAsync = vi.fn(async () => undefined),
    mutate = vi.fn()
  ) => ({
    isPending: false,
    mutate,
    mutateAsync,
  });

  return {
    createQuery,
    createMutation,
    useNotificationCenter: vi.fn(),
    contests: [] as unknown[],
    problems: [] as unknown[],
    aiRuns: [] as unknown[],
    customRecords: [] as unknown[],
    files: [] as unknown[],
    pomodoros: [] as unknown[],
    sleepRecords: [] as unknown[],
    scheduleBlocks: [] as unknown[],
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
    invalidateFiles: vi.fn(),
    invalidateSettings: vi.fn(),
    settingsSetData: vi.fn(),
    settingsValuesByKey: {} as Record<string, string | null>,
    uploadMutateAsync: vi.fn(),
    deleteFileMutate: vi.fn(),
    runFileWorkflowMutate: vi.fn(),
    addPomodoroMutateAsync: vi.fn(),
    addSleepMutateAsync: vi.fn(),
    updateSleepMutateAsync: vi.fn(),
    deleteSleepMutateAsync: vi.fn(),
    addScheduleMutateAsync: vi.fn(),
    updateScheduleMutateAsync: vi.fn(),
    deleteScheduleMutateAsync: vi.fn(),
    saveSettingsMutateAsync: vi.fn(),
    retryRuleMutateAsync: vi.fn(),
    confirmRunMutateAsync: vi.fn(),
    confirmRunsBatchMutateAsync: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    markManyRead: vi.fn(),
    setLocation: vi.fn(),
    scrolledElementIds: [] as string[],
    toast: {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
  };
});

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

vi.mock("@/hooks/useNotificationCenter", () => ({
  useNotificationCenter: (...args: unknown[]) =>
    mocks.useNotificationCenter(...args),
}));

vi.mock("wouter", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  useLocation: () => [window.location.pathname, mocks.setLocation] as const,
  useSearch: () => window.location.search,
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({
          children,
          initial: _initial,
          animate: _animate,
          transition: _transition,
          exit: _exit,
          whileInView: _whileInView,
          viewport: _viewport,
          ...props
        }: React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>) =>
          React.createElement("div", props, children),
    }
  ),
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/SleepDurationChart", () => ({
  __esModule: true,
  default: () => <div>sleep-duration-chart</div>,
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
      file: {
        list: { invalidate: mocks.invalidateFiles },
      },
      settings: {
        get: {
          invalidate: mocks.invalidateSettings,
          setData: mocks.settingsSetData,
        },
      },
    }),
    contest: {
      list: {
        useQuery: () => mocks.createQuery(mocks.contests),
      },
    },
    problem: {
      list: {
        useQuery: () => mocks.createQuery(mocks.problems),
      },
    },
    customRecord: {
      list: {
        useQuery: () => mocks.createQuery(mocks.customRecords),
      },
    },
    ai: {
      listRuns: {
        useQuery: () => mocks.createQuery(mocks.aiRuns),
      },
      confirmRun: {
        useMutation: () =>
          mocks.createMutation(mocks.confirmRunMutateAsync, vi.fn()),
      },
      confirmRunsBatch: {
        useMutation: () =>
          mocks.createMutation(mocks.confirmRunsBatchMutateAsync, vi.fn()),
      },
      runFileWorkflow: {
        useMutation: (options: {
          onSuccess?: (run: { id: string }, input: { fileId: number }) => void;
        }) => ({
          isPending: false,
          mutate: (input: { fileId: number; prompt?: string }) => {
            mocks.runFileWorkflowMutate(input);
            options.onSuccess?.({ id: "run_file_1" }, input);
          },
        }),
      },
    },
    file: {
      list: {
        useQuery: () => mocks.createQuery(mocks.files),
      },
      upload: {
        useMutation: () =>
          mocks.createMutation(mocks.uploadMutateAsync, vi.fn()),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutate: mocks.deleteFileMutate,
        }),
      },
    },
    pomodoro: {
      list: {
        useQuery: () => mocks.createQuery(mocks.pomodoros),
      },
      add: {
        useMutation: () =>
          mocks.createMutation(mocks.addPomodoroMutateAsync, vi.fn()),
      },
    },
    sleep: {
      list: {
        useQuery: () => mocks.createQuery(mocks.sleepRecords),
      },
      add: {
        useMutation: () =>
          mocks.createMutation(mocks.addSleepMutateAsync, vi.fn()),
      },
      update: {
        useMutation: () =>
          mocks.createMutation(mocks.updateSleepMutateAsync, vi.fn()),
      },
      delete: {
        useMutation: () =>
          mocks.createMutation(mocks.deleteSleepMutateAsync, vi.fn()),
      },
    },
    schedule: {
      list: {
        useQuery: () => mocks.createQuery(mocks.scheduleBlocks),
      },
      add: {
        useMutation: () =>
          mocks.createMutation(mocks.addScheduleMutateAsync, vi.fn()),
      },
      update: {
        useMutation: () =>
          mocks.createMutation(mocks.updateScheduleMutateAsync, vi.fn()),
      },
      delete: {
        useMutation: () =>
          mocks.createMutation(mocks.deleteScheduleMutateAsync, vi.fn()),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
    },
    automation: {
      runRuleNow: {
        useMutation: () =>
          mocks.createMutation(mocks.retryRuleMutateAsync, vi.fn()),
      },
    },
    settings: {
      get: {
        useQuery: (input?: { key?: string }) =>
          mocks.createQuery(input?.key ? (mocks.settingsValuesByKey[input.key] ?? null) : null),
      },
      set: {
        useMutation: () =>
          mocks.createMutation(
            mocks.saveSettingsMutateAsync,
            mocks.saveSettingsMutateAsync
          ),
      },
    },
  },
}));

function navigateFromSearch(resultTitle: string, searchTerm = resultTitle) {
  render(<SearchCenter />);

  const searchInput = screen.getByPlaceholderText(/搜索页面、记录标题/);

  fireEvent.change(searchInput, {
    target: { value: searchTerm },
  });

  const trigger = screen.getByText(resultTitle).closest("button");
  expect(trigger).toBeTruthy();

  fireEvent.click(trigger!);

  const href = mocks.setLocation.mock.calls.at(-1)?.[0];
  expect(href).toBeTruthy();

  cleanup();
  mocks.setLocation.mockClear();

  return href as string;
}

describe("SearchCenterConsumersFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-20T10:30:00.000Z"));
    window.history.replaceState({}, "", "/search");
    mocks.scrolledElementIds = [];

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
      },
    });

    mocks.contests = [];
    mocks.problems = [];
    mocks.aiRuns = [];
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
    mocks.files = [
      {
        id: 7,
        filename: "review-notes.md",
        mimeType: "text/markdown",
        category: "notes",
        notes: "weekly review",
        size: 2048,
        createdAt: "2026-04-18T09:00:00.000Z",
        url: "https://example.test/review-notes.md",
      },
    ];
    mocks.pomodoros = [
      {
        id: 99,
        date: "2026-04-20",
        startTime: "08:00:00",
        duration: 50,
        category: "reading",
        taskNote: "高强度阅读",
        completed: true,
      },
    ];
    mocks.sleepRecords = [
      {
        id: 7,
        date: "2026-04-19",
        bedTime: "23:30",
        wakeTime: "07:10",
        napMinutes: 20,
        quality: 4,
      },
    ];
    mocks.scheduleBlocks = [
      {
        id: 7,
        title: "系统设计复盘",
        category: "study",
        dayOfWeek: 1,
        startHour: 9,
        startMinute: 0,
        endHour: 10,
        endMinute: 30,
      },
    ];
    mocks.settingsValuesByKey = {};
    mocks.markRead.mockResolvedValue(undefined);
    mocks.markAllRead.mockResolvedValue(undefined);
    mocks.markManyRead.mockResolvedValue(undefined);
    mocks.retryRuleMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunsBatchMutateAsync.mockResolvedValue({
      confirmedCount: 1,
      totalAppliedOperations: 1,
    });
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_1",
          kind: "automation-failed",
          title: "每日提醒执行失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed",
          actions: [],
          createdAt: "2026-04-18T08:00:00.000Z",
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

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("hands off a notification search result into notifications filters and notification focus", () => {
    const href = navigateFromSearch("每日提醒执行失败", "模型调用");
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/notifications");
    expect(url.searchParams.get("scope")).toBe("failed");
    expect(url.searchParams.get("projectId")).toBe("21");
    expect(url.searchParams.get("notificationId")).toBe(
      "automation-failed:job_1"
    );

    window.history.replaceState({}, "", href);

    render(<Notifications />);

    expect(window.location.search).toBe("?scope=failed&projectId=21");
    expect(screen.getByText("当前仅显示项目目标页 (#21) 的通知")).toBeTruthy();

    const notificationElement = screen.getByTestId(
      "notification-item-automation-failed:job_1"
    );
    expect(notificationElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain(
      "notification-item-automation-failed:job_1"
    );

    act(() => {
      vi.advanceTimersByTime(4_100);
    });

    expect(notificationElement.getAttribute("data-highlighted")).toBe("false");
  });

  it("updates run-log preset usage stats when opening a preset search result", () => {
    mocks.settingsValuesByKey[AI_RUN_LOG_PRESETS_KEY] = serializeAiRunLogPresets([
      {
        id: "preset-plan-failed",
        label: "规划失败",
        sourceLabel: "计划生成",
        sourceType: "route-scope",
        pinned: true,
        usageCount: 3,
        lastOpenedAt: "2026-04-19T10:00:00.000Z",
        searchText: "timeout",
        feature: "planning",
        status: "failed",
        providerType: "openai-responses",
        routeScope: "planning",
        scope: "has-error",
        createdAt: "2026-04-19T10:00:00.000Z",
        updatedAt: "2026-04-19T10:00:00.000Z",
      },
    ]);

    const href = navigateFromSearch("规划失败");
    expect(href).toContain("runLogFeature=planning");
    expect(mocks.settingsSetData).toHaveBeenCalled();
    expect(mocks.saveSettingsMutateAsync).toHaveBeenCalledWith({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: expect.stringContaining("\"usageCount\":4"),
    });
  });

  it("hands off a file search result into the file manager focus query", () => {
    const href = navigateFromSearch("review-notes.md", "review");
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/files");
    expect(url.searchParams.get("fileId")).toBe("7");

    window.history.replaceState({}, "", href);

    render(<FileManager />);

    expect(window.location.search).toBe("");

    const fileElement = screen.getByTestId("file-row-7");
    expect(fileElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain("user-file-7");

    act(() => {
      vi.advanceTimersByTime(4_100);
    });

    expect(fileElement.getAttribute("data-highlighted")).toBe("false");
  });

  it("hands off a pomodoro search result into the session focus query", () => {
    const href = navigateFromSearch("高强度阅读", "高强度");
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/pomodoro");
    expect(url.searchParams.get("sessionId")).toBe("99");

    window.history.replaceState({}, "", href);

    render(<Pomodoro />);

    expect(window.location.search).toBe("");

    const sessionElement = screen.getByTestId("pomodoro-session-99");
    expect(sessionElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain("pomodoro-session-99");
  });

  it("hands off a sleep search result into the sleep focus query", () => {
    const href = navigateFromSearch("23:30 → 07:10", "23:30");
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/sleep");
    expect(url.searchParams.get("sleepId")).toBe("7");

    window.history.replaceState({}, "", href);

    render(<SleepHealth />);

    expect(window.location.search).toBe("");

    const sleepRecordElement = screen.getByTestId("sleep-record-7");
    expect(sleepRecordElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain("sleep-record-7");

    act(() => {
      vi.advanceTimersByTime(4_100);
    });

    expect(sleepRecordElement.getAttribute("data-highlighted")).toBe("false");
  });

  it("hands off a schedule search result into the schedule focus query", () => {
    const href = navigateFromSearch("系统设计复盘", "系统设计");
    const url = new URL(href, "https://example.test");

    expect(url.pathname).toBe("/schedule");
    expect(url.searchParams.get("blockId")).toBe("7");

    window.history.replaceState({}, "", href);

    render(<Schedule />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("周一 日程")).toBeTruthy();

    const blockElement = screen.getByTestId("schedule-block-mobile-7");
    expect(blockElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain("schedule-block-mobile-7");

    act(() => {
      vi.advanceTimersByTime(4_100);
    });

    expect(blockElement.getAttribute("data-highlighted")).toBe("false");
  });
});
