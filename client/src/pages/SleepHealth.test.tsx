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
import SleepHealth from "./SleepHealth";

const mocks = vi.hoisted(() => ({
  sleepRecords: [] as Array<{
    id: number;
    date: string;
    bedTime: string;
    wakeTime: string;
    napMinutes: number;
    quality: number;
  }>,
  scrolledElementIds: [] as string[],
  invalidateSleepList: vi.fn(),
  addSleepMutateAsync: vi.fn(),
  updateSleepMutateAsync: vi.fn(),
  deleteSleepMutateAsync: vi.fn(),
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

vi.mock("@/components/DeferredSection", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/SleepDurationChart", () => ({
  default: () => <div>sleep-duration-chart</div>,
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
      sleep: {
        list: {
          invalidate: mocks.invalidateSleepList,
        },
      },
    }),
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
  },
}));

describe("SleepHealth route hydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scrolledElementIds = [];
    mocks.sleepRecords = [
      {
        id: 7,
        date: "2026-04-21",
        bedTime: "23:10",
        wakeTime: "07:20",
        napMinutes: 15,
        quality: 4,
      },
      {
        id: 8,
        date: "2026-04-22",
        bedTime: "00:00",
        wakeTime: "07:45",
        napMinutes: 0,
        quality: 3,
      },
    ];
    window.history.replaceState({}, "", "/sleep");

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
      },
    });
  });

  it("hydrates sleep record focus from the route, clears the query, scrolls, and removes highlight after timeout", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/sleep?sleepId=7");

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
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-consumes same-page sleepId query changes", () => {
    vi.useFakeTimers();

    try {
      const view = render(<SleepHealth />);

      window.history.replaceState({}, "", "/sleep?sleepId=8");
      view.rerender(<SleepHealth />);

      const sleepRecordElement = screen.getByTestId("sleep-record-8");
      expect(sleepRecordElement.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("sleep-record-8");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reveals a route-created sleep record after saving and keeps form labels usable", async () => {
    mocks.addSleepMutateAsync.mockImplementationOnce(async payload => {
      mocks.sleepRecords = [
        ...mocks.sleepRecords,
        {
          id: 19,
          date: payload.date,
          bedTime: payload.bedTime,
          wakeTime: payload.wakeTime,
          napMinutes: payload.napMinutes,
          quality: payload.quality,
        },
      ];
      return { id: 19 };
    });

    window.history.replaceState({}, "", "/sleep?new=1");

    render(<SleepHealth />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("添加睡眠记录")).toBeTruthy();
    expect(
      (screen.getByLabelText("日期") as HTMLInputElement).value
    ).toBeTruthy();
    expect((screen.getByLabelText("入睡时间") as HTMLInputElement).value).toBe(
      "23:00"
    );
    expect((screen.getByLabelText("起床时间") as HTMLInputElement).value).toBe(
      "07:00"
    );
    expect(
      (screen.getByLabelText("午睡时长（分钟）") as HTMLInputElement).value
    ).toBe("0");
    expect(
      screen
        .getByRole("radio", { name: "睡眠质量 3 星" })
        .getAttribute("aria-checked")
    ).toBe("true");

    fireEvent.submit(screen.getByTestId("sleep-record-form"));

    await waitFor(() => {
      expect(screen.getByTestId("sleep-record-19")).toBeTruthy();
    });

    expect(
      screen.getByTestId("sleep-record-19").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "睡眠记录已添加，已定位到新记录"
    );
  });

  it("reveals an updated sleep record after saving", async () => {
    mocks.updateSleepMutateAsync.mockImplementationOnce(async input => {
      mocks.sleepRecords = mocks.sleepRecords.map(record =>
        record.id === input.id
          ? {
              ...record,
              date: input.date,
              bedTime: input.bedTime,
              wakeTime: input.wakeTime,
              napMinutes: input.napMinutes,
              quality: input.quality,
            }
          : record
      );
      return undefined;
    });

    window.history.replaceState({}, "", "/sleep?sleepId=7");

    render(<SleepHealth />);

    fireEvent.click(
      within(screen.getByTestId("sleep-record-7")).getAllByRole("button")[0]!
    );
    fireEvent.submit(screen.getByTestId("sleep-record-form"));

    await waitFor(() => {
      expect(screen.getByTestId("sleep-record-7")).toBeTruthy();
    });

    expect(
      screen.getByTestId("sleep-record-7").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "睡眠记录已更新，已定位到记录"
    );
  });
});
