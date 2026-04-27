import type {
  AutomationConditionType,
  AutomationEvaluationOutcome,
  AutomationEvaluationRecord,
  AutomationJobRecord,
  AutomationRule,
} from "@shared/automation";
import type { AiMemoryCard } from "@shared/aiMemory";
import { formatFeatureLabel } from "./aiDisplay";

export type AutomationProjectSource = {
  id: number;
  title: string;
};

export type AutomationJobOverview = {
  total: number;
  pending: number;
  running: number;
  completed: number;
  failed: number;
  projectLinked: number;
};

export type AutomationFailureSummary = {
  ruleId: string;
  label: string;
  feature: AutomationJobRecord["feature"];
  failureCount: number;
  latestScheduledFor: string;
  latestTriggeredAt: string | null;
  latestUpdatedAt: string;
  latestError: string;
  latestRunId: string | null;
  projectSource: ReturnType<typeof resolveAutomationJobProjectSource>;
};

export type AutomationJobStatusScope =
  | "all"
  | "pending"
  | "running"
  | "completed"
  | "failed";

export type AutomationJobSourceScope = "all" | "project" | "other";

export type AutomationHistoryRow = {
  job: AutomationJobRecord;
  projectSource: ReturnType<typeof resolveAutomationJobProjectSource>;
};

export type AutomationHistoryState = {
  jobRows: AutomationHistoryRow[];
  sourceScopedJobRows: AutomationHistoryRow[];
  sourceScopedOverview: AutomationJobOverview;
  failureSummaries: AutomationFailureSummary[];
  filteredJobRows: AutomationHistoryRow[];
};

export type AutomationSkipReasonSummary = {
  key: string;
  label: string;
  count: number;
};

export type AutomationStuckJobSummary = {
  jobId: string;
  ruleId: string;
  label: string;
  status: "pending" | "running";
  ageMinutes: number;
  projectSource: ReturnType<typeof resolveAutomationJobProjectSource>;
};

export type AutomationOperationsOverview = {
  attentionRuleCount: number;
  activeRuleCount: number;
  healthyRuleCount: number;
  pausedRuleCount: number;
  idleRuleCount: number;
  projectLinkedRuleCount: number;
  projectLinkedJobCount: number;
  projectLinkedEvaluationCount: number;
  recentActivityAt: string | null;
  stuckPendingCount: number;
  stuckRunningCount: number;
  stuckJobs: AutomationStuckJobSummary[];
  skipReasons: AutomationSkipReasonSummary[];
  failureSummaries: AutomationFailureSummary[];
};

export type AutomationEvaluationOverview = {
  total: number;
  enqueued: number;
  skipped: number;
  projectLinked: number;
};

export type AutomationRuleHealthState =
  | "attention-failed"
  | "attention-skipped"
  | "active-running"
  | "active-pending"
  | "ok-enqueued"
  | "ok-completed"
  | "paused"
  | "idle";

export type AutomationRuleHealthSummary = {
  rule: AutomationRule;
  projectSource: ReturnType<typeof resolveAutomationRuleProjectSource>;
  latestEvaluation: AutomationEvaluationRecord | null;
  latestJob: AutomationJobRecord | null;
  latestCompletedJob: AutomationJobRecord | null;
  latestFailedJob: AutomationJobRecord | null;
  latestCompletedAt: string | null;
  recentEnqueuedCount: number;
  recentSkippedCount: number;
  recentFailedCount: number;
  state: AutomationRuleHealthState;
};

const WEEKDAY_LABELS = [
  "周日",
  "周一",
  "周二",
  "周三",
  "周四",
  "周五",
  "周六",
] as const;

function normalizeTag(value: string) {
  return value.trim().toLowerCase();
}

function summarizeText(value: string, maxLength = 140) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength - 3)}...`
    : normalized;
}

function listCandidateAutomationFeaturesForMemoryCard(
  card: Pick<AiMemoryCard, "sourceFeature">
) {
  switch (card.sourceFeature) {
    case "review":
      return new Set<AutomationRule["feature"]>(["review"]);
    case "planning":
      return new Set<AutomationRule["feature"]>(["planning"]);
    case "alerts":
      return new Set<AutomationRule["feature"]>(["alerts"]);
    case "workflow":
      return new Set<AutomationRule["feature"]>(["workflow"]);
    case "memory-query":
      return new Set<AutomationRule["feature"]>(["review", "alerts"]);
    default:
      return new Set<AutomationRule["feature"]>();
  }
}

function getLatestByUpdatedAt<T extends { updatedAt: string }>(items: T[]) {
  return items.reduce<T | null>((latest, item) => {
    if (!latest) return item;
    return item.updatedAt.localeCompare(latest.updatedAt) > 0 ? item : latest;
  }, null);
}

function isSameOrAfter(left: string | null, right: string | null) {
  if (!left) return false;
  if (!right) return true;
  return left.localeCompare(right) >= 0;
}

function getLatestTimestamp(values: Array<string | null | undefined>) {
  return values.reduce<string | null>((latest, value) => {
    if (!value) return latest;
    if (!latest) return value;
    return value.localeCompare(latest) > 0 ? value : latest;
  }, null);
}

function getAutomationEvaluationTriggerAt(
  event: Pick<AutomationEvaluationRecord, "triggeredAt" | "updatedAt">
) {
  return event.triggeredAt ?? event.updatedAt;
}

function getAutomationJobTriggerAt(
  job: Pick<AutomationJobRecord, "triggeredAt" | "createdAt" | "updatedAt">
) {
  return job.triggeredAt ?? job.createdAt ?? job.updatedAt;
}

function getAutomationStuckAgeMinutes(
  value: string | null | undefined,
  nowMs: number
) {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.round((nowMs - parsed) / 60_000));
}

function compareAutomationRecordTime(
  left: Pick<AutomationEvaluationRecord, "triggeredAt" | "updatedAt" | "createdAt">,
  right: Pick<AutomationEvaluationRecord, "triggeredAt" | "updatedAt" | "createdAt">
) {
  const leftTriggeredAt = getAutomationEvaluationTriggerAt(left);
  const rightTriggeredAt = getAutomationEvaluationTriggerAt(right);
  return (
    rightTriggeredAt.localeCompare(leftTriggeredAt) ||
    right.updatedAt.localeCompare(left.updatedAt) ||
    right.createdAt.localeCompare(left.createdAt)
  );
}

function listLatestAutomationEvaluationsByEventKey(
  events: AutomationEvaluationRecord[],
  limit = 6
) {
  const latestByEventKey = new Map<string, AutomationEvaluationRecord>();

  for (const event of events) {
    const current = latestByEventKey.get(event.eventKey);
    if (!current || compareAutomationRecordTime(event, current) < 0) {
      latestByEventKey.set(event.eventKey, event);
    }
  }

  return Array.from(latestByEventKey.values())
    .sort(compareAutomationRecordTime)
    .slice(0, Math.max(0, limit));
}

export function formatAutomationFeatureLabel(feature: AutomationRule["feature"]) {
  return formatFeatureLabel(feature);
}

export function formatAutomationEvaluationOutcomeLabel(
  outcome: AutomationEvaluationOutcome
) {
  switch (outcome) {
    case "enqueued":
      return "已入队";
    case "skipped-disabled":
      return "已跳过 · 停用";
    case "skipped-condition-failed":
      return "已跳过 · 条件未满足";
    case "skipped-duplicate":
      return "已跳过 · 已有任务";
  }
}

export function formatAutomationConditionTypeLabel(type: AutomationConditionType) {
  switch (type) {
    case "pending-ai-approvals-at-least":
      return "待审批草稿达到";
    case "stale-ai-approvals-at-least":
      return "积压审批达到";
    case "completed-pomodoros-below":
      return "已完成番茄少于";
    case "sleep-hours-below":
      return "平均睡眠低于";
    case "custom-records-below":
      return "记录数少于";
    case "memory-tag-present":
      return "存在记忆标签";
    case "pinned-memory-tag-present":
      return "存在置顶记忆标签";
    case "none":
    default:
      return "无条件";
  }
}

export function supportsAutomationConditionWindow(type: AutomationConditionType) {
  return (
    type === "completed-pomodoros-below" ||
    type === "sleep-hours-below" ||
    type === "custom-records-below"
  );
}

export function supportsAutomationConditionTag(type: AutomationConditionType) {
  return type === "memory-tag-present" || type === "pinned-memory-tag-present";
}

export function supportsAutomationConditionThreshold(
  type: AutomationConditionType
) {
  return type !== "none" && !supportsAutomationConditionTag(type);
}

export function formatAutomationRuleCondition(
  rule: Pick<
    AutomationRule,
    "conditionType" | "conditionThreshold" | "conditionWindow" | "conditionTag"
  >
) {
  if (rule.conditionType === "none") return "无条件门槛";

  if (supportsAutomationConditionTag(rule.conditionType)) {
    return `${formatAutomationConditionTypeLabel(rule.conditionType)} ${rule.conditionTag || "未填写标签"}`;
  }

  if (
    rule.conditionType === "pending-ai-approvals-at-least" ||
    rule.conditionType === "stale-ai-approvals-at-least"
  ) {
    return `${formatAutomationConditionTypeLabel(rule.conditionType)} ${rule.conditionThreshold} 条`;
  }

  if (rule.conditionType === "sleep-hours-below") {
    return `${rule.conditionWindow === "week" ? "最近一周" : "今天"} ${formatAutomationConditionTypeLabel(rule.conditionType)} ${rule.conditionThreshold} 小时`;
  }

  return `${rule.conditionWindow === "week" ? "最近一周" : "今天"} ${formatAutomationConditionTypeLabel(rule.conditionType)} ${rule.conditionThreshold}`;
}

export function formatAutomationRuleSchedule(
  rule: Pick<AutomationRule, "scheduleType" | "time" | "weekday">
) {
  if (rule.scheduleType === "weekly") {
    const weekday =
      rule.weekday != null ? WEEKDAY_LABELS[rule.weekday] ?? "每周" : "每周";
    return `${weekday} ${rule.time}`;
  }

  return `每天 ${rule.time}`;
}

export function formatAutomationRuleObjective(
  rule: Pick<
    AutomationRule,
    | "feature"
    | "focus"
    | "planGoal"
    | "workflowObjective"
    | "reviewPeriod"
    | "planHorizon"
    | "workflowPeriod"
    | "workflowHorizon"
  >,
  maxLength = 140
) {
  let value = "";

  switch (rule.feature) {
    case "review":
      value =
        rule.focus.trim() ||
        `执行${rule.reviewPeriod === "month" ? "月" : "周"}复盘，整理最新结论。`;
      break;
    case "planning":
      value =
        rule.planGoal.trim() ||
        `生成${rule.planHorizon === "day" ? "当天" : "下一周"}可执行计划。`;
      break;
    case "workflow":
      value =
        rule.workflowObjective.trim() ||
        `生成${rule.workflowHorizon === "day" ? "今天" : "本周"}动作流。`;
      break;
    case "alerts":
    default:
      value = "扫描最近状态并生成提醒、风险或异常提示。";
      break;
  }

  return summarizeText(value, maxLength);
}

export function resolveAutomationRuleProjectSource(
  rule: Pick<AutomationRule, "sourceKind" | "sourceRecordId">,
  projectSources: AutomationProjectSource[]
) {
  if (rule.sourceKind !== "project" || rule.sourceRecordId == null) {
    return null;
  }

  const matchedProject = projectSources.find(
    source => source.id === rule.sourceRecordId
  );

  return {
    recordId: rule.sourceRecordId,
    title: matchedProject?.title?.trim() || `项目 #${rule.sourceRecordId}`,
  };
}

export function resolveAutomationJobProjectSource(
  job: Pick<
    AutomationJobRecord,
    "ruleId" | "sourceKind" | "sourceRecordId"
  >,
  rules: Array<Pick<AutomationRule, "id" | "sourceKind" | "sourceRecordId">>,
  projectSources: AutomationProjectSource[]
) {
  if (job.sourceKind === "project" && job.sourceRecordId != null) {
    return resolveAutomationRuleProjectSource(
      {
        sourceKind: job.sourceKind,
        sourceRecordId: job.sourceRecordId,
      },
      projectSources
    );
  }

  const matchedRule = rules.find(rule => rule.id === job.ruleId);
  if (!matchedRule) return null;
  return resolveAutomationRuleProjectSource(matchedRule, projectSources);
}

export function resolveAutomationEvaluationProjectSource(
  event: Pick<AutomationEvaluationRecord, "sourceKind" | "sourceRecordId">,
  projectSources: AutomationProjectSource[]
) {
  return resolveAutomationRuleProjectSource(event, projectSources);
}

export function buildAutomationEvaluationOverview(
  events: AutomationEvaluationRecord[],
  projectSources: AutomationProjectSource[]
): AutomationEvaluationOverview {
  return events.reduce<AutomationEvaluationOverview>(
    (summary, event) => {
      summary.total += 1;
      if (event.outcome === "enqueued") {
        summary.enqueued += 1;
      } else {
        summary.skipped += 1;
      }
      if (
        resolveAutomationEvaluationProjectSource(event, projectSources) != null
      ) {
        summary.projectLinked += 1;
      }
      return summary;
    },
    {
      total: 0,
      enqueued: 0,
      skipped: 0,
      projectLinked: 0,
    }
  );
}

export function formatAutomationRuleHealthStateLabel(
  state: AutomationRuleHealthState
) {
  switch (state) {
    case "attention-failed":
      return "最近执行失败";
    case "attention-skipped":
      return "最近评估跳过";
    case "active-running":
      return "正在执行";
    case "active-pending":
      return "等待执行";
    case "ok-enqueued":
      return "最近已入队";
    case "ok-completed":
      return "最近完成";
    case "paused":
      return "规则已停用";
    case "idle":
    default:
      return "尚无历史";
  }
}

export function buildAutomationRuleHealthSummaries(
  rules: AutomationRule[],
  jobs: AutomationJobRecord[],
  events: AutomationEvaluationRecord[],
  projectSources: AutomationProjectSource[],
  limit?: number
) {
  const summaries = rules.map<AutomationRuleHealthSummary>(rule => {
    const relatedJobs = jobs.filter(job => job.ruleId === rule.id);
    const relatedEvents = events.filter(event => event.ruleId === rule.id);
    const recentEvaluationSlots =
      listLatestAutomationEvaluationsByEventKey(relatedEvents);
    const latestEvaluation = relatedEvents.reduce<AutomationEvaluationRecord | null>(
      (latest, event) => {
        if (!latest) return event;
        const latestAt = getAutomationEvaluationTriggerAt(latest);
        const eventAt = getAutomationEvaluationTriggerAt(event);
        if (eventAt === latestAt) {
          return event.updatedAt.localeCompare(latest.updatedAt) > 0
            ? event
            : latest;
        }
        return eventAt.localeCompare(latestAt) > 0 ? event : latest;
      },
      null
    );
    const latestJob = getLatestByUpdatedAt(relatedJobs);
    const latestCompletedJob = getLatestByUpdatedAt(
      relatedJobs.filter(job => job.status === "completed")
    );
    const latestFailedJob = getLatestByUpdatedAt(
      relatedJobs.filter(job => job.status === "failed")
    );
    const latestCompletedAt = getLatestTimestamp([
      latestCompletedJob?.completedAt,
      latestCompletedJob?.updatedAt,
      rule.lastCompletedAt,
    ]);
    const recentEnqueuedCount = recentEvaluationSlots.filter(
      event => event.outcome === "enqueued"
    ).length;
    const recentSkippedCount =
      recentEvaluationSlots.length - recentEnqueuedCount;
    const recentFailedCount = relatedJobs.filter(
      job => job.status === "failed"
    ).length;
    const latestFailedAt = latestFailedJob?.updatedAt ?? null;
    const latestSkippedAt =
      latestEvaluation && latestEvaluation.outcome !== "enqueued"
        ? getAutomationEvaluationTriggerAt(latestEvaluation)
        : null;
    const latestEnqueuedAt =
      latestEvaluation?.outcome === "enqueued"
        ? getAutomationEvaluationTriggerAt(latestEvaluation)
        : null;

    let state: AutomationRuleHealthState = "idle";
    if (!rule.enabled) {
      state = "paused";
    } else if (latestJob?.status === "running") {
      state = "active-running";
    } else if (latestJob?.status === "pending") {
      state = "active-pending";
    } else if (
      isSameOrAfter(latestFailedAt, latestCompletedAt) &&
      isSameOrAfter(latestFailedAt, latestSkippedAt)
    ) {
      state = "attention-failed";
    } else if (
      isSameOrAfter(latestSkippedAt, latestCompletedAt)
    ) {
      state = "attention-skipped";
    } else if (
      latestCompletedAt &&
      isSameOrAfter(latestCompletedAt, latestEnqueuedAt)
    ) {
      state = "ok-completed";
    } else if (latestEnqueuedAt) {
      state = "ok-enqueued";
    }

    return {
      rule,
      projectSource: resolveAutomationRuleProjectSource(rule, projectSources),
      latestEvaluation,
      latestJob,
      latestCompletedJob,
      latestFailedJob,
      latestCompletedAt,
      recentEnqueuedCount,
      recentSkippedCount,
      recentFailedCount,
      state,
    };
  });

  const stateRank: Record<AutomationRuleHealthState, number> = {
    "attention-failed": 0,
    "attention-skipped": 1,
    "active-running": 2,
    "active-pending": 3,
    "ok-enqueued": 4,
    "ok-completed": 5,
    paused: 6,
    idle: 7,
  };

  const sorted = summaries.sort((left, right) => {
    if (stateRank[left.state] !== stateRank[right.state]) {
      return stateRank[left.state] - stateRank[right.state];
    }

    const leftLatestAt =
      getLatestTimestamp([
        left.latestJob?.updatedAt,
        left.latestEvaluation
          ? getAutomationEvaluationTriggerAt(left.latestEvaluation)
          : null,
        left.latestCompletedAt,
        left.rule.updatedAt,
      ]) ?? left.rule.updatedAt;
    const rightLatestAt =
      getLatestTimestamp([
        right.latestJob?.updatedAt,
        right.latestEvaluation
          ? getAutomationEvaluationTriggerAt(right.latestEvaluation)
          : null,
        right.latestCompletedAt,
        right.rule.updatedAt,
      ]) ?? right.rule.updatedAt;

    return (
      rightLatestAt.localeCompare(leftLatestAt) ||
      left.rule.label.localeCompare(right.rule.label)
    );
  });

  return typeof limit === "number" ? sorted.slice(0, limit) : sorted;
}

export function formatAutomationEvaluationConditionConfig(
  event: Pick<AutomationEvaluationRecord, "details" | "reasonCode">
) {
  if (event.reasonCode !== "condition-not-met") return "";
  if (!event.details.conditionType) return "";

  return formatAutomationRuleCondition({
    conditionType: event.details.conditionType,
    conditionThreshold: event.details.conditionThreshold ?? 1,
    conditionWindow: event.details.conditionWindow ?? "today",
    conditionTag: event.details.conditionTag ?? "",
  });
}

export function buildAutomationJobOverview(
  jobs: AutomationJobRecord[],
  rules: Array<Pick<AutomationRule, "id" | "sourceKind" | "sourceRecordId">>,
  projectSources: AutomationProjectSource[]
): AutomationJobOverview {
  return jobs.reduce<AutomationJobOverview>(
    (summary, job) => {
      summary.total += 1;
      summary[job.status] += 1;
      if (resolveAutomationJobProjectSource(job, rules, projectSources)) {
        summary.projectLinked += 1;
      }
      return summary;
    },
    {
      total: 0,
      pending: 0,
      running: 0,
      completed: 0,
      failed: 0,
      projectLinked: 0,
    }
  );
}

export function listAutomationFailureSummaries(
  jobs: AutomationJobRecord[],
  rules: Array<Pick<AutomationRule, "id" | "sourceKind" | "sourceRecordId">>,
  projectSources: AutomationProjectSource[],
  limit = 6
) {
  const summaries = new Map<string, AutomationFailureSummary>();

  for (const job of jobs) {
    if (job.status !== "failed") continue;

    const current = summaries.get(job.ruleId);
    if (!current) {
      summaries.set(job.ruleId, {
        ruleId: job.ruleId,
        label: job.label,
        feature: job.feature,
        failureCount: 1,
        latestScheduledFor: job.scheduledFor,
        latestTriggeredAt: getAutomationJobTriggerAt(job),
        latestUpdatedAt: job.updatedAt,
        latestError: job.error || "自动化任务失败",
        latestRunId: job.runId,
        projectSource: resolveAutomationJobProjectSource(
          job,
          rules,
          projectSources
        ),
      });
      continue;
    }

    current.failureCount += 1;
    if (job.updatedAt.localeCompare(current.latestUpdatedAt) > 0) {
      current.latestScheduledFor = job.scheduledFor;
      current.latestTriggeredAt = getAutomationJobTriggerAt(job);
      current.latestUpdatedAt = job.updatedAt;
      current.latestError = job.error || "自动化任务失败";
      current.latestRunId = job.runId;
      current.projectSource = resolveAutomationJobProjectSource(
        job,
        rules,
        projectSources
      );
    }
  }

  return Array.from(summaries.values())
    .sort((left, right) =>
      right.latestUpdatedAt.localeCompare(left.latestUpdatedAt)
    )
    .slice(0, limit);
}

export function buildAutomationOperationsOverview(input: {
  rules: AutomationRule[];
  jobs: AutomationJobRecord[];
  events: AutomationEvaluationRecord[];
  projectSources: AutomationProjectSource[];
  now?: Date;
  stuckPendingMinutes?: number;
  stuckRunningMinutes?: number;
  limit?: number;
}) {
  const {
    rules,
    jobs,
    events,
    projectSources,
    now = new Date(),
    stuckPendingMinutes = 15,
    stuckRunningMinutes = 20,
    limit = 6,
  } = input;
  const nowMs = now.getTime();
  const healthSummaries = buildAutomationRuleHealthSummaries(
    rules,
    jobs,
    events,
    projectSources
  );
  const failureSummaries = listAutomationFailureSummaries(
    jobs,
    rules,
    projectSources,
    limit
  );
  const skipReasons = new Map<string, AutomationSkipReasonSummary>();
  for (const event of events) {
    if (event.outcome === "enqueued") continue;
    const baseKey = event.reasonCode || event.outcome;
    const conditionSuffix =
      event.reasonCode === "condition-not-met" && event.details.conditionType
        ? `:${event.details.conditionType}`
        : "";
    const key = `${baseKey}${conditionSuffix}`;
    const current = skipReasons.get(key);
    const label =
      event.reasonCode === "condition-not-met" && event.details.conditionType
        ? `${formatAutomationEvaluationOutcomeLabel(event.outcome)} · ${formatAutomationConditionTypeLabel(event.details.conditionType)}`
        : formatAutomationEvaluationOutcomeLabel(event.outcome);
    if (!current) {
      skipReasons.set(key, {
        key,
        label,
        count: 1,
      });
      continue;
    }
    current.count += 1;
  }

  const stuckJobs = jobs
    .filter(job => job.status === "pending" || job.status === "running")
    .map<AutomationStuckJobSummary | null>(job => {
      if (job.status !== "pending" && job.status !== "running") {
        return null;
      }
      const referenceAt =
        job.status === "running"
          ? job.startedAt ?? job.updatedAt
          : job.triggeredAt ?? job.createdAt ?? job.updatedAt;
      const ageMinutes = getAutomationStuckAgeMinutes(referenceAt, nowMs);
      const threshold =
        job.status === "running" ? stuckRunningMinutes : stuckPendingMinutes;
      if (ageMinutes < threshold) return null;
      return {
        jobId: job.id,
        ruleId: job.ruleId,
        label: job.label,
        status: job.status,
        ageMinutes,
        projectSource: resolveAutomationJobProjectSource(
          job,
          rules,
          projectSources
        ),
      };
    })
    .filter((job): job is AutomationStuckJobSummary => job != null)
    .sort((left, right) => right.ageMinutes - left.ageMinutes)
    .slice(0, limit);

  const recentActivityAt = getLatestTimestamp([
    ...jobs.flatMap(job => [
      job.updatedAt,
      job.triggeredAt ?? null,
      job.createdAt,
      job.completedAt,
      job.startedAt,
    ]),
    ...events.flatMap(event => [
      event.updatedAt,
      event.triggeredAt ?? null,
      event.createdAt,
      event.scheduledFor,
    ]),
    ...rules.flatMap(rule => [
      rule.updatedAt,
      rule.lastTriggeredAt,
      rule.lastCompletedAt,
    ]),
  ]);

  return {
    attentionRuleCount: healthSummaries.filter(
      summary =>
        summary.state === "attention-failed" ||
        summary.state === "attention-skipped"
    ).length,
    activeRuleCount: healthSummaries.filter(
      summary =>
        summary.state === "active-running" ||
        summary.state === "active-pending"
    ).length,
    healthyRuleCount: healthSummaries.filter(
      summary =>
        summary.state === "ok-enqueued" || summary.state === "ok-completed"
    ).length,
    pausedRuleCount: healthSummaries.filter(summary => summary.state === "paused")
      .length,
    idleRuleCount: healthSummaries.filter(summary => summary.state === "idle")
      .length,
    projectLinkedRuleCount: healthSummaries.filter(
      summary => summary.projectSource != null
    ).length,
    projectLinkedJobCount: jobs.filter(
      job => resolveAutomationJobProjectSource(job, rules, projectSources) != null
    ).length,
    projectLinkedEvaluationCount: events.filter(
      event =>
        resolveAutomationEvaluationProjectSource(event, projectSources) != null
    ).length,
    recentActivityAt,
    stuckPendingCount: stuckJobs.filter(job => job.status === "pending").length,
    stuckRunningCount: stuckJobs.filter(job => job.status === "running").length,
    stuckJobs,
    skipReasons: Array.from(skipReasons.values())
      .sort(
        (left, right) =>
          right.count - left.count || left.label.localeCompare(right.label)
      )
      .slice(0, limit),
    failureSummaries,
  } satisfies AutomationOperationsOverview;
}

export function matchesAutomationJobSearch(
  job: Pick<AutomationJobRecord, "label" | "error" | "resultSummary" | "feature">,
  query: string,
  projectSource?: Pick<AutomationProjectSource, "title"> | null
) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return true;

  return [
    job.label,
    job.error ?? "",
    job.resultSummary,
    formatAutomationFeatureLabel(job.feature),
    projectSource?.title ?? "",
  ]
    .join("\n")
    .toLocaleLowerCase()
    .includes(normalizedQuery);
}

export function buildAutomationHistoryState(input: {
  jobs: AutomationJobRecord[];
  rules: Array<Pick<AutomationRule, "id" | "sourceKind" | "sourceRecordId">>;
  projectSources: AutomationProjectSource[];
  statusScope: AutomationJobStatusScope;
  sourceScope: AutomationJobSourceScope;
  searchQuery: string;
  defaultLimit?: number;
  searchLimit?: number;
}): AutomationHistoryState {
  const {
    jobs,
    rules,
    projectSources,
    statusScope,
    sourceScope,
    searchQuery,
    defaultLimit = 12,
    searchLimit = 24,
  } = input;

  const jobRows = jobs.map<AutomationHistoryRow>(job => ({
    job,
    projectSource: resolveAutomationJobProjectSource(job, rules, projectSources),
  }));

  const sourceScopedJobRows = jobRows.filter(row => {
    if (sourceScope === "project") return row.projectSource != null;
    if (sourceScope === "other") return row.projectSource == null;
    return true;
  });

  const sourceScopedJobs = sourceScopedJobRows.map(row => row.job);
  const sourceScopedOverview = buildAutomationJobOverview(
    sourceScopedJobs,
    rules,
    projectSources
  );
  const failureSummaries = listAutomationFailureSummaries(
    sourceScopedJobs,
    rules,
    projectSources
  );
  const filteredJobRows = sourceScopedJobRows
    .filter(row => {
      if (statusScope === "all") return true;
      return row.job.status === statusScope;
    })
    .filter(row =>
      matchesAutomationJobSearch(row.job, searchQuery, row.projectSource)
    )
    .slice(0, searchQuery.trim() ? searchLimit : defaultLimit);

  return {
    jobRows,
    sourceScopedJobRows,
    sourceScopedOverview,
    failureSummaries,
    filteredJobRows,
  };
}

export function describeAutomationRuleForMemoryCard(
  rule: AutomationRule,
  card: Pick<AiMemoryCard, "title" | "summary" | "tags" | "pinned" | "sourceFeature">
) {
  const normalizedTags = new Set(card.tags.map(tag => normalizeTag(tag)).filter(Boolean));
  const normalizedRuleTag = normalizeTag(rule.conditionTag);
  const tagMatched = Boolean(normalizedRuleTag) && normalizedTags.has(normalizedRuleTag);
  const featureMatched = listCandidateAutomationFeaturesForMemoryCard(card).has(
    rule.feature
  );
  const tagConditionSatisfied =
    rule.conditionType === "memory-tag-present"
      ? tagMatched
      : rule.conditionType === "pinned-memory-tag-present"
        ? tagMatched && card.pinned
        : false;
  const reasons: string[] = [];

  if (rule.conditionType === "pinned-memory-tag-present" && tagMatched) {
    reasons.push(
      card.pinned
        ? `规则会命中当前置顶标签「${normalizedRuleTag}」`
        : `规则关联标签「${normalizedRuleTag}」，但这张记忆还未置顶`
    );
  } else if (rule.conditionType === "memory-tag-present" && tagMatched) {
    reasons.push(`规则会命中当前记忆标签「${normalizedRuleTag}」`);
  } else if (normalizedRuleTag && tagMatched) {
    reasons.push(`规则标签与记忆标签「${normalizedRuleTag}」重合`);
  }

  if (featureMatched) {
    reasons.push(
      `规则执行 ${formatAutomationFeatureLabel(rule.feature)}，与这张记忆的来源链路相近`
    );
  }

  if (reasons.length === 0 && normalizedRuleTag) {
    reasons.push(`规则关注标签「${normalizedRuleTag}」`);
  }

  return {
    isRelated: tagMatched || featureMatched,
    featureMatched,
    tagMatched,
    tagConditionSatisfied,
    reason: reasons.join("；") || "与当前记忆上下文相关",
    conditionSummary: formatAutomationRuleCondition(rule),
    scheduleSummary: formatAutomationRuleSchedule(rule),
    objectiveSummary: formatAutomationRuleObjective(rule),
    relevanceScore:
      (tagConditionSatisfied ? 3 : tagMatched ? 2 : 0) +
      (featureMatched ? 1 : 0) +
      (rule.enabled ? 1 : 0),
  };
}
