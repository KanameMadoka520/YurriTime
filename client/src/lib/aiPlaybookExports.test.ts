import { describe, expect, it } from "vitest";
import { buildAiPlaybookActions } from "./aiActionRegistry";
import {
  buildAiPlaybookActionCatalogAiHref,
  buildAiPlaybookRoutineMaintenanceAiHref,
  buildAiPlaybookSingleRoutineOptimizationAiHref,
  formatAiPlaybookActionCatalogCsv,
  formatAiPlaybookActionCatalogMarkdown,
  formatAiPlaybookRoutineOverviewCsv,
  formatAiPlaybookRoutineOverviewMarkdown,
} from "./aiPlaybookExports";

const latestFile = {
  id: 12,
  filename: "latest-brief.pdf",
  createdAt: "2026-04-21T09:30:00.000Z",
};

function getTestRoutineState() {
  const actions = buildAiPlaybookActions({ latestFile });
  const memoryAction = actions.find(action => action.id === "quick-ai-memory");
  const projectAction = actions.find(
    action => action.id === "quick-project-plan"
  );
  if (!memoryAction || !projectAction) {
    throw new Error("Missing test actions");
  }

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
  };
  const routineWithActions = {
    ...routine,
    actions: [memoryAction, projectAction],
  };
  const progressSummary = {
    routine: routineWithActions,
    localDate: "2026-04-30",
    completedActionIds: ["quick-ai-memory"],
    completedCount: 1,
    totalCount: 2,
    isComplete: false,
    nextAction: projectAction,
  };
  const momentum = {
    routine: routineWithActions,
    days: [
      {
        localDate: "2026-04-30",
        completedCount: 1,
        totalCount: 2,
        isComplete: false,
      },
    ],
    completionRate: 0,
    completedDays: 0,
    currentStreakDays: 0,
    bestStreakDays: 0,
  };

  return {
    actions,
    routine,
    progressSummary,
    momentum,
    diagnostic: {
      routineId: "routine-morning",
      routineLabel: "晨间启动",
      status: "ok" as const,
      missingActionIds: [],
      availableActionCount: 2,
      totalActionCount: 2,
      message: "动作入口完整，仍会逐步点击执行。",
    },
  };
}

describe("aiPlaybookExports", () => {
  it("formats the filtered AI action catalog and builds an AI review href", () => {
    const actions = buildAiPlaybookActions({ latestFile }).filter(action =>
      ["quick-ai-review", "quick-project-plan"].includes(action.id)
    );

    const markdown = formatAiPlaybookActionCatalogMarkdown({
      actions,
      scopeLabel: "全部分组 / 搜索：计划",
      generatedAt: "2026-05-01T08:00:00.000Z",
    });
    const csv = formatAiPlaybookActionCatalogCsv({
      actions,
      scopeLabel: "全部分组 / 搜索：计划",
    });
    const href = new URL(
      buildAiPlaybookActionCatalogAiHref({
        actions,
        scopeLabel: "全部分组 / 搜索：计划",
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime AI 行动目录");
    expect(markdown).toContain("范围：全部分组 / 搜索：计划");
    expect(markdown).toContain("生成 AI 复盘");
    expect(markdown).toContain("项目 AI 规划");
    expect(csv.split("\n")[0]).toBe(
      "group,id,label,mode,autoRun,requiresFile,launchKind,href,keywords,description"
    );
    expect(csv).toContain("复盘与规划");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("命令面板");
    expect(href.searchParams.get("draftText")).toContain("审批优先");
  });

  it("formats routine overview exports and builds maintenance AI hrefs", () => {
    const { actions, routine, progressSummary, momentum, diagnostic } =
      getTestRoutineState();

    const input = {
      routines: [routine],
      actions,
      progressSummaries: [progressSummary],
      momentum: [momentum],
      diagnostics: [diagnostic],
      generatedAt: "2026-05-01T08:00:00.000Z",
    };
    const markdown = formatAiPlaybookRoutineOverviewMarkdown(input);
    const csv = formatAiPlaybookRoutineOverviewCsv(input);
    const maintenanceHref = new URL(
      buildAiPlaybookRoutineMaintenanceAiHref(input),
      "https://example.test"
    );
    const singleRoutineHref = new URL(
      buildAiPlaybookSingleRoutineOptimizationAiHref({
        routine,
        actions,
        progressSummary,
        momentum,
        diagnostic,
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime AI 例程概览");
    expect(markdown).toContain("晨间启动");
    expect(markdown).toContain("AI 趋势问答 -> 项目 AI 规划");
    expect(markdown).toContain("今日应处理");
    expect(markdown).toContain("下一步：项目 AI 规划");
    expect(csv.split("\n")[0]).toContain("completionRate");
    expect(csv).toContain("高优先级");
    expect(maintenanceHref.searchParams.get("action")).toBe("inbox-preview");
    expect(maintenanceHref.searchParams.get("draftText")).toContain(
      "例程维护方案"
    );
    expect(singleRoutineHref.searchParams.get("action")).toBe("inbox-preview");
    expect(singleRoutineHref.searchParams.get("draftText")).toContain(
      "优化这个 YurriTime AI 例程"
    );
  });
});
