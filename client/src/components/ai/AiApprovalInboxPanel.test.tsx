import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AiRunRecord, LearningCenterState } from "@shared/ai";
import { AiApprovalInboxPanel } from "./AiApprovalInboxPanel";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-responses",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  configFingerprint: "test",
};

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "planning",
    status: "preview_ready",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:01:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "规划今天",
    summary: "生成待确认草稿。",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [
      {
        kind: "addCustomRecord",
        data: {
          date: "2026-05-01",
          recordType: "project",
          title: "执行证据",
          value: null,
          unit: "",
          tags: ["project"],
          notes: "先审批再写入。",
        },
      },
    ],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider,
    ...overrides,
  };
}

function createLearningState(
  overrides?: Partial<LearningCenterState>
): LearningCenterState {
  return {
    version: 1,
    activePlanId: null,
    latestDraftId: "draft_1",
    drafts: [
      {
        id: "draft_1",
        title: "下一周学习计划",
        objective: "稳定下一周学习节奏",
        summary: "先审批再执行。",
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
            title: "上午训练",
            objective: "把高强度任务前移",
            mode: "practice",
            plannedDate: "2026-05-01",
            plannedMinutes: 90,
            successSignal: "完成两题",
            dependencies: [],
            evidenceRecordTypes: ["problem"],
            notes: "",
          },
        ],
        state: "validated",
        revision: 1,
        idempotencyKey: "draft-key",
        source: "ai",
        sourceDraftId: null,
        review: {
          summary: "最近一周夜间效率波动。",
          wins: [],
          gaps: [],
          signals: [],
        },
        riskIds: ["risk_1"],
        memoryAssetIds: ["memory_1"],
        automationRecommendationIds: ["rec_1"],
        governanceActionIds: ["gov_1", "gov_2"],
        agentEnvelopeIds: [],
        approvedAt: null,
        executedAt: null,
        rejectedAt: null,
        undoneAt: null,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
      },
    ],
    plans: [],
    risks: [
      {
        id: "risk_1",
        draftId: "draft_1",
        planId: null,
        title: "晚间补救回流",
        severity: "high",
        summary: "高强度任务可能重新堆到晚上。",
        triggerSignal: "连续两天上午未完成",
        mitigation: "预留午后补位时段。",
        ownerRole: "risk-assessor",
        relatedStepIds: ["step_1"],
        status: "open",
        governanceActionId: "gov_2",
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
        detail: "后续计划继续优先上午安排训练。",
        tags: ["focus"],
        evidence: [],
        confidence: 80,
        suggestedAction: "",
        sourceDraftId: "draft_1",
        sourcePlanId: null,
        sourceAgentId: "learning-memory-curator",
        relatedStepIds: ["step_1"],
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        lastAppliedAt: null,
      },
    ],
    automationRecommendations: [
      {
        id: "rec_1",
        draftId: "draft_1",
        planId: "plan_1",
        kind: "plan-review",
        status: "draft",
        title: "每周闭环规划",
        reason: "为下一轮学习计划建立固定节奏。",
        sourceAgentId: "learning-planner",
        governanceActionId: "gov_3",
        ruleDraft: {
          label: "每周闭环规划",
          feature: "planning",
          aiOperationMode: "learning-plan",
          scheduleType: "weekly",
          time: "20:45",
          weekday: 0,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "生成下周计划",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
        },
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        appliedRuleId: null,
        appliedAt: null,
        undoneAt: null,
      },
    ],
    governanceActions: [
      {
        id: "gov_1",
        type: "approve-draft",
        status: "pending",
        resourceType: "draft",
        resourceId: "draft_1",
        draftId: "draft_1",
        planId: null,
        title: "审批学习计划草稿",
        summary: "草稿已通过结构化校验。",
        requiresApproval: true,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        approvedAt: null,
        executedAt: null,
        undoneAt: null,
      },
      {
        id: "gov_2",
        type: "review-risk",
        status: "pending",
        resourceType: "risk",
        resourceId: "risk_1",
        draftId: "draft_1",
        planId: null,
        title: "高风险复核",
        summary: "请先确认缓解措施是否充分。",
        requiresApproval: false,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        approvedAt: null,
        executedAt: null,
        undoneAt: null,
      },
      {
        id: "gov_3",
        type: "review-automation",
        status: "pending",
        resourceType: "automation",
        resourceId: "rec_1",
        draftId: "draft_1",
        planId: "plan_1",
        title: "审查自动化建议",
        summary: "确认推荐后再写入 automation rules。",
        requiresApproval: false,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        approvedAt: null,
        executedAt: null,
        undoneAt: null,
      },
    ],
    agentEnvelopes: [],
    auditLog: [],
    receipts: [],
    ...overrides,
  };
}

function renderPanel(
  runs: AiRunRecord[],
  learningState: LearningCenterState | null = null
) {
  return render(
    <AiApprovalInboxPanel
      runs={runs}
      activeRunId={null}
      learningState={learningState}
      isBatchConfirming={false}
      isBatchSavingRecords={false}
      isBatchSavingRecipes={false}
      isApprovingLearningDraft={false}
      isActivatingLearningDraft={false}
      isResolvingLearningGovernanceAction={false}
      isApplyingLearningAutomationRecommendation={false}
      isUndoingLearningAutomationRecommendation={false}
      onOpenRun={vi.fn()}
      onOpenLearningCenter={vi.fn()}
      onConfirmRuns={vi.fn()}
      onSaveRunsAsRecords={vi.fn()}
      onSaveRunsAsRecipes={vi.fn()}
      onApproveLearningDraft={vi.fn()}
      onActivateLearningDraft={vi.fn()}
      onResolveLearningGovernanceAction={vi.fn()}
      onApplyLearningAutomationRecommendation={vi.fn()}
      onUndoLearningAutomationRecommendation={vi.fn()}
    />
  );
}

describe("AiApprovalInboxPanel", () => {
  it("exports pending approvals and keeps completed runs out of the AI checklist", () => {
    renderPanel([
      createRun({
        id: "run_latest_preview",
        feature: "planning",
        updatedAt: "2026-05-01T11:00:00.000Z",
        summary: "最新规划草稿",
      }),
      createRun({
        id: "run_workflow_preview",
        feature: "workflow",
        updatedAt: "2026-05-01T10:00:00.000Z",
        summary: "工作流草稿",
      }),
      createRun({
        id: "run_completed",
        status: "completed",
        updatedAt: "2026-05-01T12:00:00.000Z",
        summary: "已完成记录",
      }),
    ]);

    const exportPanel = screen.getByTestId("ai-approval-queue-export");
    expect(exportPanel.textContent).toContain("审批队列导出与复盘");
    expect(exportPanel.textContent).toContain("当前队列");
    expect(
      within(exportPanel).getByRole("button", { name: /复制审批队列/ })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: /下载 Markdown/ })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: /导出 CSV/ })
    ).toBeTruthy();

    const checklistLink = within(exportPanel).getByRole("link", {
      name: /AI 生成审批清单/,
    });
    const href = new URL(
      String(checklistLink.getAttribute("href") ?? ""),
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("run_latest_preview");
    expect(href.searchParams.get("draftText")).toContain(
      "run_workflow_preview"
    );
    expect(href.searchParams.get("draftText")).not.toContain("run_completed");
    expect(screen.getByRole("button", { name: "确认所选 (0)" })).toBeTruthy();
  });

  it("builds a selected approval review link for only checked drafts", () => {
    renderPanel([
      createRun({
        id: "run_selected_preview",
        feature: "planning",
        updatedAt: "2026-05-01T11:00:00.000Z",
        summary: "所选规划草稿",
      }),
      createRun({
        id: "run_other_preview",
        feature: "workflow",
        updatedAt: "2026-05-01T10:00:00.000Z",
        summary: "另一个草稿",
      }),
    ]);

    expect(screen.queryByRole("link", { name: /AI 复盘所选/ })).toBeNull();

    fireEvent.click(screen.getAllByRole("checkbox")[0]);

    const selectedLink = screen.getByRole("link", { name: /AI 复盘所选/ });
    const href = new URL(
      String(selectedLink.getAttribute("href") ?? ""),
      "https://example.test"
    );

    expect(screen.getByText("已选 1 份草稿")).toBeTruthy();
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain(
      "run_selected_preview"
    );
    expect(href.searchParams.get("draftText")).not.toContain(
      "run_other_preview"
    );
  });

  it("shows risk triage for complex approval drafts", () => {
    renderPanel([
      createRun({
        id: "run_high_risk_preview",
        feature: "workflow",
        updatedAt: "2026-05-04T09:00:00.000Z",
        warnings: ["会批量新增记录", "请确认日期范围"],
        followUpQuestions: ["是否覆盖已有计划？"],
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-05-04",
              recordType: "project",
              title: "批量恢复计划",
              value: null,
              unit: "",
              tags: ["project"],
              notes: "恢复计划。",
            },
          },
          {
            kind: "addScheduleBlock",
            data: {
              title: "复盘",
              category: "project",
              dayOfWeek: 1,
              startHour: 9,
              startMinute: 0,
              endHour: 10,
              endMinute: 0,
            },
          },
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-05-04",
              targetProblems: 3,
            },
          },
        ],
      }),
    ]);

    expect(screen.getByText(/高风险/)).toBeTruthy();
    expect(screen.getByText(/风险原因/).textContent).toContain("AI 警告");
    expect(screen.getByText(/风险原因/).textContent).toContain("敏感词");
    expect(screen.getByText(/风险分布：高 1/)).toBeTruthy();
  });

  it("renders pending learning governance actions with direct buttons", () => {
    const onApproveLearningDraft = vi.fn();
    const onResolveLearningGovernanceAction = vi.fn();
    const onApplyLearningAutomationRecommendation = vi.fn();

    render(
      <AiApprovalInboxPanel
        runs={[]}
        activeRunId={null}
        learningState={createLearningState()}
        isBatchConfirming={false}
        isBatchSavingRecords={false}
        isBatchSavingRecipes={false}
        isApprovingLearningDraft={false}
        isActivatingLearningDraft={false}
        isResolvingLearningGovernanceAction={false}
        isApplyingLearningAutomationRecommendation={false}
        isUndoingLearningAutomationRecommendation={false}
        onOpenRun={vi.fn()}
        onOpenLearningCenter={vi.fn()}
        onConfirmRuns={vi.fn()}
        onSaveRunsAsRecords={vi.fn()}
        onSaveRunsAsRecipes={vi.fn()}
        onApproveLearningDraft={onApproveLearningDraft}
        onActivateLearningDraft={vi.fn()}
        onResolveLearningGovernanceAction={onResolveLearningGovernanceAction}
        onApplyLearningAutomationRecommendation={
          onApplyLearningAutomationRecommendation
        }
        onUndoLearningAutomationRecommendation={vi.fn()}
      />
    );

    expect(screen.getByText(/学习治理动作 3 项/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /审批草稿/ }));
    expect(onApproveLearningDraft).toHaveBeenCalledWith("draft_1");

    fireEvent.click(screen.getAllByRole("button", { name: /标记已审查/ })[0]);
    expect(onResolveLearningGovernanceAction).toHaveBeenCalledWith(
      "gov_2",
      "approved"
    );

    fireEvent.click(screen.getByRole("button", { name: /应用自动化/ }));
    expect(onApplyLearningAutomationRecommendation).toHaveBeenCalledWith(
      "rec_1"
    );
  });
});
