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
      get:
        (_target, tag) =>
        ({
          children,
          ...props
        }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) =>
          React.createElement(tag as string, omitMotionProps(props), children),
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
        screen
          .getByTestId("schedule-block-mobile-7")
          .getAttribute("data-highlighted")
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

  it("reveals a route-created block on its target day after saving", async () => {
    const dayLabels = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const targetDay = (new Date().getDay() + 1) % 7;

    mocks.addScheduleMutateAsync.mockImplementationOnce(async payload => {
      mocks.scheduleBlocks = [
        ...mocks.scheduleBlocks,
        {
          id: 19,
          title: payload.title,
          category: payload.category,
          dayOfWeek: payload.dayOfWeek,
          startHour: payload.startHour,
          startMinute: payload.startMinute,
          endHour: payload.endHour,
          endMinute: payload.endMinute,
          color: payload.color,
        },
      ];
      return { id: 19 };
    });

    window.history.replaceState(
      {},
      "",
      `/schedule?new=1&title=%E8%A1%A5%E9%A1%B9%E7%9B%AE%E5%A4%8D%E7%9B%98&category=other&dayOfWeek=${targetDay}`
    );

    render(<Schedule />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("添加日程块")).toBeTruthy();
    expect((screen.getByLabelText("活动名称") as HTMLInputElement).value).toBe(
      "补项目复盘"
    );

    fireEvent.submit(screen.getByTestId("schedule-form"));

    await waitFor(() => {
      expect(screen.getByText(`${dayLabels[targetDay]} 日程`)).toBeTruthy();
      expect(screen.getByTestId("schedule-block-mobile-19")).toBeTruthy();
    });

    expect(
      screen
        .getByTestId("schedule-block-mobile-19")
        .getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      `日程已添加，已切换到${dayLabels[targetDay]}并定位到新日程`
    );
  });

  it("reveals an updated block after saving", async () => {
    mocks.updateScheduleMutateAsync.mockImplementationOnce(async input => {
      mocks.scheduleBlocks = mocks.scheduleBlocks.map(block =>
        block.id === input.id
          ? {
              ...block,
              title: input.title,
              category: input.category,
              dayOfWeek: input.dayOfWeek,
              startHour: input.startHour,
              startMinute: input.startMinute,
              endHour: input.endHour,
              endMinute: input.endMinute,
              color: input.color,
            }
          : block
      );
      return undefined;
    });

    window.history.replaceState({}, "", "/schedule?blockId=7");

    render(<Schedule />);

    fireEvent.click(
      within(screen.getByTestId("schedule-block-mobile-7")).getAllByRole(
        "button"
      )[0]!
    );
    fireEvent.submit(screen.getByTestId("schedule-form"));

    await waitFor(() => {
      expect(screen.getByTestId("schedule-block-mobile-7")).toBeTruthy();
    });

    expect(
      screen
        .getByTestId("schedule-block-mobile-7")
        .getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "日程已更新，已定位到日程"
    );
  });
});
