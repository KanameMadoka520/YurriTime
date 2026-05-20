import * as React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
import SearchCenter from "./SearchCenter";
import CustomRecords from "./CustomRecords";
import AIAssistant from "./AIAssistant";
import AlgorithmTraining from "./AlgorithmTraining";

const mocks = vi.hoisted(() => {
  const createQuery = (data: unknown = undefined) => ({
    data,
    isSuccess: true,
    isPending: false,
    isFetching: false,
    refetch: vi.fn(async () => ({ data })),
  });

  const createMutation = (mutateAsync = vi.fn(async () => undefined)) => ({
    mutate: vi.fn(),
    mutateAsync,
    isPending: false,
  });

  const aiAutomationPanel = vi.fn((props: { routeSeed?: unknown }) => (
    <div data-testid="ai-automation-panel">
      <div data-route-seed={JSON.stringify(props.routeSeed ?? null)} />
    </div>
  ));

  return {
    createQuery,
    createMutation,
    aiAutomationPanel,
    useNotificationCenter: vi.fn(),
    contests: [] as unknown[],
    problems: [] as unknown[],
    runs: [] as unknown[],
    customRecords: [] as unknown[],
    files: [] as unknown[],
    pomodoros: [] as unknown[],
    sleepRecords: [] as unknown[],
    scheduleBlocks: [] as unknown[],
    settingsGetSetData: vi.fn(),
    settingsSetMutateAsync: vi.fn(),
    customRecordAddMutateAsync: vi.fn(),
    customRecordUpdateMutateAsync: vi.fn(),
    customRecordDeleteMutateAsync: vi.fn(),
    addContestMutateAsync: vi.fn(),
    updateContestMutateAsync: vi.fn(),
    deleteContestMutateAsync: vi.fn(),
    addProblemMutateAsync: vi.fn(),
    updateProblemMutateAsync: vi.fn(),
    deleteProblemMutateAsync: vi.fn(),
    incrementDailyGoalMutateAsync: vi.fn(),
    setLocation: vi.fn(),
    scrolledElementIds: [] as string[],
    toast: {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
    streamAiText: vi.fn(),
  };
});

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
  useAuth: () => ({
    user: {
      id: 1,
      username: "yurri",
    },
    loading: false,
  }),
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

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/CustomRecordsCharts", () => ({
  default: () => <div>custom-records-charts</div>,
}));

vi.mock("@/components/charts/CustomRecordFieldAnalytics", () => ({
  default: () => <div>custom-record-field-analytics</div>,
}));

vi.mock("@/components/charts/AlgorithmOverviewCharts", () => ({
  __esModule: true,
  default: () => <div>algorithm-overview-charts</div>,
}));

vi.mock("@/components/ai/AiAutomationPanel", () => ({
  AiAutomationPanel: (props: { routeSeed?: unknown }) =>
    mocks.aiAutomationPanel(props),
}));

vi.mock("@/components/ai/AiPreviewCard", () => ({
  AiPreviewCard: () => <div>preview-card</div>,
}));

vi.mock("@/components/ai/AiRunLogPanel", () => ({
  AiRunLogPanel: (props: { activeRunId?: string | null }) => (
    <div id="ai-run-log" data-active-run-id={props.activeRunId ?? ""}>
      run-log
    </div>
  ),
}));

vi.mock("@/components/ai/AiMemoryFilePanels", () => ({
  AiMemoryFilePanels: () => <div id="ai-memory-file">memory-file</div>,
}));

vi.mock("@/components/ai/AiAlertsWorkflowPanels", () => ({
  AiAlertsWorkflowPanels: () => <div>alerts-workflow</div>,
}));

vi.mock("@/components/ai/AiReviewPlanningPanels", () => ({
  AiReviewPlanningPanels: () => <div>review-panels</div>,
}));

vi.mock("@/components/ai/AiWorkspacePanel", () => ({
  AiWorkspacePanel: () => <div>workspace-panel</div>,
}));

vi.mock("@/components/ai/AiWorkbenchPanel", () => ({
  AiWorkbenchPanel: () => <div>workbench-panel</div>,
}));

vi.mock("@/components/ai/AiApprovalInboxPanel", () => ({
  AiApprovalInboxPanel: () => <div>approval-inbox</div>,
}));

vi.mock("@/lib/aiStream", () => ({
  streamAiText: (...args: Parameters<typeof mocks.streamAiText>) =>
    mocks.streamAiText(...args),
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
      ai: {
        listRuns: { invalidate: vi.fn() },
        getConfig: { invalidate: vi.fn() },
      },
      automation: {
        listRules: { invalidate: vi.fn() },
        listJobs: { invalidate: vi.fn() },
        listEvaluations: { invalidate: vi.fn() },
        getDiagnostics: { invalidate: vi.fn() },
      },
      settings: {
        get: {
          setData: mocks.settingsGetSetData,
        },
      },
      file: {
        list: { invalidate: vi.fn() },
      },
    }),
    contest: {
      list: {
        useQuery: () => mocks.createQuery(mocks.contests),
      },
      add: {
        useMutation: () => mocks.createMutation(mocks.addContestMutateAsync),
      },
      update: {
        useMutation: () => mocks.createMutation(mocks.updateContestMutateAsync),
      },
      delete: {
        useMutation: () => mocks.createMutation(mocks.deleteContestMutateAsync),
      },
    },
    problem: {
      list: {
        useQuery: () => mocks.createQuery(mocks.problems),
      },
      add: {
        useMutation: () => mocks.createMutation(mocks.addProblemMutateAsync),
      },
      update: {
        useMutation: () => mocks.createMutation(mocks.updateProblemMutateAsync),
      },
      delete: {
        useMutation: () => mocks.createMutation(mocks.deleteProblemMutateAsync),
      },
    },
    customRecord: {
      list: {
        useQuery: () => mocks.createQuery(mocks.customRecords),
      },
      add: {
        useMutation: () =>
          mocks.createMutation(mocks.customRecordAddMutateAsync),
      },
      update: {
        useMutation: () =>
          mocks.createMutation(mocks.customRecordUpdateMutateAsync),
      },
      delete: {
        useMutation: () =>
          mocks.createMutation(mocks.customRecordDeleteMutateAsync),
      },
    },
    file: {
      list: {
        useQuery: () => mocks.createQuery(mocks.files),
      },
      upload: {
        useMutation: () => mocks.createMutation(),
      },
    },
    pomodoro: {
      list: {
        useQuery: () => mocks.createQuery(mocks.pomodoros),
      },
    },
    sleep: {
      list: {
        useQuery: () => mocks.createQuery(mocks.sleepRecords),
      },
    },
    schedule: {
      list: {
        useQuery: () => mocks.createQuery(mocks.scheduleBlocks),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
      increment: {
        useMutation: () =>
          mocks.createMutation(mocks.incrementDailyGoalMutateAsync),
      },
    },
    ai: {
      listRuns: {
        useQuery: () => mocks.createQuery(mocks.runs),
      },
      getConfig: {
        useQuery: () => mocks.createQuery(),
      },
      getLearningCenter: {
        useQuery: () =>
          mocks.createQuery({
            activePlanId: null,
            latestDraftId: null,
            drafts: [],
            receipts: [],
            auditEvents: [],
            governanceActions: [],
            agentEnvelopes: [],
            automationRecommendations: [],
            memoryAssets: [],
          }),
      },
      setConfig: {
        useMutation: () => mocks.createMutation(),
      },
      testConnection: {
        useMutation: () => mocks.createMutation(),
      },
      previewInbox: {
        useMutation: () => mocks.createMutation(),
      },
      previewFileRecords: {
        useMutation: () => mocks.createMutation(),
      },
      exportConfigPackage: {
        useMutation: () => mocks.createMutation(),
      },
      importConfigPackage: {
        useMutation: () => mocks.createMutation(),
      },
      runFileWorkflow: {
        useMutation: () => mocks.createMutation(),
      },
      generatePlan: {
        useMutation: () => mocks.createMutation(),
      },
      generateLearningPlanDraft: {
        useMutation: () => mocks.createMutation(),
      },
      approveLearningPlanDraft: {
        useMutation: () => mocks.createMutation(),
      },
      activateLearningPlanDraft: {
        useMutation: () => mocks.createMutation(),
      },
      replayLearningPlanDraft: {
        useMutation: () => mocks.createMutation(),
      },
      resolveLearningGovernanceAction: {
        useMutation: () => mocks.createMutation(),
      },
      applyLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      undoLearningPlanActivation: {
        useMutation: () => mocks.createMutation(),
      },
      undoLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      runWorkflow: {
        useMutation: () => mocks.createMutation(),
      },
      saveRunAsRecord: {
        useMutation: () => mocks.createMutation(),
      },
      saveRunsAsRecordsBatch: {
        useMutation: () => mocks.createMutation(),
      },
      confirmRun: {
        useMutation: () => mocks.createMutation(),
      },
      confirmRunsBatch: {
        useMutation: () => mocks.createMutation(),
      },
      updatePreviewRun: {
        useMutation: () => mocks.createMutation(),
      },
      undoRun: {
        useMutation: () => mocks.createMutation(),
      },
    },
    automation: {
      listRules: { useQuery: () => mocks.createQuery([]) },
      listJobs: { useQuery: () => mocks.createQuery([]) },
      listEvaluations: { useQuery: () => mocks.createQuery([]) },
      getDiagnostics: { useQuery: () => mocks.createQuery(null) },
      saveRules: { useMutation: () => mocks.createMutation() },
      runRuleNow: { useMutation: () => mocks.createMutation() },
      tickNow: { useMutation: () => mocks.createMutation() },
    },
    settings: {
      get: {
        useQuery: ({ key }: { key?: string }) => ({
          ...mocks.createQuery(
            key === CUSTOM_RECORD_TEMPLATES_KEY
              ? serializeCustomRecordTemplates(
                  getStarterCustomRecordTemplates()
                )
              : key === AI_ASSISTANT_ASSETS_KEY
                ? serializeAiWorkspaceAssets(getDefaultAiWorkspaceAssets())
                : null
          ),
          isSuccess: true,
        }),
      },
      set: {
        useMutation: () => mocks.createMutation(mocks.settingsSetMutateAsync),
      },
    },
  },
}));

function navigateFromSearch(resultTitle: string, searchTerm = resultTitle) {
  render(<SearchCenter />);

  if (searchTerm.trim()) {
    fireEvent.change(screen.getByPlaceholderText(/搜索页面、记录标题/), {
      target: { value: searchTerm },
    });
  }

  const trigger = screen.getByText(resultTitle).closest("button");
  expect(trigger).toBeTruthy();

  fireEvent.click(trigger!);

  const href = mocks.setLocation.mock.calls.at(-1)?.[0];
  expect(href).toBeTruthy();

  cleanup();
  mocks.setLocation.mockClear();

  return href as string;
}

describe("SearchCenterKnowledgeFlows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/search");
    mocks.scrolledElementIds = [];
    mocks.useNotificationCenter.mockReturnValue({
      items: [],
      unreadCount: 0,
      isLoading: false,
      isSaving: false,
      markRead: vi.fn(),
      markAllRead: vi.fn(),
      markManyRead: vi.fn(),
    });
    mocks.customRecords = [
      {
        id: 21,
        date: "2026-04-18",
        createdAt: "2026-04-18T09:00:00.000Z",
        title: "项目目标页",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project"],
        notes: "",
      },
    ];
    mocks.runs = [
      {
        id: "run_1",
        feature: "review",
        status: "completed",
        createdAt: "2026-04-18T12:00:00.000Z",
        updatedAt: "2026-04-18T12:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "week",
        summary: "本周复盘总结",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "睡眠与专注在改善",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    mocks.contests = [
      {
        id: 7,
        date: "2026-04-18",
        platform: "codeforces",
        type: "Div.2",
        notes: "状态稳定",
        solved: 3,
        ratingChange: 26,
        ratingBefore: 1500,
        ratingAfter: 1526,
      },
    ];
    mocks.problems = [
      {
        id: 8,
        date: "2026-04-19",
        title: "Longest Path",
        difficulty: 1600,
        tags: ["DP"],
        status: "AC",
        notes: "状态设计清晰",
        link: "https://example.test/problem/8",
      },
    ];
    mocks.files = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.scheduleBlocks = [];

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
      },
    });

    Object.defineProperty(window, "requestAnimationFrame", {
      configurable: true,
      value: (callback: FrameRequestCallback) => {
        callback(performance.now());
        return 0;
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("hands off a search record result into custom records focus", () => {
    const href = navigateFromSearch("项目目标页", "项目目标");
    expect(href).toBe("/records?recordId=21");

    window.history.replaceState({}, "", href);

    render(<CustomRecords />);

    expect(window.location.search).toBe("");
    const recordElement = screen.getByTestId("custom-record-item-21");
    expect(recordElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain("custom-record-21");
  });

  it("surfaces search summary export actions and routes the AI summary flow", () => {
    render(<SearchCenter />);

    fireEvent.change(screen.getByPlaceholderText(/搜索页面、记录标题/), {
      target: { value: "项目" },
    });

    const actions = screen.getByTestId("search-summary-actions");
    expect(actions.textContent).toContain("复制摘要");
    expect(actions.textContent).toContain("下载摘要");
    expect(actions.textContent).toContain("导出 CSV");
    expect(actions.textContent).toContain("AI 汇总结果");

    fireEvent.click(screen.getByRole("button", { name: "AI 汇总结果" }));

    const href = new URL(
      mocks.setLocation.mock.calls.at(-1)?.[0] as string,
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("draftText")).toContain("搜索结果摘要");
  });

  it("hands off a search ai run result into the ai active run selection", async () => {
    vi.useRealTimers();

    const href = navigateFromSearch("本周复盘总结", "复盘总结");
    expect(href).toBe("/ai?runId=run_1&section=ai-run-log");

    window.history.replaceState({}, "", href);

    render(<AIAssistant />);

    await waitFor(
      () => {
        expect(
          screen.getByText("run-log").getAttribute("data-active-run-id")
        ).toBe("run_1");
      },
      { timeout: 15000 }
    );

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("hands off a search problem result into algorithm problem focus", () => {
    const href = navigateFromSearch("Longest Path", "Longest");
    expect(href).toBe("/algorithm?tab=problems&problemId=8");

    window.history.replaceState({}, "", href);

    render(<AlgorithmTraining />);

    expect(window.location.search).toBe("");
    const problemElement = screen.getByTestId("algorithm-problem-8");
    expect(problemElement.getAttribute("data-highlighted")).toBe("true");

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(mocks.scrolledElementIds).toContain("algorithm-problem-8");
  });
});
