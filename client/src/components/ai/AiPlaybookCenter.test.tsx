import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildAiPlaybookActions,
  listRecommendedAiPlaybookActions,
} from "@/lib/aiActionRegistry";
import { AiPlaybookCenter } from "./AiPlaybookCenter";

const latestFile = {
  id: 12,
  filename: "latest-brief.pdf",
  createdAt: "2026-04-21T09:30:00.000Z",
};

const firstPendingRun = {
  id: "run_preview_1",
  status: "preview_ready",
  createdAt: "2026-04-21T08:00:00.000Z",
};

const defaultActionCount = buildAiPlaybookActions({
  latestFile,
}).length;

function renderCenter(
  overrides: {
    favoriteActionIds?: string[];
    onOpenAction?: (href: string) => void;
    recommendedActions?: ReturnType<typeof listRecommendedAiPlaybookActions>;
    customRecommendationRules?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["customRecommendationRules"];
    routines?: React.ComponentProps<typeof AiPlaybookCenter>["routines"];
    onUpsertRoutine?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onUpsertRoutine"];
    onToggleRoutine?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onToggleRoutine"];
    onDeleteRoutine?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onDeleteRoutine"];
    onReplaceRoutines?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onReplaceRoutines"];
    onMergeRoutines?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onMergeRoutines"];
    routineProgressSummaries?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["routineProgressSummaries"];
    routineDiagnostics?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["routineDiagnostics"];
    routineMomentum?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["routineMomentum"];
    onCompleteRoutineStep?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onCompleteRoutineStep"];
    onResetRoutineProgress?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onResetRoutineProgress"];
    onMoveRoutine?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onMoveRoutine"];
    onDuplicateRoutine?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onDuplicateRoutine"];
    onToggleRoutineArchived?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onToggleRoutineArchived"];
    onUpsertCustomRecommendationRule?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onUpsertCustomRecommendationRule"];
    onToggleCustomRecommendationRule?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onToggleCustomRecommendationRule"];
    onDeleteCustomRecommendationRule?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onDeleteCustomRecommendationRule"];
    onReplaceCustomRecommendationRules?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onReplaceCustomRecommendationRules"];
    onMergeCustomRecommendationRules?: React.ComponentProps<
      typeof AiPlaybookCenter
    >["onMergeCustomRecommendationRules"];
  } = {}
) {
  return render(
    <AiPlaybookCenter
      actions={buildAiPlaybookActions({
        latestFile,
      })}
      favoriteActionIds={overrides.favoriteActionIds}
      recommendedActions={overrides.recommendedActions}
      routines={overrides.routines}
      routineProgressSummaries={overrides.routineProgressSummaries}
      routineDiagnostics={overrides.routineDiagnostics}
      routineMomentum={overrides.routineMomentum}
      customRecommendationRules={overrides.customRecommendationRules}
      onOpenAction={overrides.onOpenAction ?? vi.fn()}
      onToggleFavorite={vi.fn()}
      onUpsertRoutine={overrides.onUpsertRoutine}
      onToggleRoutine={overrides.onToggleRoutine}
      onDeleteRoutine={overrides.onDeleteRoutine}
      onReplaceRoutines={overrides.onReplaceRoutines}
      onMergeRoutines={overrides.onMergeRoutines}
      onCompleteRoutineStep={overrides.onCompleteRoutineStep}
      onResetRoutineProgress={overrides.onResetRoutineProgress}
      onMoveRoutine={overrides.onMoveRoutine}
      onDuplicateRoutine={overrides.onDuplicateRoutine}
      onToggleRoutineArchived={overrides.onToggleRoutineArchived}
      onUpsertCustomRecommendationRule={
        overrides.onUpsertCustomRecommendationRule
      }
      onToggleCustomRecommendationRule={
        overrides.onToggleCustomRecommendationRule
      }
      onDeleteCustomRecommendationRule={
        overrides.onDeleteCustomRecommendationRule
      }
      onReplaceCustomRecommendationRules={
        overrides.onReplaceCustomRecommendationRules
      }
      onMergeCustomRecommendationRules={
        overrides.onMergeCustomRecommendationRules
      }
    />
  );
}

function renderCenterWithRecommendations(
  overrides: {
    onOpenAction?: (href: string) => void;
  } = {}
) {
  const actions = buildAiPlaybookActions({
    latestFile,
    firstPendingRun,
  });

  return render(
    <AiPlaybookCenter
      actions={actions}
      favoriteActionIds={[]}
      recommendedActions={listRecommendedAiPlaybookActions(actions, {
        latestFile,
        firstPendingRun,
        now: "2026-04-21T09:00:00.000Z",
      })}
      recommendationDiagnostics={[
        {
          actionId: "quick-ai-approvals",
          label: "打开待审批",
          href: "/ai?section=ai-approval-inbox",
          reason: "有待审批 AI 草稿。",
          details: [],
          status: "visible",
          statusLabel: "展示中",
          baseScore: 110,
          scoreBreakdown: [{ label: "待审批草稿", score: 110 }],
          feedbackPenalty: 0,
          finalScore: 110,
        },
      ]}
      onOpenAction={overrides.onOpenAction ?? vi.fn()}
      onToggleFavorite={vi.fn()}
    />
  );
}

describe("AiPlaybookCenter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("filters actions with localized keyword aliases", () => {
    renderCenter();

    fireEvent.change(screen.getByLabelText("搜索 AI 动作"), {
      target: { value: "周报" },
    });

    expect(
      screen.getAllByTestId("ai-playbook-action-quick-ai-review")
    ).toHaveLength(1);
    expect(
      screen.queryByTestId("ai-playbook-action-quick-ai-memory")
    ).toBeNull();
    expect(
      screen.getByText(`1 / ${defaultActionCount} 个动作`)
    ).toBeTruthy();
  });

  it("exports the filtered AI action catalog and routes AI optimization through preview", () => {
    const onOpenAction = vi.fn();
    renderCenter({ onOpenAction });

    fireEvent.change(screen.getByLabelText("搜索 AI 动作"), {
      target: { value: "周报" },
    });

    const exportPanel = screen.getByTestId("ai-playbook-action-catalog-export");
    expect(exportPanel.textContent).toContain("AI 行动目录导出");
    expect(exportPanel.textContent).toContain("搜索：周报");
    expect(exportPanel.textContent).toContain("1 个动作");
    expect(
      within(exportPanel).getByRole("button", { name: "复制目录" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "下载 Markdown" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "导出 CSV" })
    ).toBeTruthy();

    fireEvent.click(
      within(exportPanel).getByRole("button", { name: "AI 优化目录" })
    );

    const href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("生成 AI 复盘");
    expect(href.searchParams.get("draftText")).toContain("搜索：周报");
  });

  it("filters actions by group while preserving current action route behavior", () => {
    const onOpenAction = vi.fn();
    renderCenter({ onOpenAction });

    fireEvent.click(screen.getByRole("button", { name: "记忆与文件" }));

    expect(
      screen.queryByTestId("ai-playbook-action-quick-ai-review")
    ).toBeNull();
    expect(screen.getByTestId("ai-playbook-action-quick-ai-file")).toBeTruthy();
    expect(
      screen.getByText(`5 / ${defaultActionCount} 个动作`)
    ).toBeTruthy();

    fireEvent.click(
      within(screen.getByTestId("ai-playbook-action-quick-ai-file")).getByRole(
        "button",
        { name: /运行 打开文件智能/ }
      )
    );

    const href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("fileId")).toBe("12");
    expect(href.searchParams.get("action")).toBe("file-analysis");
    expect(href.searchParams.get("autoRun")).toBe("1");
  });

  it("labels plan evidence as a prefilled record template instead of an AI autorun", () => {
    const onOpenAction = vi.fn();
    renderCenter({ onOpenAction });

    const card = screen.getByTestId(
      "ai-playbook-action-quick-ai-plan-evidence"
    );

    expect(card.textContent).toContain("记录模板");
    expect(card.textContent).toContain("不会自动调用 AI");
    expect(card.textContent).not.toContain("自动运行");

    fireEvent.click(
      within(card).getByRole("button", {
        name: /打开 补记计划证据/,
      })
    );

    const href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.evidence_status")).toBe("partial");
  });

  it("renders context-aware recommendations with deterministic reasons", () => {
    renderCenterWithRecommendations();

    const recommendations = screen.getByTestId("ai-playbook-recommendations");

    expect(recommendations.textContent).toContain("推荐动作");
    expect(recommendations.textContent).toContain("打开待审批");
    expect(recommendations.textContent).toContain("打开文件智能");
    expect(recommendations.textContent).toContain("推荐理由：");
    expect(recommendations.textContent).toContain("为什么推荐");
    expect(recommendations.textContent).toContain("run_preview_1");
    expect(recommendations.textContent).toContain("latest-brief.pdf");
    expect(recommendations.textContent).toContain("推荐调试");
    expect(recommendations.textContent).toContain("基础分：110");
    expect(
      screen.getByTestId("ai-playbook-recommendation-quick-ai-approvals")
    ).toBeTruthy();
    expect(
      screen.getByTestId(
        "ai-playbook-recommendation-details-quick-ai-approvals"
      )
    ).toBeTruthy();
    expect(screen.getByTestId("ai-playbook-action-quick-ai-file")).toBeTruthy();
  });

  it("exports filtered recommendation diagnostics and routes AI analysis through preview", () => {
    const onOpenAction = vi.fn();
    renderCenterWithRecommendations({ onOpenAction });

    const analysisPanel = screen.getByTestId(
      "ai-playbook-recommendation-analysis"
    );
    expect(analysisPanel.textContent).toContain("推荐分析");
    const exportPanel = within(analysisPanel).getByTestId(
      "ai-playbook-recommendation-diagnostics-export"
    );
    expect(exportPanel.textContent).toContain("推荐诊断");
    expect(exportPanel.textContent).toContain("推荐调试 / 全部分组");
    expect(exportPanel.textContent).toContain("1 条诊断");
    expect(
      within(exportPanel).getByRole("button", { name: "复制诊断" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", {
        name: "下载诊断 Markdown",
      })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "导出诊断 CSV" })
    ).toBeTruthy();

    fireEvent.click(
      within(exportPanel).getByRole("button", { name: "AI 分析推荐" })
    );

    const href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("AI 推荐诊断");
    expect(href.searchParams.get("draftText")).toContain("打开待审批");
    expect(href.searchParams.get("draftText")).toContain("展示中 1");
  });

  it("filters recommendations with the same search state as regular actions", () => {
    renderCenterWithRecommendations();

    fireEvent.change(screen.getByLabelText("搜索 AI 动作"), {
      target: { value: "审批" },
    });

    const recommendations = screen.getByTestId("ai-playbook-recommendations");
    expect(recommendations.textContent).toContain("打开待审批");
    expect(recommendations.textContent).not.toContain("打开文件智能");
    expect(recommendations.textContent).toContain("1 个推荐");
  });

  it("opens recommendation cards through the existing action href", () => {
    const onOpenAction = vi.fn();
    renderCenterWithRecommendations({ onOpenAction });

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-recommendation-quick-ai-file")
      ).getByRole("button", {
        name: /运行 打开文件智能/,
      })
    );

    const href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("fileId")).toBe("12");
    expect(href.searchParams.get("action")).toBe("file-analysis");
    expect(href.searchParams.get("autoRun")).toBe("1");
  });

  it("can snooze and restore recommendation cards without changing action launch behavior", () => {
    const actions = buildAiPlaybookActions({
      latestFile,
      firstPendingRun,
    });
    const onSnoozeRecommendation = vi.fn();
    const onResetRecommendationSnoozes = vi.fn();
    const onFeedbackRecommendation = vi.fn();
    const onResetRecommendationFeedbacks = vi.fn();

    render(
      <AiPlaybookCenter
        actions={actions}
        favoriteActionIds={[]}
        recommendedActions={listRecommendedAiPlaybookActions(actions, {
          latestFile,
          firstPendingRun,
          now: "2026-04-21T09:00:00.000Z",
        }).filter(item => item.action.id !== "quick-ai-approvals")}
        hiddenRecommendationCount={1}
        recommendationFeedbackCount={1}
        onOpenAction={vi.fn()}
        onToggleFavorite={vi.fn()}
        onSnoozeRecommendation={onSnoozeRecommendation}
        onResetRecommendationSnoozes={onResetRecommendationSnoozes}
        onFeedbackRecommendation={onFeedbackRecommendation}
        onResetRecommendationFeedbacks={onResetRecommendationFeedbacks}
      />
    );

    const recommendations = screen.getByTestId("ai-playbook-recommendations");
    expect(recommendations.textContent).toContain("已隐藏 1 个");
    expect(recommendations.textContent).toContain("已反馈 1 个");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-recommendation-quick-ai-file")
      ).getByRole("button", {
        name: /隐藏 7 天 打开文件智能/,
      })
    );
    expect(onSnoozeRecommendation).toHaveBeenCalledWith(
      "quick-ai-file",
      "week"
    );

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-recommendation-quick-ai-file")
      ).getByRole("button", {
        name: /太频繁 打开文件智能/,
      })
    );
    expect(onFeedbackRecommendation).toHaveBeenCalledWith(
      "quick-ai-file",
      "too_often"
    );

    fireEvent.click(screen.getByRole("button", { name: "恢复推荐" }));
    expect(onResetRecommendationSnoozes).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "重置反馈" }));
    expect(onResetRecommendationFeedbacks).toHaveBeenCalled();
  });

  it("filters the favorites section with the same query", () => {
    renderCenter({
      favoriteActionIds: ["quick-ai-memory", "quick-ai-review"],
    });

    fireEvent.change(screen.getByLabelText("搜索 AI 动作"), {
      target: { value: "问答" },
    });

    const favorites = screen.getByTestId("ai-playbook-favorites");
    expect(favorites.textContent).toContain("AI 趋势问答");
    expect(favorites.textContent).not.toContain("生成 AI 复盘");
  });

  it("manages custom recommendation rules without launching actions", () => {
    const onOpenAction = vi.fn();
    const onUpsertCustomRecommendationRule = vi.fn();
    const onToggleCustomRecommendationRule = vi.fn();
    const onDeleteCustomRecommendationRule = vi.fn();

    renderCenter({
      onOpenAction,
      customRecommendationRules: [
        {
          id: "rule-memory",
          actionId: "quick-ai-memory",
          label: "每天先问趋势",
          score: 42,
          enabled: true,
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
      ],
      onUpsertCustomRecommendationRule,
      onToggleCustomRecommendationRule,
      onDeleteCustomRecommendationRule,
    });

    const rules = screen.getByTestId("ai-playbook-custom-recommendation-rules");
    expect(rules.textContent).toContain("自定义推荐规则");
    expect(rules.textContent).toContain("只增加推荐信号");
    expect(rules.textContent).toContain("每天先问趋势");
    expect(rules.textContent).toContain("AI 趋势问答 · +42");

    fireEvent.change(within(rules).getByLabelText("自定义推荐动作"), {
      target: { value: "quick-project-plan" },
    });
    fireEvent.change(within(rules).getByLabelText("自定义推荐规则名称"), {
      target: { value: "项目先行" },
    });
    fireEvent.change(within(rules).getByLabelText("自定义推荐规则分数"), {
      target: { value: "64" },
    });
    fireEvent.click(within(rules).getByRole("button", { name: "添加规则" }));

    expect(onUpsertCustomRecommendationRule).toHaveBeenCalledWith({
      actionId: "quick-project-plan",
      label: "项目先行",
      score: "64",
      enabled: true,
    });
    expect(onOpenAction).not.toHaveBeenCalled();

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-custom-rule-rule-memory")
      ).getByRole("button", { name: "停用" })
    );
    expect(onToggleCustomRecommendationRule).toHaveBeenCalledWith(
      "rule-memory"
    );

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-custom-rule-rule-memory")
      ).getByRole("button", { name: "删除" })
    );
    expect(onDeleteCustomRecommendationRule).toHaveBeenCalledWith(
      "rule-memory"
    );
  });

  it("manages AI routines and opens only clicked routine actions", () => {
    const onOpenAction = vi.fn();
    const onUpsertRoutine = vi.fn();
    const onToggleRoutine = vi.fn();
    const onDeleteRoutine = vi.fn();
    const onReplaceRoutines = vi.fn();
    const onMergeRoutines = vi.fn();
    const onCompleteRoutineStep = vi.fn();
    const onResetRoutineProgress = vi.fn();
    const onMoveRoutine = vi.fn();
    const onDuplicateRoutine = vi.fn();
    const onToggleRoutineArchived = vi.fn();
    const routineActions = buildAiPlaybookActions({ latestFile });
    const memoryAction = routineActions.find(
      action => action.id === "quick-ai-memory"
    );
    const projectAction = routineActions.find(
      action => action.id === "quick-project-plan"
    );
    if (!memoryAction || !projectAction) {
      throw new Error("Missing routine test actions");
    }
    const importedRoutine = {
      id: "routine-imported",
      label: "导入例程",
      description: "导入测试",
      actionIds: ["quick-ai-memory"],
      enabled: true,
      createdAt: "2026-04-30T10:00:00.000Z",
      updatedAt: "2026-04-30T10:00:00.000Z",
    };

    renderCenter({
      onOpenAction,
      routines: [
        {
          id: "routine-morning",
          label: "晨间启动",
          description: "先趋势再规划",
          actionIds: ["quick-ai-memory", "quick-project-plan"],
          enabled: true,
          category: "daily",
          cadence: "daily",
          priority: "high",
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
        {
          id: "routine-weekly",
          label: "周复盘收束",
          description: "复盘后查提醒",
          actionIds: ["quick-ai-review", "quick-ai-alerts-now"],
          enabled: true,
          category: "weekly",
          cadence: "weekly",
          priority: "normal",
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
      ],
      onUpsertRoutine,
      onToggleRoutine,
      onDeleteRoutine,
      onReplaceRoutines,
      onMergeRoutines,
      onCompleteRoutineStep,
      onResetRoutineProgress,
      onMoveRoutine,
      onDuplicateRoutine,
      onToggleRoutineArchived,
      routineProgressSummaries: [
        {
          routine: {
            id: "routine-morning",
            label: "晨间启动",
            description: "先趋势再规划",
            actionIds: ["quick-ai-memory", "quick-project-plan"],
            enabled: true,
            category: "daily",
            cadence: "daily",
            priority: "high",
            createdAt: "2026-04-30T10:00:00.000Z",
            updatedAt: "2026-04-30T10:00:00.000Z",
            actions: [memoryAction, projectAction],
          },
          localDate: "2026-04-30",
          completedActionIds: ["quick-ai-memory"],
          completedCount: 1,
          totalCount: 2,
          isComplete: false,
          nextAction: projectAction,
        },
      ],
      routineMomentum: [
        {
          routine: {
            id: "routine-morning",
            label: "晨间启动",
            description: "先趋势再规划",
            actionIds: ["quick-ai-memory", "quick-project-plan"],
            enabled: true,
            category: "daily",
            cadence: "daily",
            priority: "high",
            createdAt: "2026-04-30T10:00:00.000Z",
            updatedAt: "2026-04-30T10:00:00.000Z",
            actions: [memoryAction, projectAction],
          },
          days: [
            {
              localDate: "2026-04-24",
              completedCount: 2,
              totalCount: 2,
              isComplete: true,
            },
          ],
          completionRate: 1,
          completedDays: 1,
          currentStreakDays: 1,
          bestStreakDays: 1,
        },
      ],
      routineDiagnostics: [
        {
          routineId: "routine-morning",
          routineLabel: "晨间启动",
          status: "warning",
          missingActionIds: ["missing-action"],
          availableActionCount: 2,
          totalActionCount: 3,
          message: "有 1 个动作当前不可用，已在入口渲染时跳过。",
        },
      ],
    });

    const routines = screen.getByTestId("ai-playbook-routines");
    expect(routines.textContent).toContain("AI 例程");
    expect(routines.textContent).toContain("不会批量自动执行");
    expect(routines.textContent).toContain("今日应处理 1 个");
    expect(routines.textContent).toContain("晨间启动");
    expect(routines.textContent).toContain("AI 趋势问答 -> 项目 AI 规划");
    expect(routines.textContent).toContain("日常");
    expect(routines.textContent).toContain("每天");
    expect(routines.textContent).toContain("高优先级");
    expect(routines.textContent).toContain("节奏状态：今日应处理");
    expect(routines.textContent).toContain("今日已点击：1/2");
    expect(routines.textContent).toContain("下一步：项目 AI 规划");
    expect(routines.textContent).toContain("近 1 天完成率：100%");
    expect(routines.textContent).toContain("需关注 0 个");
    expect(routines.textContent).toContain("正常 ·");
    expect(routines.textContent).toContain("健康判断：今日应处理");
    expect(routines.textContent).toContain("建议：继续观察近 7 天完成率");
    expect(routines.textContent).toContain("例程诊断");

    const exportPanel = screen.getByTestId(
      "ai-playbook-routine-overview-export"
    );
    expect(exportPanel.textContent).toContain("例程导出与维护");
    expect(
      within(exportPanel).getByRole("button", { name: "复制例程概览" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "下载例程 Markdown" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "导出例程 CSV" })
    ).toBeTruthy();
    fireEvent.click(
      within(exportPanel).getByRole("button", { name: "AI 维护例程" })
    );
    let href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("draftText")).toContain("例程维护方案");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "AI 优化" })
    );
    href = new URL(
      String(onOpenAction.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("draftText")).toContain(
      "优化这个 YurriTime AI 例程"
    );

    fireEvent.change(within(routines).getByLabelText("AI 例程名称"), {
      target: { value: "周例程" },
    });
    fireEvent.change(within(routines).getByLabelText("AI 例程说明"), {
      target: { value: "复盘后查提醒" },
    });
    fireEvent.change(within(routines).getByLabelText("AI 例程动作 1"), {
      target: { value: "quick-ai-review" },
    });
    fireEvent.change(within(routines).getByLabelText("AI 例程动作 2"), {
      target: { value: "quick-ai-alerts-now" },
    });
    fireEvent.click(within(routines).getByRole("button", { name: "添加例程" }));

    expect(onUpsertRoutine).toHaveBeenCalledWith({
      label: "周例程",
      description: "复盘后查提醒",
      actionIds: ["quick-ai-review", "quick-ai-alerts-now"],
      enabled: true,
    });

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "编辑" })
    );
    fireEvent.change(within(routines).getByLabelText("AI 例程名称"), {
      target: { value: "晨间启动 v2" },
    });
    fireEvent.click(
      within(routines).getByRole("button", { name: "添加动作槽" })
    );
    fireEvent.click(within(routines).getByRole("button", { name: "保存例程" }));
    expect(onUpsertRoutine).toHaveBeenLastCalledWith({
      id: "routine-morning",
      label: "晨间启动 v2",
      description: "先趋势再规划",
      actionIds: ["quick-ai-memory", "quick-project-plan"],
      enabled: true,
      category: "daily",
      cadence: "daily",
      priority: "high",
    });

    fireEvent.click(within(routines).getByRole("button", { name: "晨间启动" }));
    expect(onUpsertRoutine).toHaveBeenLastCalledWith(
      expect.objectContaining({
        label: "晨间启动",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
      })
    );

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-weekly")
      ).getByRole("button", { name: "上移" })
    );
    expect(onMoveRoutine).toHaveBeenCalledWith("routine-weekly", "up");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "复制" })
    );
    expect(onDuplicateRoutine).toHaveBeenCalledWith("routine-morning");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "归档" })
    );
    expect(onToggleRoutineArchived).toHaveBeenCalledWith("routine-morning");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: /运行 晨间启动：AI 趋势问答/ })
    );
    expect(onOpenAction).toHaveBeenCalledWith(
      expect.stringContaining("action=memory-query")
    );
    expect(onCompleteRoutineStep).toHaveBeenCalledWith(
      "routine-morning",
      "quick-ai-memory"
    );

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "重置今日进度" })
    );
    expect(onResetRoutineProgress).toHaveBeenCalledWith("routine-morning");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "停用" })
    );
    expect(onToggleRoutine).toHaveBeenCalledWith("routine-morning");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-routine-routine-morning")
      ).getByRole("button", { name: "删除" })
    );
    expect(onDeleteRoutine).toHaveBeenCalledWith("routine-morning");

    fireEvent.change(within(routines).getByLabelText("导入 AI 例程 JSON"), {
      target: { value: JSON.stringify([importedRoutine]) },
    });
    expect(
      within(routines).getByTestId("ai-playbook-routine-import-preview")
        .textContent
    ).toContain("可导入 1 个 AI 例程");
    fireEvent.click(within(routines).getByRole("button", { name: "合并导入" }));
    expect(onMergeRoutines).toHaveBeenCalledWith([importedRoutine]);
    fireEvent.click(within(routines).getByRole("button", { name: "替换导入" }));
    expect(onReplaceRoutines).toHaveBeenCalledWith([importedRoutine]);
  });

  it("surfaces routine maintenance queue as read-only guidance", () => {
    const onOpenAction = vi.fn();
    const routineActions = buildAiPlaybookActions({ latestFile });
    const projectAction = routineActions.find(
      action => action.id === "quick-project-plan"
    );
    if (!projectAction) {
      throw new Error("Missing routine test action");
    }
    const routine = {
      id: "routine-stale",
      label: "停滞例程",
      description: "长期没有启动",
      actionIds: ["quick-project-plan"],
      enabled: true,
      category: "project" as const,
      cadence: "daily" as const,
      priority: "high" as const,
      createdAt: "2026-04-30T10:00:00.000Z",
      updatedAt: "2026-04-30T10:00:00.000Z",
      actions: [projectAction],
    };

    renderCenter({
      onOpenAction,
      routines: [routine],
      routineProgressSummaries: [
        {
          routine,
          localDate: "2026-05-01",
          completedActionIds: [],
          completedCount: 0,
          totalCount: 1,
          isComplete: false,
          nextAction: projectAction,
        },
      ],
    });

    const queue = screen.getByTestId("ai-playbook-routine-maintenance-queue");
    expect(queue.textContent).toContain("例程维护队列");
    expect(queue.textContent).toContain("停滞例程");
    expect(queue.textContent).toContain("高优先维护");
    expect(queue.textContent).toContain("拆短或改手动");
    expect(queue.textContent).toContain("维护队列只读");
    expect(within(queue).queryAllByRole("button")).toHaveLength(0);
    expect(onOpenAction).not.toHaveBeenCalled();
  });

  it("filters routine metadata and exposes copy/archive controls without launching actions", () => {
    const onOpenAction = vi.fn();
    const onDuplicateRoutine = vi.fn();
    const onToggleRoutineArchived = vi.fn();

    renderCenter({
      onOpenAction,
      routines: [
        {
          id: "routine-project",
          label: "项目例程",
          description: "项目推进检查",
          actionIds: ["quick-project-plan"],
          enabled: true,
          category: "project",
          cadence: "manual",
          priority: "low",
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
        {
          id: "routine-archived",
          label: "旧例程",
          description: "暂时不放到首页",
          actionIds: ["quick-ai-review"],
          enabled: true,
          category: "custom",
          cadence: "weekly",
          priority: "high",
          archived: true,
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
      ],
      onDuplicateRoutine,
      onToggleRoutineArchived,
    });

    const routines = screen.getByTestId("ai-playbook-routines");
    expect(routines.textContent).toContain("项目");
    expect(routines.textContent).toContain("手动");
    expect(routines.textContent).toContain("低优先级");
    expect(routines.textContent).toContain("已归档");

    fireEvent.change(within(routines).getByLabelText("筛选 AI 例程"), {
      target: { value: "归档" },
    });

    expect(
      screen.queryByTestId("ai-playbook-routine-routine-project")
    ).toBeNull();
    const archivedRoutine = screen.getByTestId(
      "ai-playbook-routine-routine-archived"
    );
    expect(archivedRoutine.textContent).toContain("旧例程");

    fireEvent.click(
      within(archivedRoutine).getByRole("button", { name: "复制" })
    );
    expect(onDuplicateRoutine).toHaveBeenCalledWith("routine-archived");

    fireEvent.click(
      within(archivedRoutine).getByRole("button", { name: "恢复归档" })
    );
    expect(onToggleRoutineArchived).toHaveBeenCalledWith("routine-archived");
    expect(onOpenAction).not.toHaveBeenCalled();
  });

  it("adds conditioned rules and imports safe rule JSON without launching actions", () => {
    const onOpenAction = vi.fn();
    const onUpsertCustomRecommendationRule = vi.fn();
    const onReplaceCustomRecommendationRules = vi.fn();
    const onMergeCustomRecommendationRules = vi.fn();
    const importedRule = {
      id: "rule-imported",
      actionId: "quick-ai-memory",
      label: "导入趋势",
      score: 55,
      enabled: true,
      createdAt: "2026-04-30T10:00:00.000Z",
      updatedAt: "2026-04-30T10:00:00.000Z",
    };

    renderCenter({
      onOpenAction,
      onUpsertCustomRecommendationRule,
      onReplaceCustomRecommendationRules,
      onMergeCustomRecommendationRules,
    });

    const rules = screen.getByTestId("ai-playbook-custom-recommendation-rules");
    fireEvent.change(within(rules).getByLabelText("自定义推荐动作"), {
      target: { value: "quick-project-plan" },
    });
    fireEvent.change(within(rules).getByLabelText("自定义推荐规则名称"), {
      target: { value: "项目条件" },
    });
    fireEvent.change(within(rules).getByLabelText("自定义推荐规则分数"), {
      target: { value: "77" },
    });
    fireEvent.change(within(rules).getByLabelText("自定义推荐规则星期条件"), {
      target: { value: "1" },
    });
    fireEvent.change(
      within(rules).getByLabelText("自定义推荐规则记录类型条件"),
      {
        target: { value: "project, health" },
      }
    );
    fireEvent.change(
      within(rules).getByLabelText("自定义推荐规则最近记录下限"),
      {
        target: { value: "2" },
      }
    );
    fireEvent.click(within(rules).getByRole("button", { name: "添加规则" }));

    expect(onUpsertCustomRecommendationRule).toHaveBeenCalledWith({
      actionId: "quick-project-plan",
      label: "项目条件",
      score: "77",
      enabled: true,
      conditions: {
        weekdays: [1],
        recordTypes: ["project", "health"],
        minRecentRecords: 2,
      },
    });

    fireEvent.click(
      within(rules).getByRole("button", { name: "周一优先项目规划" })
    );
    expect(onUpsertCustomRecommendationRule).toHaveBeenLastCalledWith(
      expect.objectContaining({
        actionId: "quick-project-plan",
        conditions: { weekdays: [1] },
      })
    );

    fireEvent.change(within(rules).getByLabelText("导入自定义推荐规则 JSON"), {
      target: { value: JSON.stringify([importedRule]) },
    });
    expect(
      within(rules).getByTestId("ai-playbook-custom-rule-import-preview")
        .textContent
    ).toContain("可导入 1 条规则");

    fireEvent.click(within(rules).getByRole("button", { name: "合并导入" }));
    expect(onMergeCustomRecommendationRules).toHaveBeenCalledWith([
      importedRule,
    ]);

    fireEvent.click(within(rules).getByRole("button", { name: "替换导入" }));
    expect(onReplaceCustomRecommendationRules).toHaveBeenCalledWith([
      importedRule,
    ]);
    expect(onOpenAction).not.toHaveBeenCalled();
  });

  it("shows an empty state and can clear filters", () => {
    renderCenter();

    fireEvent.change(screen.getByLabelText("搜索 AI 动作"), {
      target: { value: "完全不存在的动作" },
    });

    expect(screen.getByTestId("ai-playbook-empty")).toBeTruthy();
    expect(
      screen.getByText(`0 / ${defaultActionCount} 个动作`)
    ).toBeTruthy();

    fireEvent.click(
      within(screen.getByTestId("ai-playbook-empty")).getByRole("button", {
        name: "清除筛选",
      })
    );

    expect(screen.queryByTestId("ai-playbook-empty")).toBeNull();
    expect(
      screen.getByText(`${defaultActionCount} / ${defaultActionCount} 个动作`)
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("搜索 AI 动作") as HTMLInputElement).value
    ).toBe("");
  });
});
