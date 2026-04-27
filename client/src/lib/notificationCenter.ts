import { z } from "zod";
import type {
  AutomationEvaluationRecord,
  AutomationJobRecord,
} from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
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
        body: run.summary || `${run.operations.length} 条结构化操作等待确认写入`,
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
        ? buildAiAssistantHref({
            sectionId: "ai-run-log",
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
