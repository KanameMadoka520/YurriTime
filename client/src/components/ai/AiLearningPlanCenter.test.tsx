import * as React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LearningCenterState } from "@shared/ai";
import { buildStructuredCustomRecordNotes } from "@/lib/customRecordTemplates";
import { LEARNING_OBSERVABILITY_LOCAL_STATE_KEY } from "@/lib/learningObservabilityRouteState";
import { AiLearningPlanCenter } from "./AiLearningPlanCenter";

const mocks = vi.hoisted(() => ({
  learningCenterState: null as LearningCenterState | null,
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const aiPlanEvidenceTemplate = {
  id: "starter_ai_plan_evidence",
  name: "AI 计划执行证据",
  description: "",
  recordType: "ai-plan-evidence",
  defaultTitle: "AI 执行证据",
  defaultUnit: "%",
  defaultTags: ["ai", "plan-evidence", "evidence"],
  fields: [],
};

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

beforeEach(() => {
  window.localStorage.clear();
  mocks.toast.success.mockReset();
  mocks.toast.error.mockReset();
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      ai: {
        getLearningCenter: { invalidate: vi.fn() },
      },
      automation: {
        listRules: { invalidate: vi.fn() },
      },
    }),
    ai: {
      getLearningCenter: {
        useQuery: () => ({
          data: mocks.learningCenterState,
          isFetching: false,
        }),
      },
      generateLearningPlanDraft: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      approveLearningPlanDraft: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      activateLearningPlanDraft: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      replayLearningPlanDraft: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      undoLearningPlanActivation: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      applyLearningAutomationRecommendation: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      undoLearningAutomationRecommendation: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

function createLearningState(): LearningCenterState {
  return {
    version: 1,
    activePlanId: "plan_1",
    latestDraftId: "draft_1",
    drafts: [
      {
        id: "draft_1",
        title: "恢复型学习计划",
        objective: "稳定下一周学习节奏",
        summary: "先恢复睡眠，再重建上午深度工作。",
        horizon: "week",
        reviewWindow: "week",
        window: {
          startDate: "2026-05-01",
          endDate: "2026-05-07",
          timezone: "Etc/UTC",
        },
        assumptions: [],
        successMetrics: [],
        steps: [
          {
            id: "step_1",
            title: "上午算法训练",
            objective: "优先安排上午深度工作",
            mode: "practice",
            plannedDate: "2026-05-01",
            plannedMinutes: 90,
            successSignal: "完成 2 题",
            dependencies: [],
            evidenceRecordTypes: ["problem"],
            notes: "",
          },
        ],
        state: "approved",
        revision: 1,
        idempotencyKey: "learning-generate-1",
        source: "ai",
        sourceDraftId: null,
        review: {
          summary: "夜间效率波动偏大。",
          wins: [],
          gaps: [],
          signals: [],
        },
        riskIds: ["risk_1"],
        memoryAssetIds: ["memory_1"],
        automationRecommendationIds: [],
        governanceActionIds: ["gov_1"],
        agentEnvelopeIds: ["agent_1"],
        approvedAt: "2026-05-01T09:10:00.000Z",
        executedAt: null,
        rejectedAt: null,
        undoneAt: null,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:10:00.000Z",
      },
    ],
    plans: [
      {
        id: "plan_1",
        sourceDraftId: "draft_1",
        title: "恢复型学习计划",
        objective: "稳定下一周学习节奏",
        summary: "先恢复睡眠，再重建上午深度工作。",
        horizon: "week",
        reviewWindow: "week",
        window: {
          startDate: "2026-05-01",
          endDate: "2026-05-07",
          timezone: "Etc/UTC",
        },
        assumptions: [],
        successMetrics: [],
        steps: [],
        version: 1,
        status: "active",
        previousPlanId: null,
        supersededByPlanId: null,
        activatedAt: "2026-05-01T09:20:00.000Z",
        archivedAt: null,
        rolledBackAt: null,
        createdAt: "2026-05-01T09:20:00.000Z",
        updatedAt: "2026-05-01T09:20:00.000Z",
      },
    ],
    risks: [
      {
        id: "risk_1",
        draftId: "draft_1",
        planId: "plan_1",
        title: "晚间补救回流",
        severity: "high",
        summary: "任务可能重新堆到晚上。",
        triggerSignal: "连续两天上午未完成训练",
        mitigation: "预留午后补位时段。",
        ownerRole: "risk-assessor",
        relatedStepIds: ["step_1"],
        status: "open",
        governanceActionId: null,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        closedAt: null,
      },
    ],
    memoryAssets: [
      {
        id: "memory_1",
        title: "上午深度工作优先",
        kind: "insight",
        status: "accepted",
        summary: "上午更适合高强度任务。",
        detail: "后续计划优先上午安排训练。",
        tags: ["focus"],
        evidence: [],
        confidence: 82,
        suggestedAction: "",
        sourceDraftId: "draft_1",
        sourcePlanId: "plan_1",
        sourceAgentId: "learning-memory-curator",
        relatedStepIds: ["step_1"],
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        lastAppliedAt: null,
      },
    ],
    automationRecommendations: [],
    governanceActions: [
      {
        id: "gov_1",
        type: "review-risk",
        status: "pending",
        resourceType: "risk",
        resourceId: "risk_1",
        draftId: "draft_1",
        planId: "plan_1",
        title: "复核晚间补救风险",
        summary: "确认是否需要为午后补位追加治理动作。",
        requiresApproval: true,
        createdAt: "2026-05-01T09:00:30.000Z",
        updatedAt: "2026-05-01T09:00:30.000Z",
        approvedAt: null,
        executedAt: null,
        undoneAt: null,
      },
    ],
    agentEnvelopes: [
      {
        id: "agent_1",
        traceId: "trace_1",
        workflowId: "workflow_1",
        agent: {
          id: "learning-planner",
          role: "planner",
          responsibility: "生成学习计划草稿",
          inputSchema: "learningPlannerInputV1",
          outputSchema: "learningPlannerOutputV1",
          errorSchema: "learningAgentErrorV1",
          validationRuleIds: [],
          logFields: [],
        },
        action: "generate-plan",
        status: "completed",
        inputSchema: "learningPlannerInputV1",
        inputPayload: { objective: "稳定学习节奏" },
        outputSchema: "learningPlannerOutputV1",
        outputPayload: { plan: { title: "恢复型学习计划" } },
        validation: {
          passed: true,
          issues: [],
        },
        error: null,
        log: {
          idempotencyKey: "learning-generate-1",
          routeScope: "planning",
          startedAt: "2026-05-01T09:00:00.000Z",
          completedAt: "2026-05-01T09:00:01.000Z",
          durationMs: 1000,
          provider: null,
        },
        createdAt: "2026-05-01T09:00:00.000Z",
      },
    ],
    auditLog: [
      {
        id: "audit_1",
        type: "draft-created",
        actor: "system",
        entityType: "draft",
        entityId: "draft_1",
        idempotencyKey: "learning-generate-1",
        summary: "已生成学习计划草稿：恢复型学习计划",
        snapshot: { stepCount: 1 },
        createdAt: "2026-05-01T09:00:01.000Z",
        undoneAt: null,
      },
    ],
    receipts: [
      {
        idempotencyKey: "learning-generate-1",
        action: "generate-draft",
        resourceType: "draft",
        resourceId: "draft_1",
        responseSnapshot: { draft: { id: "draft_1" }, risks: [] },
        createdAt: "2026-05-01T09:00:01.000Z",
      },
    ],
  };
}

describe("AiLearningPlanCenter", () => {
  it("renders audit events, agent envelopes and idempotent receipts", () => {
    mocks.learningCenterState = createLearningState();

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    expect(screen.getByText("审计日志")).toBeTruthy();
    expect(
      screen.getByText("已生成学习计划草稿：恢复型学习计划")
    ).toBeTruthy();
    expect(screen.getByText("草稿快照")).toBeTruthy();
    expect(screen.getByText("治理动作")).toBeTruthy();
    expect(screen.getByText("Agent Envelope")).toBeTruthy();
    expect(screen.getByText("learning-planner")).toBeTruthy();
    expect(screen.getByText("幂等回执")).toBeTruthy();
    expect(screen.getByText("learning-generate-1")).toBeTruthy();
    expect(screen.getAllByText("复核晚间补救风险").length).toBeGreaterThan(0);
  });

  it("surfaces a focused route target when deep-linked from governance views", () => {
    mocks.learningCenterState = createLearningState();

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
        routeSeed={{
          key: "route_1",
          view: "audit",
          draftId: "draft_1",
          auditEventId: "audit_1",
          receiptKey: "learning-generate-1",
        }}
      />
    );

    expect(screen.getByText("路由焦点")).toBeTruthy();
    expect(screen.getByText("draft draft_1")).toBeTruthy();
    expect(screen.getByText("audit draft-created")).toBeTruthy();
    expect(screen.getByText("receipt")).toBeTruthy();
    expect(screen.getAllByText("learning-generate-1").length).toBeGreaterThan(0);
    expect(screen.getByText(/"stepCount": 1/)).toBeTruthy();
    expect(screen.getByText(/"draft": \{/)).toBeTruthy();
  });

  it("allows clearing a focused route state", async () => {
    mocks.learningCenterState = createLearningState();
    const onClearRouteSeed = vi.fn();

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
        onClearRouteSeed={onClearRouteSeed}
        routeSeed={{
          key: "route_1",
          view: "audit",
          draftId: "draft_1",
          auditEventId: "audit_1",
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "清除焦点" }));

    expect(onClearRouteSeed).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        window.localStorage.getItem(LEARNING_OBSERVABILITY_LOCAL_STATE_KEY)
      ).toBeNull();
    });
  });

  it("copies a single observability item as JSON", async () => {
    mocks.learningCenterState = createLearningState();
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    fireEvent.click(screen.getAllByRole("button", { name: "复制 JSON" })[0]!);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(mocks.toast.success).toHaveBeenCalled();
  });

  it("hydrates observability filters from route seed and copies a share link", async () => {
    mocks.learningCenterState = createLearningState();
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
        routeSeed={{
          key: "route_filters_1",
          view: "agents",
          draftId: "draft_1",
          agentEnvelopeId: "agent_1",
          receiptKey: "learning-generate-1",
          observabilitySearch: "planner",
          draftStateFilter: "approved",
          governanceStatusFilter: "pending",
          auditEventFilter: "draft-created",
          agentStatusFilter: "completed",
          receiptActionFilter: "generate-draft",
        }}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: "复制筛选深链" })
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copiedLink = String(writeText.mock.calls[0]?.[0] ?? "");
    expect(copiedLink).toContain("section=ai-learning-plan-center");
    expect(copiedLink).toContain("learningView=agents");
    expect(copiedLink).toContain("learningAgentEnvelopeId=agent_1");
    expect(copiedLink).toContain("learningReceiptKey=learning-generate-1");
    expect(copiedLink).toContain("learningObservabilitySearch=planner");
    expect(copiedLink).toContain("learningDraftStateFilter=approved");
    expect(copiedLink).toContain("learningGovernanceStatusFilter=pending");
    expect(copiedLink).toContain("learningAuditEventFilter=draft-created");
    expect(copiedLink).toContain("learningAgentStatusFilter=completed");
    expect(copiedLink).toContain("learningReceiptActionFilter=generate-draft");
  });

  it("copies a filter-only observability share link without forcing an audit view", async () => {
    mocks.learningCenterState = createLearningState();
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    fireEvent.change(
      screen.getByPlaceholderText("搜索步骤证据 / 草稿 / 治理 / 审计 / agent / receipt"),
      {
        target: { value: "planner" },
      }
    );
    const observabilityExport = screen.getByTestId("learning-observability-export");
    const observabilityComboboxes =
      within(observabilityExport).getAllByRole("combobox");
    fireEvent.click(observabilityComboboxes[1]!);
    fireEvent.click(screen.getByRole("option", { name: "approved" }));
    fireEvent.click(observabilityComboboxes[2]!);
    fireEvent.click(screen.getByRole("option", { name: "pending" }));
    fireEvent.click(screen.getByRole("button", { name: "复制筛选深链" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copiedLink = String(writeText.mock.calls[0]?.[0] ?? "");
    expect(copiedLink).toContain("learningObservabilitySearch=planner");
    expect(copiedLink).toContain("learningDraftStateFilter=approved");
    expect(copiedLink).toContain("learningGovernanceStatusFilter=pending");
    expect(copiedLink).not.toContain("learningView=");
  });

  it("copies a focused observability deep link with current filters and can reset filters", async () => {
    mocks.learningCenterState = createLearningState();
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
        routeSeed={{
          key: "route_filters_2",
          view: "audit",
          draftId: "draft_1",
          auditEventId: "audit_1",
          observabilitySearch: "draft",
          draftStateFilter: "approved",
          governanceStatusFilter: "pending",
          auditEventFilter: "draft-created",
          agentStatusFilter: "completed",
          receiptActionFilter: "generate-draft",
        }}
      />
    );

    fireEvent.click(
      within(screen.getByTestId("learning-observability-audit")).getByRole(
        "button",
        { name: "复制深链" }
      )
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copiedLink = String(writeText.mock.calls[0]?.[0] ?? "");
    expect(copiedLink).toContain("learningView=audit");
    expect(copiedLink).toContain("learningAuditEventId=audit_1");
    expect(copiedLink).toContain("learningObservabilitySearch=draft");
    expect(copiedLink).toContain("learningDraftStateFilter=approved");
    expect(copiedLink).toContain("learningGovernanceStatusFilter=pending");
    expect(copiedLink).toContain("learningAuditEventFilter=draft-created");

    fireEvent.click(screen.getByRole("button", { name: "重置筛选" }));
    expect(
      (screen.getByPlaceholderText(
        "搜索步骤证据 / 草稿 / 治理 / 审计 / agent / receipt"
      ) as HTMLInputElement).value
    ).toBe("");
  });

  it("copies draft and governance deep links from the learning center", async () => {
    mocks.learningCenterState = createLearningState();
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "复制草稿深链" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const draftLink = String(writeText.mock.calls[0]?.[0] ?? "");
    expect(draftLink).toContain("learningView=drafts");
    expect(draftLink).toContain("learningDraftId=draft_1");
    expect(draftLink).not.toContain("learningAuditEventId=");
    expect(draftLink).not.toContain("learningReceiptKey=");

    fireEvent.click(screen.getByRole("button", { name: "复制治理深链" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(2);
    });
    const governanceLink = String(writeText.mock.calls[1]?.[0] ?? "");
    expect(governanceLink).toContain("learningView=governance");
    expect(governanceLink).toContain("learningDraftId=draft_1");
    expect(governanceLink).toContain("learningGovernanceActionId=gov_1");
    expect(governanceLink).not.toContain("learningAgentEnvelopeId=");
    expect(governanceLink).not.toContain("learningReceiptKey=");
  });

  it("renders active plan step evidence status and copies step deep links", async () => {
    const state = createLearningState();
    const activeStep = state.drafts[0]!.steps[0]!;
    mocks.learningCenterState = {
      ...state,
      plans: [
        {
          ...state.plans[0]!,
          steps: [activeStep],
        },
      ],
    };
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <AiLearningPlanCenter
        evidenceRecords={[
          {
            id: 8,
            date: "2026-05-01",
            createdAt: "2026-05-01T12:00:00.000Z",
            title: "执行证据：上午算法训练",
            recordType: "ai-plan-evidence",
            value: 80,
            unit: "%",
            tags: ["ai", "plan-evidence", "step_1"],
            notes: buildStructuredCustomRecordNotes(
              aiPlanEvidenceTemplate,
              {
                verification_method: "提交记录和人工复盘已确认。",
              },
              "步骤ID：step_1"
            ),
          },
        ]}
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    const stepEvidencePanel = screen.getByTestId("learning-plan-step-evidence");
    expect(stepEvidencePanel.textContent).toContain("上午算法训练");
    expect(stepEvidencePanel.textContent).toContain("缺产物");
    expect(within(stepEvidencePanel).getByRole("link", { name: "补记证据" }))
      .toBeTruthy();
    expect(within(stepEvidencePanel).getByRole("link", { name: "AI 帮补" }))
      .toBeTruthy();

    fireEvent.click(
      within(stepEvidencePanel).getByRole("button", { name: "复制步骤深链" })
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copiedLink = String(writeText.mock.calls[0]?.[0] ?? "");
    expect(copiedLink).toContain("learningView=evidence");
    expect(copiedLink).toContain("learningPlanStepId=step_1");
  });

  it("renders draft and governance observability panels", () => {
    mocks.learningCenterState = createLearningState();

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    expect(screen.getByTestId("learning-observability-drafts")).toBeTruthy();
    expect(
      screen.getByTestId("learning-observability-governance")
    ).toBeTruthy();
    expect(
      screen.getByTestId("learning-observability-drafts").textContent
    ).toContain("恢复型学习计划");
    expect(
      screen.getByTestId("learning-observability-governance").textContent
    ).toContain("复核晚间补救风险");
  });

  it("orders draft and governance observability panels by most recent timestamps", () => {
    const state = createLearningState();
    mocks.learningCenterState = {
      ...state,
      drafts: [
        {
          ...state.drafts[0]!,
          id: "draft_old",
          title: "较旧草稿",
          updatedAt: "2026-05-01T08:00:00.000Z",
          createdAt: "2026-05-01T08:00:00.000Z",
        },
        {
          ...state.drafts[0]!,
          id: "draft_new",
          title: "较新草稿",
          updatedAt: "2026-05-02T08:00:00.000Z",
          createdAt: "2026-05-02T08:00:00.000Z",
        },
      ],
      governanceActions: [
        {
          ...state.governanceActions[0]!,
          id: "gov_old",
          title: "较旧治理动作",
          updatedAt: "2026-05-01T08:00:00.000Z",
          createdAt: "2026-05-01T08:00:00.000Z",
        },
        {
          ...state.governanceActions[0]!,
          id: "gov_new",
          title: "较新治理动作",
          updatedAt: "2026-05-02T08:00:00.000Z",
          createdAt: "2026-05-02T08:00:00.000Z",
        },
      ],
    };

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    const draftsPanel = screen.getByTestId("learning-observability-drafts");
    expect(draftsPanel.textContent?.indexOf("较新草稿")).toBeLessThan(
      draftsPanel.textContent?.indexOf("较旧草稿") ?? Number.POSITIVE_INFINITY
    );

    const governancePanel = screen.getByTestId(
      "learning-observability-governance"
    );
    expect(governancePanel.textContent?.indexOf("较新治理动作")).toBeLessThan(
      governancePanel.textContent?.indexOf("较旧治理动作") ??
        Number.POSITIVE_INFINITY
    );
  });

  it("restores a persisted observability route seed when no URL seed is present", async () => {
    mocks.learningCenterState = createLearningState();
    window.localStorage.setItem(
      "yurritime-learning-observability-v1",
      JSON.stringify({
        key: "persisted-seed",
        sectionId: "ai-learning-plan-center",
        learningView: "receipts",
        learningDraftId: "draft_1",
        learningReceiptKey: "learning-generate-1",
        learningObservabilitySearch: "draft",
        learningDraftStateFilter: "approved",
        learningGovernanceStatusFilter: "pending",
        learningReceiptActionFilter: "generate-draft",
      })
    );

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("路由焦点")).toBeTruthy();
    });
    expect(screen.getByText("receipt")).toBeTruthy();
    expect(screen.getAllByText("learning-generate-1").length).toBeGreaterThan(0);
    expect(
      (screen.getByPlaceholderText(
        "搜索步骤证据 / 草稿 / 治理 / 审计 / agent / receipt"
      ) as HTMLInputElement).value
    ).toBe("draft");
  });

  it("does not persist a blank default observability seed on first load", async () => {
    mocks.learningCenterState = createLearningState();

    render(
      <AiLearningPlanCenter
        onJumpToApprovals={vi.fn()}
        onJumpToAutomation={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(
        window.localStorage.getItem(LEARNING_OBSERVABILITY_LOCAL_STATE_KEY)
      ).toBeNull();
    });
    expect(screen.queryByText("路由焦点")).toBeNull();
  });
});
