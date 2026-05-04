import { describe, expect, it } from "vitest";
import {
  buildAiPlaybookActions,
  listRecommendedAiPlaybookActions,
} from "./aiActionRegistry";
import { filterAiPlaybookRecommendationsByDismissals } from "./aiRecommendationDismissals";
import { buildAiPlaybookRecommendationDiagnostics } from "./aiRecommendationDiagnostics";
import { summarizeAiPlaybookRecommendationDiagnostics } from "./aiRecommendationDiagnostics";
import { listAiPlaybookCustomRecommendationRuleEvaluations } from "./aiRecommendationCustomRules";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";

const NOW = "2026-04-21T10:00:00.000Z";

function buildAiPlanEvidenceNotes(
  values: Record<string, string | number | boolean | string[] | null>,
  userNotes = "完成计划内动作。"
) {
  return buildStructuredCustomRecordNotes(
    {
      id: "starter_ai_plan_evidence",
      name: "AI 计划执行证据",
      description: "",
      recordType: "ai-plan-evidence",
      defaultTitle: "AI 执行证据",
      defaultUnit: "%",
      defaultTags: ["ai", "plan-evidence", "evidence"],
      fields: [],
    },
    values,
    userNotes
  );
}

describe("aiRecommendationDiagnostics", () => {
  it("summarizes visible, hidden, feedback, and score state", () => {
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
    const feedbacks = [
      {
        actionId: "quick-ai-file",
        reason: "too_often" as const,
        feedbackAt: NOW,
        count: 2,
      },
    ];
    const dismissals = [
      {
        actionId: "quick-ai-approvals",
        dismissedUntil: "2026-04-22T10:00:00.000Z",
        dismissedAt: NOW,
      },
    ];
    const actions = buildAiPlaybookActions({ latestFile, firstPendingRun });
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      latestFile,
      firstPendingRun,
      recommendationFeedbacks: feedbacks,
      now: NOW,
      limit: 5,
    });
    const visibleRecommendations = filterAiPlaybookRecommendationsByDismissals(
      recommendations,
      dismissals,
      { now: NOW }
    );

    const rows = buildAiPlaybookRecommendationDiagnostics({
      actions,
      recommendations,
      visibleRecommendations,
      dismissals,
      feedbacks,
      now: NOW,
    });

    expect(
      rows.find(row => row.actionId === "quick-ai-approvals")
    ).toMatchObject({
      label: "打开待审批",
      status: "hidden",
      statusLabel: "已隐藏",
      dismissedUntil: "2026-04-22T10:00:00.000Z",
      rank: 1,
      visibleRank: null,
      selectionNote: "总推荐第 1 位，但已临时隐藏到 2026-04-22T10:00:00.000Z。",
    });
    expect(rows.find(row => row.actionId === "quick-ai-file")).toMatchObject({
      label: "打开文件智能",
      status: "visible",
      rank: 5,
      visibleRank: 4,
      selectionNote: "总推荐第 5 位，当前展示第 4 位。",
      scoreBreakdown: [{ label: "最新文件摘要", score: 90 }],
      details: expect.arrayContaining([
        expect.stringContaining("latest-brief.pdf"),
      ]),
      feedbackLabel: "太频繁",
      feedbackCount: 2,
      feedbackPenalty: 48,
    });
    const fileRow = rows.find(row => row.actionId === "quick-ai-file");
    expect(fileRow?.baseScore).toBe(90);
    expect(fileRow?.finalScore).toBe(42);
    expect(fileRow?.href).toContain("action=file-analysis");
    expect(
      rows.find(row => row.actionId === "quick-ai-workflow")
    ).toMatchObject({
      label: "恢复型工作流",
      status: "not_selected",
      statusLabel: "未入选",
      baseScore: 0,
      scoreBreakdown: [],
      rank: null,
      visibleRank: null,
      reason: "未入选：当前提醒或工作流信号弱于已展示的推荐。",
      selectionNote: "未入选：当前提醒或工作流信号弱于已展示的推荐。",
    });
    expect(summarizeAiPlaybookRecommendationDiagnostics(rows)).toMatchObject({
      totalCount: actions.length,
      visibleCount: visibleRecommendations.length,
      hiddenCount: 1,
      feedbackAdjustedCount: 1,
      dismissedCount: 1,
      topVisibleLabel: "询问最新文件",
      strongestHiddenLabel: "打开待审批",
      headline: "有 1 个推荐被临时隐藏，可在诊断中查看恢复时间。",
    });
  });

  it("explains file fallback recommendations that are not selected", () => {
    const actions = buildAiPlaybookActions();
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: NOW,
    });

    const rows = buildAiPlaybookRecommendationDiagnostics({
      actions,
      recommendations,
      visibleRecommendations: recommendations,
      now: NOW,
    });

    expect(rows.find(row => row.actionId === "quick-ai-file")).toMatchObject({
      label: "打开文件智能",
      status: "not_selected",
      statusLabel: "未入选",
      reason: "未入选：当前缺少可用最新文件，该动作先作为上传入口保留。",
    });
    expect(
      rows.find(row => row.actionId === "quick-ai-approvals")
    ).toMatchObject({
      label: "打开待审批",
      status: "not_selected",
      reason: "未入选：当前没有待审批 AI 草稿。",
    });
    expect(
      rows.find(row => row.actionId === "quick-ai-plan-evidence")
    ).toMatchObject({
      label: "补记计划证据",
      status: "not_selected",
      reason:
        "未入选：当前没有已过观察期且缺少后续记录的 AI 计划，或已有更高优先级的执行复查建议。",
    });
  });

  it("passes AI plan evidence support gap details into diagnostic rows", () => {
    const actions = buildAiPlaybookActions();
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-22T09:00:00.000Z",
      customRecords: [
        {
          id: 31,
          date: "2026-04-20",
          createdAt: "2026-04-20T08:00:00.000Z",
          recordType: "ai-weekly-plan",
          title: "AI 周计划",
          tags: ["ai", "plan", "week", "algorithm"],
        },
        {
          id: 32,
          date: "2026-04-21",
          createdAt: "2026-04-21T09:00:00.000Z",
          recordType: "ai-plan-evidence",
          title: "AI 执行证据：完成算法训练",
          tags: ["ai", "plan-evidence"],
          notes: buildAiPlanEvidenceNotes(
            {
              evidence_title: "AI 执行证据：完成算法训练",
              evidence_status: "partial",
              evidence_score: 70,
              evidence_result: "完成算法训练，但还没有补齐验收信息。",
              verification_method: "",
              artifact_ref: "",
            },
            "完成算法训练，待补验证方式和产物。"
          ),
        },
      ],
    });

    const rows = buildAiPlaybookRecommendationDiagnostics({
      actions,
      recommendations,
      visibleRecommendations: recommendations,
      now: NOW,
    });

    expect(
      rows.find(row => row.actionId === "quick-ai-plan-evidence")
    ).toMatchObject({
      label: "补记计划证据",
      reason: expect.stringContaining("缺少验证方式或证据产物"),
      details: expect.arrayContaining([
        expect.stringContaining("支撑缺口：缺验证 1 条，缺产物 1 条"),
      ]),
    });
  });

  it("adds inactive custom recommendation rules to diagnostics without launch controls", () => {
    const actions = buildAiPlaybookActions();
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: NOW,
      customRecommendationRules: [
        {
          id: "rule-friday",
          actionId: "quick-ai-review",
          label: "周五复盘",
          score: 88,
          enabled: true,
          conditions: { weekdays: [5] },
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
    });
    const customRuleEvaluations =
      listAiPlaybookCustomRecommendationRuleEvaluations(
        [
          {
            id: "rule-friday",
            actionId: "quick-ai-review",
            label: "周五复盘",
            score: 88,
            enabled: true,
            conditions: { weekdays: [5] },
            createdAt: NOW,
            updatedAt: NOW,
          },
        ],
        { now: NOW }
      );

    const rows = buildAiPlaybookRecommendationDiagnostics({
      actions,
      recommendations,
      visibleRecommendations: recommendations,
      customRuleEvaluations,
      now: NOW,
    });

    expect(
      rows.find(row => row.actionId === "custom-rule:rule-friday")
    ).toMatchObject({
      label: "自定义规则：周五复盘",
      status: "not_selected",
      statusLabel: "未生效",
      baseScore: 88,
      finalScore: 0,
    });
    expect(
      rows.find(row => row.actionId === "custom-rule:rule-friday")?.reason
    ).toContain("未生效：当前是");
  });
});
