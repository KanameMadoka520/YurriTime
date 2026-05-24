import * as React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";
import Pomodoro from "./Pomodoro";
import Schedule from "./Schedule";
import SleepHealth from "./SleepHealth";

const mocks = vi.hoisted(() => ({
  contests: [] as unknown[],
  problems: [] as unknown[],
  pomodoros: [] as unknown[],
  sleepRecords: [] as unknown[],
  dailyGoals: [] as unknown[],
  scheduleBlocks: [] as unknown[],
  customRecords: [] as unknown[],
  aiRuns: [] as unknown[],
  systemHealth: null as unknown,
  aiAssetsRaw: null as string | null,
  invalidatePomodoroList: vi.fn(),
  invalidateSleepList: vi.fn(),
  invalidateScheduleList: vi.fn(),
  invalidateSettings: vi.fn(),
  settingsSetData: vi.fn(),
  addSessionMutateAsync: vi.fn(),
  addSleepMutateAsync: vi.fn(),
  updateSleepMutateAsync: vi.fn(),
  deleteSleepMutateAsync: vi.fn(),
  addScheduleMutateAsync: vi.fn(),
  updateScheduleMutateAsync: vi.fn(),
  deleteScheduleMutateAsync: vi.fn(),
  saveSettingsMutateAsync: vi.fn(),
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

function omitMotionProps(
  props: React.HTMLAttributes<HTMLElement> & Record<string, unknown>
) {
  const {
    initial: _initial,
    animate: _animate,
    transition: _transition,
    exit: _exit,
    whileInView: _whileInView,
    viewport: _viewport,
    ...rest
  } = props;

  return rest;
}

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
  useSearch: () => window.location.search,
  useLocation: () => [window.location.pathname, vi.fn()] as const,
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get: (_target, tag) =>
        ({
          children,
          ...props
        }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) =>
          React.createElement(
            tag as string,
            omitMotionProps(props),
            children
          ),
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

vi.mock("@/components/charts/DashboardCharts", () => ({
  __esModule: true,
  default: () => <div>dashboard-charts</div>,
}));

vi.mock("@/components/charts/SleepDurationChart", () => ({
  __esModule: true,
  default: () => <div>sleep-duration-chart</div>,
}));

vi.mock("@/components/ai/AiApprovalCenterCard", () => ({
  AiApprovalCenterCard: () => <div>approval-center-card</div>,
}));

vi.mock("@/components/ai/AutomationSystemHealthStrip", () => ({
  AutomationSystemHealthStrip: () => <div>automation-system-health</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      pomodoro: {
        list: {
          invalidate: mocks.invalidatePomodoroList,
        },
      },
      sleep: {
        list: {
          invalidate: mocks.invalidateSleepList,
        },
      },
      schedule: {
        list: {
          invalidate: mocks.invalidateScheduleList,
        },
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
        useQuery: () => ({ data: mocks.contests }),
      },
    },
    problem: {
      list: {
        useQuery: () => ({ data: mocks.problems }),
      },
    },
    pomodoro: {
      list: {
        useQuery: () => ({ data: mocks.pomodoros }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.addSessionMutateAsync,
        }),
      },
    },
    sleep: {
      list: {
        useQuery: () => ({ data: mocks.sleepRecords }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.addSleepMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.updateSleepMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.deleteSleepMutateAsync,
        }),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => ({ data: mocks.dailyGoals }),
      },
    },
    schedule: {
      list: {
        useQuery: () => ({ data: mocks.scheduleBlocks }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.addScheduleMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.updateScheduleMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.deleteScheduleMutateAsync,
        }),
      },
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
    },
    ai: {
      listRuns: {
        useQuery: () => ({ data: mocks.aiRuns }),
      },
      getConfig: {
        useQuery: () => ({ data: null }),
      },
      getLearningCenter: {
        useQuery: () => ({ data: null }),
      },
      setConfig: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: vi.fn(),
        }),
      },
    },
    file: {
      list: {
        useQuery: () => ({ data: [] }),
      },
    },
    system: {
      health: {
        useQuery: () => ({ data: mocks.systemHealth, isPending: false }),
      },
    },
    auth: {
      mode: {
        useQuery: () => ({ data: { mode: "local" } }),
      },
    },
    dataSafety: {
      listBackups: {
        useQuery: () => ({ data: [] }),
      },
    },
    settings: {
      get: {
        useQuery: () => ({ data: mocks.aiAssetsRaw }),
      },
      set: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.saveSettingsMutateAsync,
        }),
      },
    },
  },
}));

describe("DashboardPomodoroFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-20T10:30:00.000Z"));
    window.history.replaceState({}, "", "/");
    mocks.contests = [];
    mocks.problems = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.dailyGoals = [];
    mocks.customRecords = [];
    mocks.aiRuns = [];
    mocks.systemHealth = null;
    mocks.aiAssetsRaw = null;
    mocks.scheduleBlocks = [
      {
        id: 1,
        title: "深度阅读",
        category: "study",
        dayOfWeek: 1,
        startHour: 10,
        startMinute: 0,
        endHour: 12,
        endMinute: 0,
      },
    ];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("hands off the current dashboard focus block into pomodoro and consumes the prefilled task query", () => {
    render(<Dashboard />);

    const focusHref = screen
      .getByRole("link", { name: /开始一轮专注/ })
      .getAttribute("href");
    expect(focusHref).toContain("/pomodoro?");

    cleanup();
    window.history.replaceState({}, "", focusHref ?? "/pomodoro");

    render(<Pomodoro />);

    expect(window.location.search).toBe("");
    expect(
      (screen.getByLabelText("专注任务备注") as HTMLInputElement).value
    ).toBe("深度阅读");
    expect(
      screen.getByRole("combobox", { name: "专注任务类别" }).textContent
    ).toContain("论文阅读");
  });

  it("hands off the sleep quick action into the sleep page and opens the create dialog", () => {
    render(<Dashboard />);

    const sleepHref = screen
      .getByRole("link", { name: /回填睡眠记录/ })
      .getAttribute("href");
    expect(sleepHref).toBe("/sleep?new=1");

    cleanup();
    window.history.replaceState({}, "", sleepHref ?? "/sleep");

    render(<SleepHealth />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("添加睡眠记录")).toBeTruthy();
  });

  it("hands off the schedule quick action into the schedule page and opens the create dialog", () => {
    render(<Dashboard />);

    const scheduleHref = screen
      .getByRole("link", { name: /调整今日安排/ })
      .getAttribute("href");
    expect(scheduleHref).toBe("/schedule?new=1");

    cleanup();
    window.history.replaceState({}, "", scheduleHref ?? "/schedule");

    render(<Schedule />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("添加日程块")).toBeTruthy();
  });
});
