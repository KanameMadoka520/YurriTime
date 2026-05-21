import * as React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Pomodoro from "./Pomodoro";

const mocks = vi.hoisted(() => ({
  pomodoroSessions: [] as Array<{
    id: number;
    date: string;
    startTime: string;
    duration: number;
    category: string;
    completed: boolean;
    taskNote?: string;
  }>,
  settingsValue: null as string | null,
  scrolledElementIds: [] as string[],
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
  invalidatePomodoroList: vi.fn(),
  invalidateSettings: vi.fn(),
  settingsSetData: vi.fn(),
  addSessionMutateAsync: vi.fn(),
  saveSettingsMutateAsync: vi.fn(),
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

vi.mock("wouter", () => ({
  useSearch: () => window.location.search,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      pomodoro: {
        list: {
          invalidate: mocks.invalidatePomodoroList,
        },
      },
      settings: {
        get: {
          invalidate: mocks.invalidateSettings,
          setData: mocks.settingsSetData,
        },
      },
    }),
    pomodoro: {
      list: {
        useQuery: () => ({ data: mocks.pomodoroSessions }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.addSessionMutateAsync,
        }),
      },
    },
    settings: {
      get: {
        useQuery: () => ({ data: mocks.settingsValue }),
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

describe("Pomodoro route hydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scrolledElementIds = [];
    mocks.settingsValue = null;
    const today = new Date().toISOString().split("T")[0]!;
    mocks.pomodoroSessions = [
      {
        id: 1,
        date: today,
        startTime: "09:30:00",
        duration: 25,
        category: "algorithm",
        completed: true,
      },
      {
        id: 2,
        date: today,
        startTime: "11:00:00",
        duration: 30,
        category: "reading",
        completed: true,
      },
      {
        id: 3,
        date: today,
        startTime: "12:30:00",
        duration: 20,
        category: "research",
        completed: true,
      },
      {
        id: 4,
        date: today,
        startTime: "14:00:00",
        duration: 40,
        category: "dl",
        completed: true,
      },
      {
        id: 5,
        date: today,
        startTime: "15:30:00",
        duration: 25,
        category: "other",
        completed: true,
      },
      {
        id: 99,
        date: today,
        startTime: "08:00:00",
        duration: 50,
        category: "reading",
        completed: true,
      },
    ];
    window.history.replaceState({}, "", "/pomodoro");

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
      },
    });
  });

  it("hydrates session focus from the route, clears the query, scrolls to the session, and removes highlight after timeout", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/pomodoro?sessionId=99");

      render(<Pomodoro />);

      expect(window.location.search).toBe("");
      const sessionElement = screen.getByTestId("pomodoro-session-99");
      expect(sessionElement.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("pomodoro-session-99");

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(screen.queryByTestId("pomodoro-session-99")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-consumes same-page sessionId query changes", () => {
    vi.useFakeTimers();

    try {
      const view = render(<Pomodoro />);

      window.history.replaceState({}, "", "/pomodoro?sessionId=2");
      view.rerender(<Pomodoro />);

      const sessionElement = screen.getByTestId("pomodoro-session-2");
      expect(sessionElement.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("pomodoro-session-2");
    } finally {
      vi.useRealTimers();
    }
  });

  it("highlights the newly completed session in recent records", async () => {
    vi.useFakeTimers();

    try {
      mocks.settingsValue = JSON.stringify({
        workMinutes: 1,
        breakMinutes: 5,
        dailyTarget: 8,
      });
      mocks.addSessionMutateAsync.mockImplementationOnce(async payload => {
        mocks.pomodoroSessions = [
          ...mocks.pomodoroSessions,
          {
            id: 120,
            date: payload.date,
            startTime: "23:59:00",
            duration: payload.duration,
            category: payload.category,
            completed: payload.completed,
            taskNote: payload.taskNote,
          },
        ];
        return { id: 120 };
      });

      render(<Pomodoro />);

      fireEvent.click(screen.getByRole("button", { name: "开始番茄钟" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });

      expect(mocks.addSessionMutateAsync).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("pomodoro-session-120")).toBeTruthy();

      expect(
        screen.getByTestId("pomodoro-session-120").getAttribute(
          "data-highlighted"
        )
      ).toBe("true");
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "番茄钟完成！已定位到最近记录，休息一下吧 🍅"
      );
      expect(
        screen.getByRole("button", { name: "暂停番茄钟" })
      ).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
