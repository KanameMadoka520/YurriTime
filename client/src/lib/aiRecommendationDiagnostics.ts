import type {
  AiPlaybookAction,
  AiPlaybookRecommendation,
  AiPlaybookRecommendationScoreBreakdownItem,
} from "./aiActionRegistry";
import type { AiPlaybookRecommendationDismissal } from "./aiRecommendationDismissals";
import {
  getAiPlaybookRecommendationFeedbackLabel,
  getAiPlaybookRecommendationFeedbackPenalty,
  type AiPlaybookRecommendationFeedback,
} from "./aiRecommendationFeedbacks";
import type { AiPlaybookCustomRecommendationRuleEvaluation } from "./aiRecommendationCustomRules";

export type AiPlaybookRecommendationDiagnosticStatus =
  | "visible"
  | "hidden"
  | "not_selected";

export type AiPlaybookRecommendationDiagnosticRow = {
  actionId: string;
  label: string;
  href: string;
  reason: string;
  details: readonly string[];
  status: AiPlaybookRecommendationDiagnosticStatus;
  statusLabel: string;
  baseScore: number;
  scoreBreakdown: readonly AiPlaybookRecommendationScoreBreakdownItem[];
  feedbackPenalty: number;
  finalScore: number;
  rank?: number | null;
  visibleRank?: number | null;
  selectionNote?: string;
  feedbackLabel?: string;
  feedbackCount?: number;
  dismissedUntil?: string;
};

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function toDate(value: Date | string | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function findActiveDismissal(
  actionId: string,
  dismissals: readonly AiPlaybookRecommendationDismissal[],
  now: Date
) {
  const nowTime = now.getTime();
  return dismissals.find(dismissal => {
    if (dismissal.actionId !== actionId) return false;
    const dismissedUntilTime = toTime(dismissal.dismissedUntil);
    return dismissedUntilTime > nowTime;
  });
}

function getNotSelectedReason(action: AiPlaybookAction) {
  if (action.fallback && action.requiresFile) {
    return "未入选：当前缺少可用最新文件，该动作先作为上传入口保留。";
  }

  if (action.id === "quick-ai-approvals") {
    return "未入选：当前没有待审批 AI 草稿。";
  }

  if (action.id === "quick-ai-plan-evidence") {
    return "未入选：当前没有已过观察期且缺少后续记录的 AI 计划，或已有更高优先级的执行复查建议。";
  }

  if (action.requiresFile) {
    return "未入选：当前推荐名额有限，其他文件或上下文动作优先级更高。";
  }

  if (action.groupId === "review-planning") {
    return "未入选：当前复盘/规划信号弱于已展示的推荐。";
  }

  if (action.groupId === "memory-file") {
    return "未入选：当前记忆或文件上下文信号弱于已展示的推荐。";
  }

  if (action.groupId === "alerts-workflow") {
    return "未入选：当前提醒或工作流信号弱于已展示的推荐。";
  }

  return "未入选：该动作低于当前 Top 推荐优先级。";
}

export function buildAiPlaybookRecommendationDiagnostics(input: {
  actions?: readonly AiPlaybookAction[];
  recommendations: readonly AiPlaybookRecommendation[];
  visibleRecommendations: readonly AiPlaybookRecommendation[];
  dismissals?: readonly AiPlaybookRecommendationDismissal[];
  feedbacks?: readonly AiPlaybookRecommendationFeedback[];
  customRuleEvaluations?: readonly AiPlaybookCustomRecommendationRuleEvaluation[];
  now?: Date | string | null;
}): AiPlaybookRecommendationDiagnosticRow[] {
  const actionById = new Map(
    (input.actions ?? []).map(action => [action.id, action])
  );
  const visibleIds = new Set(
    input.visibleRecommendations.map(recommendation => recommendation.action.id)
  );
  const visibleRankById = new Map(
    input.visibleRecommendations.map((recommendation, index) => [
      recommendation.action.id,
      index + 1,
    ])
  );
  const feedbackByActionId = new Map(
    (input.feedbacks ?? []).map(feedback => [feedback.actionId, feedback])
  );
  const now = toDate(input.now);
  const recommendedIds = new Set(
    input.recommendations.map(recommendation => recommendation.action.id)
  );

  const recommendationRows = input.recommendations.map(
    (recommendation, index) => {
      const actionId = recommendation.action.id;
      const feedback = feedbackByActionId.get(actionId);
      const feedbackPenalty =
        getAiPlaybookRecommendationFeedbackPenalty(feedback);
      const scoreBreakdown =
        recommendation.scoreBreakdown.length > 0
          ? recommendation.scoreBreakdown
          : [
              {
                label: "基础推荐",
                score: recommendation.score + feedbackPenalty,
              },
            ];
      const baseScore = scoreBreakdown.reduce(
        (total, item) => total + item.score,
        0
      );
      const dismissal = findActiveDismissal(
        actionId,
        input.dismissals ?? [],
        now
      );
      const status: AiPlaybookRecommendationDiagnosticStatus = visibleIds.has(
        actionId
      )
        ? "visible"
        : "hidden";
      const rank = index + 1;
      const visibleRank = visibleRankById.get(actionId) ?? null;
      const selectionNote =
        status === "visible"
          ? `总推荐第 ${rank} 位，当前展示第 ${visibleRank} 位。`
          : dismissal
            ? `总推荐第 ${rank} 位，但已临时隐藏到 ${dismissal.dismissedUntil}。`
            : `总推荐第 ${rank} 位，但未进入当前展示列表。`;

      return {
        actionId,
        label: recommendation.action.label,
        href: recommendation.action.href,
        reason: recommendation.reason,
        details: recommendation.details,
        status,
        statusLabel: status === "visible" ? "展示中" : "已隐藏",
        baseScore,
        scoreBreakdown,
        feedbackPenalty,
        finalScore: recommendation.score,
        rank,
        visibleRank,
        selectionNote,
        ...(feedback
          ? {
              feedbackLabel: getAiPlaybookRecommendationFeedbackLabel(
                feedback.reason
              ),
              feedbackCount: feedback.count,
            }
          : {}),
        ...(dismissal ? { dismissedUntil: dismissal.dismissedUntil } : {}),
      };
    }
  );

  const notSelectedRows = (input.actions ?? [])
    .filter(action => !recommendedIds.has(action.id))
    .map(action => ({
      actionId: action.id,
      label: action.label,
      href: action.href,
      reason: getNotSelectedReason(action),
      details: [],
      status: "not_selected" as const,
      statusLabel: "未入选",
      baseScore: 0,
      scoreBreakdown: [],
      feedbackPenalty: 0,
      finalScore: 0,
      rank: null,
      visibleRank: null,
      selectionNote: getNotSelectedReason(action),
    }));

  const inactiveCustomRuleRows = (input.customRuleEvaluations ?? [])
    .filter(evaluation => !evaluation.active)
    .map(evaluation => {
      const action = actionById.get(evaluation.actionId);
      return {
        actionId: `custom-rule:${evaluation.ruleId}`,
        label: `自定义规则：${evaluation.label}`,
        href: action?.href ?? "",
        reason: `未生效：${evaluation.reason}`,
        details: [],
        status: "not_selected" as const,
        statusLabel: "未生效",
        baseScore: evaluation.contributionScore,
        scoreBreakdown: [
          {
            label: evaluation.label,
            score: evaluation.contributionScore,
            signalType: "context" as const,
            sourceId: evaluation.sourceId,
            sourceLabel: evaluation.sourceLabel,
          },
        ],
        feedbackPenalty: 0,
        finalScore: 0,
        rank: null,
        visibleRank: null,
        selectionNote: `自定义规则未生效：${evaluation.reason}`,
      };
    });

  return [...recommendationRows, ...notSelectedRows, ...inactiveCustomRuleRows];
}
