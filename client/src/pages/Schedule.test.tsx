import * as React from "react";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Schedule from "./Schedule";

const mocks = vi.hoisted(() => ({
  scheduleBlocks: [] as Array<{
    id: number;
    title: string;
    category: string;
    dayOfWeek: number;
    startHour: number;
    startMinute: number;
    endHour: number;
    endMinute: number;
    color: string;
  }>,
  scrolledElementIds: [] as string[],
  invalidateScheduleList: vi.fn(),
  addScheduleMutateAsync: vi.fn(),
  updateScheduleMutateAsync: vi.fn(),
  deleteScheduleMutateAsync: vi.fn(),
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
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
      schedule: {
        list: {
          invalidate: mocks.invalidateScheduleList,
        },
      },
    }),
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
  },
}));

describe("Schedule route hydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scrolledElementIds = [];
    mocks.scheduleBlocks = [
      {
        id: 7,
        title: "项目周计划",
        category: "other",
        dayOfWeek: 1,
        startHour: 9,
        startMinute: 0,
        endHour: 10,
        endMinute: 0,
        color: "#6b7280",
      },
      {
        id: 8,
        title: "算法训练",
        category: "algorithm",
        dayOfWeek: 2,
        startHour: 14,
        startMinute: 0,
        endHour: 15,
        endMinute: 30,
        color: "#4f46e5",
      },
    ];
    window.history.replaceState({}, "", "/schedule");

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
      },
    });
  });

  it("hydrates block focus from the route, switches day, scrolls, and removes highlight after timeout", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/schedule?blockId=7");

      render(<Schedule />);

      expect(window.location.search).toBe("");
      expect(screen.getByText("周一 日程")).toBeTruthy();

      const mobileBlock = screen.getByTestId("schedule-block-mobile-7");
      expect(mobileBlock.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("schedule-block-mobile-7");

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(
        screen.getByTestId("schedule-block-mobile-7").getAttribute(
          "data-highlighted"
        )
      ).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-consumes same-page blockId query changes", () => {
    vi.useFakeTimers();

    try {
      const view = render(<Schedule />);

      window.history.replaceState({}, "", "/schedule?blockId=8");
      view.rerender(<Schedule />);

      expect(screen.getByText("周二 日程")).toBeTruthy();
      const mobileBlock = screen.getByTestId("schedule-block-mobile-8");
      expect(mobileBlock.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("schedule-block-mobile-8");
    } finally {
      vi.useRealTimers();
    }
  });
});
