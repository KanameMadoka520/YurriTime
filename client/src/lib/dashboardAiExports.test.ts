import { describe, expect, it } from "vitest";
import { buildAiPlaybookActions } from "./aiActionRegistry";
import {
  buildDashboardAiFavoritesAiHref,
  buildDashboardAiRecommendationsAiHref,
  buildDashboardAiRoutinesAiHref,
  formatDashboardAiFavoritesCsv,
  formatDashboardAiFavoritesMarkdown,
  formatDashboardAiRecommendationsCsv,
  formatDashboardAiRecommendationsMarkdown,
  formatDashboardAiRoutinesCsv,
  formatDashboardAiRoutinesMarkdown,
} from "./dashboardAiExports";

const latestFile = {
  id: 12,
  filename: "latest-brief.pdf",
  createdAt: "2026-04-21T09:30:00.000Z",
};

function getAction(id: string) {
  const action = buildAiPlaybookActions({ latestFile }).find(
    item => item.id === id
  );
  if (!action) throw new Error(`Missing action ${id}`);
  return action;
}

describe("dashboardAiExports", () => {
  it("formats dashboard favorites and builds an AI optimization href", () => {
    const actions = [
      getAction("quick-ai-memory"),
      getAction("quick-ai-review"),
    ];
    const markdown = formatDashboardAiFavoritesMarkdown({
      actions,
      generatedAt: "2026-05-01T08:00:00.000Z",
    });
    const csv = formatDashboardAiFavoritesCsv({ actions });
    const href = new URL(
      buildDashboardAiFavoritesAiHref({ actions }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime Dashboard AI 常用动作");
    expect(markdown).toContain("AI 趋势问答");
    expect(markdown).toContain("生成 AI 复盘");
    expect(csv.split("\n")[0]).toContain("group,id,label");
    expect(csv).toContain("quick-ai-memory");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("Dashboard");
    expect(href.searchParams.get("draftText")).toContain("高频入口");
  });

  it("formats dashboard recommendations and builds an execution checklist href", () => {
    const recommendations = [
      {
        action: getAction("quick-project-plan"),
        reason: "项目记录正在增加。",
        details: ["2 条项目记录", "周一适合规划"],
        score: 109,
        scoreBreakdown: [
          {
            label: "项目记录趋势",
            score: 88,
            weightLabel: "主信号 100%",
            sourceId: "custom-records",
            sourceLabel: "自定义记录",
          },
          {
            label: "周一规划节奏（附加）",
            score: 21,
            weightLabel: "附加 25%",
            sourceId: "date-rhythm",
            sourceLabel: "日期节奏",
            sourceScore: 78,
          },
        ],
      },
    ];
    const markdown = formatDashboardAiRecommendationsMarkdown({
      recommendations,
      hiddenRecommendationCount: 1,
      recommendationFeedbackCount: 2,
      customRecommendationRuleCount: 3,
      activeCustomRecommendationRuleCount: 1,
      generatedAt: "2026-05-01T08:00:00.000Z",
    });
    const csv = formatDashboardAiRecommendationsCsv({ recommendations });
    const href = new URL(
      buildDashboardAiRecommendationsAiHref({
        recommendations,
        hiddenRecommendationCount: 1,
        recommendationFeedbackCount: 2,
        customRecommendationRuleCount: 3,
        activeCustomRecommendationRuleCount: 1,
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime Dashboard AI 推荐动作");
    expect(markdown).toContain("项目 AI 规划");
    expect(markdown).toContain("自定义规则：1/3 生效");
    expect(markdown).toContain("来源：自定义记录（custom-records）；日期节奏（date-rhythm）");
    expect(markdown).toContain(
      "评分拆解：项目记录趋势 +88（自定义记录/custom-records；主信号 100%）；周一规划节奏（附加） +21（日期节奏/date-rhythm；附加 25%；原始分 78）"
    );
    expect(csv.split("\n")[0]).toBe(
      "id,label,score,mode,reason,details,source_labels,source_ids,score_breakdown,href"
    );
    expect(csv).toContain("项目记录正在增加");
    expect(csv).toContain("自定义记录|日期节奏");
    expect(csv).toContain("custom-records|date-rhythm");
    expect(csv).toContain("项目记录趋势 +88");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("draftText")).toContain("今天的执行清单");
    expect(href.searchParams.get("draftText")).toContain("已隐藏：1");
    expect(href.searchParams.get("draftText")).toContain(
      "来源：自定义记录；日期节奏"
    );
    expect(href.searchParams.get("draftText")).toContain(
      "评分拆解：项目记录趋势 +88（自定义记录；主信号 100%）；周一规划节奏（附加） +21（日期节奏；附加 25%；原始分 78）"
    );
  });

  it("formats dashboard routines and builds a maintenance href", () => {
    const memoryAction = getAction("quick-ai-memory");
    const planAction = getAction("quick-project-plan");
    const routine = {
      id: "routine-morning",
      label: "晨间启动",
      description: "先趋势再规划",
      actionIds: ["quick-ai-memory", "quick-project-plan"],
      enabled: true,
      category: "daily" as const,
      cadence: "daily" as const,
      priority: "high" as const,
      createdAt: "2026-04-30T10:00:00.000Z",
      updatedAt: "2026-04-30T10:00:00.000Z",
      actions: [memoryAction, planAction],
    };
    const progressSummary = {
      routine,
      localDate: "2026-04-30",
      completedActionIds: ["quick-ai-memory"],
      completedCount: 1,
      totalCount: 2,
      isComplete: false,
      nextAction: planAction,
    };
    const markdown = formatDashboardAiRoutinesMarkdown({
      routines: [routine],
      routineProgressSummaries: [progressSummary],
      generatedAt: "2026-05-01T08:00:00.000Z",
    });
    const csv = formatDashboardAiRoutinesCsv({
      routines: [routine],
      routineProgressSummaries: [progressSummary],
    });
    const href = new URL(
      buildDashboardAiRoutinesAiHref({
        routines: [routine],
        routineProgressSummaries: [progressSummary],
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime Dashboard AI 例程概览");
    expect(markdown).toContain("晨间启动");
    expect(markdown).toContain("AI 趋势问答 -> 项目 AI 规划");
    expect(csv.split("\n")[0]).toContain("completionRate");
    expect(csv).toContain("高优先级");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("draftText")).toContain("Dashboard 日常使用");
    expect(href.searchParams.get("draftText")).toContain("例程维护方案");
  });
});
