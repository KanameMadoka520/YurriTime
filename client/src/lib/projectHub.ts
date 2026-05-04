import { buildAiAssistantHref } from "./aiAssistantRoute";
import type {
  AutomationEvaluationRecord,
  AutomationJobRecord,
  AutomationRule,
  AutomationRules,
} from "@shared/automation";
import {
  applyAutomationRouteOverrides,
  createStarterAutomationRule,
} from "./aiAutomationRecipes";
import {
  buildAutomationRuleHealthSummaries,
  formatAutomationEvaluationConditionConfig,
  formatAutomationFeatureLabel,
  formatAutomationRuleCondition,
  formatAutomationRuleHealthStateLabel,
  formatAutomationRuleObjective,
  formatAutomationRuleSchedule,
  type AutomationRuleHealthSummary,
  type AutomationRuleHealthState,
} from "./aiAutomationDisplay";
import { isAiPlanRecordType } from "./aiInsightReview";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";
import { buildNotificationsHref } from "./notificationsRoute";

export type ProjectHubSourceRecord = {
  id: number;
  date: string;
  title: string;
  recordType: string;
  value: number | null;
  unit: string;
  tags: string[];
  notes: string;
  createdAt?: string | Date | null;
};

export type ProjectHubDailyGoal = {
  date: string;
  targetProblems: number;
  completedProblems: number;
};

export type ProjectHubFileRecord = {
  id: number;
  filename: string;
  category?: string | null;
  mimeType?: string | null;
  notes?: string | null;
  createdAt?: string | Date | null;
};

export type ProjectStatus = "todo" | "doing" | "blocked" | "done";

export type ProjectHubRecord = {
  id: number;
  date: string;
  title: string;
  status: ProjectStatus;
  statusLabel: string;
  tags: string[];
  displayTags: string[];
  templateName: string | null;
  impact: string;
  nextStep: string;
  plainNotes: string;
  time: number;
};

export type ProjectBoardColumn = {
  status: ProjectStatus;
  label: string;
  count: number;
  records: ProjectHubRecord[];
};

export type ProjectHubSummary = {
  total: number;
  active: number;
  blocked: number;
  completedLast7Days: number;
  plansLast7Days: number;
  todayTarget: number;
  todayCompleted: number;
};

export type ProjectTagSummary = {
  tag: string;
  count: number;
};

export type ProjectNextAction = {
  id: number;
  title: string;
  date: string;
  status: ProjectStatus;
  statusLabel: string;
  nextStep: string;
  impact: string;
  plainNotes: string;
  tags: string[];
};

export type ProjectPlanArchiveItem = {
  id: number;
  date: string;
  title: string;
  recordType: string;
  summary: string;
  goal: string;
  time: number;
};

export type DailyGoalSeriesRow = {
  date: string;
  label: string;
  target: number;
  completed: number;
  completionRate: number;
  isToday: boolean;
};

export type DailyGoalOverview = {
  todayTarget: number;
  todayCompleted: number;
  weekTarget: number;
  weekCompleted: number;
  completionRate: number;
  completedGoalDays: number;
};

export type ProjectActionLinks = {
  planningHref: string;
  workflowHref: string;
  planningRuleHref: string;
  workflowRuleHref: string;
};

export type ProjectAutomationNotificationAction = {
  label: string;
  href: string;
};

export type ProjectAutomationRuleKind = "planning" | "workflow";

export type ProjectBulkRuleMode = ProjectAutomationRuleKind | "both";

export type ProjectGeneratedAutomationRulePreview = {
  id: string;
  sourceRecordId: number;
  sourceTitle: string;
  kind: ProjectAutomationRuleKind;
  label: string;
  detail: string;
  isExisting: boolean;
};

export type ProjectAutomationHealthState =
  | "attention"
  | "active"
  | "idle"
  | "paused"
  | "healthy"
  | "missing";

export type ProjectAutomationSummaryNoteSource =
  | "missing"
  | "failed-job"
  | "skipped-evaluation"
  | "running-job"
  | "pending-job"
  | "enqueued-evaluation"
  | "completed-job"
  | "paused-rule"
  | "idle-rule";

export type ProjectAutomationConditionSummarySource =
  | "latest-evaluation"
  | "rule-config"
  | "none";

export type ProjectAutomationRuleHealthItem = {
  ruleId: string;
  label: string;
  detailHref: string;
  sourceRuleKind: ProjectAutomationRuleKind;
  feature: AutomationRule["feature"];
  featureLabel: string;
  enabled: boolean;
  state: AutomationRuleHealthState;
  stateLabel: string;
  scheduleSummary: string;
  objectiveSummary: string;
  configuredConditionSummary: string;
  conditionSummary: string;
  conditionSummarySource: ProjectAutomationConditionSummarySource;
  note: string;
  noteSource: ProjectAutomationSummaryNoteSource;
  latestUpdatedAt: string | null;
  latestCompletedAt: string | null;
  latestError: string;
  failedJobCount: number;
  recentEnqueuedCount: number;
  recentSkippedCount: number;
  recentFailedCount: number;
};

export type ProjectAutomationHealthSummary = {
  projectId: number;
  title: string;
  ruleCount: number;
  enabledRuleCount: number;
  planningRuleId: string | null;
  workflowRuleId: string | null;
  recentEnqueuedCount: number;
  recentSkippedCount: number;
  recentFailedCount: number;
  failedJobCount: number;
  latestRuleState: AutomationRuleHealthState | null;
  latestRuleStateLabel: string | null;
  latestUpdatedAt: string | null;
  status: ProjectAutomationHealthState;
  statusLabel: string;
  failedRuleCount: number;
  skippedRuleCount: number;
  activeRuleCount: number;
  healthyRuleCount: number;
  pausedRuleCount: number;
  idleRuleCount: number;
  primaryRuleId: string | null;
  primaryRuleDetailHref: string | null;
  primaryRuleLabel: string | null;
  primaryRuleKind: ProjectAutomationRuleKind | null;
  primaryRuleFeature: AutomationRule["feature"] | null;
  primaryRuleFeatureLabel: string | null;
  primaryRuleState: AutomationRuleHealthState | null;
  primaryRuleStateLabel: string | null;
  primaryRuleUpdatedAt: string | null;
  featureLabels: string[];
  featureSummary: string;
  configuredConditionSummary: string;
  conditionSummary: string;
  conditionSummarySource: ProjectAutomationConditionSummarySource;
  note: string;
  noteSource: ProjectAutomationSummaryNoteSource;
  ruleSummaries: ProjectAutomationRuleHealthItem[];
};

export type ProjectFileActionLinks = {
  analysisHref: string;
  recordPreviewHref: string;
  workflowHref: string;
};

export type ProjectRecentFileItem = {
  id: number;
  filename: string;
  category: string;
  mimeType: string;
  notes: string;
  createdLabel: string;
  time: number;
};

export type ProjectAgingInsight = {
  id: number;
  title: string;
  status: ProjectStatus;
  statusLabel: string;
  ageDays: number;
  severity: "warning" | "action";
  reason: string;
  nextStep: string;
  recoveryHref: string;
};

export type ProjectRecoveryPulse = {
  status: "clear" | "review" | "action";
  headline: string;
  agingCount: number;
  blockedWithoutNextStepCount: number;
  missingNextStepCount: number;
  recommendedProjectIds: number[];
  recommendedActionLabel: string;
};

const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  todo: "待办",
  doing: "进行中",
  blocked: "阻塞",
  done: "已完成",
};

const PROJECT_STATUS_ALIASES: Record<string, ProjectStatus> = {
  todo: "todo",
  backlog: "todo",
  planned: "todo",
  pending: "todo",
  "to-do": "todo",
  "to do": "todo",
  待办: "todo",
  待开始: "todo",
  计划中: "todo",
  doing: "doing",
  active: "doing",
  progress: "doing",
  "in-progress": "doing",
  "in progress": "doing",
  进行中: "doing",
  推进中: "doing",
  blocked: "blocked",
  pause: "blocked",
  paused: "blocked",
  "on-hold": "blocked",
  "on hold": "blocked",
  阻塞: "blocked",
  已阻塞: "blocked",
  暂停: "blocked",
  done: "done",
  completed: "done",
  complete: "done",
  finished: "done",
  closed: "done",
  已完成: "done",
  完成: "done",
  关闭: "done",
};

const PROJECT_BOARD_ORDER: ProjectStatus[] = [
  "todo",
  "doing",
  "blocked",
  "done",
];

const STATUS_TAG_BLACKLIST = new Set(Object.keys(PROJECT_STATUS_ALIASES));
const PROJECT_TAG_BLACKLIST = new Set(["project", "项目"]);
const PLAN_TAG_BLACKLIST = new Set([
  "ai",
  "plan",
  "planning",
  "workflow",
  "day",
  "week",
  "month",
]);

function toTime(value: string | Date | null | undefined, fallback?: string) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string" && value.length > 0) {
    const parsed = new Date(value).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (fallback) {
    const parsed = new Date(`${fallback}T12:00:00.000Z`).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function normalizeProjectStatus(value: unknown): ProjectStatus {
  if (typeof value === "string") {
    const normalized = value.trim().toLocaleLowerCase();
    if (normalized && normalized in PROJECT_STATUS_ALIASES) {
      return PROJECT_STATUS_ALIASES[normalized]!;
    }
  }
  return "todo";
}

function findProjectStatus(value: unknown): ProjectStatus | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLocaleLowerCase();
  if (!normalized || !(normalized in PROJECT_STATUS_ALIASES)) {
    return null;
  }
  return PROJECT_STATUS_ALIASES[normalized]!;
}

function readTextValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function parseDateKey(value: string) {
  const parsed = new Date(`${value}T12:00:00.000Z`).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function isRecentDate(value: string, today: string, days: number) {
  const distance = parseDateKey(today) - parseDateKey(value);
  return distance >= 0 && distance < days * 24 * 60 * 60 * 1000;
}

function formatDateLabel(value: string) {
  const [, month = "", day = ""] = value.split("-");
  return `${month}/${day}`;
}

function createRecentDateKeys(today: string, days: number) {
  const rows: string[] = [];
  const base = parseDateKey(today);

  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(base - index * 24 * 60 * 60 * 1000);
    rows.push(date.toISOString().slice(0, 10));
  }

  return rows;
}

function clampText(value: string, maxLength: number) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function getLatestIsoTimestamp(values: Array<string | null | undefined>) {
  return values.reduce<string | null>((latest, value) => {
    if (!value) return latest;
    if (!latest) return value;
    return value.localeCompare(latest) > 0 ? value : latest;
  }, null);
}

const PROJECT_AUTOMATION_RULE_STATE_RANK: Record<
  AutomationRuleHealthState,
  number
> = {
  "attention-failed": 0,
  "attention-skipped": 1,
  "active-running": 2,
  "active-pending": 3,
  "ok-enqueued": 4,
  "ok-completed": 5,
  paused: 6,
  idle: 7,
};

function getProjectAutomationRuleLatestUpdatedAt(
  summary: Pick<
    AutomationRuleHealthSummary,
    "latestJob" | "latestEvaluation" | "latestCompletedAt" | "rule"
  >
) {
  return getLatestIsoTimestamp([
    summary.latestJob?.updatedAt,
    summary.latestEvaluation?.updatedAt,
    summary.latestCompletedAt,
    summary.rule.updatedAt,
  ]);
}

function compareProjectAutomationRuleHealthSummaries(
  left: Pick<
    AutomationRuleHealthSummary,
    "state" | "latestJob" | "latestEvaluation" | "latestCompletedAt" | "rule"
  >,
  right: Pick<
    AutomationRuleHealthSummary,
    "state" | "latestJob" | "latestEvaluation" | "latestCompletedAt" | "rule"
  >
) {
  if (
    PROJECT_AUTOMATION_RULE_STATE_RANK[left.state] !==
    PROJECT_AUTOMATION_RULE_STATE_RANK[right.state]
  ) {
    return (
      PROJECT_AUTOMATION_RULE_STATE_RANK[left.state] -
      PROJECT_AUTOMATION_RULE_STATE_RANK[right.state]
    );
  }

  return (
    (getProjectAutomationRuleLatestUpdatedAt(right) ?? "").localeCompare(
      getProjectAutomationRuleLatestUpdatedAt(left) ?? ""
    ) || left.rule.label.localeCompare(right.rule.label)
  );
}

function formatConfiguredProjectAutomationCondition(
  rule: Pick<
    AutomationRule,
    "conditionType" | "conditionThreshold" | "conditionWindow" | "conditionTag"
  >
) {
  if (rule.conditionType === "none") return "";
  return formatAutomationRuleCondition(rule);
}

function buildProjectAutomationConditionSummary(
  summary: Pick<AutomationRuleHealthSummary, "latestEvaluation" | "rule">
) {
  const latestConditionSummary = summary.latestEvaluation
    ? formatAutomationEvaluationConditionConfig(summary.latestEvaluation)
    : "";
  if (latestConditionSummary) {
    return {
      conditionSummary: latestConditionSummary,
      conditionSummarySource: "latest-evaluation",
    } satisfies {
      conditionSummary: string;
      conditionSummarySource: ProjectAutomationConditionSummarySource;
    };
  }

  const configuredConditionSummary = formatConfiguredProjectAutomationCondition(
    summary.rule
  );
  if (configuredConditionSummary) {
    return {
      conditionSummary: configuredConditionSummary,
      conditionSummarySource: "rule-config",
    } satisfies {
      conditionSummary: string;
      conditionSummarySource: ProjectAutomationConditionSummarySource;
    };
  }

  return {
    conditionSummary: "",
    conditionSummarySource: "none",
  } satisfies {
    conditionSummary: string;
    conditionSummarySource: ProjectAutomationConditionSummarySource;
  };
}

function buildProjectAutomationNote(
  summary: Pick<
    AutomationRuleHealthSummary,
    "state" | "latestFailedJob" | "latestEvaluation"
  > | null
) {
  if (!summary) {
    return {
      note: "当前项目还没有关联自动化规则。",
      noteSource: "missing",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  const latestError = summary.latestFailedJob?.error?.trim();
  if (latestError) {
    return {
      note: latestError,
      noteSource: "failed-job",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "attention-failed") {
    return {
      note: "最近一次自动化执行失败。",
      noteSource: "failed-job",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "attention-skipped") {
    return {
      note:
        summary.latestEvaluation?.summary?.trim() || "最近一次触发评估未入队。",
      noteSource: "skipped-evaluation",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "active-running") {
    return {
      note: "最近已入队，当前正在执行。",
      noteSource: "running-job",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "active-pending") {
    return {
      note: "最近已入队，等待自动化队列执行。",
      noteSource: "pending-job",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "ok-enqueued") {
    return {
      note: "最近一次触发已入队，尚未出现新的失败或跳过。",
      noteSource: "enqueued-evaluation",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "ok-completed") {
    return {
      note: "最近一次项目自动化已顺利完成。",
      noteSource: "completed-job",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  if (summary.state === "paused") {
    return {
      note: "项目规则仍保留，但当前都处于停用状态。",
      noteSource: "paused-rule",
    } satisfies {
      note: string;
      noteSource: ProjectAutomationSummaryNoteSource;
    };
  }

  return {
    note: "已关联项目规则，但还没有稳定的触发历史。",
    noteSource: "idle-rule",
  } satisfies {
    note: string;
    noteSource: ProjectAutomationSummaryNoteSource;
  };
}

function formatRecentFileTime(value: string | Date | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 16).replace("T", " ");
}

function buildProjectObjectiveText(
  record: Pick<ProjectHubRecord, "title" | "nextStep" | "impact" | "plainNotes">
) {
  const parts = [
    record.title.trim(),
    record.nextStep.trim() ? `下一步：${record.nextStep.trim()}` : "",
    record.impact.trim() ? `影响：${record.impact.trim()}` : "",
  ].filter(Boolean);

  if (parts.length > 0) {
    return parts.join("；");
  }

  const fallback = record.plainNotes.trim();
  return fallback || record.title.trim();
}

function buildProjectPlanningGoalText(
  record: Pick<
    ProjectHubRecord,
    "title" | "statusLabel" | "nextStep" | "impact" | "plainNotes"
  >
) {
  const parts = [
    `围绕项目「${record.title.trim() || "项目节点"}」生成下一阶段计划`,
    record.statusLabel.trim() ? `当前状态：${record.statusLabel.trim()}` : "",
    record.nextStep.trim() ? `下一步：${record.nextStep.trim()}` : "",
    record.impact.trim() ? `影响：${record.impact.trim()}` : "",
    record.plainNotes.trim() ? `补充背景：${record.plainNotes.trim()}` : "",
  ].filter(Boolean);

  return clampText(parts.join("；"), 500);
}

function buildProjectWorkflowObjectiveText(
  record: Pick<
    ProjectHubRecord,
    "title" | "statusLabel" | "nextStep" | "impact" | "plainNotes"
  >
) {
  const parts = [
    `围绕项目「${record.title.trim() || "项目节点"}」推进下一步动作`,
    record.statusLabel.trim() ? `当前状态：${record.statusLabel.trim()}` : "",
    record.nextStep.trim() ? `下一步：${record.nextStep.trim()}` : "",
    record.impact.trim() ? `影响：${record.impact.trim()}` : "",
    record.plainNotes.trim() ? `补充背景：${record.plainNotes.trim()}` : "",
  ].filter(Boolean);

  return clampText(parts.join("；"), 500);
}

function buildProjectRuleLabel(
  record: Pick<ProjectHubRecord, "title">,
  kind: ProjectAutomationRuleKind
) {
  const title = clampText(record.title.trim() || "项目节点", 48);
  return `${title} · ${kind === "planning" ? "规划规则" : "工作流规则"}`;
}

function buildProjectAutomationRuleId(
  sourceRecordId: number,
  kind: ProjectAutomationRuleKind
) {
  return `project-${kind}-${sourceRecordId}`;
}

function readProjectAutomationSource(
  rule: Pick<
    AutomationRule,
    "id" | "feature" | "sourceKind" | "sourceRecordId" | "sourceRuleKind"
  >
) {
  if (rule.sourceKind === "project" && rule.sourceRecordId != null) {
    return {
      sourceRecordId: rule.sourceRecordId,
      kind:
        rule.sourceRuleKind ??
        (rule.feature === "planning" ? "planning" : "workflow"),
    } satisfies {
      sourceRecordId: number;
      kind: ProjectAutomationRuleKind;
    };
  }

  const parts = rule.id.split("-");
  const sourceRecordId = Number(parts.at(-1) ?? "0");
  return {
    sourceRecordId,
    kind: rule.feature === "planning" ? "planning" : "workflow",
  } satisfies {
    sourceRecordId: number;
    kind: ProjectAutomationRuleKind;
  };
}

export function buildProjectHubRecords(records: ProjectHubSourceRecord[]) {
  return records
    .filter(record => record.recordType === "project")
    .map<ProjectHubRecord>(record => {
      const parsed = parseStructuredCustomRecordNotes(record.notes);
      const fieldValues = parsed.meta?.fieldValues ?? {};
      const tagStatus =
        record.tags.map(tag => findProjectStatus(tag)).find(Boolean) ?? "todo";
      const status = normalizeProjectStatus(
        readTextValue(fieldValues.status) || tagStatus
      );
      const impact = readTextValue(fieldValues.impact);
      const nextStep =
        readTextValue(fieldValues.next_step) ||
        readTextValue(fieldValues.nextStep) ||
        readTextValue(fieldValues.next);
      const displayTags = record.tags.filter(tag => {
        const normalized = tag.trim().toLocaleLowerCase();
        return (
          normalized.length > 0 &&
          !STATUS_TAG_BLACKLIST.has(normalized) &&
          !PROJECT_TAG_BLACKLIST.has(normalized)
        );
      });

      return {
        id: record.id,
        date: record.date,
        title: record.title,
        status,
        statusLabel: PROJECT_STATUS_LABELS[status],
        tags: record.tags,
        displayTags,
        templateName: parsed.meta?.templateName ?? null,
        impact,
        nextStep,
        plainNotes: parsed.plainNotes.trim(),
        time: toTime(record.createdAt ?? null, record.date),
      };
    })
    .sort(
      (left, right) =>
        right.time - left.time || right.date.localeCompare(left.date)
    );
}

export function buildProjectBoard(records: ProjectHubRecord[]) {
  return PROJECT_BOARD_ORDER.map<ProjectBoardColumn>(status => ({
    status,
    label: PROJECT_STATUS_LABELS[status],
    count: records.filter(record => record.status === status).length,
    records: records.filter(record => record.status === status),
  }));
}

export function buildProjectTagSummary(
  records: Pick<ProjectHubRecord, "displayTags">[],
  limit = 8
) {
  const counts = new Map<string, number>();

  for (const record of records) {
    for (const tag of record.displayTags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => {
      if (right.count !== left.count) return right.count - left.count;
      return left.tag.localeCompare(right.tag);
    })
    .slice(0, limit);
}

export function listProjectNextActions(
  records: ProjectHubRecord[],
  limit = 6
): ProjectNextAction[] {
  const statusPriority: Record<ProjectStatus, number> = {
    doing: 0,
    blocked: 1,
    todo: 2,
    done: 3,
  };

  return records
    .filter(record => record.status !== "done" && record.nextStep.length > 0)
    .sort((left, right) => {
      if (statusPriority[left.status] !== statusPriority[right.status]) {
        return statusPriority[left.status] - statusPriority[right.status];
      }
      return right.time - left.time;
    })
    .slice(0, limit)
    .map(record => ({
      id: record.id,
      title: record.title,
      date: record.date,
      status: record.status,
      statusLabel: record.statusLabel,
      nextStep: record.nextStep,
      impact: record.impact,
      plainNotes: record.plainNotes,
      tags: record.displayTags,
    }));
}

export function buildProjectAgingInsights(input: {
  records: ProjectHubRecord[];
  today: string;
  staleDays?: number;
  blockedDays?: number;
  limit?: number;
}): ProjectAgingInsight[] {
  const todayTime = parseDateKey(input.today);
  const staleDays = input.staleDays ?? 7;
  const blockedDays = input.blockedDays ?? 3;
  const limit = input.limit ?? 6;

  return input.records
    .filter(record => record.status !== "done")
    .map(record => {
      const recordTime = record.time || parseDateKey(record.date);
      const ageDays =
        todayTime > 0 && recordTime > 0
          ? Math.max(
              0,
              Math.floor((todayTime - recordTime) / (24 * 60 * 60 * 1000))
            )
          : 0;
      const isBlockedAging =
        record.status === "blocked" && ageDays >= blockedDays;
      const isStaleAging = record.status !== "blocked" && ageDays >= staleDays;

      if (!isBlockedAging && !isStaleAging) return null;

      const severity: ProjectAgingInsight["severity"] =
        record.status === "blocked" || ageDays >= staleDays * 2
          ? "action"
          : "warning";
      const reason =
        record.status === "blocked"
          ? `已阻塞 ${ageDays} 天，建议先拆掉卡点或改写下一步。`
          : `已 ${ageDays} 天没有新的项目节点更新，建议确认是否仍要推进。`;
      const objective = [
        `恢复项目「${record.title.trim() || "项目节点"}」`,
        record.statusLabel ? `当前状态：${record.statusLabel}` : "",
        record.nextStep ? `下一步：${record.nextStep}` : "",
        record.impact ? `影响：${record.impact}` : "",
        reason,
      ]
        .filter(Boolean)
        .join("；");

      return {
        id: record.id,
        title: record.title,
        status: record.status,
        statusLabel: record.statusLabel,
        ageDays,
        severity,
        reason,
        nextStep: record.nextStep,
        recoveryHref: buildAiAssistantHref({
          action: "workflow",
          autoRun: true,
          workflowPeriod: "week",
          workflowHorizon: "day",
          workflowObjective: clampText(objective, 500),
        }),
      } satisfies ProjectAgingInsight;
    })
    .filter((item): item is ProjectAgingInsight => Boolean(item))
    .sort((left, right) => {
      if (left.severity !== right.severity) {
        return left.severity === "action" ? -1 : 1;
      }
      if (right.ageDays !== left.ageDays) return right.ageDays - left.ageDays;
      return left.title.localeCompare(right.title);
    })
    .slice(0, limit);
}

export function buildProjectRecoveryPulse(input: {
  records: ProjectHubRecord[];
  today: string;
}): ProjectRecoveryPulse {
  const agingInsights = buildProjectAgingInsights({
    records: input.records,
    today: input.today,
    limit: input.records.length,
  });
  const blockedWithoutNextStep = input.records.filter(
    record => record.status === "blocked" && !record.nextStep.trim()
  );
  const missingNextStep = input.records.filter(
    record => record.status !== "done" && !record.nextStep.trim()
  );
  const actionAging = agingInsights.filter(
    insight => insight.severity === "action"
  );
  const recommendedProjectIds = Array.from(
    new Set([
      ...blockedWithoutNextStep.map(record => record.id),
      ...actionAging.map(insight => insight.id),
      ...agingInsights.map(insight => insight.id),
      ...missingNextStep.map(record => record.id),
    ])
  ).slice(0, 6);

  if (blockedWithoutNextStep.length > 0) {
    return {
      status: "action",
      headline: `有 ${blockedWithoutNextStep.length} 个阻塞项目缺少下一步，建议先补恢复动作。`,
      agingCount: agingInsights.length,
      blockedWithoutNextStepCount: blockedWithoutNextStep.length,
      missingNextStepCount: missingNextStep.length,
      recommendedProjectIds,
      recommendedActionLabel: "先补阻塞项目下一步",
    };
  }

  if (actionAging.length > 0) {
    return {
      status: "action",
      headline: `有 ${actionAging.length} 个项目停滞较久，建议让 AI 生成恢复动作。`,
      agingCount: agingInsights.length,
      blockedWithoutNextStepCount: 0,
      missingNextStepCount: missingNextStep.length,
      recommendedProjectIds,
      recommendedActionLabel: "恢复长期停滞项目",
    };
  }

  if (agingInsights.length > 0 || missingNextStep.length > 0) {
    return {
      status: "review",
      headline:
        agingInsights.length > 0
          ? `有 ${agingInsights.length} 个项目需要复核推进节奏。`
          : `有 ${missingNextStep.length} 个项目缺少下一步。`,
      agingCount: agingInsights.length,
      blockedWithoutNextStepCount: 0,
      missingNextStepCount: missingNextStep.length,
      recommendedProjectIds,
      recommendedActionLabel: "复核项目推进节奏",
    };
  }

  return {
    status: "clear",
    headline: "当前项目节点没有明显停滞或下一步缺口。",
    agingCount: 0,
    blockedWithoutNextStepCount: 0,
    missingNextStepCount: 0,
    recommendedProjectIds: [],
    recommendedActionLabel: "保持当前节奏",
  };
}

export function buildProjectRecoveryBatchHref(input: {
  pulse: ProjectRecoveryPulse;
  records: ProjectHubRecord[];
}) {
  const recommendedIds = new Set(input.pulse.recommendedProjectIds);
  const projects = input.records.filter(record =>
    recommendedIds.has(record.id)
  );
  if (projects.length === 0) return null;

  const projectLines = projects
    .slice(0, 6)
    .map(record => {
      const parts = [
        `「${record.title.trim() || "项目节点"}」`,
        `状态：${record.statusLabel}`,
        record.nextStep ? `下一步：${record.nextStep}` : "下一步：待补充",
        record.impact ? `影响：${record.impact}` : "",
      ].filter(Boolean);
      return parts.join("；");
    })
    .join("\n");

  return buildAiAssistantHref({
    action: "workflow",
    autoRun: true,
    workflowPeriod: "week",
    workflowHorizon: "week",
    workflowObjective: clampText(
      [
        `${input.pulse.recommendedActionLabel}：${input.pulse.headline}`,
        "请按优先级输出每个项目的恢复动作、依赖、风险和今天可执行的一步。",
        projectLines,
      ]
        .filter(Boolean)
        .join("\n"),
      900
    ),
  });
}

export function buildProjectPlanArchive(
  records: ProjectHubSourceRecord[],
  limit = 6
): ProjectPlanArchiveItem[] {
  return records
    .filter(record => isAiPlanRecordType(record.recordType))
    .map(record => {
      const parsed = parseStructuredCustomRecordNotes(record.notes);
      const fieldValues = parsed.meta?.fieldValues ?? {};
      return {
        id: record.id,
        date: record.date,
        title: record.title,
        recordType: record.recordType,
        summary: parsed.plainNotes.split("\n").slice(0, 2).join(" ").trim(),
        goal:
          readTextValue(fieldValues.goal) ||
          record.tags.find(tag => {
            const normalized = tag.trim().toLocaleLowerCase();
            return (
              normalized.length > 0 &&
              !PROJECT_TAG_BLACKLIST.has(normalized) &&
              !PLAN_TAG_BLACKLIST.has(normalized)
            );
          }) ||
          "",
        time: toTime(record.createdAt ?? null, record.date),
      };
    })
    .sort((left, right) => right.time - left.time)
    .slice(0, limit);
}

export function buildProjectActionLinks(
  record: Pick<
    ProjectHubRecord,
    "id" | "title" | "nextStep" | "impact" | "plainNotes"
  >,
  automationSummary?: Pick<
    ProjectAutomationHealthSummary,
    "ruleSummaries" | "planningRuleId" | "workflowRuleId"
  > | null
): ProjectActionLinks {
  const objective = buildProjectObjectiveText(record);
  const title = record.title.trim() || "项目节点";
  const planningGoal = record.nextStep.trim()
    ? `${title}：${record.nextStep.trim()}`
    : objective;
  const planningRuleDetailHref =
    automationSummary?.ruleSummaries.find(
      summary => summary.sourceRuleKind === "planning"
    )?.detailHref ?? null;
  const workflowRuleDetailHref =
    automationSummary?.ruleSummaries.find(
      summary => summary.sourceRuleKind === "workflow"
    )?.detailHref ?? null;

  return {
    planningHref: buildAiAssistantHref({
      action: "planning",
      autoRun: true,
      planHorizon: "week",
      planGoal: planningGoal,
    }),
    workflowHref: buildAiAssistantHref({
      action: "workflow",
      autoRun: true,
      workflowPeriod: "week",
      workflowHorizon: "week",
      workflowObjective: objective,
    }),
    planningRuleHref:
      planningRuleDetailHref ??
      buildAiAssistantHref({
        sectionId: "ai-automation-panel",
        automationStarter: "planning",
        automationLabel: `${title} · 规划规则`,
        automationSourceKind: "project",
        automationSourceRecordId: record.id,
        automationSourceRuleKind: "planning",
        planGoal: planningGoal,
      }),
    workflowRuleHref:
      workflowRuleDetailHref ??
      buildAiAssistantHref({
        sectionId: "ai-automation-panel",
        automationStarter: "workflow",
        automationLabel: `${title} · 工作流规则`,
        automationSourceKind: "project",
        automationSourceRecordId: record.id,
        automationSourceRuleKind: "workflow",
        workflowObjective: objective,
      }),
  };
}

export function buildProjectAutomationNotificationAction(
  summary: Pick<ProjectAutomationHealthSummary, "noteSource" | "projectId">
): ProjectAutomationNotificationAction | null {
  if (summary.noteSource === "failed-job") {
    return {
      label: "查看失败通知",
      href: buildNotificationsHref({
        scope: "failed",
        projectId: summary.projectId,
      }),
    };
  }
  if (summary.noteSource === "skipped-evaluation") {
    return {
      label: "查看跳过通知",
      href: buildNotificationsHref({
        scope: "skipped",
        projectId: summary.projectId,
      }),
    };
  }
  if (summary.noteSource === "completed-job") {
    return {
      label: "查看完成通知",
      href: buildNotificationsHref({
        scope: "completed",
        projectId: summary.projectId,
      }),
    };
  }
  return null;
}

function buildProjectAutomationRuleDetailHref(
  summary: Pick<
    AutomationRuleHealthSummary,
    "rule" | "state" | "latestJob" | "latestFailedJob" | "latestEvaluation"
  >
) {
  const projectFilter =
    summary.rule.sourceKind === "project" && summary.rule.sourceRecordId != null
      ? {
          automationSourceKind: "project" as const,
          automationSourceRecordId: summary.rule.sourceRecordId,
          automationSourceRuleKind: summary.rule.sourceRuleKind ?? null,
        }
      : {
          automationSourceKind: null,
          automationSourceRecordId: null,
          automationSourceRuleKind: null,
        };
  switch (summary.state) {
    case "attention-failed":
      return buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        ...projectFilter,
        automationRuleView: "failures",
        automationRuleId: summary.rule.id,
        automationJobId: summary.latestFailedJob?.id ?? null,
        automationJobStatus: "failed",
        runId: summary.latestFailedJob?.runId ?? null,
      });
    case "attention-skipped":
      return buildAiAssistantHref({
        sectionId: "ai-automation-evaluations",
        ...projectFilter,
        automationRuleView: "list",
        automationRuleId: summary.rule.id,
        automationEvaluationId: summary.latestEvaluation?.id ?? null,
        automationEvaluationScope: "skipped",
      });
    case "active-running":
      return buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        ...projectFilter,
        automationRuleId: summary.rule.id,
        automationJobId: summary.latestJob?.id ?? null,
        automationJobStatus: "running",
        runId: summary.latestJob?.runId ?? null,
      });
    case "active-pending":
      return buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        ...projectFilter,
        automationRuleId: summary.rule.id,
        automationJobId: summary.latestJob?.id ?? null,
        automationJobStatus: "pending",
        runId: summary.latestJob?.runId ?? null,
      });
    case "ok-enqueued":
      return buildAiAssistantHref({
        sectionId: "ai-automation-evaluations",
        ...projectFilter,
        automationRuleView: "list",
        automationRuleId: summary.rule.id,
        automationEvaluationId: summary.latestEvaluation?.id ?? null,
        automationEvaluationScope: "enqueued",
      });
    case "ok-completed":
    case "paused":
    case "idle":
    default:
      return buildAiAssistantHref({
        sectionId: "ai-automation-operations",
        ...projectFilter,
        automationRuleView: "health",
        automationRuleId: summary.rule.id,
      });
  }
}

export function buildProjectAutomationRule(
  record: Pick<
    ProjectHubRecord,
    "id" | "title" | "statusLabel" | "nextStep" | "impact" | "plainNotes"
  >,
  kind: ProjectAutomationRuleKind
): AutomationRule {
  const starter = createStarterAutomationRule(kind);
  const nextRule = applyAutomationRouteOverrides(starter, {
    label: buildProjectRuleLabel(record, kind),
    planGoal:
      kind === "planning" ? buildProjectPlanningGoalText(record) : undefined,
    workflowObjective:
      kind === "workflow"
        ? buildProjectWorkflowObjectiveText(record)
        : undefined,
  });

  return {
    ...nextRule,
    id: buildProjectAutomationRuleId(record.id, kind),
    enabled: false,
    sourceKind: "project",
    sourceRecordId: record.id,
    sourceRuleKind: kind,
  };
}

export function buildProjectAutomationRules(
  records: Array<
    Pick<
      ProjectHubRecord,
      "id" | "title" | "statusLabel" | "nextStep" | "impact" | "plainNotes"
    >
  >,
  mode: ProjectBulkRuleMode
) {
  const kinds: ProjectAutomationRuleKind[] =
    mode === "both" ? ["planning", "workflow"] : [mode];

  return records.flatMap(record =>
    kinds.map(kind => buildProjectAutomationRule(record, kind))
  );
}

export function buildProjectAutomationRulePreview(
  rules: AutomationRule[],
  records: Array<Pick<ProjectHubRecord, "id" | "title">>,
  existingRuleIds: Set<string> = new Set()
) {
  const titleMap = new Map(records.map(record => [record.id, record.title]));

  return rules.map<ProjectGeneratedAutomationRulePreview>(rule => {
    const source = readProjectAutomationSource(rule);
    return {
      id: rule.id,
      sourceRecordId: source.sourceRecordId,
      sourceTitle: titleMap.get(source.sourceRecordId) ?? "项目节点",
      kind: source.kind,
      label: rule.label,
      detail:
        source.kind === "planning" ? rule.planGoal : rule.workflowObjective,
      isExisting: existingRuleIds.has(rule.id),
    };
  });
}

export function buildProjectAutomationHealthSummaries(input: {
  records: Array<Pick<ProjectHubRecord, "id" | "title">>;
  rules: AutomationRules;
  jobs: AutomationJobRecord[];
  evaluationEvents: AutomationEvaluationRecord[];
  limit?: number;
}) {
  const { records, rules, jobs, evaluationEvents, limit = 6 } = input;
  const projectSources = records.map(record => ({
    id: record.id,
    title: record.title,
  }));
  const projectRules = rules.filter(
    rule => rule.sourceKind === "project" && rule.sourceRecordId != null
  );
  const healthSummaries = buildAutomationRuleHealthSummaries(
    projectRules,
    jobs,
    evaluationEvents,
    projectSources
  );
  const rulesByProjectId = new Map<number, AutomationRule[]>();
  const healthSummariesByProjectId = new Map<
    number,
    AutomationRuleHealthSummary[]
  >();

  for (const rule of projectRules) {
    const current = rulesByProjectId.get(rule.sourceRecordId!) ?? [];
    current.push(rule);
    rulesByProjectId.set(rule.sourceRecordId!, current);
  }

  for (const summary of healthSummaries) {
    const sourceRecordId = summary.rule.sourceRecordId;
    if (sourceRecordId == null) continue;
    const current = healthSummariesByProjectId.get(sourceRecordId) ?? [];
    current.push(summary);
    healthSummariesByProjectId.set(sourceRecordId, current);
  }

  const rows = records.map<ProjectAutomationHealthSummary>(record => {
    const linkedRules = rulesByProjectId.get(record.id) ?? [];
    const linkedHealthSummaries = [
      ...(healthSummariesByProjectId.get(record.id) ?? []),
    ].sort(compareProjectAutomationRuleHealthSummaries);
    const enabledRuleCount = linkedRules.filter(rule => rule.enabled).length;
    const planningRule =
      linkedRules.find(rule => rule.sourceRuleKind === "planning") ?? null;
    const workflowRule =
      linkedRules.find(rule => rule.sourceRuleKind === "workflow") ?? null;
    const primaryHealthSummary = linkedHealthSummaries[0] ?? null;
    const latestHealthSummary =
      linkedHealthSummaries.length > 0
        ? ([...linkedHealthSummaries].sort((left, right) =>
            (
              getProjectAutomationRuleLatestUpdatedAt(right) ?? ""
            ).localeCompare(getProjectAutomationRuleLatestUpdatedAt(left) ?? "")
          )[0] ?? null)
        : null;
    const latestUpdatedAt = latestHealthSummary
      ? getProjectAutomationRuleLatestUpdatedAt(latestHealthSummary)
      : null;
    const recentEnqueuedCount = linkedHealthSummaries.reduce(
      (total, summary) => total + summary.recentEnqueuedCount,
      0
    );
    const recentSkippedCount = linkedHealthSummaries.reduce(
      (total, summary) => total + summary.recentSkippedCount,
      0
    );
    const recentFailedCount = linkedHealthSummaries.reduce(
      (total, summary) => total + summary.recentFailedCount,
      0
    );
    const failedRuleCount = linkedHealthSummaries.filter(
      summary => summary.state === "attention-failed"
    ).length;
    const skippedRuleCount = linkedHealthSummaries.filter(
      summary => summary.state === "attention-skipped"
    ).length;
    const activeRuleCount = linkedHealthSummaries.filter(
      summary =>
        summary.state === "active-running" || summary.state === "active-pending"
    ).length;
    const healthyRuleCount = linkedHealthSummaries.filter(
      summary =>
        summary.state === "ok-enqueued" || summary.state === "ok-completed"
    ).length;
    const pausedRuleCount = linkedHealthSummaries.filter(
      summary => summary.state === "paused"
    ).length;
    const idleRuleCount = linkedHealthSummaries.filter(
      summary => summary.state === "idle"
    ).length;
    const ruleSummaries =
      linkedHealthSummaries.map<ProjectAutomationRuleHealthItem>(summary => {
        const source = readProjectAutomationSource(summary.rule);
        const configuredConditionSummary =
          formatConfiguredProjectAutomationCondition(summary.rule);
        const { conditionSummary, conditionSummarySource } =
          buildProjectAutomationConditionSummary(summary);
        const { note, noteSource } = buildProjectAutomationNote(summary);

        return {
          ruleId: summary.rule.id,
          label: summary.rule.label,
          detailHref: buildProjectAutomationRuleDetailHref(summary),
          sourceRuleKind: source.kind,
          feature: summary.rule.feature,
          featureLabel: formatAutomationFeatureLabel(summary.rule.feature),
          enabled: summary.rule.enabled,
          state: summary.state,
          stateLabel: formatAutomationRuleHealthStateLabel(summary.state),
          scheduleSummary: formatAutomationRuleSchedule(summary.rule),
          objectiveSummary: formatAutomationRuleObjective(summary.rule),
          configuredConditionSummary,
          conditionSummary,
          conditionSummarySource,
          note,
          noteSource,
          latestUpdatedAt: getProjectAutomationRuleLatestUpdatedAt(summary),
          latestCompletedAt: summary.latestCompletedAt,
          latestError: summary.latestFailedJob?.error?.trim() ?? "",
          failedJobCount: summary.recentFailedCount,
          recentEnqueuedCount: summary.recentEnqueuedCount,
          recentSkippedCount: summary.recentSkippedCount,
          recentFailedCount: summary.recentFailedCount,
        };
      });
    const featureLabels = Array.from(
      new Set(ruleSummaries.map(summary => summary.featureLabel))
    );
    const featureSummary = featureLabels.join(" / ");
    const failedJobCount = ruleSummaries.reduce(
      (total, summary) => total + summary.failedJobCount,
      0
    );

    let status: ProjectAutomationHealthState = "missing";
    let statusLabel = "未配置自动化";
    if (linkedRules.length === 0) {
      status = "missing";
      statusLabel = "未配置自动化";
    } else if (failedRuleCount > 0 || skippedRuleCount > 0) {
      status = "attention";
      statusLabel = "需要处理";
    } else if (activeRuleCount > 0) {
      status = "active";
      statusLabel = "自动化进行中";
    } else if (enabledRuleCount === 0) {
      status = "paused";
      statusLabel = "规则已停用";
    } else if (healthyRuleCount > 0) {
      status = "healthy";
      statusLabel = "自动化已接通";
    } else {
      status = "idle";
      statusLabel = "等待首次运行";
    }
    const { note, noteSource } =
      buildProjectAutomationNote(primaryHealthSummary);
    const { conditionSummary, conditionSummarySource } = primaryHealthSummary
      ? buildProjectAutomationConditionSummary(primaryHealthSummary)
      : ({
          conditionSummary: "",
          conditionSummarySource: "none",
        } satisfies {
          conditionSummary: string;
          conditionSummarySource: ProjectAutomationConditionSummarySource;
        });
    const configuredConditionSummary = primaryHealthSummary
      ? formatConfiguredProjectAutomationCondition(primaryHealthSummary.rule)
      : "";
    const primarySource = primaryHealthSummary
      ? readProjectAutomationSource(primaryHealthSummary.rule)
      : null;

    return {
      projectId: record.id,
      title: record.title,
      ruleCount: linkedRules.length,
      enabledRuleCount,
      planningRuleId: planningRule?.id ?? null,
      workflowRuleId: workflowRule?.id ?? null,
      recentEnqueuedCount,
      recentSkippedCount,
      recentFailedCount,
      failedJobCount,
      latestRuleState: latestHealthSummary?.state ?? null,
      latestRuleStateLabel: latestHealthSummary
        ? formatAutomationRuleHealthStateLabel(latestHealthSummary.state)
        : null,
      latestUpdatedAt,
      status,
      statusLabel,
      failedRuleCount,
      skippedRuleCount,
      activeRuleCount,
      healthyRuleCount,
      pausedRuleCount,
      idleRuleCount,
      primaryRuleId: primaryHealthSummary?.rule.id ?? null,
      primaryRuleDetailHref: primaryHealthSummary
        ? buildProjectAutomationRuleDetailHref(primaryHealthSummary)
        : null,
      primaryRuleLabel: primaryHealthSummary?.rule.label ?? null,
      primaryRuleKind: primarySource?.kind ?? null,
      primaryRuleFeature: primaryHealthSummary?.rule.feature ?? null,
      primaryRuleFeatureLabel: primaryHealthSummary
        ? formatAutomationFeatureLabel(primaryHealthSummary.rule.feature)
        : null,
      primaryRuleState: primaryHealthSummary?.state ?? null,
      primaryRuleStateLabel: primaryHealthSummary
        ? formatAutomationRuleHealthStateLabel(primaryHealthSummary.state)
        : null,
      primaryRuleUpdatedAt: primaryHealthSummary
        ? getProjectAutomationRuleLatestUpdatedAt(primaryHealthSummary)
        : null,
      featureLabels,
      featureSummary,
      configuredConditionSummary,
      conditionSummary,
      conditionSummarySource,
      note,
      noteSource,
      ruleSummaries,
    };
  });

  const statusRank: Record<ProjectAutomationHealthState, number> = {
    attention: 0,
    active: 1,
    missing: 2,
    idle: 3,
    paused: 4,
    healthy: 5,
  };

  return rows
    .sort((left, right) => {
      if (statusRank[left.status] !== statusRank[right.status]) {
        return statusRank[left.status] - statusRank[right.status];
      }

      return (
        (right.latestUpdatedAt ?? "").localeCompare(
          left.latestUpdatedAt ?? ""
        ) || left.title.localeCompare(right.title)
      );
    })
    .slice(0, limit);
}

export function mergeProjectAutomationRules(
  existingRules: AutomationRules,
  generatedRules: AutomationRules
) {
  const existingMap = new Map(existingRules.map(rule => [rule.id, rule]));

  const mergedGenerated = generatedRules.map(rule => {
    const existing = existingMap.get(rule.id);
    if (!existing) return rule;

    return {
      ...existing,
      label: rule.label,
      sourceKind: rule.sourceKind,
      sourceRecordId: rule.sourceRecordId,
      sourceRuleKind: rule.sourceRuleKind,
      feature: rule.feature,
      focus: rule.focus,
      planGoal: rule.planGoal,
      workflowObjective: rule.workflowObjective,
      updatedAt: rule.updatedAt,
    } satisfies AutomationRule;
  });

  const generatedIds = new Set(mergedGenerated.map(rule => rule.id));
  return [
    ...existingRules.filter(rule => !generatedIds.has(rule.id)),
    ...mergedGenerated,
  ];
}

export function listRecentProjectFiles(
  files: ProjectHubFileRecord[],
  limit = 4
): ProjectRecentFileItem[] {
  return [...files]
    .map(file => ({
      id: file.id,
      filename: clampText(file.filename, 80),
      category: clampText(file.category?.trim() || "未分类", 40),
      mimeType: file.mimeType?.trim() || "application/octet-stream",
      notes: clampText(file.notes?.trim() || "", 140),
      createdLabel: formatRecentFileTime(file.createdAt ?? null),
      time: toTime(file.createdAt ?? null),
    }))
    .sort((left, right) => right.time - left.time)
    .slice(0, limit);
}

export function buildProjectFileActionLinks(
  file: Pick<ProjectRecentFileItem, "id" | "filename" | "category" | "notes">
): ProjectFileActionLinks {
  const fileLabel = clampText(file.filename, 60) || "这份文件";
  const categoryLabel = clampText(file.category, 40) || "未分类";
  const noteText = clampText(file.notes, 100);
  const context = noteText ? ` 文件备注：${noteText}` : "";

  return {
    analysisHref: buildAiAssistantHref({
      action: "file-analysis",
      autoRun: true,
      fileId: file.id,
      filePrompt: `请总结文件「${fileLabel}」，重点提炼与项目推进相关的目标、里程碑、阻塞、风险和下一步动作。分类参考：${categoryLabel}.${context}`,
    }),
    recordPreviewHref: buildAiAssistantHref({
      action: "file-record-preview",
      autoRun: true,
      fileId: file.id,
      filePrompt: `请从文件「${fileLabel}」中提炼适合写入 YurriTime 的结构化项目节点草稿，优先生成 recordType=project 的记录，覆盖标题、状态、影响、下一步和相关标签。分类参考：${categoryLabel}.${context}`,
    }),
    workflowHref: buildAiAssistantHref({
      action: "file-workflow",
      autoRun: true,
      fileId: file.id,
      filePrompt: `请基于文件「${fileLabel}」生成一份可确认的项目推进工作流，优先整理任务拆分、依赖、风险和下一步执行顺序。分类参考：${categoryLabel}.${context}`,
    }),
  };
}

export function buildDailyGoalSeries(
  goals: ProjectHubDailyGoal[],
  today: string,
  days = 7
) {
  const goalMap = new Map(goals.map(goal => [goal.date, goal]));

  return createRecentDateKeys(today, days).map<DailyGoalSeriesRow>(date => {
    const goal = goalMap.get(date);
    const target = goal?.targetProblems ?? 0;
    const completed = goal?.completedProblems ?? 0;
    const cappedCompleted =
      target > 0 ? Math.min(completed, target) : completed;

    return {
      date,
      label: formatDateLabel(date),
      target,
      completed,
      completionRate:
        target <= 0
          ? completed > 0
            ? 100
            : 0
          : (cappedCompleted / target) * 100,
      isToday: date === today,
    };
  });
}

export function buildDailyGoalOverview(
  goals: ProjectHubDailyGoal[],
  today: string,
  days = 7
): DailyGoalOverview {
  const series = buildDailyGoalSeries(goals, today, days);
  const todayGoal = goals.find(goal => goal.date === today);
  const weekTarget = series.reduce((sum, row) => sum + row.target, 0);
  const weekCompleted = series.reduce((sum, row) => sum + row.completed, 0);
  const completedGoalDays = series.filter(
    row => row.target > 0 && row.completed >= row.target
  ).length;

  return {
    todayTarget: todayGoal?.targetProblems ?? 0,
    todayCompleted: todayGoal?.completedProblems ?? 0,
    weekTarget,
    weekCompleted,
    completionRate:
      weekTarget <= 0 ? 0 : Math.min(100, (weekCompleted / weekTarget) * 100),
    completedGoalDays,
  };
}

export function buildProjectHubSummary(input: {
  projectRecords: ProjectHubRecord[];
  dailyGoals: ProjectHubDailyGoal[];
  customRecords: ProjectHubSourceRecord[];
  today: string;
}) {
  const goalOverview = buildDailyGoalOverview(input.dailyGoals, input.today);

  return {
    total: input.projectRecords.length,
    active: input.projectRecords.filter(
      record => record.status === "todo" || record.status === "doing"
    ).length,
    blocked: input.projectRecords.filter(record => record.status === "blocked")
      .length,
    completedLast7Days: input.projectRecords.filter(
      record =>
        record.status === "done" && isRecentDate(record.date, input.today, 7)
    ).length,
    plansLast7Days: input.customRecords.filter(
      record =>
        isAiPlanRecordType(record.recordType) &&
        isRecentDate(record.date, input.today, 7)
    ).length,
    todayTarget: goalOverview.todayTarget,
    todayCompleted: goalOverview.todayCompleted,
  } satisfies ProjectHubSummary;
}
