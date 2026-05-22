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
import AlgorithmTraining from "./AlgorithmTraining";

const mocks = vi.hoisted(() => ({
  contests: [] as unknown[],
  problems: [] as unknown[],
  dailyGoals: [] as unknown[],
  invalidateContests: vi.fn(),
  invalidateProblems: vi.fn(),
  invalidateDailyGoals: vi.fn(),
  addContestMutateAsync: vi.fn(),
  updateContestMutateAsync: vi.fn(),
  deleteContestMutateAsync: vi.fn(),
  addProblemMutateAsync: vi.fn(),
  updateProblemMutateAsync: vi.fn(),
  deleteProblemMutateAsync: vi.fn(),
  incrementDailyGoalMutateAsync: vi.fn(),
  scrolledElementIds: [] as string[],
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

vi.mock("sonner", () => ({
  toast: mocks.toast,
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

vi.mock("wouter", () => ({
  useSearch: () => window.location.search,
}));

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/AlgorithmOverviewCharts", () => ({
  __esModule: true,
  default: () => <div>algorithm-overview-charts</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: mocks.invalidateContests } },
      problem: { list: { invalidate: mocks.invalidateProblems } },
      dailyGoal: { list: { invalidate: mocks.invalidateDailyGoals } },
    }),
    contest: {
      list: {
        useQuery: () => ({ data: mocks.contests }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.addContestMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.updateContestMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.deleteContestMutateAsync,
        }),
      },
    },
    problem: {
      list: {
        useQuery: () => ({ data: mocks.problems }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.addProblemMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.updateProblemMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.deleteProblemMutateAsync,
        }),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => ({ data: mocks.dailyGoals }),
      },
      increment: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.incrementDailyGoalMutateAsync,
        }),
      },
    },
  },
}));

describe("AlgorithmTraining", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/algorithm");
    mocks.scrolledElementIds = [];
    mocks.contests = [
      {
        id: 7,
        date: "2026-04-18",
        platform: "codeforces",
        type: "Div.2",
        solved: 3,
        ratingBefore: 1500,
        ratingAfter: 1526,
        ratingChange: 26,
        notes: "手感回暖",
      },
    ];
    mocks.problems = [
      {
        id: 8,
        date: "2026-04-19",
        title: "Longest Path",
        link: "https://example.test/problem/8",
        difficulty: 1600,
        tags: ["DP"],
        status: "AC",
        notes: "状态设计清晰",
      },
    ];
    mocks.dailyGoals = [];

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
      },
    });
  });

  it("hydrates contest focus from the route, switches to contests, scrolls, and removes highlight after timeout", () => {
    try {
      window.history.replaceState({}, "", "/algorithm?contestId=7");

      render(<AlgorithmTraining />);

      expect(window.location.search).toBe("");
      expect(screen.getByText("比赛记录")).toBeTruthy();

      const contestElement = screen.getByTestId("algorithm-contest-7");
      expect(contestElement.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("algorithm-contest-7");

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(contestElement.getAttribute("data-highlighted")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-consumes same-page problem query changes and switches to the problems tab", () => {
    try {
      const view = render(<AlgorithmTraining />);

      window.history.replaceState({}, "", "/algorithm?problemId=8");
      view.rerender(<AlgorithmTraining />);

      expect(window.location.search).toBe("");
      expect(screen.getByText("刷题记录")).toBeTruthy();

      const problemElement = screen.getByTestId("algorithm-problem-8");
      expect(problemElement.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("algorithm-problem-8");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reveals a newly added contest from overview and keeps contest form labels usable", async () => {
    vi.useRealTimers();

    mocks.addContestMutateAsync.mockImplementationOnce(async payload => {
      mocks.contests = [
        ...mocks.contests,
        {
          id: 19,
          ...payload,
        },
      ];
      return { id: 19 };
    });

    render(<AlgorithmTraining />);

    fireEvent.click(screen.getAllByRole("button", { name: "比赛" })[0]!);

    expect(screen.getByText("添加比赛记录")).toBeTruthy();
    expect(
      (screen.getByLabelText("日期") as HTMLInputElement).value
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("解题数"), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText("赛前 Rating"), {
      target: { value: "1600" },
    });
    fireEvent.change(screen.getByLabelText("赛后 Rating"), {
      target: { value: "1635" },
    });
    fireEvent.change(screen.getByLabelText("备注"), {
      target: { value: "周赛找回手感" },
    });

    fireEvent.submit(screen.getByTestId("algorithm-contest-form"));

    await waitFor(() => {
      expect(screen.getByTestId("algorithm-contest-19")).toBeTruthy();
    });

    expect(screen.getByText("比赛记录")).toBeTruthy();
    expect(
      screen.getByTestId("algorithm-contest-19").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "比赛记录已添加，已切换到比赛列表并定位到新记录"
    );
  });

  it("reveals a newly added problem from overview and keeps problem form labels usable", async () => {
    vi.useRealTimers();

    mocks.addProblemMutateAsync.mockImplementationOnce(async payload => {
      mocks.problems = [
        ...mocks.problems,
        {
          id: 20,
          ...payload,
        },
      ];
      return { id: 20 };
    });

    render(<AlgorithmTraining />);

    fireEvent.click(screen.getAllByRole("button", { name: "刷题" })[0]!);

    expect(screen.getByText("添加刷题记录")).toBeTruthy();
    expect(
      (screen.getByLabelText("日期") as HTMLInputElement).value
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("题目名称"), {
      target: { value: "Tree Distances" },
    });
    fireEvent.change(screen.getByLabelText("题目链接"), {
      target: { value: "https://example.test/problem/20" },
    });
    fireEvent.change(screen.getByLabelText("备注"), {
      target: { value: "补了树形 DP 的转移细节" },
    });

    fireEvent.submit(screen.getByTestId("algorithm-problem-form"));

    await waitFor(() => {
      expect(screen.getByTestId("algorithm-problem-20")).toBeTruthy();
    });

    expect(screen.getByText("刷题记录")).toBeTruthy();
    expect(
      screen.getByTestId("algorithm-problem-20").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "刷题记录已添加，已切换到刷题列表并定位到新记录"
    );
  });

  it("reveals an updated contest when editing a focused contest", async () => {
    vi.useRealTimers();

    mocks.updateContestMutateAsync.mockImplementationOnce(async input => {
      mocks.contests = mocks.contests.map(contest =>
        (contest as any).id === input.id
          ? { ...(contest as any), ...input }
          : contest
      );
      return undefined;
    });

    window.history.replaceState({}, "", "/algorithm?contestId=7");
    render(<AlgorithmTraining />);

    await waitFor(() => {
      expect(screen.getByTestId("algorithm-contest-7")).toBeTruthy();
    });
    fireEvent.click(
      within(screen.getByTestId("algorithm-contest-7")).getAllByRole("button")[0]!
    );

    fireEvent.change(screen.getByLabelText("备注"), {
      target: { value: "更新后的比赛备注" },
    });
    fireEvent.submit(screen.getByTestId("algorithm-contest-form"));

    await waitFor(() => {
      expect(screen.getByTestId("algorithm-contest-7")).toBeTruthy();
    });

    expect(
      screen.getByTestId("algorithm-contest-7").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "比赛记录已更新，已定位到记录"
    );
  });

  it("reveals an updated problem when editing a focused problem", async () => {
    vi.useRealTimers();

    mocks.updateProblemMutateAsync.mockImplementationOnce(async input => {
      mocks.problems = mocks.problems.map(problem =>
        (problem as any).id === input.id
          ? { ...(problem as any), ...input }
          : problem
      );
      return undefined;
    });

    window.history.replaceState({}, "", "/algorithm?problemId=8");
    render(<AlgorithmTraining />);

    await waitFor(() => {
      expect(screen.getByTestId("algorithm-problem-8")).toBeTruthy();
    });
    fireEvent.click(
      within(screen.getByTestId("algorithm-problem-8")).getAllByRole(
        "button"
      )[0]!
    );

    fireEvent.change(screen.getByLabelText("备注"), {
      target: { value: "更新后的刷题备注" },
    });
    fireEvent.submit(screen.getByTestId("algorithm-problem-form"));

    await waitFor(() => {
      expect(screen.getByTestId("algorithm-problem-8")).toBeTruthy();
    });

    expect(
      screen.getByTestId("algorithm-problem-8").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "刷题记录已更新，已定位到记录"
    );
  });
});
