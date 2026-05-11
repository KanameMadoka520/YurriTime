import { describe, expect, it } from "vitest";
import {
  buildAiPlaybookActions,
  listRecommendedAiPlaybookActions as listRecommendedAiPlaybookActionsFromRegistry,
} from "./aiActionRegistry";
import {
  AI_PLAYBOOK_RECOMMENDATION_CANDIDATE_COLLECTORS,
  collectAiPlaybookRecommendationCandidates,
  listRecommendedAiPlaybookActions,
} from "./aiRecommendationGenerator";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";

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

describe("aiRecommendationGenerator", () => {
  it("is re-exported by the action registry for compatibility", () => {
    expect(listRecommendedAiPlaybookActionsFromRegistry).toBe(
      listRecommendedAiPlaybookActions
    );
  });

  it("aggregates direct generator signals with explicit weighting metadata", () => {
    const actions = buildAiPlaybookActions();

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-20T09:00:00.000Z",
      customRecords: [
        {
          id: 1,
          date: "2026-04-20",
          recordType: "project",
          title: "YurriTime 推荐生成器拆分",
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
  });

  it("recommends governance action status searches from recent governance snapshots", () => {
    const actions = buildAiPlaybookActions();
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-05-11T09:00:00.000Z",
      customRecords: [
        {
          id: 101,
          date: "2026-05-10",
          createdAt: "2026-05-10T08:00:00.000Z",
          recordType: "ai-governance-snapshot",
          title: "AI 治理快照 2026-05-10",
          tags: ["ai", "governance", "watch"],
          notes: buildStructuredCustomRecordNotes(
            {
              id: "starter_ai_governance_snapshot",
              name: "AI 治理快照",
              description: "",
              recordType: "ai-governance-snapshot",
              defaultTitle: "AI 治理快照",
              defaultUnit: "score",
              defaultTags: ["ai", "governance", "snapshot"],
              fields: [],
            },
            {
              snapshot_title: "AI 治理快照 2026-05-10",
              governance_score: 64,
              governance_level: "watch",
              risk_summary: "仍有少量治理问题需要处理。",
              issue_count: 2,
              action_count: 3,
              dismissed_action_count: 1,
              completed_action_count: 2,
            },
            ""
          ),
        },
      ],
      limit: 6,
    });

    const activeSearch = recommendations.find(
      item => item.action.id === "quick-ai-governance-active-actions"
    );
    const dismissedSearch = recommendations.find(
      item => item.action.id === "quick-ai-governance-dismissed-actions"
    );
    const completedSearch = recommendations.find(
      item => item.action.id === "quick-ai-governance-completed-actions"
    );

    expect(activeSearch?.reason).toContain("3 项可执行行动");
    expect(activeSearch?.reason).toContain("最近治理快照");
    expect(activeSearch?.action.href).toBe(
      "/search?q=AI+%E6%B2%BB%E7%90%86+action_count&section=records"
    );
    expect(
      activeSearch?.scoreBreakdown.some(score => score.label === "治理可执行行动")
    ).toBe(true);

    expect(dismissedSearch?.reason).toContain("1 项已暂隐行动");
    expect(dismissedSearch?.action.href).toBe(
      "/search?q=AI+%E6%B2%BB%E7%90%86+dismissed_action_count&section=records"
    );

    expect(completedSearch?.reason).toContain("2 项已处理行动");
    expect(completedSearch?.action.href).toBe(
      "/search?q=AI+%E6%B2%BB%E7%90%86+completed_action_count&section=records"
    );
  });

  it("recommends governance action status searches from live dashboard status without snapshots", () => {
    const actions = buildAiPlaybookActions();
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-05-11T09:00:00.000Z",
      governanceActionStatus: {
        activeCount: 2,
        dismissedCount: 1,
        completedCount: 1,
      },
      limit: 6,
    });

    expect(
      recommendations.some(
        item => item.action.id === "quick-ai-governance-active-actions"
      )
    ).toBe(true);
    expect(
      recommendations.some(
        item => item.action.id === "quick-ai-governance-dismissed-actions"
      )
    ).toBe(true);
    expect(
      recommendations.some(
        item => item.action.id === "quick-ai-governance-completed-actions"
      )
    ).toBe(true);
    expect(
      recommendations
        .find(item => item.action.id === "quick-ai-governance-active-actions")
        ?.details.join(" ")
    ).toContain("当前首页治理状态已显示可执行行动");
    expect(
      recommendations.find(
        item => item.action.id === "quick-ai-governance-active-actions"
      )?.reason
    ).toContain("当前治理状态");
  });

  it("collects source-tagged recommendation candidates before aggregation", () => {
    expect(
      AI_PLAYBOOK_RECOMMENDATION_CANDIDATE_COLLECTORS.map(
        collector => collector.id
      )
    ).toEqual([
      "pending-approval",
      "latest-file",
      "custom-records",
      "ai-insight-loop",
      "date-rhythm",
      "custom-rules",
      "fallback",
    ]);

    const candidates = collectAiPlaybookRecommendationCandidates({
      latestFile: {
        id: 12,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      firstPendingRun: {
        id: "run_preview_1",
        status: "preview_ready",
        createdAt: "2026-04-20T07:00:00.000Z",
      },
      now: "2026-04-20T09:00:00.000Z",
      customRecords: [
        {
          id: 1,
          date: "2026-04-20",
          recordType: "project",
          title: "YurriTime 推荐来源拆分",
        },
        {
          id: 2,
          date: "2026-04-19",
          recordType: "project",
          title: "AI 工作台",
        },
      ],
    });

    expect(
      candidates.find(item => item.id === "quick-ai-approvals")
    ).toMatchObject({
      sourceId: "pending-approval",
      sourceLabel: "待审批草稿",
      score: 110,
    });
    expect(
      candidates
        .filter(item => item.id === "quick-project-plan")
        .map(item => ({
          sourceId: item.sourceId,
          sourceLabel: item.sourceLabel,
          label: item.scoreBreakdown[0]?.label,
        }))
    ).toEqual([
      {
        sourceId: "custom-records",
        sourceLabel: "自定义记录",
        label: "项目记录趋势",
      },
      {
        sourceId: "date-rhythm",
        sourceLabel: "日期节奏",
        label: "周一规划节奏",
      },
      {
        sourceId: "fallback",
        sourceLabel: "默认兜底",
        label: "默认项目规划",
      },
    ]);
    expect(
      candidates
        .filter(item => item.sourceId === "latest-file")
        .map(item => item.id)
    ).toEqual([
      "quick-ai-file",
      "quick-file-question",
      "quick-file-project-draft",
    ]);
  });

  it("adds safe custom rule candidates without changing action hrefs", () => {
    const actions = buildAiPlaybookActions();
    const memoryHref = actions.find(
      action => action.id === "quick-ai-memory"
    )?.href;

    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-22T09:00:00.000Z",
      customRecommendationRules: [
        {
          id: "rule-memory",
          actionId: "quick-ai-memory",
          label: "每天先问趋势",
          score: 96,
          enabled: true,
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
        {
          id: "rule-disabled",
          actionId: "quick-project-plan",
          label: "禁用规则",
          score: 120,
          enabled: false,
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
      ],
    });

    expect(recommendations[0].action.id).toBe("quick-ai-memory");
    expect(recommendations[0].score).toBe(97);
    expect(recommendations[0].action.href).toBe(memoryHref);
    expect(recommendations[0].scoreBreakdown).toEqual([
      {
        label: "每天先问趋势",
        score: 96,
        signalType: "context",
        weightLabel: "主信号 100%",
        sourceId: "custom-rule:rule-memory",
        sourceLabel: "自定义规则：每天先问趋势",
      },
      {
        label: "默认趋势问答（附加）",
        score: 1,
        signalType: "fallback",
        weightLabel: "附加固定 1 分",
        sourceScore: 44,
        sourceId: "fallback",
        sourceLabel: "默认兜底",
      },
    ]);
    expect(recommendations[0].details.join(" ")).toContain(
      "不改变动作链接、自动运行或 AI 写入安全流程"
    );
    expect(
      recommendations.some(item =>
        item.scoreBreakdown.some(score => score.label.includes("禁用规则"))
      )
    ).toBe(false);
  });

  it("applies custom rule weekday and record-type conditions deterministically", () => {
    const actions = buildAiPlaybookActions();
    const recommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-20T09:00:00.000Z",
      customRecords: [
        {
          id: 1,
          date: "2026-04-20",
          recordType: "project",
          title: "项目复盘",
        },
        {
          id: 2,
          date: "2026-04-19",
          recordType: "project",
          title: "AI 工作台",
        },
      ],
      customRecommendationRules: [
        {
          id: "rule-project",
          actionId: "quick-project-plan",
          label: "项目记录触发规划",
          score: 96,
          enabled: true,
          conditions: {
            weekdays: [1],
            recordTypes: ["project"],
            minRecentRecords: 2,
          },
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
        {
          id: "rule-friday",
          actionId: "quick-ai-review",
          label: "周五复盘",
          score: 120,
          enabled: true,
          conditions: { weekdays: [5] },
          createdAt: "2026-04-30T10:00:00.000Z",
          updatedAt: "2026-04-30T10:00:00.000Z",
        },
      ],
    });

    expect(recommendations[0].action.id).toBe("quick-project-plan");
    expect(recommendations[0].scoreBreakdown[0]).toMatchObject({
      label: "项目记录触发规划",
      sourceId: "custom-rule:rule-project",
    });
    expect(recommendations[0].details.join(" ")).toContain(
      "条件：星期：周一；记录类型：project；最近 7 天至少 2 条记录"
    );
    expect(
      recommendations.some(item =>
        item.scoreBreakdown.some(score => score.label.includes("周五复盘"))
      )
    ).toBe(false);
  });

  it("allows candidate collection through an injected collector list", () => {
    const candidates = collectAiPlaybookRecommendationCandidates(
      {
        now: "2026-04-24T09:00:00.000Z",
      },
      [
        {
          id: "test-source",
          label: "测试来源",
          collect: () => [
            {
              id: "quick-ai-memory",
              score: 61,
              scoreBreakdown: [
                {
                  label: "测试信号",
                  score: 61,
                  signalType: "context",
                },
              ],
              reason: "测试候选来源。",
              details: ["用于验证 collector 注入。"],
            },
          ],
        },
      ]
    );

    expect(candidates).toEqual([
      {
        id: "quick-ai-memory",
        score: 61,
        scoreBreakdown: [
          {
            label: "测试信号",
            score: 61,
            signalType: "context",
          },
        ],
        reason: "测试候选来源。",
        details: ["用于验证 collector 注入。"],
        sourceId: "test-source",
        sourceLabel: "测试来源",
      },
    ]);
  });

  it("recommends the next AI action from recent review/plan loop records", () => {
    const actions = buildAiPlaybookActions();

    const reviewOnlyRecommendations = listRecommendedAiPlaybookActions(
      actions,
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 11,
            date: "2026-04-21",
            recordType: "ai-weekly-review",
            title: "AI 周复盘",
            tags: ["ai", "review", "week", "睡眠"],
          },
        ],
      }
    );
    const reviewToPlan = reviewOnlyRecommendations.find(
      item => item.action.id === "quick-project-plan"
    );

    expect(reviewToPlan?.scoreBreakdown[0]).toMatchObject({
      label: "AI 复盘待转计划",
      sourceId: "ai-insight-loop",
      sourceLabel: "AI 闭环",
    });
    expect(reviewToPlan?.reason).toContain("适合继续转成可执行计划");
    expect(reviewToPlan?.details.join(" ")).toContain("不会自动应用");

    const planOnlyRecommendations = listRecommendedAiPlaybookActions(actions, {
      now: "2026-04-22T09:00:00.000Z",
      customRecords: [
        {
          id: 12,
          date: "2026-04-21",
          recordType: "ai-weekly-plan",
          title: "AI 周计划",
          tags: ["ai", "plan", "week"],
        },
      ],
    });
    const planToReview = planOnlyRecommendations.find(
      item => item.action.id === "quick-ai-review"
    );

    expect(planToReview?.scoreBreakdown[0]).toMatchObject({
      label: "AI 计划待复盘",
      sourceId: "ai-insight-loop",
    });
    expect(planToReview?.reason).toContain("适合用复盘校准");

    const closedLoopRecommendations = listRecommendedAiPlaybookActions(
      actions,
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 13,
            date: "2026-04-21",
            recordType: "ai-weekly-review",
            title: "AI 周复盘",
            tags: ["ai", "review", "week"],
          },
          {
            id: 14,
            date: "2026-04-22",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week"],
          },
        ],
      }
    );
    const loopQuestion = closedLoopRecommendations.find(
      item => item.action.id === "quick-ai-memory"
    );

    expect(loopQuestion?.scoreBreakdown[0]).toMatchObject({
      label: "AI 闭环复查",
      sourceId: "ai-insight-loop",
    });
    expect(loopQuestion?.details.join(" ")).toContain(
      "AI 复盘 1 条，AI 计划 1 条"
    );
  });

  it("recommends recording execution evidence when an AI plan has no follow-up records", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 21,
            date: "2026-04-18",
            createdAt: "2026-04-18T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week"],
          },
          {
            id: 22,
            date: "2026-04-17",
            createdAt: "2026-04-17T08:00:00.000Z",
            recordType: "project",
            title: "计划前项目记录",
            tags: ["project"],
          },
        ],
      }
    );

    const evidenceRecord = recommendations.find(
      item => item.action.id === "quick-ai-plan-evidence"
    );
    const evidenceHref = new URL(
      evidenceRecord?.action.href ?? "",
      "http://localhost"
    );

    expect(evidenceRecord?.scoreBreakdown[0]).toMatchObject({
      label: "AI 计划缺执行证据",
      sourceId: "ai-insight-loop",
    });
    expect(evidenceRecord?.reason).toContain("先补记执行证据");
    expect(evidenceRecord?.details.join(" ")).toContain("不会自动写入记录");
    expect(evidenceHref.pathname).toBe("/records");
    expect(evidenceHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(evidenceHref.searchParams.get("field.evidence_title")).toContain(
      "AI 周计划"
    );
    expect(evidenceHref.searchParams.get("field.evidence_status")).toBe(
      "blocked"
    );
    expect(evidenceHref.searchParams.get("field.evidence_score")).toBe("10");
    expect(evidenceHref.searchParams.get("field.evidence_result")).toContain(
      "还没有可确认的后续记录"
    );
    expect(
      evidenceHref.searchParams.get("field.verification_method")
    ).toContain("如何验证");
    expect(evidenceHref.searchParams.get("field.artifact_ref")).toContain(
      "产物引用"
    );
    expect(evidenceHref.searchParams.get("field.next_gap")).toContain(
      "优先补齐"
    );
    expect(evidenceHref.searchParams.get("notes")).toContain("来源计划");
  });

  it("recommends a trend question when AI plan follow-up evidence is weak", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 31,
            date: "2026-04-21",
            createdAt: "2026-04-21T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "algorithm"],
          },
          {
            id: 32,
            date: "2026-04-21",
            createdAt: "2026-04-21T09:00:00.000Z",
            recordType: "life",
            title: "整理房间",
            tags: ["home"],
          },
        ],
      }
    );

    const weakEvidenceQuestion = recommendations.find(
      item =>
        item.action.id === "quick-ai-memory" &&
        item.scoreBreakdown.some(score => score.label === "AI 计划跟进证据弱")
    );

    expect(weakEvidenceQuestion?.reason).toContain("暂未匹配计划标签或类型");
    expect(weakEvidenceQuestion?.details.join(" ")).toContain("对齐率 0%");
    expect(weakEvidenceQuestion?.details.join(" ")).toContain(
      "计划信号：algorithm"
    );
    expect(weakEvidenceQuestion?.details.join(" ")).toContain(
      "不代表计划一定没有执行"
    );

    const weakEvidenceHref = new URL(
      weakEvidenceQuestion?.action.href ?? "",
      "http://localhost"
    );
    const weakEvidenceQuestionText =
      weakEvidenceHref.searchParams.get("memoryQuestion") ?? "";
    expect(weakEvidenceHref.searchParams.get("action")).toBe("memory-query");
    expect(weakEvidenceHref.searchParams.get("autoRun")).toBe("1");
    expect(weakEvidenceQuestionText).toContain(
      "请复查我最近 AI 计划的执行证据"
    );
    expect(weakEvidenceQuestionText).toContain("证据质量：weak");
    expect(weakEvidenceQuestionText).toContain(
      "后续记录：1 条，其中对齐 0 条，未匹配 1 条。"
    );
    expect(weakEvidenceQuestionText).toContain("计划信号：algorithm");
  });

  it("recommends reviewing partially aligned AI plan evidence", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 33,
            date: "2026-04-20",
            createdAt: "2026-04-20T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "project"],
          },
          {
            id: 34,
            date: "2026-04-21",
            createdAt: "2026-04-21T09:00:00.000Z",
            recordType: "project",
            title: "项目后端推进",
            tags: ["backend"],
          },
          {
            id: 35,
            date: "2026-04-21",
            createdAt: "2026-04-21T10:00:00.000Z",
            recordType: "health",
            title: "晚间散步",
            tags: ["walk"],
          },
        ],
      }
    );

    const partialEvidenceReview = recommendations.find(
      item =>
        item.action.id === "quick-ai-memory" &&
        item.scoreBreakdown.some(score => score.label === "AI 计划证据部分对齐")
    );
    const partialEvidenceHref = new URL(
      partialEvidenceReview?.action.href ?? "",
      "http://localhost"
    );
    const partialEvidenceQuestionText =
      partialEvidenceHref.searchParams.get("memoryQuestion") ?? "";

    expect(partialEvidenceReview?.reason).toContain("只有部分匹配计划信号");
    expect(partialEvidenceReview?.details.join(" ")).toContain("对齐 1 条");
    expect(partialEvidenceReview?.details.join(" ")).toContain("未匹配 1 条");
    expect(partialEvidenceHref.searchParams.get("action")).toBe("memory-query");
    expect(partialEvidenceHref.searchParams.get("autoRun")).toBe("1");
    expect(partialEvidenceQuestionText).toContain(
      "请复查我最近 AI 计划的执行证据"
    );
    expect(partialEvidenceQuestionText).toContain(
      "证据质量：partial，评分 70，对齐率 50%。"
    );
    expect(partialEvidenceQuestionText).toContain("匹配信号：project");
  });

  it("recommends filling support fields when AI plan evidence lacks verification artifacts", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 136,
            date: "2026-04-20",
            createdAt: "2026-04-20T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "algorithm"],
          },
          {
            id: 137,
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
      }
    );

    const supportRepair = recommendations.find(
      item => item.action.id === "quick-ai-plan-evidence"
    );
    const supportRepairHref = new URL(
      supportRepair?.action.href ?? "",
      "http://localhost"
    );

    expect(supportRepair?.scoreBreakdown[0]).toMatchObject({
      label: "AI 计划证据缺支撑",
      sourceId: "ai-insight-loop",
    });
    expect(supportRepair?.reason).toContain("缺少验证方式或证据产物");
    expect(supportRepair?.details.join(" ")).toContain(
      "支撑缺口：缺验证 1 条，缺产物 1 条"
    );
    expect(supportRepairHref.pathname).toBe("/records");
    expect(supportRepairHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(
      supportRepairHref.searchParams.get("field.evidence_result")
    ).toContain("补齐已有证据");
    expect(
      supportRepairHref.searchParams.get("field.verification_method")
    ).toContain("请补充这条证据如何验证");
    expect(supportRepairHref.searchParams.get("field.artifact_ref")).toContain(
      "请填写能回溯的产物引用"
    );
    expect(supportRepairHref.searchParams.get("field.next_gap")).toContain(
      "优先补齐缺失的验证方式和证据产物"
    );
    expect(supportRepairHref.searchParams.get("notes")).toContain("支撑缺口");
  });

  it("recommends the evidence gap queue when multiple AI plan evidence records need support", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 236,
            date: "2026-04-20",
            createdAt: "2026-04-20T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "algorithm"],
          },
          {
            id: 237,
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
          {
            id: 238,
            date: "2026-04-21",
            createdAt: "2026-04-21T10:00:00.000Z",
            recordType: "ai-plan-evidence",
            title: "AI 执行证据：整理复盘",
            tags: ["ai", "plan-evidence"],
            notes: buildAiPlanEvidenceNotes(
              {
                evidence_title: "AI 执行证据：整理复盘",
                evidence_status: "partial",
                evidence_score: 65,
                evidence_result: "整理了复盘草稿，但还没有关联产物。",
                verification_method: "人工复盘完成。",
                artifact_ref: "",
              },
              "整理复盘草稿，缺产物。"
            ),
          },
        ],
      }
    );

    const gapQueue = recommendations.find(
      item => item.action.id === "quick-ai-evidence-gaps"
    );
    const gapQueueHref = new URL(
      gapQueue?.action.href ?? "",
      "http://localhost"
    );

    expect(gapQueue?.scoreBreakdown[0]).toMatchObject({
      label: "AI 计划证据缺口成队列",
      sourceId: "ai-insight-loop",
    });
    expect(gapQueue?.reason).toContain("打开证据缺口队列批量处理");
    expect(gapQueue?.details.join(" ")).toContain(
      "缺口规模：缺验证 1 条，缺产物 2 条"
    );
    expect(gapQueue?.details.join(" ")).toContain("快赢补证据清单");
    expect(gapQueueHref.pathname).toBe("/search");
    expect(gapQueueHref.searchParams.get("q")).toBe("证据缺口");
    expect(gapQueueHref.searchParams.get("section")).toBe("evidence-gaps");
  });

  it("recommends reviewing explicit AI plan execution evidence", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 36,
            date: "2026-04-20",
            createdAt: "2026-04-20T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "algorithm"],
          },
          {
            id: 37,
            date: "2026-04-21",
            createdAt: "2026-04-21T09:00:00.000Z",
            recordType: "ai-plan-evidence",
            title: "AI 执行证据：完成算法训练",
            tags: ["ai", "plan-evidence"],
            notes: buildAiPlanEvidenceNotes(
              {
                evidence_title: "AI 执行证据：完成算法训练",
                verification_method: "Vitest 通过，题解复盘完成。",
                artifact_ref: "commit abc123 / algorithm-notes.md",
              },
              "完成算法训练并提交产物。"
            ),
          },
        ],
      }
    );

    const evidenceReview = recommendations.find(
      item => item.action.id === "quick-ai-memory"
    );

    expect(evidenceReview?.scoreBreakdown[0]).toMatchObject({
      label: "AI 计划执行证据已补记",
      sourceId: "ai-insight-loop",
    });
    const evidenceReviewHref = new URL(
      evidenceReview?.action.href ?? "",
      "http://localhost"
    );
    expect(evidenceReviewHref.searchParams.get("action")).toBe("memory-query");
    expect(evidenceReviewHref.searchParams.get("memoryQuestion")).toContain(
      "最新执行证据：AI 执行证据：完成算法训练"
    );
    expect(evidenceReviewHref.searchParams.get("memoryQuestion")).toContain(
      "带验证方式 1 条；带证据产物 1 条"
    );
    expect(evidenceReviewHref.searchParams.get("memoryQuestion")).toContain(
      "最新证据验证方式：Vitest 通过，题解复盘完成。"
    );
    expect(evidenceReviewHref.searchParams.get("memoryQuestion")).toContain(
      "最新证据产物：commit abc123 / algorithm-notes.md"
    );
    expect(evidenceReviewHref.searchParams.get("memoryQuestion")).toContain(
      "是否需要转成新修正计划"
    );
    expect(evidenceReview?.reason).toContain("显式执行证据");
    expect(evidenceReview?.details.join(" ")).toContain("最新证据");
    expect(evidenceReview?.details.join(" ")).toContain(
      "显式证据支撑：带验证 1 条，带产物 1 条"
    );
    expect(evidenceReview?.details.join(" ")).toContain(
      "最新证据产物：commit abc123 / algorithm-notes.md"
    );
    expect(
      recommendations.some(item =>
        item.scoreBreakdown.some(score => score.label === "AI 计划跟进证据弱")
      )
    ).toBe(false);
  });

  it("recommends refinement planning after an AI plan follow-up review is saved", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 41,
            date: "2026-04-20",
            createdAt: "2026-04-20T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "algorithm"],
          },
          {
            id: 42,
            date: "2026-04-21",
            createdAt: "2026-04-21T09:00:00.000Z",
            recordType: "life",
            title: "整理房间",
            tags: ["home"],
          },
          {
            id: 43,
            date: "2026-04-22",
            createdAt: "2026-04-22T08:00:00.000Z",
            recordType: "ai-plan-followup-review",
            title: "AI 计划复查",
            tags: ["ai", "review", "plan-followup", "weak"],
          },
        ],
      }
    );

    const refinePlan = recommendations.find(
      item => item.action.id === "quick-ai-plan-refine"
    );

    expect(refinePlan?.scoreBreakdown[0]).toMatchObject({
      label: "AI 计划复查已沉淀",
      sourceId: "ai-insight-loop",
    });
    expect(refinePlan?.reason).toContain("转成下一轮计划");
    expect(refinePlan?.details.join(" ")).toContain("最新复查：AI 计划复查");
    expect(
      recommendations.some(item =>
        item.scoreBreakdown.some(score => score.label === "AI 计划跟进证据弱")
      )
    ).toBe(false);
  });

  it("treats saved AI plan refinements as the newest plan tracking target", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-22T09:00:00.000Z",
        customRecords: [
          {
            id: 51,
            date: "2026-04-20",
            createdAt: "2026-04-20T08:00:00.000Z",
            recordType: "ai-weekly-plan",
            title: "AI 周计划",
            tags: ["ai", "plan", "week", "algorithm"],
          },
          {
            id: 52,
            date: "2026-04-21",
            createdAt: "2026-04-21T08:00:00.000Z",
            recordType: "ai-plan-followup-review",
            title: "AI 计划复查",
            tags: ["ai", "review", "plan-followup", "weak"],
          },
          {
            id: 53,
            date: "2026-04-22",
            createdAt: "2026-04-22T08:00:00.000Z",
            recordType: "ai-plan-refinement",
            title: "AI 修正计划",
            tags: ["ai", "plan", "refinement", "algorithm"],
          },
        ],
      }
    );

    expect(
      recommendations.some(item => item.action.id === "quick-ai-plan-refine")
    ).toBe(false);
    expect(
      recommendations.some(item =>
        item.details.join(" ").includes("最近计划：AI 修正计划")
      )
    ).toBe(true);
  });

  it("keeps recommendations as launcher metadata and excludes fallback file actions", () => {
    const recommendations = listRecommendedAiPlaybookActions(
      buildAiPlaybookActions(),
      {
        now: "2026-04-24T09:00:00.000Z",
      }
    );

    expect(recommendations.map(item => item.action.id)).toEqual([
      "quick-ai-review",
      "quick-ai-memory",
      "quick-ai-workflow",
    ]);
    expect(recommendations.some(item => item.action.fallback)).toBe(false);
    expect(recommendations.every(item => item.action.href)).toBe(true);
  });
});
