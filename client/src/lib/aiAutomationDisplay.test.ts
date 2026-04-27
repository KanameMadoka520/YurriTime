import { describe, expect, it } from "vitest";
import type { AutomationRule } from "@shared/automation";
import {
  buildAutomationHistoryState,
  buildAutomationJobOverview,
  buildAutomationEvaluationOverview,
  buildAutomationOperationsOverview,
  buildAutomationRuleHealthSummaries,
  describeAutomationRuleForMemoryCard,
  formatAutomationEvaluationConditionConfig,
  formatAutomationEvaluationOutcomeLabel,
  formatAutomationRuleHealthStateLabel,
  formatAutomationRuleCondition,
  listAutomationFailureSummaries,
  matchesAutomationJobSearch,
  resolveAutomationJobProjectSource,
  resolveAutomationRuleProjectSource,
} from "./aiAutomationDisplay";

function createRule(overrides?: Partial<AutomationRule>): AutomationRule {
  return {
    id: "rule_memory_1",
    label: "sleep rule",
    enabled: true,
    feature: "workflow",
    scheduleType: "daily",
    time: "21:30",
    weekday: null,
    conditionType: "pinned-memory-tag-present",
    conditionThreshold: 1,
    conditionWindow: "today",
    conditionTag: "sleep",
    reviewPeriod: "week",
    focus: "",
    planHorizon: "week",
    planGoal: "",
    workflowPeriod: "week",
    workflowHorizon: "day",
    workflowObjective: "围绕 sleep 记忆生成恢复动作",
    createdAt: "2026-04-13T08:00:00.000Z",
    updatedAt: "2026-04-13T08:00:00.000Z",
    lastTriggeredAt: null,
    lastCompletedAt: null,
    ...overrides,
  };
}

describe("aiAutomationDisplay", () => {
  it("formats automation rule conditions for memory-tag rules", () => {
    expect(
      formatAutomationRuleCondition(
        createRule({
          conditionType: "memory-tag-present",
          conditionTag: "sleep",
        })
      )
    ).toBe("存在记忆标签 sleep");
  });

  it("explains why a rule is related to a memory card", () => {
    const relation = describeAutomationRuleForMemoryCard(createRule(), {
      title: "睡眠复盘",
      summary: "最近需要恢复",
      tags: ["sleep", "insight"],
      pinned: false,
      sourceFeature: "workflow",
    });

    expect(relation.isRelated).toBe(true);
    expect(relation.reason).toContain("还未置顶");
    expect(relation.reason).toContain("来源链路相近");
    expect(relation.objectiveSummary).toContain("恢复动作");
  });

  it("resolves project sources for project automation rules and jobs", () => {
    const projectRule = createRule({
      id: "project-workflow-21",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
    });

    expect(
      resolveAutomationRuleProjectSource(projectRule, [
        { id: 21, title: "项目目标页" },
      ])
    ).toEqual({
      recordId: 21,
      title: "项目目标页",
    });

    expect(
      resolveAutomationJobProjectSource(
        {
          ruleId: "project-workflow-21",
          sourceKind: "project",
          sourceRecordId: 21,
        },
        [projectRule],
        [{ id: 21, title: "项目目标页" }]
      )
    ).toEqual({
      recordId: 21,
      title: "项目目标页",
    });
  });

  it("builds automation job overview and failure summaries", () => {
    const projectRule = createRule({
      id: "project-workflow-21",
      label: "项目目标页 · 工作流规则",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
    });
    const jobs = [
      {
        id: "job_failed_latest",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        triggerSource: "schedule" as const,
        triggerKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        triggeredAt: "2026-04-16T21:00:05.000Z",
        status: "failed" as const,
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:03:00.000Z",
        startedAt: "2026-04-16T21:00:10.000Z",
        completedAt: "2026-04-16T21:03:00.000Z",
        error: "模型连接失败",
        runId: null,
        resultSummary: "",
      },
      {
        id: "job_failed_older",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        triggerSource: "schedule" as const,
        triggerKey: "weekly:2026-04-09",
        scheduledFor: "2026-04-09T21:00:00.000Z",
        triggeredAt: "2026-04-09T21:00:03.000Z",
        status: "failed" as const,
        createdAt: "2026-04-09T21:00:00.000Z",
        updatedAt: "2026-04-09T21:02:00.000Z",
        startedAt: "2026-04-09T21:00:10.000Z",
        completedAt: "2026-04-09T21:02:00.000Z",
        error: "上周失败",
        runId: null,
        resultSummary: "",
      },
      {
        id: "job_completed",
        ruleId: "rule_manual_review",
        label: "周复盘",
        feature: "review" as const,
        triggerSource: "manual" as const,
        triggerKey: "manual:1",
        scheduledFor: "2026-04-16T20:30:00.000Z",
        triggeredAt: "2026-04-16T20:30:00.000Z",
        status: "completed" as const,
        createdAt: "2026-04-16T20:30:00.000Z",
        updatedAt: "2026-04-16T20:31:00.000Z",
        startedAt: "2026-04-16T20:30:05.000Z",
        completedAt: "2026-04-16T20:31:00.000Z",
        error: null,
        runId: "run_review_1",
        resultSummary: "已生成复盘草稿",
      },
    ];

    expect(
      buildAutomationJobOverview(jobs, [projectRule], [
        { id: 21, title: "项目目标页" },
      ])
    ).toEqual({
      total: 3,
      pending: 0,
      running: 0,
      completed: 1,
      failed: 2,
      projectLinked: 2,
    });

    expect(
      listAutomationFailureSummaries(
        jobs,
        [projectRule],
        [{ id: 21, title: "项目目标页" }]
      )
    ).toEqual([
      expect.objectContaining({
        ruleId: "project-workflow-21",
        failureCount: 2,
        latestError: "模型连接失败",
        latestTriggeredAt: "2026-04-16T21:00:05.000Z",
        projectSource: {
          recordId: 21,
          title: "项目目标页",
        },
      }),
    ]);
  });

  it("prefers job source snapshots over current rule lookup", () => {
    expect(
      resolveAutomationJobProjectSource(
        {
          ruleId: "deleted-rule",
          sourceKind: "project",
          sourceRecordId: 33,
        },
        [],
        [{ id: 33, title: "历史项目" }]
      )
    ).toEqual({
      recordId: 33,
      title: "历史项目",
    });
  });

  it("matches automation job search across label, result, error, feature, and source title", () => {
    const job = {
      label: "项目目标页 · 工作流规则",
      error: "模型连接失败",
      resultSummary: "已生成工作流草稿",
      feature: "workflow" as const,
    };

    expect(
      matchesAutomationJobSearch(job, "项目目标页", {
        title: "项目目标页",
      })
    ).toBe(true);
    expect(matchesAutomationJobSearch(job, "连接失败", null)).toBe(true);
    expect(matchesAutomationJobSearch(job, "workflow", null)).toBe(true);
    expect(matchesAutomationJobSearch(job, "不存在", null)).toBe(false);
  });

  it("formats evaluation outcomes, overviews, and condition config", () => {
    expect(formatAutomationEvaluationOutcomeLabel("enqueued")).toBe("已入队");
    expect(
      buildAutomationEvaluationOverview(
        [
          {
            id: "eval_1",
            ruleId: "project-workflow-21",
            label: "项目目标页 · 工作流规则",
            feature: "workflow",
            sourceKind: "project",
            sourceRecordId: 21,
            sourceRuleKind: "workflow",
            triggerSource: "schedule",
            outcome: "skipped-condition-failed",
            eventKey: "weekly:2026-04-16",
            scheduledFor: "2026-04-16T21:00:00.000Z",
            reasonCode: "condition-not-met",
            details: {
              conditionType: "pending-ai-approvals-at-least",
              conditionThreshold: 1,
              conditionWindow: "today",
              conditionTag: "",
            },
            summary: "条件未满足",
            createdAt: "2026-04-16T21:00:00.000Z",
            updatedAt: "2026-04-16T21:03:00.000Z",
          },
          {
            id: "eval_2",
            ruleId: "rule_manual_review",
            label: "手动复盘规则",
            feature: "review",
            triggerSource: "schedule",
            outcome: "enqueued",
            eventKey: "weekly:2026-04-16-review",
            scheduledFor: "2026-04-16T20:30:00.000Z",
            reasonCode: null,
            details: {},
            summary: "已加入执行队列",
            createdAt: "2026-04-16T20:30:00.000Z",
            updatedAt: "2026-04-16T20:30:00.000Z",
          },
        ],
        [{ id: 21, title: "项目目标页" }]
      )
    ).toEqual({
      total: 2,
      enqueued: 1,
      skipped: 1,
      projectLinked: 1,
    });

    expect(
      formatAutomationEvaluationConditionConfig({
        reasonCode: "condition-not-met",
        details: {
          conditionType: "pending-ai-approvals-at-least",
          conditionThreshold: 2,
          conditionWindow: "today",
          conditionTag: "",
        },
      })
    ).toContain("待审批草稿达到 2 条");
  });

  it("builds operations overview with stuck jobs and skip reasons", () => {
    const rules = [
      createRule({
        id: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      }),
      createRule({
        id: "rule_manual_review",
        label: "手动复盘规则",
        feature: "review",
        conditionType: "none",
      }),
    ];
    const jobs = [
      {
        id: "job_project_pending",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        triggerSource: "schedule" as const,
        triggerKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        triggeredAt: "2026-04-16T21:00:05.000Z",
        status: "pending" as const,
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:00:05.000Z",
        startedAt: null,
        completedAt: null,
        error: null,
        runId: null,
        resultSummary: "",
        sourceKind: "project" as const,
        sourceRecordId: 21,
        sourceRuleKind: "workflow" as const,
      },
      {
        id: "job_manual_running",
        ruleId: "rule_manual_review",
        label: "手动复盘规则",
        feature: "review" as const,
        triggerSource: "manual" as const,
        triggerKey: "manual:1",
        scheduledFor: "2026-04-16T20:30:00.000Z",
        triggeredAt: "2026-04-16T20:30:00.000Z",
        status: "running" as const,
        createdAt: "2026-04-16T20:30:00.000Z",
        updatedAt: "2026-04-16T20:30:30.000Z",
        startedAt: "2026-04-16T20:30:30.000Z",
        completedAt: null,
        error: null,
        runId: null,
        resultSummary: "",
      },
    ];
    const events = [
      {
        id: "eval_project_skipped",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        sourceKind: "project" as const,
        sourceRecordId: 21,
        sourceRuleKind: "workflow" as const,
        triggerSource: "schedule" as const,
        outcome: "skipped-condition-failed" as const,
        eventKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        triggeredAt: "2026-04-16T21:00:05.000Z",
        reasonCode: "condition-not-met",
        details: {
          conditionType: "pending-ai-approvals-at-least",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
        },
        summary: "条件未满足",
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:00:05.000Z",
      },
      {
        id: "eval_manual_enqueued",
        ruleId: "rule_manual_review",
        label: "手动复盘规则",
        feature: "review" as const,
        triggerSource: "manual" as const,
        outcome: "enqueued" as const,
        eventKey: "manual:1",
        scheduledFor: null,
        triggeredAt: "2026-04-16T20:30:00.000Z",
        reasonCode: null,
        details: {},
        summary: "已加入执行队列",
        createdAt: "2026-04-16T20:30:00.000Z",
        updatedAt: "2026-04-16T20:30:00.000Z",
      },
    ];

    expect(
      buildAutomationOperationsOverview({
        rules,
        jobs,
        events,
        projectSources: [{ id: 21, title: "项目目标页" }],
        now: new Date("2026-04-16T21:31:00.000Z"),
        stuckPendingMinutes: 10,
        stuckRunningMinutes: 10,
      })
    ).toMatchObject({
      attentionRuleCount: 0,
      activeRuleCount: 2,
      projectLinkedRuleCount: 1,
      projectLinkedJobCount: 1,
      projectLinkedEvaluationCount: 1,
      stuckPendingCount: 1,
      stuckRunningCount: 1,
      skipReasons: [
        expect.objectContaining({
          count: 1,
        }),
      ],
      stuckJobs: [
        expect.objectContaining({
          jobId: "job_manual_running",
          status: "running",
        }),
        expect.objectContaining({
          jobId: "job_project_pending",
          status: "pending",
        }),
      ],
    });
  });

  it("builds rule health summaries with precise latest-state semantics", () => {
    const projectRule = createRule({
      id: "project-workflow-21",
      label: "项目目标页 · 工作流规则",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
      updatedAt: "2026-04-16T21:00:00.000Z",
    });
    const pausedRule = createRule({
      id: "rule_paused",
      label: "停用提醒规则",
      feature: "alerts",
      enabled: false,
      sourceKind: undefined,
      sourceRecordId: undefined,
      sourceRuleKind: undefined,
      conditionType: "none",
      conditionTag: "",
      updatedAt: "2026-04-16T20:00:00.000Z",
    });

    const summaries = buildAutomationRuleHealthSummaries(
      [projectRule, pausedRule],
      [
        {
          id: "job_failed_latest",
          ruleId: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          feature: "workflow",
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
          id: "job_completed_previous",
          ruleId: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          feature: "workflow",
          triggerSource: "schedule",
          triggerKey: "weekly:2026-04-09",
          scheduledFor: "2026-04-09T21:00:00.000Z",
          status: "completed",
          createdAt: "2026-04-09T21:00:00.000Z",
          updatedAt: "2026-04-09T21:02:00.000Z",
          startedAt: "2026-04-09T21:00:10.000Z",
          completedAt: "2026-04-09T21:02:00.000Z",
          error: null,
          runId: "run_project_previous",
          resultSummary: "已生成工作流草稿",
        },
      ],
      [
        {
          id: "eval_project_skipped_same_slot",
          ruleId: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          outcome: "skipped-condition-failed",
          eventKey: "weekly:2026-04-16",
          scheduledFor: "2026-04-16T21:00:00.000Z",
          reasonCode: "condition-not-met",
          details: {
            conditionType: "pending-ai-approvals-at-least",
            conditionThreshold: 2,
            conditionWindow: "today",
            conditionTag: "",
          },
          summary: "条件未满足",
          createdAt: "2026-04-16T21:00:00.000Z",
          updatedAt: "2026-04-16T21:01:00.000Z",
        },
        {
          id: "eval_project_enqueued_latest",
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
          reasonCode: null,
          details: {},
          summary: "已加入执行队列",
          createdAt: "2026-04-16T21:02:00.000Z",
          updatedAt: "2026-04-16T21:02:00.000Z",
        },
        {
          id: "eval_project_skipped_older_slot",
          ruleId: "project-workflow-21",
          label: "项目目标页 · 工作流规则",
          feature: "workflow",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          triggerSource: "schedule",
          outcome: "skipped-duplicate",
          eventKey: "weekly:2026-04-09",
          scheduledFor: "2026-04-09T21:00:00.000Z",
          reasonCode: "duplicate-trigger",
          details: {},
          summary: "当前调度槽位已经存在任务，本次不重复入队",
          createdAt: "2026-04-09T21:00:00.000Z",
          updatedAt: "2026-04-09T21:00:00.000Z",
        },
        {
          id: "eval_paused",
          ruleId: "rule_paused",
          label: "停用提醒规则",
          feature: "alerts",
          triggerSource: "schedule",
          outcome: "skipped-disabled",
          eventKey: "daily:2026-04-16",
          scheduledFor: "2026-04-16T20:00:00.000Z",
          reasonCode: "rule-disabled",
          details: {},
          summary: "规则已停用，因此本次调度未创建任务",
          createdAt: "2026-04-16T20:00:00.000Z",
          updatedAt: "2026-04-16T20:00:00.000Z",
        },
      ],
      [{ id: 21, title: "项目目标页" }]
    );

    expect(summaries[0]).toMatchObject({
      rule: expect.objectContaining({
        id: "project-workflow-21",
      }),
      projectSource: {
        recordId: 21,
        title: "项目目标页",
      },
      recentEnqueuedCount: 1,
      recentSkippedCount: 1,
      recentFailedCount: 1,
      state: "attention-failed",
      latestEvaluation: expect.objectContaining({
        outcome: "enqueued",
      }),
      latestFailedJob: expect.objectContaining({
        error: "模型连接失败",
      }),
    });

    expect(summaries[1]).toMatchObject({
      rule: expect.objectContaining({
        id: "rule_paused",
      }),
      state: "paused",
      recentSkippedCount: 1,
      recentEnqueuedCount: 0,
      recentFailedCount: 0,
    });

    expect(formatAutomationRuleHealthStateLabel("attention-failed")).toBe(
      "最近执行失败"
    );
    expect(formatAutomationRuleHealthStateLabel("paused")).toBe("规则已停用");
  });

  it("keeps latest completed time from the rule when job history is older or missing", () => {
    const [summary] = buildAutomationRuleHealthSummaries(
      [
        createRule({
          id: "rule_review",
          feature: "review",
          lastCompletedAt: "2026-04-16T21:10:00.000Z",
        }),
      ],
      [
        {
          id: "job_completed_old",
          ruleId: "rule_review",
          label: "review",
          feature: "review",
          triggerSource: "schedule",
          triggerKey: "weekly:2026-04-09",
          scheduledFor: "2026-04-09T21:00:00.000Z",
          status: "completed",
          createdAt: "2026-04-09T21:00:00.000Z",
          updatedAt: "2026-04-09T21:02:00.000Z",
          startedAt: "2026-04-09T21:00:10.000Z",
          completedAt: "2026-04-09T21:02:00.000Z",
          error: null,
          runId: "run_review_old",
          resultSummary: "旧复盘",
        },
      ],
      [],
      []
    );

    expect(summary).toMatchObject({
      latestCompletedAt: "2026-04-16T21:10:00.000Z",
      state: "ok-completed",
      recentEnqueuedCount: 0,
      recentSkippedCount: 0,
    });
  });

  it("covers skipped, running, pending, and enqueued health states precisely", () => {
    const summaries = buildAutomationRuleHealthSummaries(
      [
        createRule({
          id: "rule_attention_skipped",
          label: "条件未满足规则",
          feature: "alerts",
          conditionType: "none",
          updatedAt: "2026-04-16T20:00:00.000Z",
        }),
        createRule({
          id: "rule_active_running",
          label: "执行中规则",
          updatedAt: "2026-04-16T20:00:00.000Z",
        }),
        createRule({
          id: "rule_active_pending",
          label: "待执行规则",
          updatedAt: "2026-04-16T20:00:00.000Z",
        }),
        createRule({
          id: "rule_ok_enqueued",
          label: "已入队规则",
          updatedAt: "2026-04-16T20:00:00.000Z",
        }),
      ],
      [
        {
          id: "job_running",
          ruleId: "rule_active_running",
          label: "执行中规则",
          feature: "workflow",
          triggerSource: "schedule",
          triggerKey: "daily:2026-04-16-running",
          scheduledFor: "2026-04-16T21:00:00.000Z",
          status: "running",
          createdAt: "2026-04-16T21:00:00.000Z",
          updatedAt: "2026-04-16T21:01:00.000Z",
          startedAt: "2026-04-16T21:00:10.000Z",
          completedAt: null,
          error: null,
          runId: null,
          resultSummary: "",
        },
        {
          id: "job_pending",
          ruleId: "rule_active_pending",
          label: "待执行规则",
          feature: "workflow",
          triggerSource: "schedule",
          triggerKey: "daily:2026-04-16-pending",
          scheduledFor: "2026-04-16T21:10:00.000Z",
          status: "pending",
          createdAt: "2026-04-16T21:10:00.000Z",
          updatedAt: "2026-04-16T21:10:00.000Z",
          startedAt: null,
          completedAt: null,
          error: null,
          runId: null,
          resultSummary: "",
        },
      ],
      [
        {
          id: "eval_attention_skipped",
          ruleId: "rule_attention_skipped",
          label: "条件未满足规则",
          feature: "alerts",
          triggerSource: "schedule",
          outcome: "skipped-condition-failed",
          eventKey: "daily:2026-04-16-skipped",
          scheduledFor: "2026-04-16T21:00:00.000Z",
          reasonCode: "condition-not-met",
          details: {
            conditionType: "pending-ai-approvals-at-least",
            conditionThreshold: 1,
            conditionWindow: "today",
            conditionTag: "",
          },
          summary: "条件未满足",
          createdAt: "2026-04-16T21:00:00.000Z",
          updatedAt: "2026-04-16T21:00:00.000Z",
        },
        {
          id: "eval_ok_enqueued",
          ruleId: "rule_ok_enqueued",
          label: "已入队规则",
          feature: "workflow",
          triggerSource: "schedule",
          outcome: "enqueued",
          eventKey: "daily:2026-04-16-enqueued",
          scheduledFor: "2026-04-16T21:20:00.000Z",
          reasonCode: null,
          details: {},
          summary: "已加入执行队列",
          createdAt: "2026-04-16T21:20:00.000Z",
          updatedAt: "2026-04-16T21:20:00.000Z",
        },
      ],
      []
    );

    const summaryById = new Map(
      summaries.map(summary => [summary.rule.id, summary])
    );

    expect(summaryById.get("rule_attention_skipped")).toMatchObject({
      state: "attention-skipped",
      recentSkippedCount: 1,
      recentEnqueuedCount: 0,
    });
    expect(summaryById.get("rule_active_running")).toMatchObject({
      state: "active-running",
    });
    expect(summaryById.get("rule_active_pending")).toMatchObject({
      state: "active-pending",
    });
    expect(summaryById.get("rule_ok_enqueued")).toMatchObject({
      state: "ok-enqueued",
      recentEnqueuedCount: 1,
      recentSkippedCount: 0,
    });
    expect(formatAutomationRuleHealthStateLabel("attention-skipped")).toBe(
      "最近评估跳过"
    );
    expect(formatAutomationRuleHealthStateLabel("active-running")).toBe(
      "正在执行"
    );
    expect(formatAutomationRuleHealthStateLabel("active-pending")).toBe(
      "等待执行"
    );
    expect(formatAutomationRuleHealthStateLabel("ok-enqueued")).toBe(
      "最近已入队"
    );
  });

  it("keeps failure summaries correct even when failed jobs are out of order", () => {
    const projectRule = createRule({
      id: "project-workflow-21",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
    });
    const jobs = [
      {
        id: "job_failed_older",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        triggerSource: "schedule" as const,
        triggerKey: "weekly:2026-04-09",
        scheduledFor: "2026-04-09T21:00:00.000Z",
        status: "failed" as const,
        createdAt: "2026-04-09T21:00:00.000Z",
        updatedAt: "2026-04-09T21:02:00.000Z",
        startedAt: "2026-04-09T21:00:10.000Z",
        completedAt: "2026-04-09T21:02:00.000Z",
        error: "上周失败",
        runId: null,
        resultSummary: "",
        sourceKind: "project" as const,
        sourceRecordId: 21,
        sourceRuleKind: "workflow" as const,
      },
      {
        id: "job_failed_latest",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        triggerSource: "schedule" as const,
        triggerKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        status: "failed" as const,
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:03:00.000Z",
        startedAt: "2026-04-16T21:00:10.000Z",
        completedAt: "2026-04-16T21:03:00.000Z",
        error: "模型连接失败",
        runId: null,
        resultSummary: "",
        sourceKind: "project" as const,
        sourceRecordId: 21,
        sourceRuleKind: "workflow" as const,
      },
    ];

    expect(
      listAutomationFailureSummaries(
        jobs,
        [projectRule],
        [{ id: 21, title: "项目目标页" }]
      )
    ).toEqual([
      expect.objectContaining({
        failureCount: 2,
        latestError: "模型连接失败",
        latestUpdatedAt: "2026-04-16T21:03:00.000Z",
      }),
    ]);
  });

  it("builds history state where source filtering affects summaries and search only affects rows", () => {
    const jobs = [
      {
        id: "job_project_failed",
        ruleId: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        feature: "workflow" as const,
        triggerSource: "schedule" as const,
        triggerKey: "weekly:2026-04-16",
        scheduledFor: "2026-04-16T21:00:00.000Z",
        status: "failed" as const,
        createdAt: "2026-04-16T21:00:00.000Z",
        updatedAt: "2026-04-16T21:03:00.000Z",
        startedAt: "2026-04-16T21:00:10.000Z",
        completedAt: "2026-04-16T21:03:00.000Z",
        error: "模型连接失败",
        runId: null,
        resultSummary: "",
        sourceKind: "project" as const,
        sourceRecordId: 21,
        sourceRuleKind: "workflow" as const,
      },
      {
        id: "job_manual_completed",
        ruleId: "rule_manual_review",
        label: "一次性周复盘任务",
        feature: "review" as const,
        triggerSource: "manual" as const,
        triggerKey: "manual:1",
        scheduledFor: "2026-04-16T20:30:00.000Z",
        status: "completed" as const,
        createdAt: "2026-04-16T20:30:00.000Z",
        updatedAt: "2026-04-16T20:31:00.000Z",
        startedAt: "2026-04-16T20:30:10.000Z",
        completedAt: "2026-04-16T20:31:00.000Z",
        error: null,
        runId: "run_review_1",
        resultSummary: "已生成复盘草稿",
      },
    ];

    const historyState = buildAutomationHistoryState({
      jobs,
      rules: [
        createRule({
          id: "project-workflow-21",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
        }),
      ],
      projectSources: [{ id: 21, title: "项目目标页" }],
      statusScope: "all",
      sourceScope: "project",
      searchQuery: "不存在的关键词",
    });

    expect(historyState.sourceScopedOverview).toEqual({
      total: 1,
      pending: 0,
      running: 0,
      completed: 0,
      failed: 1,
      projectLinked: 1,
    });
    expect(historyState.failureSummaries).toHaveLength(1);
    expect(historyState.filteredJobRows).toHaveLength(0);
  });

  it("matches automation job search with empty query and source-title-only matches", () => {
    const job = {
      label: "工作流规则",
      error: null,
      resultSummary: "",
      feature: "workflow" as const,
    };

    expect(matchesAutomationJobSearch(job, "   ", null)).toBe(true);
    expect(
      matchesAutomationJobSearch(job, "历史项目", {
        title: "历史项目",
      })
    ).toBe(true);
  });
});
