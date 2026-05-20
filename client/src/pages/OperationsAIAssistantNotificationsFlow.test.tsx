import * as React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_ASSISTANT_ASSETS_KEY,
  getDefaultAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import type { AutomationSystemHealth } from "@shared/automation";
import type { SystemServicesHealth } from "@shared/system";
import OperationsHealth from "./OperationsHealth";
import AIAssistant from "./AIAssistant";
import Notifications from "./Notifications";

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
    systemHealthUseQuery: vi.fn(),
    useNotificationCenter: vi.fn(),
    customRecords: [] as unknown[],
    files: [] as unknown[],
    runs: [] as unknown[],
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

vi.mock("@/components/ai/AutomationSystemHealthStrip", () => ({
  AutomationSystemHealthStrip: () => (
    <div data-testid="automation-health-strip">automation health strip</div>
  ),
}));

vi.mock("@/components/operations/AutomationActivityPanel", () => ({
  AutomationActivityPanel: () => (
    <div data-testid="automation-activity-panel">automation activity panel</div>
  ),
}));

vi.mock("@/components/operations/ServiceHealthCard", () => ({
  ServiceHealthCard: () => (
    <div data-testid="service-health-card">service health card</div>
  ),
}));

vi.mock("@/components/ai/AiAutomationPanel", () => ({
  AiAutomationPanel: (props: { routeSeed?: unknown }) =>
    mocks.aiAutomationPanel(props),
}));

vi.mock("@/components/ai/AiPreviewCard", () => ({
  AiPreviewCard: () => <div>preview-card</div>,
}));

vi.mock("@/components/ai/AiRunLogPanel", () => ({
  AiRunLogPanel: () => <div id="ai-run-log">run-log</div>,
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
    system: {
      health: {
        useQuery: (...args: unknown[]) => mocks.systemHealthUseQuery(...args),
      },
    },
    contest: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
    },
    problem: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
    },
    customRecord: {
      list: {
        useQuery: () => mocks.createQuery(mocks.customRecords),
      },
      add: {
        useMutation: () => mocks.createMutation(),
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
        useQuery: () => mocks.createQuery([]),
      },
    },
    sleep: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
    },
    schedule: {
      list: {
        useQuery: () => mocks.createQuery([]),
      },
    },
    dailyGoal: {
      list: {
        useQuery: () => mocks.createQuery([]),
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
      listRules: {
        useQuery: () => mocks.createQuery([]),
      },
      listJobs: {
        useQuery: () => mocks.createQuery([]),
      },
      listEvaluations: {
        useQuery: () => mocks.createQuery([]),
      },
      getDiagnostics: {
        useQuery: () => mocks.createQuery(null),
      },
      saveRules: {
        useMutation: () => mocks.createMutation(),
      },
      runRuleNow: {
        useMutation: () => mocks.createMutation(),
      },
      tickNow: {
        useMutation: () => mocks.createMutation(),
      },
    },
    settings: {
      get: {
        useQuery: ({ key }: { key?: string }) => ({
          ...mocks.createQuery(
            key === AI_ASSISTANT_ASSETS_KEY
              ? serializeAiWorkspaceAssets(getDefaultAiWorkspaceAssets())
              : null
          ),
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

function createHealth(
  overrides?: Partial<AutomationSystemHealth>
): AutomationSystemHealth {
  return {
    runtime: {
      embeddedEnabled: false,
      started: true,
      busy: false,
      tickIntervalMs: 60_000,
      storageMode: "database",
      owner: {
        status: "other",
        source: "worker",
        observedAt: "2026-04-17T04:00:00.000Z",
        label: null,
        connectionId: "12",
      },
      ownershipStatus: "other",
      ownerSource: "worker",
      ownerObservedAt: "2026-04-17T04:00:00.000Z",
      ownerLabel: null,
    },
    totalUsers: 3,
    trackedUsers: 3,
    okUsers: 1,
    errorUsers: 2,
    idleUsers: 0,
    neverScannedUsers: 1,
    staleUsers: 1,
    latestTick: {
      userId: 1,
      source: "worker",
      status: "error",
      completedAt: "2026-04-17T04:01:00.000Z",
      updatedAt: "2026-04-17T04:01:00.000Z",
    },
    activity: {
      windows: [],
      recentEvents: [],
    },
    ...overrides,
  };
}

function createServices(): SystemServicesHealth {
  return {
    status: "ok",
    database: {
      status: "ok",
      mode: "database",
      canConnect: true,
      checkedAt: "2026-04-17T04:02:00.000Z",
    },
    storage: {
      status: "ok",
      driver: "local",
      writable: true,
      probeMode: "filesystem",
      checkedAt: "2026-04-17T04:02:00.000Z",
    },
    ai: {
      status: "ok",
      checkedAt: "2026-04-17T04:02:00.000Z",
      enabledUsers: 1,
      validConfigUsers: 1,
      invalidConfigUsers: 0,
      unverifiedUsers: 0,
      connectionVerifiedUsers: 1,
      workflowProvenUsers: 1,
      degradedUsers: 0,
      staleUsers: 0,
      latestActivityAt: "2026-04-17T04:01:30.000Z",
    },
  };
}

describe("OperationsAIAssistantNotificationsFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(
      {},
      "",
      "/operations?projectId=21&projectsSection=automation"
    );
    mocks.customRecords = [
      {
        id: 21,
        title: "项目目标页",
        recordType: "project",
      },
    ];
    mocks.files = [];
    mocks.runs = [];
    mocks.systemHealthUseQuery.mockReturnValue({
      data: {
        ok: true,
        serverTime: "2026-04-17T04:02:00.000Z",
        automation: createHealth(),
        services: createServices(),
      },
      isPending: false,
      isFetching: false,
      refetch: vi.fn(),
    });
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_project_21_failed",
          kind: "automation-failed",
          title: "项目目标页自动化失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationSourceKind=project&automationSourceRecordId=21&automationJobStatus=failed",
          actions: [],
          createdAt: "2026-04-17T04:01:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "project-workflow-21",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: vi.fn(async () => undefined),
      markAllRead: vi.fn(async () => undefined),
      markManyRead: vi.fn(async () => undefined),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("hands off project-scoped operations ai links into the ai automation panel filter", async () => {
    render(<OperationsHealth />);

    const href =
      screen
        .getByRole("link", { name: /进入 AI 自动化面板/ })
        .getAttribute("href") ?? "";
    expect(href).toBe(
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21"
    );

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", href);

    render(<AIAssistant />);

    await waitFor(() => {
      const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-panel",
        sourceRecordId: 21,
      });
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("hands off project-scoped operations notifications links into failed project notifications", () => {
    render(<OperationsHealth />);

    const href =
      screen.getByRole("link", { name: /打开通知中心/ }).getAttribute("href") ?? "";
    expect(href).toBe("/notifications?scope=failed&projectId=21");

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", href);

    render(<Notifications />);

    expect(window.location.search).toBe("?scope=failed&projectId=21");
    expect(screen.getByText("当前仅显示项目目标页 (#21) 的通知")).toBeTruthy();
    expect(screen.getByText("项目目标页自动化失败")).toBeTruthy();
  });
});
