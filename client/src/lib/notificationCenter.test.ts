import { describe, expect, it } from "vitest";
import type {
  AutomationEvaluationRecord,
  AutomationJobRecord,
} from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import {
  buildNotificationCenterItems,
  buildNotificationCenterDigestGroups,
  buildNotificationCenterProjectDigestGroups,
  buildNotificationCenterTriageSummary,
  computeUnreadNotificationCount,
  formatNotificationCenterDocumentTitle,
  listNewUnreadNotificationCenterItems,
  markNotificationRead,
  markNotificationsRead,
  parseNotificationCenterState,
  pruneNotificationCenterState,
} from "./notificationCenter";

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-04-12T09:00:00.000Z",
    updatedAt: "2026-04-12T09:00:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "",
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
    ...overrides,
  };
}

function createJob(
  overrides: Partial<AutomationJobRecord>
): AutomationJobRecord {
  return {
    id: "job_default",
    ruleId: "rule_1",
    label: "每日提醒",
    feature: "alerts",
    triggerSource: "schedule",
    triggerKey: "daily:2026-04-12",
    scheduledFor: "2026-04-12T21:00:00.000Z",
    status: "completed",
    createdAt: "2026-04-12T21:00:00.000Z",
    updatedAt: "2026-04-12T21:00:00.000Z",
    startedAt: null,
    completedAt: null,
    error: null,
    runId: "run_job",
    resultSummary: "自动化已完成",
    ...overrides,
  };
}

function createEvaluation(
  overrides: Partial<AutomationEvaluationRecord>
): AutomationEvaluationRecord {
  return {
    id: "evaluation_default",
    ruleId: "rule_1",
    label: "每日提醒",
    feature: "alerts",
    triggerSource: "schedule",
    outcome: "skipped-condition-failed",
    eventKey: "daily:2026-04-12",
    scheduledFor: "2026-04-12T21:00:00.000Z",
    reasonCode: "condition-not-met",
    details: {},
    summary: "条件未满足",
    createdAt: "2026-04-12T21:00:00.000Z",
    updatedAt: "2026-04-12T21:00:00.000Z",
    ...overrides,
  };
}

function getParams(href: string) {
  return new URL(href, "https://example.test").searchParams;
}

describe("notificationCenter", () => {
  it("builds approval and automation notifications with unread state", () => {
    const items = buildNotificationCenterItems({
      runs: [
        createRun({
          id: "run_preview",
          feature: "planning",
          status: "preview_ready",
          updatedAt: "2026-04-12T12:00:00.000Z",
          summary: "计划草稿等待确认",
          operations: [
            {
              kind: "setDailyGoal",
              data: {
                date: "2026-04-13",
                targetProblems: 4,
              },
            },
          ],
        }),
      ],
      jobs: [
        createJob({
          id: "job_failed",
          status: "failed",
          updatedAt: "2026-04-12T13:00:00.000Z",
          error: "模型调用失败",
          runId: null,
        }),
      ],
      evaluations: [],
      readIds: ["approval:run_preview"],
    });

    expect(items[0]?.id).toBe("automation-failed:job_failed");
    expect(items[1]?.id).toBe("approval:run_preview");
    expect(items[1]?.unread).toBe(false);
    expect(items[0]?.ruleId).toBe("rule_1");
    expect(items[1]?.runId).toBe("run_preview");
    expect(getParams(items[1]!.href).get("section")).toBe("ai-approval-inbox");
    expect(items[1]?.actions).toEqual([
      {
        key: "open",
        label: "打开草稿",
        href: "/ai?runId=run_preview&section=ai-approval-inbox",
      },
    ]);
    expect(getParams(items[0]!.href).get("section")).toBe("ai-automation-jobs");
    expect(getParams(items[0]!.href).get("automationRuleView")).toBe(
      "failures"
    );
    expect(getParams(items[0]!.href).get("automationRuleId")).toBe("rule_1");
    expect(getParams(items[0]!.href).get("automationJobId")).toBe("job_failed");
    expect(getParams(items[0]!.href).get("automationJobStatus")).toBe("failed");
    expect(items[0]?.actions).toEqual([
      {
        key: "job",
        label: "看任务",
        href: "/ai?section=ai-automation-jobs&automationRuleView=failures&automationRuleId=rule_1&automationJobId=job_failed&automationJobStatus=failed",
      },
      {
        key: "rule",
        label: "看规则",
        href: "/ai?section=ai-automation-rules&automationRuleView=list&automationRuleId=rule_1",
      },
    ]);
    expect(computeUnreadNotificationCount(items)).toBe(1);
  });

  it("adds focused task, run, and rule actions for completed automation jobs", () => {
    const items = buildNotificationCenterItems({
      runs: [],
      jobs: [
        createJob({
          id: "job_completed",
          status: "completed",
          updatedAt: "2026-04-12T13:00:00.000Z",
          runId: "run_completed",
          resultSummary: "已生成周计划",
        }),
      ],
      evaluations: [],
      readIds: [],
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe("automation-completed:job_completed");
    expect(getParams(items[0]!.href).get("section")).toBe("ai-automation-jobs");
    expect(getParams(items[0]!.href).get("automationJobId")).toBe(
      "job_completed"
    );
    expect(getParams(items[0]!.href).get("automationJobStatus")).toBe(
      "completed"
    );
    expect(getParams(items[0]!.href).get("automationRuleView")).toBeNull();
    expect(items[0]?.actions).toEqual([
      {
        key: "job",
        label: "看任务",
        href: "/ai?runId=run_completed&section=ai-automation-jobs&automationRuleId=rule_1&automationJobId=job_completed&automationJobStatus=completed",
      },
      {
        key: "run",
        label: "看运行",
        href: "/ai?runId=run_completed&section=ai-run-log",
      },
      {
        key: "rule",
        label: "看规则",
        href: "/ai?section=ai-automation-rules&automationRuleView=list&automationRuleId=rule_1",
      },
    ]);
  });

  it("omits run and rule actions when completed jobs lack runId or ruleId", () => {
    const items = buildNotificationCenterItems({
      runs: [],
      jobs: [
        createJob({
          id: "job_completed_minimal",
          status: "completed",
          runId: null,
          ruleId: null,
          resultSummary: "已生成结果",
        }),
      ],
      evaluations: [],
      readIds: [],
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.actions).toEqual([
      {
        key: "job",
        label: "看任务",
        href: "/ai?section=ai-automation-jobs&automationJobId=job_completed_minimal&automationJobStatus=completed",
      },
    ]);
  });

  it("builds skipped evaluation notifications with rule and project actions", () => {
    const items = buildNotificationCenterItems({
      runs: [],
      jobs: [],
      evaluations: [
        createEvaluation({
          id: "evaluation_skipped",
          label: "项目目标页 · 工作流规则",
          ruleId: "project-workflow-21",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          updatedAt: "2026-04-12T14:00:00.000Z",
          summary: "条件未满足",
        }),
      ],
      readIds: [],
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe("automation-skipped:evaluation_skipped");
    expect(items[0]?.kind).toBe("automation-skipped");
    expect(getParams(items[0]!.href).get("section")).toBe(
      "ai-automation-evaluations"
    );
    expect(getParams(items[0]!.href).get("automationRuleView")).toBe("list");
    expect(getParams(items[0]!.href).get("automationRuleId")).toBe(
      "project-workflow-21"
    );
    expect(getParams(items[0]!.href).get("automationEvaluationId")).toBe(
      "evaluation_skipped"
    );
    expect(getParams(items[0]!.href).get("automationEvaluationScope")).toBe(
      "skipped"
    );
    expect(items[0]?.actions).toEqual([
      {
        key: "evaluation",
        label: "看评估",
        href: "/ai?section=ai-automation-evaluations&automationRuleView=list&automationRuleId=project-workflow-21&automationEvaluationId=evaluation_skipped&automationEvaluationScope=skipped",
      },
      {
        key: "rule",
        label: "看规则",
        href: "/ai?section=ai-automation-rules&automationRuleView=list&automationRuleId=project-workflow-21",
      },
      {
        key: "project",
        label: "看项目",
        href: "/projects?projectId=21&section=automation",
      },
    ]);
  });

  it("sends project-sourced job actions back to the projects automation center", () => {
    const items = buildNotificationCenterItems({
      runs: [],
      jobs: [
        createJob({
          id: "job_failed_project",
          status: "failed",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          runId: null,
        }),
      ],
      evaluations: [],
      readIds: [],
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.actions).toContainEqual({
      key: "project",
      label: "看项目",
      href: "/projects?projectId=21&section=automation",
    });
  });

  it("parses, marks and prunes notification read state", () => {
    const state = parseNotificationCenterState(null);
    const next = markNotificationRead(state, "approval:run_1");
    const merged = markNotificationsRead(next, [
      "automation-completed:job_1",
      "approval:run_2",
    ]);
    const pruned = pruneNotificationCenterState(merged, [
      {
        id: "approval:run_2",
        kind: "approval",
        title: "t",
        body: "b",
        href: "/ai",
        createdAt: "2026-04-12T10:00:00.000Z",
        severity: "info",
        unread: false,
        sourceLabel: "AI 草稿",
        runId: "run_2",
        ruleId: null,
        sourceRecordId: null,
      },
    ]);

    expect(merged.readIds).toContain("approval:run_1");
    expect(merged.readIds).toContain("automation-completed:job_1");
    expect(pruned.readIds).toEqual(["approval:run_2"]);
  });

  it("formats document title and detects newly unread notifications", () => {
    const items = buildNotificationCenterItems({
      runs: [
        createRun({
          id: "run_preview",
          feature: "planning",
          status: "preview_ready",
          updatedAt: "2026-04-12T12:00:00.000Z",
          summary: "计划草稿等待确认",
          operations: [],
        }),
      ],
      jobs: [
        createJob({
          id: "job_failed",
          status: "failed",
          updatedAt: "2026-04-12T13:00:00.000Z",
          error: "模型调用失败",
          runId: null,
        }),
      ],
      evaluations: [],
      readIds: [],
    });

    expect(
      formatNotificationCenterDocumentTitle({
        baseTitle: "YurriTime",
        unreadCount: 2,
      })
    ).toBe("(2) YurriTime");
    expect(
      formatNotificationCenterDocumentTitle({
        baseTitle: "YurriTime",
        unreadCount: 0,
      })
    ).toBe("YurriTime");
    expect(
      listNewUnreadNotificationCenterItems({
        items,
        seenIds: ["approval:run_preview"],
      }).map(item => item.id)
    ).toEqual(["automation-failed:job_failed"]);
  });

  it("summarizes notification triage priority and latest failed rules", () => {
    const items = buildNotificationCenterItems({
      runs: [
        createRun({
          id: "run_preview",
          status: "preview_ready",
          updatedAt: "2026-04-12T12:00:00.000Z",
        }),
      ],
      jobs: [
        createJob({
          id: "job_failed_old",
          status: "failed",
          ruleId: "rule_failed",
          updatedAt: "2026-04-12T11:00:00.000Z",
          runId: null,
        }),
        createJob({
          id: "job_failed_new",
          status: "failed",
          ruleId: "rule_failed",
          updatedAt: "2026-04-12T13:00:00.000Z",
          runId: null,
          sourceKind: "project",
          sourceRecordId: 21,
        }),
        createJob({
          id: "job_completed",
          status: "completed",
          updatedAt: "2026-04-12T14:00:00.000Z",
        }),
      ],
      evaluations: [
        createEvaluation({
          id: "evaluation_skipped",
          updatedAt: "2026-04-12T15:00:00.000Z",
        }),
      ],
      readIds: ["approval:run_preview"],
    });

    expect(buildNotificationCenterTriageSummary(items)).toMatchObject({
      status: "action",
      totalCount: 5,
      unreadCount: 4,
      approvalCount: 1,
      failedCount: 2,
      completedCount: 1,
      skippedCount: 1,
      projectLinkedCount: 1,
      failedRuleCount: 1,
      recommendedActionLabel: "重试并标记 1 条最新失败通知",
      recommendedNotificationIds: ["automation-failed:job_failed_new"],
    });
    expect(buildNotificationCenterDigestGroups(items)).toEqual([
      expect.objectContaining({
        scope: "failed",
        label: "失败任务",
        count: 2,
        unreadCount: 2,
        actionLabel: "处理失败",
        notificationIds: [
          "automation-failed:job_failed_new",
          "automation-failed:job_failed_old",
        ],
      }),
      expect.objectContaining({
        scope: "skipped",
        label: "跳过评估",
        count: 1,
        unreadCount: 1,
      }),
      expect.objectContaining({
        scope: "completed",
        label: "完成任务",
        count: 1,
        unreadCount: 1,
      }),
      expect.objectContaining({
        scope: "approvals",
        label: "待审批草稿",
        count: 1,
        unreadCount: 0,
      }),
    ]);
    expect(buildNotificationCenterProjectDigestGroups(items)).toEqual([
      {
        projectId: 21,
        count: 1,
        unreadCount: 1,
        failedCount: 1,
        skippedCount: 0,
        completedCount: 0,
        latestAt: "2026-04-12T13:00:00.000Z",
        notificationIds: ["automation-failed:job_failed_new"],
      },
    ]);
  });

  it("falls back to approval and clear triage states", () => {
    const approvalItems = buildNotificationCenterItems({
      runs: [
        createRun({
          id: "run_preview",
          status: "preview_ready",
        }),
      ],
      jobs: [],
      evaluations: [],
      readIds: [],
    });
    const completedItems = buildNotificationCenterItems({
      runs: [],
      jobs: [
        createJob({
          id: "job_completed",
          status: "completed",
        }),
      ],
      evaluations: [],
      readIds: ["automation-completed:job_completed"],
    });

    expect(buildNotificationCenterTriageSummary(approvalItems)).toMatchObject({
      status: "review",
      headline: "有 1 份 AI 草稿等待审批。",
      recommendedActionLabel: "先处理待审批草稿",
      recommendedNotificationIds: ["approval:run_preview"],
    });
    expect(buildNotificationCenterTriageSummary(completedItems)).toMatchObject({
      status: "clear",
      headline: "当前筛选范围内没有未读通知。",
      recommendedActionLabel: "无需操作",
      recommendedNotificationIds: [],
    });
  });
});
