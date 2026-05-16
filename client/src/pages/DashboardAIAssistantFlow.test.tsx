import * as React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_ASSISTANT_ASSETS_KEY,
  getDefaultAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import Dashboard from "./Dashboard";
import AIAssistant from "./AIAssistant";

const mocks = vi.hoisted(() => {
  const aiAutomationPanel = vi.fn((props: any) => (
    <div data-testid="ai-automation-panel">
      <div data-route-seed={JSON.stringify(props.routeSeed ?? null)} />
    </div>
  ));

  const createMutation = (mutateAsync = vi.fn(async () => undefined)) => ({
    mutate: vi.fn(),
    mutateAsync,
    isPending: false,
  });

  const createQuery = (data: unknown = undefined) => ({
    data,
    isSuccess: true,
    isPending: false,
    isFetching: false,
    refetch: vi.fn(async () => ({ data })),
  });

  return {
    aiAutomationPanel,
    createMutation,
    createQuery,
    contests: [] as unknown[],
    problems: [] as unknown[],
    pomodoros: [] as unknown[],
    sleepRecords: [] as unknown[],
    dailyGoals: [] as unknown[],
    scheduleBlocks: [] as unknown[],
    customRecords: [] as unknown[],
    aiRuns: [] as unknown[],
    aiAssetsRaw: null as string | null,
    systemHealth: null as unknown,
    streamAiText: vi.fn(),
    setLocation: vi.fn(),
    settingsGetSetData: vi.fn(),
    settingsSetMutate: vi.fn(),
    toast: {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
  };
});

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: "yurri",
    },
    loading: false,
  }),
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

vi.mock("@/components/ai/AiApprovalCenterCard", () => ({
  AiApprovalCenterCard: () => <div>approval-center-card</div>,
}));

vi.mock("@/components/ai/AutomationSystemHealthStrip", () => ({
  AutomationSystemHealthStrip: () => <div>automation-system-health</div>,
}));

vi.mock("@/components/ai/AiAutomationPanel", () => ({
  AiAutomationPanel: (props: any) => mocks.aiAutomationPanel(props),
}));

vi.mock("@/components/ai/AiPreviewCard", () => ({
  AiPreviewCard: (props: { run: { id: string } }) => (
    <div data-testid="preview-card" data-run-id={props.run.id}>
      preview-card
    </div>
  ),
}));

vi.mock("@/components/ai/AiRunLogPanel", () => ({
  AiRunLogPanel: (props: { activeRunId?: string | null }) => (
    <div id="ai-run-log" data-active-run-id={props.activeRunId ?? ""}>
      run-log
    </div>
  ),
}));

vi.mock("@/components/ai/AiMemoryFilePanels", () => ({
  AiMemoryFilePanels: (props: {
    memoryQuestion?: string | null;
    selectedFileId?: string | null;
    filePrompt?: string | null;
    fileQuestion?: string | null;
  }) => (
    <div
      id="ai-memory-file"
      data-memory-question={props.memoryQuestion ?? ""}
      data-selected-file-id={props.selectedFileId ?? ""}
      data-file-prompt={props.filePrompt ?? ""}
      data-file-question={props.fileQuestion ?? ""}
    >
      memory-file
    </div>
  ),
}));

vi.mock("@/components/ai/AiAlertsWorkflowPanels", () => ({
  AiAlertsWorkflowPanels: () => <div>alerts-workflow</div>,
}));

vi.mock("@/components/ai/AiReviewPlanningPanels", () => ({
  AiReviewPlanningPanels: (props: {
    reviewPeriod?: string;
  }) => <div data-testid="review-panels" data-review-period={props.reviewPeriod}>review-panels</div>,
}));

vi.mock("@/components/ai/AiLearningPlanCenter", () => ({
  AiLearningPlanCenter: () => <div>learning-plan-center</div>,
}));

vi.mock("@/components/ai/AiWorkspacePanel", () => ({
  AiWorkspacePanel: () => <div>workspace-panel</div>,
}));

vi.mock("@/components/ai/AiWorkbenchPanel", () => ({
  AiWorkbenchPanel: () => <div>workbench-panel</div>,
}));

vi.mock("@/components/ai/AiApprovalInboxPanel", () => ({
  AiApprovalInboxPanel: (props: { activeRunId?: string | null }) => (
    <div data-testid="approval-inbox" data-active-run-id={props.activeRunId ?? ""}>
      approval-inbox
    </div>
  ),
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
        getLearningCenter: { invalidate: vi.fn() },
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
    },
    sleep: {
      list: {
        useQuery: () => ({ data: mocks.sleepRecords }),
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
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
      add: { useMutation: () => mocks.createMutation() },
    },
    file: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
      upload: { useMutation: () => mocks.createMutation() },
    },
    ai: {
      listRuns: {
        useQuery: () => mocks.createQuery(mocks.aiRuns),
      },
      getLearningCenter: { useQuery: () => mocks.createQuery(null) },
      getConfig: { useQuery: () => mocks.createQuery() },
      setConfig: { useMutation: () => mocks.createMutation() },
      exportConfigPackage: { useMutation: () => mocks.createMutation() },
      importConfigPackage: { useMutation: () => mocks.createMutation() },
      testConnection: { useMutation: () => mocks.createMutation() },
      previewInbox: { useMutation: () => mocks.createMutation() },
      previewFileRecords: { useMutation: () => mocks.createMutation() },
      runFileWorkflow: { useMutation: () => mocks.createMutation() },
      generatePlan: { useMutation: () => mocks.createMutation() },
      runWorkflow: { useMutation: () => mocks.createMutation() },
      approveLearningPlanDraft: { useMutation: () => mocks.createMutation() },
      activateLearningPlanDraft: { useMutation: () => mocks.createMutation() },
      resolveLearningGovernanceAction: {
        useMutation: () => mocks.createMutation(),
      },
      applyLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      undoLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      saveRunAsRecord: { useMutation: () => mocks.createMutation() },
      saveRunsAsRecordsBatch: { useMutation: () => mocks.createMutation() },
      confirmRun: { useMutation: () => mocks.createMutation() },
      confirmRunsBatch: { useMutation: () => mocks.createMutation() },
      updatePreviewRun: { useMutation: () => mocks.createMutation() },
      undoRun: { useMutation: () => mocks.createMutation() },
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
    system: {
      health: {
        useQuery: () => ({ data: mocks.systemHealth, isPending: false }),
      },
    },
    settings: {
      get: {
        useQuery: ({ key }: { key?: string }) => {
          if (key === AI_ASSISTANT_ASSETS_KEY) {
            return {
              ...mocks.createQuery(mocks.aiAssetsRaw),
              isSuccess: true,
            };
          }
          return {
            ...mocks.createQuery(null),
            isSuccess: true,
          };
        },
      },
      set: {
        useMutation: () => ({
          ...mocks.createMutation(),
          mutate: mocks.settingsSetMutate,
        }),
      },
    },
  },
}));

describe("DashboardAIAssistantFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
    mocks.contests = [];
    mocks.problems = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.dailyGoals = [];
    mocks.scheduleBlocks = [];
    mocks.customRecords = [];
    mocks.systemHealth = null;
    mocks.aiAssetsRaw = serializeAiWorkspaceAssets(getDefaultAiWorkspaceAssets());
    mocks.aiRuns = [];
    mocks.streamAiText.mockImplementation(
      async (
        _input: unknown,
        callbacks?: {
          onDone?: (payload: { runId: string; summary: string }) => void;
        }
      ) => {
        callbacks?.onDone?.({
          runId: "run_stream_1",
          summary: "done",
        });
      }
    );
  });

  afterEach(() => {
    cleanup();
  });

  it("hands off the dashboard review shortcut into ai and auto-runs the weekly review action", async () => {
    render(<Dashboard />);

    const href = screen
      .getByRole("link", { name: "生成复盘" })
      .getAttribute("href");
    expect(href).toContain("/ai?");

    cleanup();
    window.history.replaceState({}, "", href ?? "/ai");

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "review",
          period: "week",
        }),
        expect.any(Object)
      );
    });

    expect(screen.getByTestId("review-panels").getAttribute("data-review-period")).toBe(
      "week"
    );
  });

  it("hands off the dashboard memory shortcut into ai and auto-runs the memory question", async () => {
    render(<Dashboard />);

    const href = screen
      .getByRole("link", { name: "问问趋势" })
      .getAttribute("href");
    expect(href).toContain("/ai?");

    cleanup();
    window.history.replaceState({}, "", href ?? "/ai");

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "memory-query",
          question: "我最近两周最值得复盘的变化是什么？",
        }),
        expect.any(Object)
      );
    });

    expect(screen.getByText("memory-file").getAttribute("data-memory-question")).toBe(
      "我最近两周最值得复盘的变化是什么？"
    );
  });

  it("hands off a pending dashboard approval shortcut into ai using the runId-only url", async () => {
    mocks.aiRuns = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-04-18T02:00:00.000Z",
        updatedAt: "2026-04-18T02:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];

    render(<Dashboard />);

    const href = screen
      .getByRole("link", { name: "查看待审批" })
      .getAttribute("href");
    expect(href).toBe("/ai?runId=run_preview_1");

    cleanup();
    window.history.replaceState({}, "", href ?? "/ai");

    render(<AIAssistant />);

    await waitFor(() => {
      expect(screen.getByTestId("preview-card").getAttribute("data-run-id")).toBe(
        "run_preview_1"
      );
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });
});
