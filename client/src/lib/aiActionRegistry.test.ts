import { describe, expect, it } from "vitest";
import {
  getAiAssistantRouteActionSection,
  parseAiAssistantRoute,
} from "./aiAssistantRoute";
import {
  buildAiPlaybookActions,
  filterAiPlaybookActions,
  getAiPlaybookActionSearchText,
  getAiPlaybookActionButtonLabel,
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
  getAiPlaybookRecommendationSignalType,
  getAiPlaybookSecondaryRecommendationSignalScore,
  listRecommendedAiPlaybookActions,
  pickLatestAiActionFile,
  pickNextPendingAiActionRun,
} from "./aiActionRegistry";

function getAction(
  id: string,
  input?: Parameters<typeof buildAiPlaybookActions>[0]
) {
  const action = buildAiPlaybookActions(input).find(item => item.id === id);
  if (!action) throw new Error(`Missing action ${id}`);
  return action;
}

function getHref(
  actionId: string,
  input?: Parameters<typeof buildAiPlaybookActions>[0]
) {
  return new URL(getAction(actionId, input).href, "https://example.test");
}

function expectHrefParams(
  href: URL,
  expectedParams: Record<string, string>,
  expectedKeys = Object.keys(expectedParams)
) {
  expect(Array.from(href.searchParams.keys()).sort()).toEqual(
    [...expectedKeys].sort()
  );
  for (const [key, value] of Object.entries(expectedParams)) {
    expect(href.searchParams.get(key)).toBe(value);
  }
}

describe("aiActionRegistry", () => {
  it("selects the newest valid file by createdAt", () => {
    const latest = pickLatestAiActionFile([
      {
        id: 1,
        filename: "old.md",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 2,
        filename: "new.pdf",
        createdAt: "2026-04-21T08:00:00.000Z",
      },
      {
        id: 3,
        filename: "bad.txt",
        createdAt: "not-a-date",
      },
      {
        id: 0,
        filename: "invalid-newer.pdf",
        createdAt: "2026-04-22T08:00:00.000Z",
      },
    ]);

    expect(latest?.id).toBe(2);
  });

  it("selects the oldest preview-ready run as the next pending approval", () => {
    const pendingRun = pickNextPendingAiActionRun([
      {
        id: "run_newer",
        status: "preview_ready",
        createdAt: "2026-04-22T08:00:00.000Z",
      },
      {
        id: "run_completed",
        status: "completed",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: "run_older",
        status: "preview_ready",
        createdAt: "2026-04-21T08:00:00.000Z",
      },
    ]);

    expect(pendingRun?.id).toBe("run_older");
  });

  it("builds stable review, planning, memory, alerts, and workflow auto-run hrefs", () => {
    expectHrefParams(getHref("quick-ai-review"), {
      section: "ai-review-planning",
      reviewPeriod: "week",
      action: "review",
      autoRun: "1",
    });

    const planHref = getHref("quick-project-plan");
    expectHrefParams(
      planHref,
      {
        section: "ai-review-planning",
        planHorizon: "week",
        action: "planning",
        autoRun: "1",
      },
      ["section", "planHorizon", "planGoal", "action", "autoRun"]
    );
    expect(planHref.searchParams.get("planGoal")?.trim()).toBeTruthy();

    const customRecordReviewHref = getHref("quick-custom-record-review");
    const customRecordReviewAction = getAction("quick-custom-record-review");
    expectHrefParams(
      customRecordReviewHref,
      {
        section: "ai-memory-file",
        action: "memory-query",
        autoRun: "1",
      },
      ["section", "memoryQuestion", "action", "autoRun"]
    );
    expect(customRecordReviewHref.searchParams.get("memoryQuestion")).toContain(
      "自定义记录"
    );
    expect(customRecordReviewHref.searchParams.get("memoryQuestion")).toContain(
      "不要臆造不存在的记录"
    );
    expect(getAiPlaybookActionButtonLabel(customRecordReviewAction)).toBe(
      "运行"
    );
    expect(getAiPlaybookActionModeBadgeLabel(customRecordReviewAction)).toBe(
      "自动运行"
    );

    const planRefineHref = getHref("quick-ai-plan-refine");
    expectHrefParams(
      planRefineHref,
      {
        section: "ai-review-planning",
        planHorizon: "week",
        action: "planning",
        autoRun: "1",
      },
      ["section", "planHorizon", "planGoal", "action", "autoRun"]
    );
    expect(planRefineHref.searchParams.get("planGoal")).toContain(
      "AI 计划复查"
    );

    const evidenceHref = getHref("quick-ai-plan-evidence");
    const evidenceAction = getAction("quick-ai-plan-evidence");
    expectHrefParams(
      evidenceHref,
      {
        templateId: "starter_ai_plan_evidence",
        "field.evidence_status": "partial",
        "field.evidence_score": "50",
      },
      [
        "templateId",
        "field.evidence_title",
        "field.source_plan",
        "field.evidence_status",
        "field.evidence_score",
        "field.evidence_result",
        "field.verification_method",
        "field.artifact_ref",
        "field.next_gap",
        "notes",
      ]
    );
    expect(evidenceHref.searchParams.get("field.evidence_title")).toContain(
      "最近 AI 计划"
    );
    expect(evidenceHref.searchParams.get("field.source_plan")).toBe(
      "最近 AI 计划"
    );
    expect(evidenceHref.searchParams.get("field.evidence_result")).toContain(
      "实际完成"
    );
    expect(
      evidenceHref.searchParams.get("field.verification_method")
    ).toContain("如何验证");
    expect(evidenceHref.searchParams.get("field.artifact_ref")).toContain(
      "文件名"
    );
    expect(evidenceHref.searchParams.get("field.next_gap")).toContain(
      "还缺什么证据"
    );
    expect(evidenceHref.searchParams.get("notes")).toContain("通用补记入口");
    expect(evidenceAction.launchKind).toBe("record-template");
    expect(getAiPlaybookActionButtonLabel(evidenceAction)).toBe("打开");
    expect(getAiPlaybookActionModeBadgeLabel(evidenceAction)).toBe("记录模板");
    expect(getAiPlaybookActionLaunchHint(evidenceAction)).toContain(
      "不会自动调用 AI"
    );

    const evidenceGapsHref = getHref("quick-ai-evidence-gaps");
    const evidenceGapsAction = getAction("quick-ai-evidence-gaps");
    expect(evidenceGapsHref.pathname).toBe("/search");
    expect(evidenceGapsHref.searchParams.get("q")).toBe("证据缺口");
    expect(evidenceGapsHref.searchParams.get("section")).toBe(
      "evidence-gaps"
    );
    expect(evidenceGapsAction.launchKind).toBe("search");
    expect(getAiPlaybookActionButtonLabel(evidenceGapsAction)).toBe("查找");
    expect(getAiPlaybookActionModeBadgeLabel(evidenceGapsAction)).toBe("搜索");
    expect(getAiPlaybookActionLaunchHint(evidenceGapsAction)).toContain(
      "搜索中心"
    );

    const governanceActiveHref = getHref("quick-ai-governance-active-actions");
    const governanceActiveAction = getAction(
      "quick-ai-governance-active-actions"
    );
    expect(governanceActiveHref.pathname).toBe("/search");
    expect(governanceActiveHref.searchParams.get("q")).toBe(
      "AI 治理 action_count"
    );
    expect(governanceActiveHref.searchParams.get("section")).toBe("records");
    expect(governanceActiveAction.launchKind).toBe("search");

    const governanceDismissedHref = getHref(
      "quick-ai-governance-dismissed-actions"
    );
    expect(governanceDismissedHref.pathname).toBe("/search");
    expect(governanceDismissedHref.searchParams.get("q")).toBe(
      "AI 治理 dismissed_action_count"
    );
    expect(governanceDismissedHref.searchParams.get("section")).toBe(
      "records"
    );

    const governanceCompletedHref = getHref(
      "quick-ai-governance-completed-actions"
    );
    expect(governanceCompletedHref.pathname).toBe("/search");
    expect(governanceCompletedHref.searchParams.get("q")).toBe(
      "AI 治理 completed_action_count"
    );
    expect(governanceCompletedHref.searchParams.get("section")).toBe(
      "records"
    );
    expect(getAiPlaybookActionButtonLabel(governanceActiveAction)).toBe("查找");
    expect(getAiPlaybookActionModeBadgeLabel(governanceActiveAction)).toBe(
      "搜索"
    );
    expect(getAiPlaybookActionLaunchHint(governanceActiveAction)).toContain(
      "搜索中心"
    );

    expect(getHref("quick-ai-memory").searchParams.get("action")).toBe(
      "memory-query"
    );
    expect(getHref("quick-ai-alerts-now").searchParams.get("action")).toBe(
      "alerts"
    );
    expect(getHref("quick-ai-workflow").searchParams.get("action")).toBe(
      "workflow"
    );
  });

  it("builds file actions against the latest file when file context exists", () => {
    const context = {
      latestFile: {
        id: 12,
        filename: "latest-project-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
    };

    const analysisHref = getHref("quick-ai-file", context);
    expect(analysisHref.pathname).toBe("/ai");
    expect(analysisHref.searchParams.get("fileId")).toBe("12");
    expect(analysisHref.searchParams.get("action")).toBe("file-analysis");
    expect(analysisHref.searchParams.get("autoRun")).toBe("1");

    const projectHref = getHref("quick-file-project-draft", context);
    expect(projectHref.searchParams.get("action")).toBe("file-record-preview");
    expect(projectHref.searchParams.get("filePrompt")).toContain(
      "recordType=project"
    );

    expect(
      getHref("quick-file-question", context).searchParams.get("action")
    ).toBe("file-query");
    expect(
      getHref("quick-file-workflow", context).searchParams.get("action")
    ).toBe("file-workflow");
  });

  it("routes file actions to upload fallback without file context", () => {
    expect(getAction("quick-ai-file").href).toBe("/files?upload=1");
    expect(getAction("quick-file-project-draft").href).toBe("/files?upload=1");
    expect(getAction("quick-file-question").href).toBe("/files?upload=1");
    expect(getAction("quick-file-workflow").href).toBe("/files?upload=1");
  });

  it("routes file actions to upload fallback when the latest file id is invalid", () => {
    const context = {
      latestFile: {
        id: 0,
        filename: "invalid.pdf",
        createdAt: "2026-04-22T08:00:00.000Z",
      },
    };

    expect(getAction("quick-ai-file", context).href).toBe("/files?upload=1");
    expect(getAction("quick-file-project-draft", context).href).toBe(
      "/files?upload=1"
    );
  });

  it("routes approval action to the first pending run when provided", () => {
    expect(
      getAction("quick-ai-approvals", {
        firstPendingRun: { id: "run_preview_1" },
      }).href
    ).toBe("/ai?runId=run_preview_1");

    expect(getAction("quick-ai-approvals").href).toBe(
      "/ai?section=ai-approval-inbox"
    );
  });

  it("matches AI playbook actions by localized keyword aliases", () => {
    const actions = buildAiPlaybookActions();

    expect(
      filterAiPlaybookActions(actions, { query: "周报" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-review"]);
    expect(
      filterAiPlaybookActions(actions, { query: "审批" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-approvals"]);
    expect(
      filterAiPlaybookActions(actions, { query: "latest file" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-file", "quick-file-question"]);
    expect(
      filterAiPlaybookActions(actions, { query: "补记 证据" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-plan-evidence"]);
    expect(
      filterAiPlaybookActions(actions, { query: "证据缺口" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-evidence-gaps"]);
    expect(
      filterAiPlaybookActions(actions, { query: "治理 可执行" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-governance-active-actions"]);
    expect(
      filterAiPlaybookActions(actions, { query: "治理 暂隐" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-governance-dismissed-actions"]);
    expect(
      filterAiPlaybookActions(actions, { query: "治理 已处理" }).map(
        action => action.id
      )
    ).toEqual(["quick-ai-governance-completed-actions"]);
    expect(
      filterAiPlaybookActions(actions, { query: "记录复盘" }).map(
        action => action.id
      )
    ).toEqual(["quick-custom-record-review"]);
  });

  it("filters AI playbook actions by group and keyword together", () => {
    const actions = buildAiPlaybookActions();

    expect(
      filterAiPlaybookActions(actions, {
        groupId: "memory-file",
        query: "提问",
      }).map(action => action.id)
    ).toEqual(["quick-file-question"]);

    expect(
      filterAiPlaybookActions(actions, {
        groupId: "review-planning",
        query: "提问",
      })
    ).toEqual([]);
  });

  it("builds searchable text from labels, descriptions, groups, and keywords", () => {
    const searchText = getAiPlaybookActionSearchText(
      getAction("quick-ai-workflow")
    );

    expect(searchText).toContain("恢复型工作流");
    expect(searchText).toContain("提醒与工作流");
    expect(searchText).toContain("agentic");
  });

  it("prioritizes pending approvals and latest file context in recommendations", () => {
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
    const actions = buildAiPlaybookActions({
      latestFile,
      firstPendingRun,
    });

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      latestFile,
      firstPendingRun,
      now: "2026-04-21T09:00:00.000Z",
    });

    expect(recommendations.map(item => item.action.id)).toEqual([
      "quick-ai-approvals",
      "quick-ai-file",
      "quick-file-question",
    ]);
    expect(recommendations[0].reason).toContain("待审批");
    expect(recommendations[0].scoreBreakdown).toEqual([
      {
        label: "待审批草稿",
        score: 110,
        signalType: "context",
        weightLabel: "主信号 100%",
        sourceId: "pending-approval",
        sourceLabel: "待审批草稿",
      },
    ]);
    expect(recommendations[0].details.join(" ")).toContain("run_preview_1");
    expect(recommendations[1].reason).toContain("latest-brief.pdf");
    expect(recommendations[1].scoreBreakdown).toEqual([
      {
        label: "最新文件摘要",
        score: 90,
        signalType: "context",
        weightLabel: "主信号 100%",
        sourceId: "latest-file",
        sourceLabel: "最新文件",
      },
    ]);
    expect(recommendations[1].details.join(" ")).toContain("latest-brief.pdf");
  });

  it("uses date-aware fallback recommendations without recommending file fallbacks", () => {
    const actions = buildAiPlaybookActions();

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-24T09:00:00.000Z",
    });

    expect(recommendations.map(item => item.action.id)).toEqual([
      "quick-ai-review",
      "quick-ai-memory",
      "quick-ai-workflow",
    ]);
    expect(recommendations.some(item => item.action.fallback)).toBe(false);
  });

  it("downranks recommendations that have user feedback without changing hrefs", () => {
    const actions = buildAiPlaybookActions();
    const originalReviewHref = getAction("quick-ai-review").href;

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-24T09:00:00.000Z",
      recommendationFeedbacks: [
        {
          actionId: "quick-ai-review",
          reason: "too_often",
          feedbackAt: "2026-04-21T10:00:00.000Z",
          count: 1,
        },
      ],
    });

    expect(recommendations.map(item => item.action.id)).toEqual([
      "quick-ai-memory",
      "quick-ai-workflow",
      "quick-ai-review",
    ]);
    expect(
      recommendations.find(item => item.action.id === "quick-ai-review")
        ?.details
    ).toContain("你的反馈「太频繁」已降低此推荐优先级。");
    expect(
      recommendations.find(item => item.action.id === "quick-ai-review")
        ?.scoreBreakdown
    ).toEqual([
      {
        label: "周末复盘节奏",
        score: 76,
        signalType: "context",
        weightLabel: "主信号 100%",
        sourceId: "date-rhythm",
        sourceLabel: "日期节奏",
      },
      {
        label: "默认阶段复盘（附加）",
        score: 1,
        signalType: "fallback",
        weightLabel: "附加固定 1 分",
        sourceScore: 28,
        sourceId: "fallback",
        sourceLabel: "默认兜底",
      },
    ]);
    expect(
      recommendations.find(item => item.action.id === "quick-ai-review")?.action
        .href
    ).toBe(originalReviewHref);
  });

  it("uses recent custom record trends to recommend planning, custom review, and review", () => {
    const actions = buildAiPlaybookActions();

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-22T09:00:00.000Z",
      customRecords: [
        {
          id: 1,
          date: "2026-04-22",
          recordType: "project",
          title: "YurriTime 推荐系统",
        },
        {
          id: 2,
          date: "2026-04-21",
          recordType: "project",
          title: "AI 工作台",
        },
        {
          id: 3,
          date: "2026-04-20",
          recordType: "health",
          title: "恢复记录",
        },
        {
          id: 4,
          date: "2026-04-19",
          recordType: "reading",
          title: "论文阅读",
        },
        {
          id: 5,
          date: "2026-04-18",
          recordType: "health",
          title: "训练记录",
        },
        {
          id: 6,
          date: "2026-04-10",
          recordType: "project",
          title: "旧项目记录",
        },
      ],
    });

    expect(recommendations.map(item => item.action.id)).toEqual([
      "quick-project-plan",
      "quick-custom-record-review",
      "quick-ai-review",
    ]);
    expect(recommendations[0].reason).toContain("2 条项目记录");
    expect(recommendations[1].reason).toContain("5 条自定义记录");
    expect(recommendations[1].details.join(" ")).toContain("模板覆盖");
    expect(recommendations[2].reason).toContain("3 类自定义记录");
    expect(recommendations[0].details.join(" ")).toContain(
      "YurriTime 推荐系统"
    );
    expect(recommendations[1].details.join(" ")).toContain("论文阅读");
    expect(recommendations[2].details.join(" ")).toContain(
      "health、project、reading"
    );
  });

  it("aggregates multiple recommendation signals for the same action", () => {
    const actions = buildAiPlaybookActions();
    const originalProjectPlanHref = getAction("quick-project-plan").href;

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-20T09:00:00.000Z",
      customRecords: [
        {
          id: 1,
          date: "2026-04-20",
          recordType: "project",
          title: "YurriTime 推荐聚合",
        },
        {
          id: 2,
          date: "2026-04-19",
          recordType: "project",
          title: "AI 工作台",
        },
      ],
    });

    const projectPlan = recommendations.find(
      item => item.action.id === "quick-project-plan"
    );

    expect(projectPlan?.score).toBe(109);
    expect(projectPlan?.scoreBreakdown).toEqual([
      {
        label: "项目记录趋势",
        score: 88,
        signalType: "context",
        weightLabel: "主信号 100%",
        sourceId: "custom-records",
        sourceLabel: "自定义记录",
      },
      {
        label: "周一规划节奏（附加）",
        score: 20,
        signalType: "context",
        weightLabel: "附加 25%",
        sourceScore: 78,
        sourceId: "date-rhythm",
        sourceLabel: "日期节奏",
      },
      {
        label: "默认项目规划（附加）",
        score: 1,
        signalType: "fallback",
        weightLabel: "附加固定 1 分",
        sourceScore: 32,
        sourceId: "fallback",
        sourceLabel: "默认兜底",
      },
    ]);
    expect(projectPlan?.details.join(" ")).toContain(
      "附加推荐信号：周一规划节奏（附加） +20；默认项目规划（附加） +1"
    );
    expect(projectPlan?.action.href).toBe(originalProjectPlanHref);
  });

  it("scores secondary recommendation signals through the explicit weight table", () => {
    expect(getAiPlaybookRecommendationSignalType("周一规划节奏")).toBe(
      "context"
    );
    expect(getAiPlaybookRecommendationSignalType("默认项目规划")).toBe(
      "fallback"
    );
    expect(getAiPlaybookRecommendationSignalType("未来新增信号")).toBe(
      "context"
    );
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "周一规划节奏",
        score: 78,
      })
    ).toBe(20);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "默认项目规划",
        score: 32,
      })
    ).toBe(1);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "未来新增信号",
        score: 40,
      })
    ).toBe(10);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "默认项目规划",
        score: 32,
        signalType: "context",
      })
    ).toBe(8);
    expect(
      getAiPlaybookSecondaryRecommendationSignalScore({
        label: "周一规划节奏",
        score: 78,
        signalType: "fallback",
      })
    ).toBe(1);
  });

  it("builds parseable AI route contracts for every non-fallback playbook action", () => {
    const actions = buildAiPlaybookActions({
      latestFile: {
        id: 12,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
      firstPendingRun: {
        id: "run_preview_1",
      },
    });

    for (const action of actions) {
      const href = new URL(action.href, "https://example.test");
      if (href.pathname !== "/ai") continue;

      const intent = parseAiAssistantRoute(href.search);
      expect(intent.consumed, action.id).toBe(true);

      if (action.autoRun) {
        expect(intent.autoRun, action.id).toBe(true);
        expect(intent.action, action.id).not.toBeNull();
        expect(intent.sectionId, action.id).toBe(
          getAiAssistantRouteActionSection(intent.action!)
        );
      }

      if (action.requiresFile) {
        expect(intent.fileId, action.id).toBe("12");
      }

      if (action.id === "quick-file-question") {
        expect(intent.fileQuestion.trim()).toBeTruthy();
      }
      if (
        action.id === "quick-ai-file" ||
        action.id === "quick-file-project-draft" ||
        action.id === "quick-file-workflow"
      ) {
        expect(intent.filePrompt.trim(), action.id).toBeTruthy();
      }
      if (action.id === "quick-ai-approvals") {
        expect(intent.runId).toBe("run_preview_1");
      }
    }
  });
});
