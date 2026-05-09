import { z } from "zod";
import type {
  AutomationEvaluationRecord,
  AutomationJobRecord,
} from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import { buildAiRunLogHref } from "./aiRunLogRoute";
import { formatFeatureLabel } from "./aiDisplay";
import {
  buildAutomationEvaluationNotificationId,
  buildAutomationJobNotificationId,
} from "./notificationsRoute";
import { buildProjectsHubHref } from "./projectsRoute";

export const NOTIFICATION_CENTER_STATE_KEY = "notification-center-state-v1";

const notificationCenterStateSchema = z.object({
  readIds: z.array(z.string().min(1).max(128)).max(400).default([]),
});

export type NotificationCenterState = z.infer<
  typeof notificationCenterStateSchema
>;

export type NotificationCenterItem = {
  id: string;
  kind:
    | "approval"
    | "automation-failed"
    | "automation-completed"
    | "automation-skipped";
  title: string;
  body: string;
  href: string;
  actions?: NotificationCenterAction[];
  createdAt: string;
  severity: "info" | "warning" | "success";
  unread: boolean;
  sourceLabel: string;
  runId: string | null;
  ruleId: string | null;
  sourceRecordId?: number | null;
};

export type NotificationCenterAction = {
  key: "open" | "job" | "run" | "rule" | "evaluation" | "project";
  label: string;
  href: string;
};

export type NotificationCenterTriageSummary = {
  status: "clear" | "review" | "action";
  headline: string;
  totalCount: number;
  unreadCount: number;
  approvalCount: number;
  failedCount: number;
  completedCount: number;
  skippedCount: number;
  projectLinkedCount: number;
  failedRuleCount: number;
  recommendedActionLabel: string;
  recommendedNotificationIds: string[];
};

export type NotificationCenterDigestScope =
  | "approvals"
  | "failed"
  | "completed"
  | "skipped";

export type NotificationCenterDigestGroup = {
  scope: NotificationCenterDigestScope;
  label: string;
  count: number;
  unreadCount: number;
  latestAt: string | null;
  severity: NotificationCenterItem["severity"];
  actionLabel: string;
  notificationIds: string[];
};

export type NotificationCenterProjectDigestGroup = {
  projectId: number;
  count: number;
  unreadCount: number;
  failedCount: number;
  skippedCount: number;
  completedCount: number;
  latestAt: string | null;
  notificationIds: string[];
};

const DEFAULT_NOTIFICATION_CENTER_STATE = notificationCenterStateSchema.parse(
  {}
);

function parseJsonValue<T>(
  raw: string | null | undefined,
  fallback: T,
  schema: { parse: (value: unknown) => T }
) {
  if (!raw) return fallback;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function parseNotificationCenterState(raw: string | null | undefined) {
  return parseJsonValue(
    raw,
    DEFAULT_NOTIFICATION_CENTER_STATE,
    notificationCenterStateSchema
  );
}

export function serializeNotificationCenterState(
  value: NotificationCenterState
) {
  return JSON.stringify(notificationCenterStateSchema.parse(value));
}

export function buildNotificationCenterItems(input: {
  runs: AiRunRecord[];
  jobs: AutomationJobRecord[];
  evaluations: AutomationEvaluationRecord[];
  readIds: string[];
}): NotificationCenterItem[] {
  const readIdSet = new Set(input.readIds);

  const approvalItems = input.runs
    .filter(run => run.status === "preview_ready")
    .map<NotificationCenterItem>(run => {
      const openHref = buildAiAssistantHref({
        sectionId: "ai-approval-inbox",
        runId: run.id,
      });
      return {
        id: `approval:${run.id}`,
        kind: "approval",
        title: `${formatFeatureLabel(run.feature)} 待审批`,
        body:
          run.summary || `${run.operations.length} 条结构化操作等待确认写入`,
        href: openHref,
        actions: [
          {
            key: "open",
            label: "打开草稿",
            href: openHref,
          },
        ],
        createdAt: run.updatedAt,
        severity: "info",
        unread: !readIdSet.has(`approval:${run.id}`),
        sourceLabel: "AI 草稿",
        runId: run.id,
        ruleId: null,
        sourceRecordId: null,
      };
    });

  const automationItems = input.jobs
    .filter(job => job.status === "failed" || job.status === "completed")
    .map<NotificationCenterItem>(job => {
      const notificationStatus =
        job.status === "failed" ? "failed" : "completed";
      const itemId = buildAutomationJobNotificationId({
        status: notificationStatus,
        jobId: job.id,
      });
      const jobHref = buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        automationRuleView: job.status === "failed" ? "failures" : null,
        runId: job.runId ?? null,
        automationRuleId: job.ruleId,
        automationJobId: job.id,
        automationJobStatus: job.status,
      });
      const runHref = job.runId
        ? buildAiRunLogHref({
            runId: job.runId,
          })
        : null;
      const actions: NotificationCenterAction[] = [
        {
          key: "job",
          label: "看任务",
          href: jobHref,
        },
      ];
      if (runHref) {
        actions.push({
          key: "run",
          label: "看运行",
          href: runHref,
        });
      }
      if (job.ruleId) {
        actions.push({
          key: "rule",
          label: "看规则",
          href: buildAiAssistantHref({
            sectionId: "ai-automation-rules",
            automationRuleView: "list",
            automationRuleId: job.ruleId,
          }),
        });
      }
      if (job.sourceKind === "project" && job.sourceRecordId != null) {
        actions.push({
          key: "project",
          label: "看项目",
          href: buildProjectsHubHref({
            projectId: job.sourceRecordId,
            section: "automation",
          }),
        });
      }
      return {
        id: itemId,
        kind:
          job.status === "failed"
            ? "automation-failed"
            : "automation-completed",
        title:
          job.status === "failed"
            ? `${job.label} 执行失败`
            : `${job.label} 执行完成`,
        body:
          job.error ||
          job.resultSummary ||
          `${job.label} 已完成，可以查看本次 AI 结果。`,
        href: jobHref,
        actions,
        createdAt: job.updatedAt,
        severity: job.status === "failed" ? "warning" : "success",
        unread: !readIdSet.has(itemId),
        sourceLabel: job.triggerSource === "manual" ? "手动任务" : "自动化任务",
        runId: job.runId ?? null,
        ruleId: job.ruleId,
        sourceRecordId: job.sourceRecordId ?? null,
      };
    });

  const evaluationItems = input.evaluations
    .filter(event => event.outcome !== "enqueued")
    .map<NotificationCenterItem>(event => {
      const itemId = buildAutomationEvaluationNotificationId({
        evaluationId: event.id,
      });
      const evaluationHref = buildAiAssistantHref({
        sectionId: "ai-automation-evaluations",
        automationRuleView: "list",
        automationRuleId: event.ruleId,
        automationEvaluationId: event.id,
        automationEvaluationScope: "skipped",
      });
      const actions: NotificationCenterAction[] = [
        {
          key: "evaluation",
          label: "看评估",
          href: evaluationHref,
        },
      ];
      if (event.ruleId) {
        actions.push({
          key: "rule",
          label: "看规则",
          href: buildAiAssistantHref({
            sectionId: "ai-automation-rules",
            automationRuleView: "list",
            automationRuleId: event.ruleId,
          }),
        });
      }
      if (event.sourceKind === "project" && event.sourceRecordId != null) {
        actions.push({
          key: "project",
          label: "看项目",
          href: buildProjectsHubHref({
            projectId: event.sourceRecordId,
            section: "automation",
          }),
        });
      }
      return {
        id: itemId,
        kind: "automation-skipped",
        title: `${event.label} 已跳过`,
        body: event.summary || "本次自动化触发未入队，建议检查规则条件。",
        href: evaluationHref,
        actions,
        createdAt: event.updatedAt,
        severity: "warning",
        unread: !readIdSet.has(itemId),
        sourceLabel:
          event.triggerSource === "manual" ? "手动评估" : "自动化评估",
        runId: null,
        ruleId: event.ruleId,
        sourceRecordId: event.sourceRecordId ?? null,
      };
    });

  return [...approvalItems, ...automationItems, ...evaluationItems].sort(
    (left, right) => toTime(right.createdAt) - toTime(left.createdAt)
  );
}

export function computeUnreadNotificationCount(
  items: NotificationCenterItem[]
) {
  return items.filter(item => item.unread).length;
}

function listLatestNotificationIdsByRule(items: NotificationCenterItem[]) {
  const latestByRule = new Map<string, { id: string; time: number }>();

  for (const item of items) {
    if (!item.ruleId) continue;
    const nextTime = toTime(item.createdAt);
    const current = latestByRule.get(item.ruleId);
    if (!current || nextTime >= current.time) {
      latestByRule.set(item.ruleId, { id: item.id, time: nextTime });
    }
  }

  return Array.from(latestByRule.values()).map(item => item.id);
}

export function buildNotificationCenterTriageSummary(
  items: NotificationCenterItem[]
): NotificationCenterTriageSummary {
  const unreadItems = items.filter(item => item.unread);
  const approvalItems = items.filter(item => item.kind === "approval");
  const failedItems = items.filter(item => item.kind === "automation-failed");
  const completedItems = items.filter(
    item => item.kind === "automation-completed"
  );
  const skippedItems = items.filter(item => item.kind === "automation-skipped");
  const projectLinkedCount = new Set(
    items
      .map(item => item.sourceRecordId)
      .filter(
        (projectId): projectId is number =>
          typeof projectId === "number" &&
          Number.isInteger(projectId) &&
          projectId > 0
      )
  ).size;
  const failedRuleCount = new Set(
    failedItems
      .map(item => item.ruleId)
      .filter((ruleId): ruleId is string => Boolean(ruleId))
  ).size;
  const unreadFailedItems = failedItems.filter(item => item.unread);
  const unreadApprovalItems = approvalItems.filter(item => item.unread);
  const unreadSkippedItems = skippedItems.filter(item => item.unread);

  if (unreadFailedItems.length > 0) {
    const recommendedNotificationIds =
      listLatestNotificationIdsByRule(unreadFailedItems);
    return {
      status: "action",
      headline: `优先处理 ${failedRuleCount} 条失败规则，避免自动化持续堆积。`,
      totalCount: items.length,
      unreadCount: unreadItems.length,
      approvalCount: approvalItems.length,
      failedCount: failedItems.length,
      completedCount: completedItems.length,
      skippedCount: skippedItems.length,
      projectLinkedCount,
      failedRuleCount,
      recommendedActionLabel: `重试并标记 ${recommendedNotificationIds.length} 条最新失败通知`,
      recommendedNotificationIds,
    };
  }

  if (unreadApprovalItems.length > 0 || unreadSkippedItems.length > 0) {
    const recommendedNotificationIds =
      unreadApprovalItems.length > 0
        ? unreadApprovalItems.map(item => item.id)
        : unreadSkippedItems.map(item => item.id);
    return {
      status: "review",
      headline:
        unreadApprovalItems.length > 0
          ? `有 ${unreadApprovalItems.length} 份 AI 草稿等待审批。`
          : `有 ${unreadSkippedItems.length} 条自动化跳过记录需要复核。`,
      totalCount: items.length,
      unreadCount: unreadItems.length,
      approvalCount: approvalItems.length,
      failedCount: failedItems.length,
      completedCount: completedItems.length,
      skippedCount: skippedItems.length,
      projectLinkedCount,
      failedRuleCount,
      recommendedActionLabel:
        unreadApprovalItems.length > 0 ? "先处理待审批草稿" : "复核跳过评估",
      recommendedNotificationIds,
    };
  }

  return {
    status: unreadItems.length > 0 ? "review" : "clear",
    headline:
      unreadItems.length > 0
        ? "当前仍有未读通知，建议按范围快速清理。"
        : "当前筛选范围内没有未读通知。",
    totalCount: items.length,
    unreadCount: unreadItems.length,
    approvalCount: approvalItems.length,
    failedCount: failedItems.length,
    completedCount: completedItems.length,
    skippedCount: skippedItems.length,
    projectLinkedCount,
    failedRuleCount,
    recommendedActionLabel:
      unreadItems.length > 0 ? "标记当前未读为已读" : "无需操作",
    recommendedNotificationIds: unreadItems.map(item => item.id),
  };
}

const NOTIFICATION_DIGEST_DEFINITIONS: Array<{
  scope: NotificationCenterDigestScope;
  kind: NotificationCenterItem["kind"];
  label: string;
  actionLabel: string;
  severity: NotificationCenterItem["severity"];
}> = [
  {
    scope: "failed",
    kind: "automation-failed",
    label: "失败任务",
    actionLabel: "处理失败",
    severity: "warning",
  },
  {
    scope: "approvals",
    kind: "approval",
    label: "待审批草稿",
    actionLabel: "审批草稿",
    severity: "info",
  },
  {
    scope: "skipped",
    kind: "automation-skipped",
    label: "跳过评估",
    actionLabel: "复核跳过",
    severity: "warning",
  },
  {
    scope: "completed",
    kind: "automation-completed",
    label: "完成任务",
    actionLabel: "查看结果",
    severity: "success",
  },
];

export function buildNotificationCenterDigestGroups(
  items: NotificationCenterItem[]
): NotificationCenterDigestGroup[] {
  return NOTIFICATION_DIGEST_DEFINITIONS.reduce<
    NotificationCenterDigestGroup[]
  >((groups, definition) => {
    const groupItems = items.filter(item => item.kind === definition.kind);
    if (groupItems.length === 0) return groups;
    const sorted = [...groupItems].sort(
      (left, right) => toTime(right.createdAt) - toTime(left.createdAt)
    );

    groups.push({
      scope: definition.scope,
      label: definition.label,
      count: groupItems.length,
      unreadCount: groupItems.filter(item => item.unread).length,
      latestAt: sorted[0]?.createdAt ?? null,
      severity: definition.severity,
      actionLabel: definition.actionLabel,
      notificationIds: sorted.map(item => item.id),
    });
    return groups;
  }, []).sort((left, right) => {
    if (right.unreadCount !== left.unreadCount) {
      return right.unreadCount - left.unreadCount;
    }
    const severityRank = { warning: 0, info: 1, success: 2 };
    if (severityRank[left.severity] !== severityRank[right.severity]) {
      return severityRank[left.severity] - severityRank[right.severity];
    }
    return toTime(right.latestAt) - toTime(left.latestAt);
  });
}

export function buildNotificationCenterProjectDigestGroups(
  items: NotificationCenterItem[],
  limit = 6
): NotificationCenterProjectDigestGroup[] {
  const groups = new Map<number, NotificationCenterItem[]>();

  for (const item of items) {
    if (
      typeof item.sourceRecordId !== "number" ||
      !Number.isInteger(item.sourceRecordId) ||
      item.sourceRecordId <= 0
    ) {
      continue;
    }
    const current = groups.get(item.sourceRecordId) ?? [];
    current.push(item);
    groups.set(item.sourceRecordId, current);
  }

  return Array.from(groups.entries())
    .map(([projectId, groupItems]) => {
      const sorted = [...groupItems].sort(
        (left, right) => toTime(right.createdAt) - toTime(left.createdAt)
      );
      return {
        projectId,
        count: groupItems.length,
        unreadCount: groupItems.filter(item => item.unread).length,
        failedCount: groupItems.filter(
          item => item.kind === "automation-failed"
        ).length,
        skippedCount: groupItems.filter(
          item => item.kind === "automation-skipped"
        ).length,
        completedCount: groupItems.filter(
          item => item.kind === "automation-completed"
        ).length,
        latestAt: sorted[0]?.createdAt ?? null,
        notificationIds: sorted.map(item => item.id),
      } satisfies NotificationCenterProjectDigestGroup;
    })
    .sort((left, right) => {
      if (right.unreadCount !== left.unreadCount) {
        return right.unreadCount - left.unreadCount;
      }
      if (right.failedCount !== left.failedCount) {
        return right.failedCount - left.failedCount;
      }
      return toTime(right.latestAt) - toTime(left.latestAt);
    })
    .slice(0, Math.max(0, limit));
}

export function formatNotificationCenterDocumentTitle(input: {
  baseTitle: string;
  unreadCount: number;
}) {
  return input.unreadCount > 0
    ? `(${input.unreadCount}) ${input.baseTitle}`
    : input.baseTitle;
}

export function listNewUnreadNotificationCenterItems(input: {
  items: NotificationCenterItem[];
  seenIds: Iterable<string>;
}) {
  const seenIdSet = new Set(input.seenIds);
  return input.items.filter(item => item.unread && !seenIdSet.has(item.id));
}

export function markNotificationRead(
  state: NotificationCenterState,
  notificationId: string
) {
  return notificationCenterStateSchema.parse({
    ...state,
    readIds: Array.from(new Set([...state.readIds, notificationId])).slice(
      -400
    ),
  });
}

export function markNotificationsRead(
  state: NotificationCenterState,
  notificationIds: string[]
) {
  return notificationCenterStateSchema.parse({
    ...state,
    readIds: Array.from(new Set([...state.readIds, ...notificationIds])).slice(
      -400
    ),
  });
}

export function pruneNotificationCenterState(
  state: NotificationCenterState,
  items: NotificationCenterItem[]
) {
  const allowed = new Set(items.map(item => item.id));
  return notificationCenterStateSchema.parse({
    ...state,
    readIds: state.readIds.filter(id => allowed.has(id)).slice(-400),
  });
}
