import * as React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardAiGovernanceCard } from "./DashboardAiGovernanceCard";
import type { DashboardAiGovernanceSummary } from "@/lib/dashboardAiGovernance";
import { buildDashboardAiGovernanceActionDismissalSignature } from "@/lib/dashboardAiGovernanceActionDismissals";
import { LEARNING_OBSERVABILITY_LOCAL_STATE_KEY } from "@/lib/learningObservabilityRouteState";

const mocks = vi.hoisted(() => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
  scrollIntoView: vi.fn(),
  scrolledElementIds: [] as string[],
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

beforeEach(() => {
  window.localStorage.clear();
  mocks.toast.success.mockReset();
  mocks.toast.error.mockReset();
  mocks.scrollIntoView.mockReset();
  mocks.scrolledElementIds = [];
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: function scrollIntoView(this: HTMLElement) {
      mocks.scrolledElementIds.push(
        this.getAttribute("data-testid") ?? this.id ?? this.tagName
      );
      mocks.scrollIntoView();
    },
  });
});

const summary: DashboardAiGovernanceSummary = {
  generatedAt: "2026-05-04T08:00:00.000Z",
  score: 42,
  level: "critical",
  levelLabel: "需要立即处理",
  headline: "AI 工作台存在高优先级治理风险。",
  runTotal: 8,
  failedRuns: 2,
  completedRuns: 4,
  pendingApprovals: 3,
  staleApprovals: 1,
  highRiskApprovals: 1,
  mediumRiskApprovals: 1,
  workspaceAssetTotal: 6,
  duplicateAssetGroups: 1,
  staleMemoryCards: 2,
  untaggedMemoryCards: 1,
  planEvidenceDebt: {
    total: 5,
    highRiskTotal: 2,
    staleTotal: 1,
    overdueTotal: 1,
    debtScore: 64,
    debtLevel: "high",
    debtLabel: "高债务",
    aiTriageHref: "/search?q=%E8%AF%81%E6%8D%AE%E7%BC%BA%E5%8F%A3",
    dailyWorklistHref: "/ai?draftText=%E4%BB%8A%E6%97%A5%E6%B8%85%E5%8D%95",
    sprintHref: "/ai?draftText=15%E5%88%86%E9%92%9F%E5%86%B2%E5%88%BA",
    quickWinHref: "/ai?draftText=%E5%BF%AB%E9%80%9F%E8%A1%A5%E8%AF%81%E6%8D%AE",
    confirmationQuestionsHref:
      "/ai?draftText=%E5%BE%85%E7%A1%AE%E8%AE%A4%E6%B8%85%E5%8D%95",
    nextItem: {
      title: "补齐自动化验收证据",
      rankReason: "高风险：缺少验证方式和证据产物",
      fillHref: "/records?templateId=starter_ai_plan_evidence",
      nextActionLabel: "补验证和产物",
      effortLabel: "15分钟冲刺",
      confirmationLabel: "必须确认",
      supportBadges: ["缺验证", "缺产物"],
    },
  },
  planEvidenceDebtScore: 64,
  snapshotTrend: {
    total: 2,
    latest: {
      id: 42,
      title: "AI 治理快照 2026-05-04",
      date: "2026-05-04",
      score: 42,
      level: "critical",
      href: "/records?recordId=42",
      timestamp: 1714809600000,
    },
    previous: {
      id: 41,
      title: "AI 治理快照 2026-05-03",
      date: "2026-05-03",
      score: 39,
      level: "critical",
      href: "/records?recordId=41",
      timestamp: 1714723200000,
    },
    averageScore: 41,
    bestScore: 42,
    worstScore: 39,
    scoreDelta: 3,
    direction: "up",
    snapshots: [
      {
        id: 42,
        title: "AI 治理快照 2026-05-04",
        date: "2026-05-04",
        score: 42,
        level: "critical",
        href: "/records?recordId=42",
        timestamp: 1714809600000,
      },
      {
        id: 41,
        title: "AI 治理快照 2026-05-03",
        date: "2026-05-03",
        score: 39,
        level: "critical",
        href: "/records?recordId=41",
        timestamp: 1714723200000,
      },
    ],
  },
  providerHealth: [
    {
      key: "openai-responses::OpenAI::gpt-4.1-mini",
      label: "OpenAI",
      providerType: "openai-responses",
      model: "gpt-4.1-mini",
      totalCount: 5,
      successCount: 2,
      failedCount: 2,
      previewReadyCount: 1,
      warningCount: 2,
      successRate: 0.4,
      healthLevel: "critical",
      latestError: "供应商超时",
      latestUpdatedAt: "2026-05-04T08:00:00.000Z",
    },
  ],
  providerHealthBaseline: {
    baselineRecord: {
      id: 40,
      title: "AI Provider 健康报告 2026-05-03",
      date: "2026-05-03",
      href: "/records?recordId=40",
    },
    totalReports: 1,
    changedCount: 1,
    regressionCount: 1,
    improvementCount: 0,
    items: [
      {
        key: "openai-responses::OpenAI::gpt-4.1-mini",
        label: "OpenAI",
        model: "gpt-4.1-mini",
        currentLevel: "critical",
        baselineLevel: "watch",
        successRateDelta: -20,
        failedCountDelta: 1,
        warningCountDelta: 1,
        previewReadyCountDelta: 0,
        direction: "down",
      },
    ],
  },
  workspaceAssetRepairPack: {
    duplicateGroups: [
      {
        kind: "promptPresets",
        label: "提示词",
        title: "周复盘提示词",
        count: 2,
      },
    ],
    staleMemoryCards: [
      {
        id: "memory_1",
        title: "睡眠风险",
        summary: "连续两周睡眠波动。",
        updatedAt: "2026-03-01T08:00:00.000Z",
        lastReviewedAt: null,
      },
    ],
    untaggedMemoryCards: [
      {
        id: "memory_1",
        title: "睡眠风险",
        summary: "连续两周睡眠波动。",
      },
    ],
    recommendations: [
      "优先复查 1 张长期未复查记忆卡片。",
      "合并或重命名 1 组重名资产。",
      "给 1 张无标签记忆卡片补充标签。",
    ],
    inventoryReviewHref:
      "/ai?action=inbox-preview&autoRun=1&draftText=AI%20%E5%B7%A5%E4%BD%9C%E5%8C%BA%E8%B5%84%E4%BA%A7",
  },
  learningObservability: {
    draftCount: 1,
    auditEventCount: 3,
    receiptCount: 2,
    failedAgentEnvelopeCount: 1,
    pendingGovernanceActionCount: 1,
    latestDraft: {
      id: "draft_1",
      title: "恢复型学习计划",
      state: "approved",
      summary: "先恢复睡眠，再重建上午深度工作。",
      href: "/ai?section=ai-learning-plan-center&learningView=drafts&learningDraftId=draft_1",
      updatedAt: "2026-05-04T08:00:01.000Z",
    },
    latestAuditEvent: {
      id: "audit_1",
      type: "draft-created",
      summary: "已生成学习计划草稿",
      href: "/ai?section=ai-learning-plan-center&learningView=audit&learningAuditEventId=audit_1",
      createdAt: "2026-05-04T08:00:01.000Z",
    },
    latestReceipt: {
      key: "learning-generate-1",
      action: "generate-draft",
      resourceType: "draft",
      resourceId: "draft_1",
      href: "/ai?section=ai-learning-plan-center&learningView=receipts&learningReceiptKey=learning-generate-1",
      createdAt: "2026-05-04T08:00:01.000Z",
    },
    firstFailedAgentEnvelope: {
      id: "agent_1",
      agentId: "learning-risk-assessor",
      role: "risk-assessor",
      action: "assess-risk",
      errorMessage: "validation failed",
      href: "/ai?section=ai-learning-plan-center&learningView=agents&learningAgentEnvelopeId=agent_1",
      completedAt: "2026-05-04T08:00:01.000Z",
    },
    firstPendingGovernanceAction: {
      id: "gov_1",
      type: "review-risk",
      status: "pending",
      title: "复核晚间补救风险",
      summary: "确认是否需要调整补位策略。",
      requiresApproval: true,
      href: "/ai?section=ai-learning-plan-center&learningView=governance&learningDraftId=draft_1&learningGovernanceActionId=gov_1",
      updatedAt: "2026-05-04T08:00:01.000Z",
    },
  },
  providerRoutingAssignedCount: 6,
  providerRoutingTotalCount: 9,
  providerRoutingChecklist: [
    {
      id: "routing-preview-gap",
      title: "补齐 AI 能力路由",
      body: "先为缺少指定 Provider 的能力域补齐默认路由。",
      href: "/ai?section=ai-provider-config",
    },
  ],
  providerRoutingDiagnostics: [
    {
      scope: "records",
      label: "记录提取/文件问答",
      assignedProfileId: null,
      assignedProfileLabel: null,
      recentRunCount: 0,
      recentFailedCount: 0,
      latestRunAt: null,
      latestStatus: null,
      isUnassigned: true,
      hasHighFailureRatio: false,
      suggestedProfileId: "local",
      suggestedProfileLabel: "Local",
      suggestionReason: "当前未指定首选 Provider",
      runLogHref: "/ai?section=ai-run-log&runLogRouteScope=records",
      failedRunLogHref:
        "/ai?section=ai-run-log&runLogRouteScope=records&runLogStatus=failed",
    },
    {
      scope: "review",
      label: "周/月复盘",
      assignedProfileId: "cloud",
      assignedProfileLabel: "Cloud",
      recentRunCount: 4,
      recentFailedCount: 2,
      latestRunAt: "2026-05-04T08:00:00.000Z",
      latestStatus: "failed",
      isUnassigned: false,
      hasHighFailureRatio: true,
      suggestedProfileId: "local",
      suggestedProfileLabel: "Local",
      suggestionReason: "最近失败率偏高",
      runLogHref: "/ai?section=ai-run-log&runLogRouteScope=review",
      failedRunLogHref:
        "/ai?section=ai-run-log&runLogRouteScope=review&runLogStatus=failed",
    },
  ],
  providerRoutingPatchSuggestions: [
    {
      scope: "records",
      label: "记录提取/文件问答",
      currentProfileId: null,
      currentProfileLabel: null,
      nextProfileId: "local",
      nextProfileLabel: "Local",
      reason: "当前未指定首选 Provider",
      mode: "assign",
      runLogHref: "/ai?section=ai-run-log&runLogRouteScope=records",
      failedRunLogHref:
        "/ai?section=ai-run-log&runLogRouteScope=records&runLogStatus=failed",
    },
    {
      scope: "review",
      label: "周/月复盘",
      currentProfileId: "cloud",
      currentProfileLabel: "Cloud",
      nextProfileId: "local",
      nextProfileLabel: "Local",
      reason: "最近失败率偏高",
      mode: "reassign",
      runLogHref: "/ai?section=ai-run-log&runLogRouteScope=review",
      failedRunLogHref:
        "/ai?section=ai-run-log&runLogRouteScope=review&runLogStatus=failed",
    },
  ],
  actionQueue: [
    {
      id: "action-approvals-high-risk",
      severity: "critical",
      title: "审批 1 个高风险草稿",
      body: "逐条人工确认后再应用，避免覆盖计划、日程或记录。",
      href: "/ai?section=ai-approval-inbox",
      track: "approval",
      mode: "manual-review",
      effort: "standard",
      dismissible: true,
    },
    {
      id: "action-failed-runs",
      severity: "warning",
      title: "复盘 2 次失败运行",
      body: "优先定位 provider、JSON 解析、文件上下文或提示词约束问题。",
      href: "/ai?section=ai-run-log",
      track: "run",
      mode: "manual-review",
      effort: "standard",
      dismissible: true,
    },
    {
      id: "action-routing-patch",
      severity: "warning",
      title: "应用 2 个建议路由补丁",
      body: "其中 1 个属于失败率偏高能力域的重分配。",
      href: "/ai?section=ai-provider-config",
      track: "routing",
      mode: "direct-fix",
      effort: "quick",
      dismissible: true,
    },
    {
      id: "action-plan-evidence-next",
      severity: "warning",
      title: "补齐证据：补齐自动化验收证据",
      body: "补验证和产物 · 15分钟冲刺 · 必须确认",
      href: "/records?templateId=starter_ai_plan_evidence",
      track: "evidence",
      mode: "direct-fix",
      effort: "standard",
      dismissible: true,
    },
    {
      id: "action-workspace-assets",
      severity: "info",
      title: "整理 AI 工作区资产",
      body: "重名 1 组，待复查记忆 1 张，无标签记忆 1 张。",
      href: "/ai?action=inbox-preview&autoRun=1&draftText=AI%20%E5%B7%A5%E4%BD%9C%E5%8C%BA%E8%B5%84%E4%BA%A7",
      track: "asset",
      mode: "guided-ai",
      effort: "standard",
      dismissible: true,
    },
  ],
  issueQueue: [
    {
      id: "provider-openai",
      severity: "critical",
      title: "复盘接口：OpenAI / gpt-4.1-mini",
      body: "成功率 40%，失败 2，警告 2。最近问题：供应商超时",
      href: "/ai?section=ai-run-log",
      source: "provider",
    },
    {
      id: "approval-run_1",
      severity: "critical",
      title: "高风险审批：AI 工作流",
      body: "3 条操作，风险分 80。",
      href: "/ai?runId=run_1&section=ai-approval-inbox",
      source: "approval",
    },
    {
      id: "run-run_2",
      severity: "warning",
      title: "复盘运行：AI 复盘",
      body: "失败 · 供应商超时",
      href: "/ai?runId=run_2&section=ai-run-log",
      source: "run",
    },
  ],
  criticalIssueCount: 4,
  recommendations: [
    {
      id: "high-risk-approvals",
      severity: "critical",
      title: "先处理 1 个高风险审批",
      body: "逐条确认后再应用。",
      href: "/ai?section=ai-approval-inbox",
    },
    {
      id: "failed-runs",
      severity: "warning",
      title: "复盘 2 次失败运行",
      body: "检查 provider 和 JSON 解析。",
      href: "/ai?section=ai-run-log",
    },
  ],
};

describe("DashboardAiGovernanceCard", () => {
  it("renders governance metrics, exports and approval-first AI action", async () => {
    const onSaveRunLogPreset = vi.fn();
    const onApplyProviderRoutingPatch = vi.fn();
    const onDismissGovernanceAction = vi.fn();
    const onCompleteGovernanceAction = vi.fn();
    const onResetGovernanceActionDismissals = vi.fn();
    const onResetGovernanceActionCompletions = vi.fn();
    const onRestoreGovernanceAction = vi.fn();
    const onRestoreGovernanceActionCompletion = vi.fn();
    const onDismissRunLogPresetRecommendation = vi.fn();
    render(
      <DashboardAiGovernanceCard
        summary={summary}
        runLogPresets={[
          {
            id: "preset-openai-failed",
            label: "Provider 失败 · OpenAI",
            sourceLabel: "OpenAI",
            sourceType: "provider-health",
            pinned: true,
            usageCount: 5,
            lastOpenedAt: "2026-05-04T08:05:00.000Z",
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:00.000Z",
          },
        ]}
        onSaveRunLogPreset={onSaveRunLogPreset}
        onApplyProviderRoutingPatch={onApplyProviderRoutingPatch}
        onDismissGovernanceAction={onDismissGovernanceAction}
        onCompleteGovernanceAction={onCompleteGovernanceAction}
        onResetGovernanceActionDismissals={onResetGovernanceActionDismissals}
        onResetGovernanceActionCompletions={
          onResetGovernanceActionCompletions
        }
        onRestoreGovernanceAction={onRestoreGovernanceAction}
        onRestoreGovernanceActionCompletion={
          onRestoreGovernanceActionCompletion
        }
        dismissedGovernanceActionCount={1}
        completedGovernanceActionCount={1}
        dismissedGovernanceActions={[
          {
            action: summary.actionQueue[0],
            dismissal: {
              actionId: "action-approvals-high-risk",
              actionSignature: buildDashboardAiGovernanceActionDismissalSignature(
                summary.actionQueue[0]!
              ),
              dismissedUntil: "2026-05-11T00:00:00.000Z",
              dismissedAt: "2026-05-10T00:00:00.000Z",
            },
          },
        ]}
        completedGovernanceActions={[
          {
            action: summary.actionQueue[1],
            completion: {
              actionId: "action-failed-runs",
              actionSignature: buildDashboardAiGovernanceActionDismissalSignature(
                summary.actionQueue[1]!
              ),
              completedAt: "2026-05-10T00:30:00.000Z",
            },
          },
        ]}
        onDismissRunLogPresetRecommendation={
          onDismissRunLogPresetRecommendation
        }
      />
    );

    const card = screen.getByTestId("dashboard-ai-governance");
    expect(card.textContent).toContain("AI 治理概览");
    expect(card.textContent).toContain("42/100");
    expect(card.textContent).toContain("需要立即处理");
    expect(card.textContent).toContain("失败运行");
    expect(card.textContent).toContain("高风险审批");
    expect(card.textContent).toContain("证据债务");
    expect(card.textContent).toContain("路由覆盖");
    expect(card.textContent).toContain("补齐 AI 能力路由");

    const evidencePack = screen.getByTestId(
      "dashboard-ai-governance-evidence-pack"
    );
    expect(evidencePack.textContent).toContain("证据债务修复包");
    expect(evidencePack.textContent).toContain("下一条缺口：补齐自动化验收证据");
    expect(evidencePack.textContent).toContain("补验证和产物");
    expect(evidencePack.textContent).toContain("15分钟冲刺");
    expect(evidencePack.textContent).toContain("必须确认");
    expect(
      within(evidencePack).getByRole("link", { name: "处理下一条" })
    ).toBeTruthy();
    expect(
      within(evidencePack).getByRole("link", { name: "AI 生成补齐计划" })
    ).toBeTruthy();
    expect(
      within(evidencePack).getByRole("link", { name: "今日工作清单" })
    ).toBeTruthy();
    expect(
      within(evidencePack).getByRole("link", { name: "15 分钟冲刺" })
    ).toBeTruthy();
    expect(
      within(evidencePack).getByRole("link", { name: "快速补证据" })
    ).toBeTruthy();

    const assetPack = screen.getByTestId(
      "dashboard-ai-governance-asset-repair-pack"
    );
    expect(assetPack.textContent).toContain("资产治理修复包");
    expect(assetPack.textContent).toContain("优先复查 1 张长期未复查记忆卡片");
    expect(assetPack.textContent).toContain("提示词 · 周复盘提示词 × 2");
    expect(assetPack.textContent).toContain("睡眠风险 · 连续两周睡眠波动。");
    expect(
      within(assetPack).getByRole("link", { name: "AI 整理资产" })
    ).toBeTruthy();
    expect(
      within(assetPack).getByRole("link", { name: "打开资产体检" })
    ).toBeTruthy();

    const routingDiagnostics = screen.getByTestId(
      "dashboard-ai-governance-routing-diagnostics"
    );
    expect(routingDiagnostics.textContent).toContain("Provider 路由诊断");
    expect(routingDiagnostics.textContent).toContain("记录提取/文件问答");
    expect(routingDiagnostics.textContent).toContain("未指定");
    expect(routingDiagnostics.textContent).toContain("周/月复盘");
    expect(routingDiagnostics.textContent).toContain("失败率偏高");
    expect(routingDiagnostics.textContent).toContain(
      "可考虑切换到 Local"
    );
    const reviewFailedHref = new URL(
      String(
        within(routingDiagnostics)
          .getAllByRole("link", { name: "查看失败日志" })[0]?.getAttribute(
            "href"
          ) ?? ""
      ),
      "https://example.test"
    );
    expect(reviewFailedHref.searchParams.get("runLogRouteScope")).toBe("review");
    expect(reviewFailedHref.searchParams.get("runLogStatus")).toBe("failed");
    const routingPatchPreview = screen.getByTestId(
      "dashboard-ai-governance-routing-patch-preview"
    );
    expect(routingPatchPreview.textContent).toContain("建议路由补丁预览");
    expect(routingPatchPreview.textContent).toContain("记录提取/文件问答：指定Local");
    expect(routingPatchPreview.textContent).toContain("周/月复盘：改为Local");
    fireEvent.click(
      within(routingPatchPreview).getByRole("button", {
        name: "一键应用建议路由",
      })
    );
    expect(onApplyProviderRoutingPatch).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByTestId("dashboard-ai-governance-routing-patch-result")
      ).toBeTruthy();
    });
    expect(mocks.scrolledElementIds).toContain(
      "dashboard-ai-governance-routing-patch-result"
    );

    const actionQueue = screen.getByTestId(
      "dashboard-ai-governance-action-queue"
    );
    expect(actionQueue.textContent).toContain("治理行动队列");
    expect(actionQueue.textContent).toContain("审批 1 个高风险草稿");
    expect(actionQueue.textContent).toContain("复盘 2 次失败运行");
    expect(actionQueue.textContent).toContain("应用 2 个建议路由补丁");
    expect(actionQueue.textContent).toContain("整理 AI 工作区资产");
    expect(actionQueue.textContent).toContain("人工确认");
    expect(actionQueue.textContent).toContain("直接处理");
    expect(actionQueue.textContent).toContain("AI 协助");
    const activeActionSearchHref = new URL(
      String(
        within(actionQueue)
          .getByRole("link", { name: "查看可执行行动记录" })
          .getAttribute("href") ?? ""
      ),
      "https://example.test"
    );
    expect(activeActionSearchHref.pathname).toBe("/search");
    expect(activeActionSearchHref.searchParams.get("q")).toBe(
      "AI 治理 action_count"
    );
    expect(activeActionSearchHref.searchParams.get("section")).toBe("records");
    fireEvent.click(
      within(actionQueue).getByRole("button", {
        name: "稍后 1 天 审批 1 个高风险草稿",
      })
    );
    expect(onDismissGovernanceAction).toHaveBeenCalledWith(
      "action-approvals-high-risk",
      "day"
    );
    fireEvent.click(
      within(actionQueue).getByRole("button", {
        name: "标记已处理 审批 1 个高风险草稿",
      })
    );
    expect(onCompleteGovernanceAction).toHaveBeenCalledWith(
      "action-approvals-high-risk"
    );
    fireEvent.click(
      within(actionQueue).getByRole("button", { name: "恢复全部 (1)" })
    );
    expect(onResetGovernanceActionDismissals).toHaveBeenCalledTimes(1);
    fireEvent.click(
      within(actionQueue).getByRole("button", { name: "恢复已处理 (1)" })
    );
    expect(onResetGovernanceActionCompletions).toHaveBeenCalledTimes(1);
    const actionQueueSummary = screen.getByTestId(
      "dashboard-ai-governance-action-queue-summary"
    );
    expect(actionQueueSummary.textContent).toContain("人工确认");
    expect(actionQueueSummary.textContent).toContain("2");
    expect(actionQueueSummary.textContent).toContain("直接处理");
    expect(actionQueueSummary.textContent).toContain("AI 协助");
    expect(actionQueueSummary.textContent).toContain("5 分钟行动");
    expect(actionQueueSummary.textContent).toContain("1");
    const observability = screen.getByTestId(
      "dashboard-ai-governance-observability"
    );
    expect(observability.textContent).toContain("学习闭环观测");
    expect(observability.textContent).toContain("最近草稿");
    expect(observability.textContent).toContain("最近审计");
    expect(observability.textContent).toContain("失败 Agent");
    expect(observability.textContent).toContain("最近回执");
    expect(observability.textContent).toContain("待治理动作");
    expect(
      within(observability)
        .getByRole("link", { name: /恢复型学习计划/ })
        .getAttribute("href")
    ).toContain("learningDraftId=draft_1");
    expect(
      within(observability)
        .getByRole("link", { name: /draft-created/ })
        .getAttribute("href")
    ).toContain("learningAuditEventId=audit_1");
    expect(
      within(observability)
        .getByRole("link", { name: /learning-risk-assessor/ })
        .getAttribute("href")
    ).toContain("learningAgentEnvelopeId=agent_1");
    expect(
      within(observability)
        .getByRole("link", { name: /generate-draft/ })
        .getAttribute("href")
    ).toContain("learningReceiptKey=learning-generate-1");
    expect(
      within(observability)
        .getByRole("link", { name: /复核晚间补救风险/ })
        .getAttribute("href")
    ).toContain("learningGovernanceActionId=gov_1");
    const dismissedActions = screen.getByTestId(
      "dashboard-ai-governance-dismissed-actions"
    );
    expect(dismissedActions.textContent).toContain("已暂隐行动");
    expect(dismissedActions.textContent).toContain("审批 1 个高风险草稿");
    const dismissedActionSearchHref = new URL(
      String(
        within(dismissedActions)
          .getByRole("link", { name: "搜索记录" })
          .getAttribute("href") ?? ""
      ),
      "https://example.test"
    );
    expect(dismissedActionSearchHref.pathname).toBe("/search");
    expect(dismissedActionSearchHref.searchParams.get("q")).toBe(
      "AI 治理 dismissed_action_count"
    );
    fireEvent.click(
      within(dismissedActions).getByRole("button", {
        name: "恢复 审批 1 个高风险草稿",
      })
    );
    expect(onRestoreGovernanceAction).toHaveBeenCalledWith(
      "action-approvals-high-risk"
    );
    const completedActions = screen.getByTestId(
      "dashboard-ai-governance-completed-actions"
    );
    expect(completedActions.textContent).toContain("已处理行动");
    expect(completedActions.textContent).toContain("复盘 2 次失败运行");
    const completedActionSearchHref = new URL(
      String(
        within(completedActions)
          .getByRole("link", { name: "搜索记录" })
          .getAttribute("href") ?? ""
      ),
      "https://example.test"
    );
    expect(completedActionSearchHref.pathname).toBe("/search");
    expect(completedActionSearchHref.searchParams.get("q")).toBe(
      "AI 治理 completed_action_count"
    );
    fireEvent.click(
      within(completedActions).getByRole("button", {
        name: "恢复待办 复盘 2 次失败运行",
      })
    );
    expect(onRestoreGovernanceActionCompletion).toHaveBeenCalledWith(
      "action-failed-runs"
    );

    const trend = screen.getByTestId("dashboard-ai-governance-snapshot-trend");
    expect(trend.textContent).toContain("治理快照趋势");
    expect(trend.textContent).toContain("最近快照 42/100");
    expect(trend.textContent).toContain("较上次 +3");

    const providerHealth = screen.getByTestId(
      "dashboard-ai-governance-provider-health"
    );
    expect(providerHealth.textContent).toContain("Provider 健康矩阵");
    expect(providerHealth.textContent).toContain("相对最近基线");
    expect(providerHealth.textContent).toContain("变化 1 个");
    expect(providerHealth.textContent).toContain("回退 1 个");
    expect(providerHealth.textContent).toContain("OpenAI");
    expect(providerHealth.textContent).toContain("不稳定");
    expect(providerHealth.textContent).toContain("成功率-20%");
    expect(providerHealth.textContent).toContain("供应商超时");
    expect(providerHealth.textContent).toContain("已存预设");
    const providerCardLink = within(providerHealth).getByRole("link", {
      name: "查看 OpenAI 失败日志",
    });
    const providerCardHref = new URL(
      String(providerCardLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(providerCardHref.pathname).toBe("/ai");
    expect(providerCardHref.searchParams.get("section")).toBe("ai-run-log");
    expect(providerCardHref.searchParams.get("runLogProviderType")).toBe(
      "openai-responses"
    );
    expect(providerCardHref.searchParams.get("runLogStatus")).toBe("failed");
    expect(providerCardHref.searchParams.get("runLogSearch")).toContain(
      "供应商超时"
    );
    expect(providerCardHref.searchParams.get("runLogFeature")).toBeNull();
    const savePresetButton = within(providerHealth).getByRole("button", {
      name: "更新 OpenAI 失败预设",
    });
    fireEvent.click(savePresetButton);
    await waitFor(() => {
      expect(onSaveRunLogPreset).toHaveBeenCalledWith({
        label: "Provider 失败 · OpenAI",
        presetId: "preset-openai-failed",
        sourceLabel: "OpenAI",
        sourceType: "provider-health",
        state: expect.objectContaining({
          searchText: "供应商超时",
          status: "failed",
          providerType: "openai-responses",
        }),
      });
      expect(mocks.scrolledElementIds).toContain(
        "dashboard-ai-governance-run-log-presets"
      );
    });
    const providerReviewLink = within(providerHealth).getByRole("link", {
      name: /AI 复盘 Provider/,
    });
    const providerReviewHref = new URL(
      String(providerReviewLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(providerReviewHref.pathname).toBe("/ai");
    expect(providerReviewHref.searchParams.get("action")).toBe("inbox-preview");
    expect(providerReviewHref.searchParams.get("draftText")).toContain(
      "Provider 健康矩阵"
    );
    expect(providerReviewHref.searchParams.get("draftText")).toContain(
      "基线对比"
    );

    const presetPanel = screen.getByTestId(
      "dashboard-ai-governance-run-log-presets"
    );
    expect(presetPanel.getAttribute("data-focus-target")).toBe("true");
    expect(presetPanel.textContent).toContain("运行日志预设");
    expect(presetPanel.textContent).toContain("已定位到运行日志预设");
    expect(presetPanel.textContent).toContain("固定 · Provider 失败 · OpenAI");
    expect(presetPanel.textContent).toContain("推荐打开的预设");
    const presetHref = new URL(
      String(
        within(presetPanel)
          .getByRole("link", { name: "固定 · Provider 失败 · OpenAI" })
          .getAttribute("href") ?? ""
      ),
      "https://example.test"
    );
    expect(presetHref.searchParams.get("runLogProviderType")).toBe(
      "openai-responses"
    );
    expect(presetHref.searchParams.get("runLogStatus")).toBe("failed");
    expect(
      within(presetPanel).getByRole("link", {
        name: "打开 Provider 失败 · OpenAI",
      })
    ).toBeTruthy();
    fireEvent.click(
      within(presetPanel).getByRole("button", {
        name: "关闭推荐预设 Provider 失败 · OpenAI",
      })
    );
    expect(onDismissRunLogPresetRecommendation).toHaveBeenCalledWith(
      "provider-health:openai-responses:OpenAI:preset-openai-failed"
    );

    const recommendations = screen.getByTestId(
      "dashboard-ai-governance-recommendations"
    );
    expect(recommendations.textContent).toContain("先处理 1 个高风险审批");
    expect(recommendations.textContent).toContain("复盘 2 次失败运行");
    expect(
      within(recommendations).getByRole("link", {
        name: /AI 生成治理清单/,
      })
    ).toBeTruthy();

    const reviewLink = within(recommendations).getByRole("link", {
      name: /AI 生成治理清单/,
    });
    const href = new URL(
      String(reviewLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("治理评分：42/100");
    expect(href.searchParams.get("draftText")).toContain("当前已暂隐行动");
    expect(href.searchParams.get("draftText")).toContain("当前已处理行动");
    expect(href.searchParams.get("draftText")).toContain("复盘 2 次失败运行");

    const issueQueue = screen.getByTestId(
      "dashboard-ai-governance-issue-queue"
    );
    expect(issueQueue.textContent).toContain("治理处置队列");
    expect(issueQueue.textContent).toContain("复盘接口：OpenAI");
    expect(issueQueue.textContent).toContain("高风险审批：AI 工作流");
    expect(issueQueue.textContent).toContain("复盘运行：AI 复盘");
    expect(issueQueue.textContent).toContain("接口");
    expect(issueQueue.textContent).toContain("审批");
    expect(issueQueue.textContent).toContain("运行");
    expect(screen.getByTestId("dashboard-ai-governance-export").textContent).toContain(
      "治理导出与处置"
    );

    expect(screen.getByRole("button", { name: /复制治理摘要/ })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /下载治理 Markdown/ })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /导出治理 CSV/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /导出治理 JSON/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /打开运行洞察/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /打开审批队列/ })).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: /打开资产体检/ }).length
    ).toBeGreaterThan(0);

    const snapshotLink = screen.getByRole("link", {
      name: /保存治理快照/,
    });
    const snapshotHref = new URL(
      String(snapshotLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(snapshotHref.pathname).toBe("/records");
    expect(snapshotHref.searchParams.get("new")).toBe("1");
    expect(snapshotHref.searchParams.get("templateId")).toBe(
      "starter_ai_governance_snapshot"
    );
    expect(snapshotHref.searchParams.get("type")).toBe(
      "ai-governance-snapshot"
    );
    expect(snapshotHref.searchParams.get("value")).toBe("42");
    expect(snapshotHref.searchParams.get("notes")).toContain("检索入口：");
    expect(snapshotHref.searchParams.get("notes")).toContain(
      "/search?q=AI+%E6%B2%BB%E7%90%86+completed_action_count&section=records"
    );

    const actionPlanLink = screen.getByRole("link", {
      name: /保存处置计划/,
    });
    const actionPlanHref = new URL(
      String(actionPlanLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(actionPlanHref.pathname).toBe("/records");
    expect(actionPlanHref.searchParams.get("new")).toBe("1");
    expect(actionPlanHref.searchParams.get("templateId")).toBe(
      "starter_ai_governance_action_plan"
    );
    expect(actionPlanHref.searchParams.get("type")).toBe(
      "ai-governance-action-plan"
    );
    expect(actionPlanHref.searchParams.get("value")).toBe("5");
    expect(actionPlanHref.searchParams.get("notes")).toContain("执行摘要");
    expect(actionPlanHref.searchParams.get("notes")).toContain("治理行动队列");
    expect(actionPlanHref.searchParams.get("notes")).toContain("已暂隐行动");
    expect(actionPlanHref.searchParams.get("notes")).toContain("已处理行动");
    expect(actionPlanHref.searchParams.get("notes")).toContain("检索入口：");
    expect(actionPlanHref.searchParams.get("field.action_items")).toContain(
      "审批 1 个高风险草稿"
    );

    const providerHealthLink = screen.getByRole("link", {
      name: /保存 Provider 健康/,
    });
    const providerHealthHref = new URL(
      String(providerHealthLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(providerHealthHref.pathname).toBe("/records");
    expect(providerHealthHref.searchParams.get("new")).toBe("1");
    expect(providerHealthHref.searchParams.get("templateId")).toBe(
      "starter_ai_provider_health_report"
    );
    expect(providerHealthHref.searchParams.get("type")).toBe(
      "ai-provider-health-report"
    );
    expect(providerHealthHref.searchParams.get("value")).toBe("1");
  });

  it("surfaces run-log preset maintenance risks on the governance card", async () => {
    const onCleanupStaleRunLogPresets = vi.fn();
    const onMergeDuplicateRunLogPresets = vi.fn();
    render(
      <DashboardAiGovernanceCard
        summary={summary}
        runLogPresets={[
          {
            id: "preset-stale",
            label: "旧规划失败",
            sourceLabel: "计划生成",
            sourceType: "route-scope",
            pinned: false,
            usageCount: 1,
            lastOpenedAt: "2026-04-01T00:00:00.000Z",
            searchText: "timeout",
            feature: "planning",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "planning",
            scope: "has-error",
            createdAt: "2026-04-01T00:00:00.000Z",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
          {
            id: "preset-provider",
            label: "Provider 失败 · OpenAI",
            sourceLabel: "OpenAI",
            sourceType: "provider-health",
            pinned: true,
            usageCount: 5,
            lastOpenedAt: "2026-05-04T08:05:00.000Z",
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:00.000Z",
          },
          {
            id: "preset-provider-copy",
            label: "OpenAI 失败副本",
            sourceLabel: null,
            sourceType: "manual",
            pinned: false,
            usageCount: 0,
            lastOpenedAt: null,
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-02T00:00:00.000Z",
            updatedAt: "2026-05-02T00:00:00.000Z",
          },
        ]}
        onCleanupStaleRunLogPresets={onCleanupStaleRunLogPresets}
        onMergeDuplicateRunLogPresets={onMergeDuplicateRunLogPresets}
      />
    );

    const maintenance = screen.getByTestId(
      "dashboard-ai-governance-run-log-preset-maintenance"
    );
    expect(maintenance.textContent).toContain("预设维护提醒");
    expect(maintenance.textContent).toContain("2 项");
    expect(maintenance.textContent).toContain("旧规划失败");
    expect(maintenance.textContent).toContain(
      "Provider 失败 · OpenAI / OpenAI 失败副本"
    );
    expect(maintenance.textContent).toContain("执行预览");
    expect(maintenance.textContent).toContain("清理后将移除：旧规划失败");
    expect(maintenance.textContent).toContain("合并后将保留：Provider 失败 · OpenAI");
    const manageLink = within(maintenance).getByRole("link", {
      name: "打开日志预设管理",
    });
    const manageHref = new URL(
      String(manageLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(manageHref.pathname).toBe("/ai");
    expect(manageHref.searchParams.get("section")).toBe("ai-run-log");
    fireEvent.click(
      within(maintenance).getByRole("button", { name: "清理长期未用预设" })
    );
    fireEvent.click(
      within(maintenance).getByRole("button", { name: "合并重复筛选" })
    );
    expect(onCleanupStaleRunLogPresets).toHaveBeenCalledTimes(1);
    expect(onMergeDuplicateRunLogPresets).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.getByTestId(
          "dashboard-ai-governance-run-log-preset-maintenance-result"
        )
      ).toBeTruthy();
    });
    const result = screen.getByTestId(
      "dashboard-ai-governance-run-log-preset-maintenance-result"
    );
    expect(result.textContent).toContain("维护结果");
    expect(result.textContent).toContain("已合并 1 个重复预设副本");
    expect(result.textContent).toContain("Provider 失败 · OpenAI");
    expect(mocks.scrollIntoView).toHaveBeenCalled();
    expect(mocks.scrolledElementIds).toContain(
      "dashboard-ai-governance-run-log-preset-maintenance-result"
    );
    expect(
      within(result).getByRole("link", { name: "打开保留预设" })
    ).toBeTruthy();
  });

  it("copies a learning observability deep link from the dashboard card", async () => {
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { origin: "https://example.test" },
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<DashboardAiGovernanceCard summary={summary} />);

    const observability = screen.getByTestId(
      "dashboard-ai-governance-observability"
    );
    const auditCard =
      within(observability).getByRole("link", { name: /draft-created/ })
        .parentElement;
    expect(auditCard).toBeTruthy();
    fireEvent.click(
      within(auditCard as HTMLElement).getByRole("button", { name: "复制深链" })
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(String(writeText.mock.calls[0]?.[0] ?? "")).toContain(
      "learningAuditEventId=audit_1"
    );
    expect(mocks.toast.success).toHaveBeenCalled();
  });

  it("restores a persisted learning observability route and allows clearing it", async () => {
    window.localStorage.setItem(
      LEARNING_OBSERVABILITY_LOCAL_STATE_KEY,
      JSON.stringify({
        key: "persisted-observability",
        learningView: "agents",
        learningAgentEnvelopeId: "agent_1",
        learningObservabilitySearch: "planner",
        learningGovernanceStatusFilter: "pending",
      })
    );

    render(<DashboardAiGovernanceCard summary={summary} />);

    const resume = await screen.findByTestId(
      "dashboard-ai-governance-observability-resume"
    );
    expect(resume.textContent).toContain("继续上次诊断");
    expect(resume.textContent).toContain("Envelope agent_1 · agents");
    expect(resume.textContent).toContain("搜索 planner");
    expect(resume.textContent).toContain("治理 pending");
    const href = new URL(
      String(
        within(resume).getByRole("link", { name: "继续查看" }).getAttribute(
          "href"
        ) ?? ""
      ),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("section")).toBe("ai-learning-plan-center");
    expect(href.searchParams.get("learningView")).toBe("agents");
    expect(href.searchParams.get("learningAgentEnvelopeId")).toBe("agent_1");
    expect(href.searchParams.get("learningObservabilitySearch")).toBe("planner");

    fireEvent.click(
      within(resume).getByRole("button", { name: "清除已保存诊断" })
    );

    await waitFor(() => {
      expect(
        window.localStorage.getItem(LEARNING_OBSERVABILITY_LOCAL_STATE_KEY)
      ).toBeNull();
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已清除保存的学习闭环诊断"
    );
    expect(
      screen.queryByTestId("dashboard-ai-governance-observability-resume")
    ).toBeNull();
  });
});
