import * as React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Notifications from "./Notifications";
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
    useNotificationCenter: vi.fn(),
    aiAutomationPanel,
    createMutation,
    createQuery,
    customRecords: [] as unknown[],
    runs: [] as unknown[],
    settingsGetSetData: vi.fn(),
    settingsSetMutate: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    markManyRead: vi.fn(),
    retryRuleMutateAsync: vi.fn(),
    confirmRunMutateAsync: vi.fn(),
    confirmRunsBatchMutateAsync: vi.fn(),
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
  AiReviewPlanningPanels: () => <div>review-planning</div>,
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
        upload: { invalidate: vi.fn() },
      },
    }),
    customRecord: {
      list: {
        useQuery: () => mocks.createQuery(mocks.customRecords),
      },
      add: { useMutation: () => mocks.createMutation() },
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
      previewFileRecords: { useMutation: () => mocks.createMutation() },
      runFileWorkflow: { useMutation: () => mocks.createMutation() },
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
      confirmRun: {
        useMutation: () => mocks.createMutation(mocks.confirmRunMutateAsync),
      },
      confirmRunsBatch: {
        useMutation: () =>
          mocks.createMutation(mocks.confirmRunsBatchMutateAsync),
      },
      updatePreviewRun: { useMutation: () => mocks.createMutation() },
      undoRun: { useMutation: () => mocks.createMutation() },
    },
    automation: {
      listRules: { useQuery: () => mocks.createQuery([]) },
      listJobs: { useQuery: () => mocks.createQuery([]) },
      listEvaluations: { useQuery: () => mocks.createQuery([]) },
      getDiagnostics: { useQuery: () => mocks.createQuery(null) },
      saveRules: { useMutation: () => mocks.createMutation() },
      runRuleNow: {
        useMutation: () => mocks.createMutation(mocks.retryRuleMutateAsync),
      },
      tickNow: { useMutation: () => mocks.createMutation() },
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
    file: {
      list: { useQuery: () => mocks.createQuery([]) },
      upload: { useMutation: () => mocks.createMutation() },
    },
  },
}));

describe("NotificationsAIAssistantFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/notifications");
    mocks.customRecords = [
      {
        id: 21,
        recordType: "project",
        title: "项目目标页",
      },
    ];
    mocks.runs = [
      {
        id: "run_1",
        feature: "workflow",
        status: "completed",
        createdAt: "2026-04-18T00:00:00.000Z",
        updatedAt: "2026-04-18T00:00:00.000Z",
      },
    ];
    mocks.markRead.mockResolvedValue(undefined);
    mocks.markAllRead.mockResolvedValue(undefined);
    mocks.markManyRead.mockResolvedValue(undefined);
    mocks.retryRuleMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunMutateAsync.mockResolvedValue(undefined);
    mocks.confirmRunsBatchMutateAsync.mockResolvedValue({
      confirmedCount: 1,
    });
    mocks.useNotificationCenter.mockReturnValue({
      items: [
        {
          id: "automation-failed:job_1",
          kind: "automation-failed",
          title: "每日提醒执行失败",
          body: "模型调用失败",
          href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed",
          actions: [
            {
              key: "job",
              label: "看任务",
              href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_1&automationJobStatus=failed",
            },
            {
              key: "run",
              label: "看运行",
              href: "/ai?runId=run_1&section=ai-run-log",
            },
            {
              key: "rule",
              label: "看规则",
              href: "/ai?section=ai-automation-rules&automationRuleView=list&automationRuleId=rule_1",
            },
          ],
          createdAt: "2026-04-17T09:00:00.000Z",
          severity: "warning",
          unread: true,
          sourceLabel: "自动化任务",
          runId: "run_1",
          ruleId: "rule_1",
          sourceRecordId: 21,
        },
      ],
      unreadCount: 1,
      isLoading: false,
      isSaving: false,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
      markManyRead: mocks.markManyRead,
    });
  });

  it("lets a later notification ai action override an earlier automation drill-down on the same ai page", async () => {
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: /看任务/ }));
    fireEvent.click(screen.getByRole("button", { name: /看规则/ }));

    const jobHref = mocks.setLocation.mock.calls[0]?.[0];
    const ruleHref = mocks.setLocation.mock.calls[1]?.[0];
    expect(jobHref).toContain("section=ai-automation-jobs");
    expect(ruleHref).toContain("section=ai-automation-rules");

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", jobHref ?? "/ai");

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-jobs",
        ruleId: "rule_1",
        jobId: "job_1",
      });
    });

    window.history.replaceState({}, "", ruleHref ?? "/ai");
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-rules",
        ruleId: "rule_1",
        ruleView: "list",
      });
      expect(latestProps?.routeSeed?.jobId).toBeUndefined();
    });
  });

  it("lets a later run-log action override an earlier job drill-down on the same ai page", async () => {
    render(<Notifications />);

    fireEvent.click(screen.getByRole("button", { name: /看任务/ }));
    fireEvent.click(screen.getByRole("button", { name: /看运行/ }));

    const jobHref = mocks.setLocation.mock.calls[0]?.[0];
    const runHref = mocks.setLocation.mock.calls[1]?.[0];
    expect(runHref).toContain("section=ai-run-log");

    cleanup();
    mocks.setLocation.mockClear();
    window.history.replaceState({}, "", jobHref ?? "/ai");

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-jobs",
        jobId: "job_1",
      });
    });

    window.history.replaceState({}, "", runHref ?? "/ai");
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_1");
    });
  });
});
