import * as React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProjectsHub from "./ProjectsHub";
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
    customRecords: [] as unknown[],
    files: [] as unknown[],
    dailyGoals: [] as unknown[],
    automationRules: [] as unknown[],
    automationJobs: [] as unknown[],
    automationEvaluations: [] as unknown[],
    runs: [] as unknown[],
    invalidateDailyGoals: vi.fn(),
    invalidateAutomationRules: vi.fn(),
    setDailyGoalMutateAsync: vi.fn(),
    saveRulesMutateAsync: vi.fn(),
    runFileWorkflowMutateAsync: vi.fn(async () => undefined),
    previewFileRecordsMutateAsync: vi.fn(async () => undefined),
    settingsSetMutate: vi.fn(),
    settingsGetSetData: vi.fn(),
    setLocation: vi.fn(),
    toast: {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
  };
});

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ loading: false }),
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
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ai/AiAutomationPanel", () => ({
  AiAutomationPanel: (props: any) => mocks.aiAutomationPanel(props),
}));

vi.mock("@/components/ai/AiPreviewCard", () => ({
  AiPreviewCard: () => <div>preview-card</div>,
}));

vi.mock("@/components/ai/AiRunLogPanel", () => ({
  AiRunLogPanel: () => <div id="ai-run-log">run-log</div>,
}));

vi.mock("@/components/ai/AiMemoryFilePanels", () => ({
  AiMemoryFilePanels: (props: {
    selectedFileId?: string | null;
    filePrompt?: string | null;
    fileQuestion?: string | null;
  }) => (
    <div
      id="ai-memory-file"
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
  AiReviewPlanningPanels: () => <div>review-planning</div>,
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

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      dailyGoal: {
        list: {
          invalidate: mocks.invalidateDailyGoals,
        },
      },
      automation: {
        listRules: {
          invalidate: mocks.invalidateAutomationRules,
        },
        listJobs: { invalidate: vi.fn() },
        listEvaluations: { invalidate: vi.fn() },
        getDiagnostics: { invalidate: vi.fn() },
      },
      contest: { list: { invalidate: vi.fn() } },
      problem: { list: { invalidate: vi.fn() } },
      customRecord: { list: { invalidate: vi.fn() } },
      pomodoro: { list: { invalidate: vi.fn() } },
      sleep: { list: { invalidate: vi.fn() } },
      schedule: { list: { invalidate: vi.fn() } },
      ai: {
        listRuns: { invalidate: vi.fn() },
        getConfig: { invalidate: vi.fn() },
      },
      settings: {
        get: {
          setData: mocks.settingsGetSetData,
        },
      },
      file: {
        list: { invalidate: vi.fn() },
        upload: { invalidate: vi.fn() },
      },
    }),
    customRecord: {
      list: {
        useQuery: () => mocks.createQuery(mocks.customRecords),
      },
      add: { useMutation: () => mocks.createMutation() },
    },
    file: {
      list: {
        useQuery: () => mocks.createQuery(mocks.files),
      },
      upload: {
        useMutation: () => mocks.createMutation(),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => ({ data: mocks.dailyGoals }),
      },
      set: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.setDailyGoalMutateAsync,
        }),
      },
    },
    automation: {
      listRules: {
        useQuery: () => ({ data: mocks.automationRules }),
      },
      listJobs: {
        useQuery: () => mocks.createQuery(mocks.automationJobs),
      },
      listEvaluations: {
        useQuery: () => mocks.createQuery(mocks.automationEvaluations),
      },
      getDiagnostics: {
        useQuery: () => mocks.createQuery(null),
      },
      saveRules: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.saveRulesMutateAsync,
        }),
      },
      runRuleNow: { useMutation: () => mocks.createMutation() },
      tickNow: { useMutation: () => mocks.createMutation() },
    },
    ai: {
      getConfig: { useQuery: () => mocks.createQuery() },
      listRuns: { useQuery: () => mocks.createQuery(mocks.runs) },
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
      setConfig: { useMutation: () => mocks.createMutation() },
      testConnection: { useMutation: () => mocks.createMutation() },
      exportConfigPackage: { useMutation: () => mocks.createMutation() },
      importConfigPackage: { useMutation: () => mocks.createMutation() },
      previewInbox: { useMutation: () => mocks.createMutation() },
      previewFileRecords: {
        useMutation: () =>
          mocks.createMutation(mocks.previewFileRecordsMutateAsync),
      },
      runFileWorkflow: {
        useMutation: () => mocks.createMutation(mocks.runFileWorkflowMutateAsync),
      },
      generatePlan: { useMutation: () => mocks.createMutation() },
      generateLearningPlanDraft: { useMutation: () => mocks.createMutation() },
      approveLearningPlanDraft: { useMutation: () => mocks.createMutation() },
      activateLearningPlanDraft: { useMutation: () => mocks.createMutation() },
      replayLearningPlanDraft: { useMutation: () => mocks.createMutation() },
      resolveLearningGovernanceAction: {
        useMutation: () => mocks.createMutation(),
      },
      applyLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      undoLearningPlanActivation: { useMutation: () => mocks.createMutation() },
      undoLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      runWorkflow: { useMutation: () => mocks.createMutation() },
      saveRunAsRecord: { useMutation: () => mocks.createMutation() },
      saveRunsAsRecordsBatch: { useMutation: () => mocks.createMutation() },
      confirmRun: { useMutation: () => mocks.createMutation() },
      confirmRunsBatch: { useMutation: () => mocks.createMutation() },
      updatePreviewRun: { useMutation: () => mocks.createMutation() },
      undoRun: { useMutation: () => mocks.createMutation() },
    },
    settings: {
      get: {
        useQuery: () => ({
          ...mocks.createQuery(null),
          isSuccess: true,
        }),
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

describe("ProjectsHubAIAssistantFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/projects");
    mocks.customRecords = [
      {
        id: 21,
        date: "2026-04-18",
        title: "项目目标页",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project"],
        notes: "",
        createdAt: "2026-04-18T09:00:00.000Z",
      },
    ];
    mocks.files = [
      {
        id: 11,
        filename: "roadmap.md",
        category: "notes",
        mimeType: "text/markdown",
        notes: "项目推进要点与阻塞",
        createdAt: "2026-04-18T10:00:00.000Z",
      },
    ];
    mocks.dailyGoals = [];
    mocks.automationRules = [];
    mocks.automationJobs = [];
    mocks.automationEvaluations = [];
    mocks.runs = [];
  });

  it("hands off a recent project file workflow link into ai and preserves the selected file prompt", async () => {
    render(<ProjectsHub />);

    const workflowHref = screen
      .getByRole("link", { name: "生成工作流" })
      .getAttribute("href");
    expect(workflowHref).toBeTruthy();

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", workflowHref ?? "/ai");

    render(<AIAssistant />);

    await waitFor(() => {
      const memoryPanel = screen.getByText("memory-file");
      expect(memoryPanel.getAttribute("data-selected-file-id")).toBe("11");
      expect(memoryPanel.getAttribute("data-file-prompt")).toContain(
        "roadmap.md"
      );
      expect(mocks.runFileWorkflowMutateAsync).toHaveBeenCalledWith({
        fileId: 11,
        prompt: expect.stringContaining("roadmap.md"),
      });
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("hands off a recent project file preview link into ai and keeps the preview prompt aligned", async () => {
    render(<ProjectsHub />);

    const previewHref = screen
      .getByRole("link", { name: "生成项目草稿" })
      .getAttribute("href");
    expect(previewHref).toBeTruthy();

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", previewHref ?? "/ai");

    render(<AIAssistant />);

    await waitFor(() => {
      const memoryPanel = screen.getByText("memory-file");
      expect(memoryPanel.getAttribute("data-selected-file-id")).toBe("11");
      expect(memoryPanel.getAttribute("data-file-prompt")).toContain(
        "roadmap.md"
      );
      expect(mocks.previewFileRecordsMutateAsync).toHaveBeenCalledWith({
        fileId: 11,
        prompt: expect.stringContaining("roadmap.md"),
      });
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });
});
