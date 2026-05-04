import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import type { CustomRecordTemplate } from "./customRecordTemplates";
import {
  buildProjectAutomationHealthSummaries,
  buildProjectAutomationNotificationAction,
  buildProjectAutomationRulePreview,
  buildProjectAutomationRules,
  buildProjectFileActionLinks,
  buildProjectActionLinks,
  buildProjectAgingInsights,
  buildProjectRecoveryPulse,
  buildProjectRecoveryBatchHref,
  buildDailyGoalOverview,
  buildDailyGoalSeries,
  mergeProjectAutomationRules,
  buildProjectBoard,
  buildProjectHubRecords,
  buildProjectHubSummary,
  buildProjectPlanArchive,
  buildProjectTagSummary,
  listRecentProjectFiles,
  listProjectNextActions,
} from "./projectHub";

const projectTemplate: CustomRecordTemplate = {
  id: "starter_project",
  name: "项目节点",
  description: "",
  recordType: "project",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: ["project"],
  fields: [],
};

const dailyPlanTemplate: CustomRecordTemplate = {
  id: "starter_ai_daily_plan",
  name: "AI 日计划",
  description: "",
  recordType: "ai-daily-plan",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: ["ai", "plan", "day"],
  fields: [],
};

function getParams(href: string) {
  return new URL(href, "https://example.test").searchParams;
}

describe("projectHub", () => {
  it("builds project records with normalized status and structured fields", () => {
    const records = buildProjectHubRecords([
      {
        id: 1,
        date: "2026-04-15",
        title: "完成项目页设计",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "backend", "doing"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          {
            milestone: "完成项目页设计",
            status: "doing",
            impact: "统一项目入口",
            next_step: "补项目页数据解析",
          },
          "继续推进"
        ),
        createdAt: "2026-04-15T08:00:00.000Z",
      },
      {
        id: 2,
        date: "2026-04-14",
        title: "修复导入逻辑",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "done"],
        notes: "",
        createdAt: "2026-04-14T08:00:00.000Z",
      },
    ]);

    expect(records[0]).toMatchObject({
      id: 1,
      status: "doing",
      statusLabel: "进行中",
      impact: "统一项目入口",
      nextStep: "补项目页数据解析",
      displayTags: ["backend"],
    });
    expect(records[1]?.status).toBe("done");
  });

  it("builds board columns, next actions, and tag summaries", () => {
    const records = buildProjectHubRecords([
      {
        id: 1,
        date: "2026-04-15",
        title: "页面布局",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "frontend", "doing"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "doing", next_step: "补移动端适配", impact: "统一入口" },
          ""
        ),
        createdAt: "2026-04-15T08:00:00.000Z",
      },
      {
        id: 2,
        date: "2026-04-14",
        title: "接口联调",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "backend", "blocked"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "blocked", next_step: "等通知状态接口稳定" },
          ""
        ),
        createdAt: "2026-04-14T08:00:00.000Z",
      },
      {
        id: 3,
        date: "2026-04-13",
        title: "验收上线",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "done"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "done" },
          ""
        ),
        createdAt: "2026-04-13T08:00:00.000Z",
      },
    ]);

    const board = buildProjectBoard(records);
    const nextActions = listProjectNextActions(records);
    const tags = buildProjectTagSummary(records);

    expect(board.find(column => column.status === "doing")?.count).toBe(1);
    expect(board.find(column => column.status === "blocked")?.count).toBe(1);
    expect(nextActions.map(item => item.id)).toEqual([1, 2]);
    expect(nextActions[0]).toMatchObject({
      impact: "统一入口",
      plainNotes: "",
    });
    expect(tags).toEqual([
      { tag: "backend", count: 1 },
      { tag: "frontend", count: 1 },
    ]);
  });

  it("builds stale and blocked project recovery insights with AI workflow links", () => {
    const records = buildProjectHubRecords([
      {
        id: 1,
        date: "2026-04-20",
        title: "新项目",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "doing"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "doing", next_step: "继续推进" },
          ""
        ),
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 2,
        date: "2026-04-10",
        title: "旧阻塞",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "blocked"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          {
            status: "blocked",
            next_step: "拆掉环境卡点",
            impact: "恢复交付节奏",
          },
          ""
        ),
        createdAt: "2026-04-10T08:00:00.000Z",
      },
      {
        id: 3,
        date: "2026-04-11",
        title: "旧待办",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "todo"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "todo", next_step: "确认是否保留" },
          ""
        ),
        createdAt: "2026-04-11T08:00:00.000Z",
      },
    ]);

    const insights = buildProjectAgingInsights({
      records,
      today: "2026-04-20",
    });

    expect(insights.map(item => item.id)).toEqual([2, 3]);
    expect(insights[0]).toMatchObject({
      title: "旧阻塞",
      ageDays: 10,
      severity: "action",
      reason: "已阻塞 10 天，建议先拆掉卡点或改写下一步。",
      nextStep: "拆掉环境卡点",
    });
    expect(insights[0]?.recoveryHref).toContain("action=workflow");
    expect(insights[0]?.recoveryHref).toContain("autoRun=1");
    expect(decodeURIComponent(insights[0]?.recoveryHref ?? "")).toContain(
      "恢复项目「旧阻塞」"
    );
    expect(insights[1]).toMatchObject({
      title: "旧待办",
      ageDays: 9,
      severity: "warning",
    });

    const pulse = buildProjectRecoveryPulse({
      records,
      today: "2026-04-20",
    });
    expect(pulse).toMatchObject({
      status: "action",
      headline: "有 1 个项目停滞较久，建议让 AI 生成恢复动作。",
      agingCount: 2,
      blockedWithoutNextStepCount: 0,
      missingNextStepCount: 0,
      recommendedProjectIds: [2, 3],
      recommendedActionLabel: "恢复长期停滞项目",
    });

    const batchHref = buildProjectRecoveryBatchHref({
      pulse,
      records,
    });
    expect(batchHref).toContain("action=workflow");
    expect(batchHref).toContain("autoRun=1");
    expect(decodeURIComponent(batchHref ?? "")).toContain("旧阻塞");
    expect(decodeURIComponent(batchHref ?? "")).toContain("旧待办");
  });

  it("prioritizes blocked projects that do not have a next step", () => {
    const records = buildProjectHubRecords([
      {
        id: 4,
        date: "2026-04-19",
        title: "缺下一步阻塞",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "blocked"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "blocked", next_step: "" },
          ""
        ),
        createdAt: "2026-04-19T08:00:00.000Z",
      },
    ]);

    expect(
      buildProjectRecoveryPulse({
        records,
        today: "2026-04-20",
      })
    ).toMatchObject({
      status: "action",
      headline: "有 1 个阻塞项目缺少下一步，建议先补恢复动作。",
      blockedWithoutNextStepCount: 1,
      missingNextStepCount: 1,
      recommendedProjectIds: [4],
    });
  });

  it("builds project action links for planning, workflow, and automation seeds", () => {
    const links = buildProjectActionLinks({
      id: 21,
      title: "项目目标页",
      nextStep: "补自动化规则入口",
      impact: "统一推进动作入口",
      plainNotes: "",
    });

    expect(links.planningHref).toContain("action=planning");
    expect(links.planningHref).toContain(
      encodeURIComponent("项目目标页：补自动化规则入口")
    );
    expect(links.workflowHref).toContain("action=workflow");
    expect(links.workflowHref).toContain(
      encodeURIComponent(
        "项目目标页；下一步：补自动化规则入口；影响：统一推进动作入口"
      )
    );
    expect(links.planningRuleHref).toContain("section=ai-automation-panel");
    expect(links.planningRuleHref).toContain("automationStarter=planning");
    expect(links.planningRuleHref).toContain("automationSourceKind=project");
    expect(links.planningRuleHref).toContain("automationSourceRecordId=21");
    expect(links.planningRuleHref).toContain(
      "automationSourceRuleKind=planning"
    );
    expect(links.planningRuleHref).toContain(
      "automationLabel=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5+%C2%B7+%E8%A7%84%E5%88%92%E8%A7%84%E5%88%99"
    );
    expect(links.workflowRuleHref).toContain("automationStarter=workflow");
    expect(links.workflowRuleHref).toContain("automationSourceKind=project");
    expect(links.workflowRuleHref).toContain("automationSourceRecordId=21");
    expect(links.workflowRuleHref).toContain(
      "automationSourceRuleKind=workflow"
    );
    expect(links.workflowRuleHref).toContain(
      "automationLabel=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5+%C2%B7+%E5%B7%A5%E4%BD%9C%E6%B5%81%E8%A7%84%E5%88%99"
    );
  });

  it("prefers existing project automation diagnosis links when rules already exist", () => {
    const links = buildProjectActionLinks(
      {
        id: 21,
        title: "项目目标页",
        nextStep: "补自动化规则入口",
        impact: "统一推进动作入口",
        plainNotes: "",
      },
      {
        planningRuleId: "project-planning-21",
        workflowRuleId: "project-workflow-21",
        ruleSummaries: [
          {
            sourceRuleKind: "planning",
            detailHref:
              "/ai?section=ai-automation-operations&automationRuleView=health&automationRuleId=project-planning-21",
          },
          {
            sourceRuleKind: "workflow",
            detailHref:
              "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=project-workflow-21",
          },
        ],
      } as Parameters<typeof buildProjectActionLinks>[1]
    );

    expect(links.planningRuleHref).toBe(
      "/ai?section=ai-automation-operations&automationRuleView=health&automationRuleId=project-planning-21"
    );
    expect(links.workflowRuleHref).toBe(
      "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=project-workflow-21"
    );
  });

  it("builds project notification deep links from automation summary note sources", () => {
    expect(
      buildProjectAutomationNotificationAction({
        projectId: 21,
        noteSource: "failed-job",
      })
    ).toEqual({
      label: "查看失败通知",
      href: "/notifications?scope=failed&projectId=21",
    });
    expect(
      buildProjectAutomationNotificationAction({
        projectId: 21,
        noteSource: "skipped-evaluation",
      })
    ).toEqual({
      label: "查看跳过通知",
      href: "/notifications?scope=skipped&projectId=21",
    });
    expect(
      buildProjectAutomationNotificationAction({
        projectId: 21,
        noteSource: "completed-job",
      })
    ).toEqual({
      label: "查看完成通知",
      href: "/notifications?scope=completed&projectId=21",
    });
    expect(
      buildProjectAutomationNotificationAction({
        projectId: 21,
        noteSource: "running-job",
      })
    ).toBeNull();
  });

  it("builds disabled project automation rules with deterministic ids", () => {
    const rules = buildProjectAutomationRules(
      [
        {
          id: 21,
          title: "项目目标页",
          statusLabel: "进行中",
          nextStep: "补批量规则",
          impact: "统一动作入口",
          plainNotes: "需要和项目页批量操作结合",
        },
      ],
      "both"
    );
    const preview = buildProjectAutomationRulePreview(rules, [
      {
        id: 21,
        title: "项目目标页",
      },
    ]);

    expect(rules).toHaveLength(2);
    expect(rules[0]).toMatchObject({
      id: "project-planning-21",
      enabled: false,
      feature: "planning",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "planning",
    });
    expect(rules[1]).toMatchObject({
      id: "project-workflow-21",
      enabled: false,
      feature: "workflow",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
    });
    expect(preview).toEqual([
      expect.objectContaining({
        id: "project-planning-21",
        sourceRecordId: 21,
        sourceTitle: "项目目标页",
        kind: "planning",
        label: "项目目标页 · 规划规则",
        detail: expect.stringContaining("围绕项目"),
        isExisting: false,
      }),
      expect.objectContaining({
        id: "project-workflow-21",
        sourceRecordId: 21,
        sourceTitle: "项目目标页",
        kind: "workflow",
        label: "项目目标页 · 工作流规则",
        detail: expect.stringContaining("围绕项目"),
        isExisting: false,
      }),
    ]);
  });

  it("merges regenerated project rules without duplicating and keeps user tuning", () => {
    const merged = mergeProjectAutomationRules(
      [
        {
          id: "project-workflow-21",
          label: "旧规则",
          enabled: true,
          feature: "workflow",
          scheduleType: "daily",
          time: "08:30",
          weekday: null,
          conditionType: "memory-tag-present",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "project",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "",
          workflowPeriod: "month",
          workflowHorizon: "day",
          workflowObjective: "旧目标",
          createdAt: "2026-04-15T10:00:00.000Z",
          updatedAt: "2026-04-15T10:00:00.000Z",
          lastTriggeredAt: null,
          lastCompletedAt: null,
        },
        {
          id: "rule-review-1",
          label: "无关规则",
          enabled: true,
          feature: "review",
          scheduleType: "weekly",
          time: "20:30",
          weekday: 0,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "保留原样",
          planHorizon: "week",
          planGoal: "",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
          createdAt: "2026-04-10T10:00:00.000Z",
          updatedAt: "2026-04-10T10:00:00.000Z",
          lastTriggeredAt: null,
          lastCompletedAt: null,
        },
      ],
      buildProjectAutomationRules(
        [
          {
            id: 21,
            title: "项目目标页",
            statusLabel: "进行中",
            nextStep: "补批量规则",
            impact: "统一动作入口",
            plainNotes: "",
          },
        ],
        "workflow"
      )
    );

    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({
      id: "rule-review-1",
      focus: "保留原样",
    });
    expect(merged[1]).toMatchObject({
      id: "project-workflow-21",
      enabled: true,
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
      scheduleType: "daily",
      time: "08:30",
      conditionType: "memory-tag-present",
      conditionTag: "project",
      workflowPeriod: "month",
      workflowHorizon: "day",
    });
    expect(merged[1]?.workflowObjective).toContain("项目目标页");
    expect(merged[1]?.label).toBe("项目目标页 · 工作流规则");
  });

  it("builds project automation health summaries from linked rules and history", () => {
    const summaries = buildProjectAutomationHealthSummaries({
      records: [
        { id: 21, title: "项目目标页" },
        { id: 22, title: "导入整合" },
        { id: 23, title: "未配置项目" },
        { id: 24, title: "睡眠守护" },
      ],
      rules: [
        {
          id: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          enabled: true,
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          feature: "workflow",
          scheduleType: "weekly",
          time: "21:00",
          weekday: 0,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "推进项目目标页收口",
          createdAt: "2026-04-16T09:00:00.000Z",
          updatedAt: "2026-04-16T09:00:00.000Z",
          lastTriggeredAt: "2026-04-16T21:00:00.000Z",
          lastCompletedAt: null,
        },
        {
          id: "project-planning-21",
          label: "项目目标页 · 规划规则",
          enabled: true,
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "planning",
          feature: "planning",
          scheduleType: "daily",
          time: "08:30",
          weekday: null,
          conditionType: "completed-pomodoros-below",
          conditionThreshold: 2,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "整理项目目标页后续计划",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
          createdAt: "2026-04-16T09:30:00.000Z",
          updatedAt: "2026-04-16T09:30:00.000Z",
          lastTriggeredAt: "2026-04-17T08:30:00.000Z",
          lastCompletedAt: "2026-04-17T08:34:00.000Z",
        },
        {
          id: "project-planning-22",
          label: "导入整合 · 规划规则",
          enabled: false,
          sourceKind: "project",
          sourceRecordId: 22,
          sourceRuleKind: "planning",
          feature: "planning",
          scheduleType: "weekly",
          time: "20:30",
          weekday: 0,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "梳理导入整合计划",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
          createdAt: "2026-04-16T09:00:00.000Z",
          updatedAt: "2026-04-16T09:00:00.000Z",
          lastTriggeredAt: null,
          lastCompletedAt: null,
        },
        {
          id: "project-workflow-24",
          label: "睡眠守护 · 工作流规则",
          enabled: true,
          sourceKind: "project",
          sourceRecordId: 24,
          sourceRuleKind: "workflow",
          feature: "workflow",
          scheduleType: "daily",
          time: "09:00",
          weekday: null,
          conditionType: "sleep-hours-below",
          conditionThreshold: 7,
          conditionWindow: "week",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "",
          workflowPeriod: "week",
          workflowHorizon: "day",
          workflowObjective: "睡眠不足时生成恢复动作",
          createdAt: "2026-04-16T10:00:00.000Z",
          updatedAt: "2026-04-16T10:00:00.000Z",
          lastTriggeredAt: null,
          lastCompletedAt: null,
        },
      ],
      jobs: [
        {
          id: "job_project_21_failed",
          ruleId: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          triggerKey: "weekly:2026-04-16",
          scheduledFor: "2026-04-16T21:00:00.000Z",
          status: "failed",
          createdAt: "2026-04-16T21:00:00.000Z",
          updatedAt: "2026-04-16T21:03:00.000Z",
          startedAt: "2026-04-16T21:00:10.000Z",
          completedAt: "2026-04-16T21:03:00.000Z",
          error: "模型连接失败",
          runId: null,
          resultSummary: "",
        },
        {
          id: "job_project_21_completed",
          ruleId: "project-planning-21",
          label: "项目目标页 · 规划规则",
          feature: "planning",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "planning",
          triggerSource: "schedule",
          triggerKey: "daily:2026-04-17T08:30",
          scheduledFor: "2026-04-17T08:30:00.000Z",
          status: "completed",
          createdAt: "2026-04-17T08:30:00.000Z",
          updatedAt: "2026-04-17T08:34:00.000Z",
          startedAt: "2026-04-17T08:30:05.000Z",
          completedAt: "2026-04-17T08:34:00.000Z",
          error: "",
          runId: "run-project-21-planning",
          resultSummary: "已生成本周计划",
        },
      ],
      evaluationEvents: [
        {
          id: "eval_project_21_workflow",
          ruleId: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          outcome: "enqueued",
          eventKey: "weekly:2026-04-16",
          scheduledFor: "2026-04-16T21:00:00.000Z",
          reasonCode: "enqueued",
          details: {},
          summary: "已入队",
          createdAt: "2026-04-16T21:00:00.000Z",
          updatedAt: "2026-04-16T21:01:00.000Z",
        },
        {
          id: "eval_project_21_planning",
          ruleId: "project-planning-21",
          label: "项目目标页 · 规划规则",
          feature: "planning",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "planning",
          triggerSource: "schedule",
          outcome: "enqueued",
          eventKey: "daily:2026-04-17T08:30",
          scheduledFor: "2026-04-17T08:30:00.000Z",
          reasonCode: "enqueued",
          details: {},
          summary: "已入队",
          createdAt: "2026-04-17T08:30:00.000Z",
          updatedAt: "2026-04-17T08:30:00.000Z",
        },
        {
          id: "eval_project_24",
          ruleId: "project-workflow-24",
          label: "睡眠守护 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 24,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          outcome: "skipped-condition-failed",
          eventKey: "daily:2026-04-17T09:00",
          scheduledFor: "2026-04-17T09:00:00.000Z",
          reasonCode: "condition-not-met",
          details: {
            conditionType: "sleep-hours-below",
            conditionThreshold: 7,
            conditionWindow: "week",
            conditionTag: "",
          },
          summary: "条件未满足",
          createdAt: "2026-04-17T09:00:00.000Z",
          updatedAt: "2026-04-17T09:01:00.000Z",
        },
      ],
    });

    const summaryByProjectId = new Map(
      summaries.map(summary => [summary.projectId, summary])
    );

    expect(summaryByProjectId.get(21)).toMatchObject({
      projectId: 21,
      title: "项目目标页",
      ruleCount: 2,
      enabledRuleCount: 2,
      planningRuleId: "project-planning-21",
      workflowRuleId: "project-workflow-21",
      primaryRuleId: "project-workflow-21",
      primaryRuleKind: "workflow",
      primaryRuleFeature: "workflow",
      primaryRuleFeatureLabel: "Agent Workflow",
      primaryRuleState: "attention-failed",
      primaryRuleStateLabel: "最近执行失败",
      recentEnqueuedCount: 2,
      recentSkippedCount: 0,
      recentFailedCount: 1,
      failedJobCount: 1,
      status: "attention",
      statusLabel: "需要处理",
      latestRuleState: "ok-completed",
      latestRuleStateLabel: "最近完成",
      failedRuleCount: 1,
      skippedRuleCount: 0,
      activeRuleCount: 0,
      healthyRuleCount: 1,
      pausedRuleCount: 0,
      idleRuleCount: 0,
      featureLabels: ["Agent Workflow", "AI 规划"],
      featureSummary: "Agent Workflow / AI 规划",
      configuredConditionSummary: "",
      conditionSummary: "",
      conditionSummarySource: "none",
      note: "模型连接失败",
      noteSource: "failed-job",
    });
    expect(summaryByProjectId.get(21)?.ruleSummaries).toEqual([
      expect.objectContaining({
        ruleId: "project-workflow-21",
        detailHref: expect.any(String),
        sourceRuleKind: "workflow",
        state: "attention-failed",
        stateLabel: "最近执行失败",
        featureLabel: "Agent Workflow",
        scheduleSummary: "周日 21:00",
        objectiveSummary: "推进项目目标页收口",
        configuredConditionSummary: "",
        conditionSummary: "",
        conditionSummarySource: "none",
        note: "模型连接失败",
        noteSource: "failed-job",
        failedJobCount: 1,
      }),
      expect.objectContaining({
        ruleId: "project-planning-21",
        detailHref: expect.any(String),
        sourceRuleKind: "planning",
        state: "ok-completed",
        stateLabel: "最近完成",
        featureLabel: "AI 规划",
        scheduleSummary: "每天 08:30",
        objectiveSummary: "整理项目目标页后续计划",
        configuredConditionSummary: "今天 已完成番茄少于 2",
        conditionSummary: "今天 已完成番茄少于 2",
        conditionSummarySource: "rule-config",
        note: "最近一次项目自动化已顺利完成。",
        noteSource: "completed-job",
        failedJobCount: 0,
      }),
    ]);
    const workflowRuleHref = getParams(
      summaryByProjectId.get(21)!.ruleSummaries[0]!.detailHref
    );
    expect(workflowRuleHref.get("section")).toBe("ai-automation-jobs");
    expect(workflowRuleHref.get("automationSourceKind")).toBe("project");
    expect(workflowRuleHref.get("automationSourceRecordId")).toBe("21");
    expect(workflowRuleHref.get("automationSourceRuleKind")).toBe("workflow");
    expect(workflowRuleHref.get("automationRuleView")).toBe("failures");
    expect(workflowRuleHref.get("automationRuleId")).toBe(
      "project-workflow-21"
    );
    expect(workflowRuleHref.get("automationJobId")).toBe(
      "job_project_21_failed"
    );

    const planningRuleHref = getParams(
      summaryByProjectId.get(21)!.ruleSummaries[1]!.detailHref
    );
    expect(planningRuleHref.get("section")).toBe("ai-automation-operations");
    expect(planningRuleHref.get("automationSourceKind")).toBe("project");
    expect(planningRuleHref.get("automationSourceRecordId")).toBe("21");
    expect(planningRuleHref.get("automationSourceRuleKind")).toBe("planning");
    expect(planningRuleHref.get("automationRuleView")).toBe("health");
    expect(planningRuleHref.get("automationRuleId")).toBe(
      "project-planning-21"
    );
    const primaryRuleHref = getParams(
      summaryByProjectId.get(21)!.primaryRuleDetailHref!
    );
    expect(primaryRuleHref.get("section")).toBe("ai-automation-jobs");
    expect(primaryRuleHref.get("automationSourceKind")).toBe("project");
    expect(primaryRuleHref.get("automationSourceRecordId")).toBe("21");
    expect(primaryRuleHref.get("automationSourceRuleKind")).toBe("workflow");
    expect(primaryRuleHref.get("automationRuleView")).toBe("failures");
    expect(primaryRuleHref.get("automationRuleId")).toBe("project-workflow-21");
    expect(summaryByProjectId.get(22)).toMatchObject({
      projectId: 22,
      status: "paused",
      statusLabel: "规则已停用",
      planningRuleId: "project-planning-22",
      ruleCount: 1,
      enabledRuleCount: 0,
      primaryRuleId: "project-planning-22",
      primaryRuleKind: "planning",
      primaryRuleState: "paused",
      primaryRuleStateLabel: "规则已停用",
      featureSummary: "AI 规划",
      configuredConditionSummary: "",
      conditionSummary: "",
      conditionSummarySource: "none",
      note: "项目规则仍保留，但当前都处于停用状态。",
      noteSource: "paused-rule",
      pausedRuleCount: 1,
    });
    expect(summaryByProjectId.get(23)).toMatchObject({
      projectId: 23,
      status: "missing",
      statusLabel: "未配置自动化",
      ruleCount: 0,
      primaryRuleId: null,
      latestRuleState: null,
      featureSummary: "",
      note: "当前项目还没有关联自动化规则。",
      noteSource: "missing",
      ruleSummaries: [],
    });
    expect(summaryByProjectId.get(24)).toMatchObject({
      projectId: 24,
      status: "attention",
      statusLabel: "需要处理",
      primaryRuleId: "project-workflow-24",
      primaryRuleKind: "workflow",
      primaryRuleState: "attention-skipped",
      primaryRuleStateLabel: "最近评估跳过",
      featureSummary: "Agent Workflow",
      configuredConditionSummary: "最近一周 平均睡眠低于 7 小时",
      conditionSummary: "最近一周 平均睡眠低于 7 小时",
      conditionSummarySource: "latest-evaluation",
      note: "条件未满足",
      noteSource: "skipped-evaluation",
      skippedRuleCount: 1,
      recentSkippedCount: 1,
    });
    const skippedRuleHref = getParams(
      summaryByProjectId.get(24)!.primaryRuleDetailHref!
    );
    expect(skippedRuleHref.get("section")).toBe("ai-automation-evaluations");
    expect(skippedRuleHref.get("automationSourceKind")).toBe("project");
    expect(skippedRuleHref.get("automationSourceRecordId")).toBe("24");
    expect(skippedRuleHref.get("automationSourceRuleKind")).toBe("workflow");
    expect(skippedRuleHref.get("automationRuleView")).toBe("list");
    expect(skippedRuleHref.get("automationRuleId")).toBe("project-workflow-24");
    expect(skippedRuleHref.get("automationEvaluationId")).toBe(
      "eval_project_24"
    );
    expect(skippedRuleHref.get("automationEvaluationScope")).toBe("skipped");
  });

  it("builds running, pending, and enqueued diagnosis links for active project rules", () => {
    const summaries = buildProjectAutomationHealthSummaries({
      records: [
        { id: 31, title: "运行中项目" },
        { id: 32, title: "排队中项目" },
        { id: 33, title: "待执行评估项目" },
      ],
      rules: [
        {
          id: "project-workflow-31",
          label: "运行中项目 · 工作流规则",
          enabled: true,
          sourceKind: "project",
          sourceRecordId: 31,
          sourceRuleKind: "workflow",
          feature: "workflow",
          scheduleType: "weekly",
          time: "21:00",
          weekday: 0,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "推进运行中任务",
          createdAt: "2026-04-16T09:00:00.000Z",
          updatedAt: "2026-04-17T09:00:00.000Z",
          lastTriggeredAt: "2026-04-17T09:00:00.000Z",
          lastCompletedAt: null,
        },
        {
          id: "project-workflow-32",
          label: "排队中项目 · 工作流规则",
          enabled: true,
          sourceKind: "project",
          sourceRecordId: 32,
          sourceRuleKind: "workflow",
          feature: "workflow",
          scheduleType: "weekly",
          time: "22:00",
          weekday: 1,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "推进排队中任务",
          createdAt: "2026-04-16T09:00:00.000Z",
          updatedAt: "2026-04-17T09:10:00.000Z",
          lastTriggeredAt: "2026-04-17T09:10:00.000Z",
          lastCompletedAt: null,
        },
        {
          id: "project-planning-33",
          label: "待执行评估项目 · 规划规则",
          enabled: true,
          sourceKind: "project",
          sourceRecordId: 33,
          sourceRuleKind: "planning",
          feature: "planning",
          scheduleType: "daily",
          time: "08:30",
          weekday: null,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "继续推进评估队列",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
          createdAt: "2026-04-16T09:00:00.000Z",
          updatedAt: "2026-04-17T08:30:00.000Z",
          lastTriggeredAt: "2026-04-17T08:30:00.000Z",
          lastCompletedAt: null,
        },
      ],
      jobs: [
        {
          id: "job_project_31_running",
          ruleId: "project-workflow-31",
          label: "运行中项目 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 31,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          triggerKey: "weekly:2026-04-17",
          scheduledFor: "2026-04-17T09:00:00.000Z",
          status: "running",
          createdAt: "2026-04-17T09:00:00.000Z",
          updatedAt: "2026-04-17T09:05:00.000Z",
          startedAt: "2026-04-17T09:00:10.000Z",
          completedAt: null,
          error: "",
          runId: "run-project-31",
          resultSummary: "",
        },
        {
          id: "job_project_32_pending",
          ruleId: "project-workflow-32",
          label: "排队中项目 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 32,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          triggerKey: "weekly:2026-04-17",
          scheduledFor: "2026-04-17T09:10:00.000Z",
          status: "pending",
          createdAt: "2026-04-17T09:10:00.000Z",
          updatedAt: "2026-04-17T09:11:00.000Z",
          startedAt: null,
          completedAt: null,
          error: "",
          runId: null,
          resultSummary: "",
        },
      ],
      evaluationEvents: [
        {
          id: "eval_project_33_enqueued",
          ruleId: "project-planning-33",
          label: "待执行评估项目 · 规划规则",
          feature: "planning",
          sourceKind: "project",
          sourceRecordId: 33,
          sourceRuleKind: "planning",
          triggerSource: "schedule",
          outcome: "enqueued",
          eventKey: "daily:2026-04-17T08:30",
          scheduledFor: "2026-04-17T08:30:00.000Z",
          reasonCode: "enqueued",
          details: {},
          summary: "已入队",
          createdAt: "2026-04-17T08:30:00.000Z",
          updatedAt: "2026-04-17T08:31:00.000Z",
        },
      ],
    });

    const summaryByProjectId = new Map(
      summaries.map(summary => [summary.projectId, summary])
    );
    const runningHref = getParams(
      summaryByProjectId.get(31)!.primaryRuleDetailHref!
    );
    expect(runningHref.get("section")).toBe("ai-automation-jobs");
    expect(runningHref.get("automationSourceKind")).toBe("project");
    expect(runningHref.get("automationSourceRecordId")).toBe("31");
    expect(runningHref.get("automationSourceRuleKind")).toBe("workflow");
    expect(runningHref.get("automationRuleId")).toBe("project-workflow-31");
    expect(runningHref.get("automationJobId")).toBe("job_project_31_running");
    expect(runningHref.get("automationJobStatus")).toBe("running");
    expect(runningHref.get("runId")).toBe("run-project-31");

    const pendingHref = getParams(
      summaryByProjectId.get(32)!.primaryRuleDetailHref!
    );
    expect(pendingHref.get("section")).toBe("ai-automation-jobs");
    expect(pendingHref.get("automationSourceKind")).toBe("project");
    expect(pendingHref.get("automationSourceRecordId")).toBe("32");
    expect(pendingHref.get("automationSourceRuleKind")).toBe("workflow");
    expect(pendingHref.get("automationRuleId")).toBe("project-workflow-32");
    expect(pendingHref.get("automationJobId")).toBe("job_project_32_pending");
    expect(pendingHref.get("automationJobStatus")).toBe("pending");

    const enqueuedHref = getParams(
      summaryByProjectId.get(33)!.primaryRuleDetailHref!
    );
    expect(enqueuedHref.get("section")).toBe("ai-automation-evaluations");
    expect(enqueuedHref.get("automationSourceKind")).toBe("project");
    expect(enqueuedHref.get("automationSourceRecordId")).toBe("33");
    expect(enqueuedHref.get("automationSourceRuleKind")).toBe("planning");
    expect(enqueuedHref.get("automationRuleView")).toBe("list");
    expect(enqueuedHref.get("automationRuleId")).toBe("project-planning-33");
    expect(enqueuedHref.get("automationEvaluationId")).toBe(
      "eval_project_33_enqueued"
    );
    expect(enqueuedHref.get("automationEvaluationScope")).toBe("enqueued");
  });

  it("lists recent files and builds project-oriented file action links", () => {
    const files = listRecentProjectFiles([
      {
        id: 11,
        filename: "sprint-notes.pdf",
        category: "meeting",
        mimeType: "application/pdf",
        notes: "本周项目同步",
        createdAt: "2026-04-16T09:00:00.000Z",
      },
      {
        id: 10,
        filename: "older.txt",
        category: "",
        mimeType: "text/plain",
        notes: "",
        createdAt: "2026-04-15T09:00:00.000Z",
      },
    ]);
    const links = buildProjectFileActionLinks(files[0]!);

    expect(files[0]).toMatchObject({
      id: 11,
      filename: "sprint-notes.pdf",
      category: "meeting",
      createdLabel: "2026-04-16 09:00",
    });
    expect(links.analysisHref).toContain("action=file-analysis");
    expect(links.analysisHref).toContain("fileId=11");
    expect(links.analysisHref).toContain(
      encodeURIComponent("项目推进相关的目标、里程碑、阻塞、风险和下一步动作")
    );
    expect(links.recordPreviewHref).toContain("action=file-record-preview");
    expect(links.recordPreviewHref).toContain(
      encodeURIComponent("recordType=project")
    );
    expect(links.workflowHref).toContain("action=file-workflow");
    expect(links.workflowHref).toContain(encodeURIComponent("项目推进工作流"));
  });

  it("truncates long file metadata before building project file prompts", () => {
    const longCategory = "meeting".repeat(20);
    const links = buildProjectFileActionLinks({
      id: 99,
      filename: "a".repeat(120),
      category: longCategory,
      notes: "b".repeat(300),
      createdLabel: "2026-04-16 09:00",
    });

    const decodedHref = decodeURIComponent(links.recordPreviewHref);
    expect(decodedHref).toContain("...");
    expect(decodedHref).not.toContain(longCategory);
    expect(links.recordPreviewHref.length).toBeLessThan(1200);
  });

  it("builds ai plan archive and daily goal analytics", () => {
    const plans = buildProjectPlanArchive([
      {
        id: 8,
        date: "2026-04-15",
        title: "AI 日计划",
        recordType: "ai-daily-plan",
        value: null,
        unit: "",
        tags: ["ai", "plan", "project-hub"],
        notes: buildStructuredCustomRecordNotes(
          dailyPlanTemplate,
          { goal: "推进项目目标页" },
          "先完成项目解析，再接页面。"
        ),
        createdAt: "2026-04-15T10:00:00.000Z",
      },
      {
        id: 9,
        date: "2026-04-14",
        title: "AI 周计划",
        recordType: "ai-weekly-plan",
        value: null,
        unit: "",
        tags: ["ai", "planning", "week", "focus-reset"],
        notes: "围绕恢复节奏安排下一周任务。",
        createdAt: "2026-04-14T10:00:00.000Z",
      },
    ]);
    const series = buildDailyGoalSeries(
      [
        {
          date: "2026-04-14",
          targetProblems: 4,
          completedProblems: 2,
        },
        {
          date: "2026-04-15",
          targetProblems: 5,
          completedProblems: 5,
        },
      ],
      "2026-04-15"
    );
    const overview = buildDailyGoalOverview(
      [
        {
          date: "2026-04-14",
          targetProblems: 4,
          completedProblems: 2,
        },
        {
          date: "2026-04-15",
          targetProblems: 5,
          completedProblems: 5,
        },
      ],
      "2026-04-15"
    );

    expect(plans[0]).toMatchObject({
      recordType: "ai-daily-plan",
      goal: "推进项目目标页",
      summary: "先完成项目解析，再接页面。",
    });
    expect(plans[1]).toMatchObject({
      recordType: "ai-weekly-plan",
      goal: "focus-reset",
      summary: "围绕恢复节奏安排下一周任务。",
    });
    expect(series.at(-1)).toMatchObject({
      date: "2026-04-15",
      target: 5,
      completed: 5,
      completionRate: 100,
      isToday: true,
    });
    expect(overview).toMatchObject({
      todayTarget: 5,
      todayCompleted: 5,
      weekTarget: 9,
      weekCompleted: 7,
      completedGoalDays: 1,
    });
  });

  it("builds project hub summary for recent completions and plans", () => {
    const projectRecords = buildProjectHubRecords([
      {
        id: 1,
        date: "2026-04-15",
        title: "项目页开发",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "doing"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "doing", next_step: "接导航" },
          ""
        ),
        createdAt: "2026-04-15T09:00:00.000Z",
      },
      {
        id: 2,
        date: "2026-04-12",
        title: "模板包收口",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "done"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "done" },
          ""
        ),
        createdAt: "2026-04-12T09:00:00.000Z",
      },
      {
        id: 3,
        date: "2026-04-11",
        title: "通知状态修复",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project", "blocked"],
        notes: buildStructuredCustomRecordNotes(
          projectTemplate,
          { status: "blocked" },
          ""
        ),
        createdAt: "2026-04-11T09:00:00.000Z",
      },
    ]);

    const summary = buildProjectHubSummary({
      projectRecords,
      dailyGoals: [
        {
          date: "2026-04-15",
          targetProblems: 6,
          completedProblems: 3,
        },
      ],
      customRecords: [
        {
          id: 8,
          date: "2026-04-15",
          title: "AI 日计划",
          recordType: "ai-daily-plan",
          value: null,
          unit: "",
          tags: ["ai", "plan"],
          notes: "",
          createdAt: "2026-04-15T10:00:00.000Z",
        },
      ],
      today: "2026-04-15",
    });

    expect(summary).toEqual({
      total: 3,
      active: 1,
      blocked: 1,
      completedLast7Days: 1,
      plansLast7Days: 1,
      todayTarget: 6,
      todayCompleted: 3,
    });
  });
});
