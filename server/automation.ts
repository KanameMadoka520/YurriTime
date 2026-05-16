import { ENV } from "./_core/env";
import {
  automationActivityBucketSchema,
  automationActivityEventSchema,
  automationActivityOverviewSchema,
  automationActivityWindowSchema,
  automationDiagnosticsSchema,
  automationDiagnosticsSnapshotSchema,
  automationSchedulerRuntimeSchema,
  automationSchedulerRuntimeSummarySchema,
  automationSchedulerOwnerSummarySchema,
  automationSystemHealthSchema,
  automationEvaluationLogSchema,
  automationJobLogSchema,
  automationRulesInputSchema,
  automationRulesSchema,
  type AutomationDiagnostics,
  type AutomationDiagnosticsSource,
  type AutomationDiagnosticsSnapshot,
  type AutomationSchedulerOwnerSummary,
  type AutomationSchedulerRuntimeSummary,
  type AutomationSystemHealth,
  type AutomationEvaluationLog,
  type AutomationEvaluationOutcome,
  type AutomationFeature,
  type AutomationConditionType,
  type AutomationActivityEvent,
  type AutomationActivityWindow,
  type AutomationActivityWindowKey,
  type AutomationActivityOverview,
  type AutomationJobLog,
  type AutomationJobRecord,
  type AutomationRule,
  type AutomationRules,
  type AutomationTickSummary,
} from "../shared/automation";
import { aiMemoryCardsSchema } from "../shared/aiMemory";
import * as ai from "./ai";
import * as db from "./db";

const AUTOMATION_RULES_KEY = "automation-rules-v1";
const AUTOMATION_JOBS_KEY = "automation-jobs-v1";
const AUTOMATION_EVALUATIONS_KEY = "automation-evaluations-v1";
const AUTOMATION_DIAGNOSTICS_KEY = "automation-diagnostics-v1";
const AI_ASSISTANT_ASSETS_KEY = "ai-assistant-assets-v1";
const MAX_STORED_AUTOMATION_JOBS = 80;
const MAX_STORED_AUTOMATION_EVALUATIONS = 240;
const AUTOMATION_TICK_MS = ENV.automationTickMs;
const AUTOMATION_INTERACTIVE_LOCK_TIMEOUT_SECONDS = 1;
const AUTOMATION_BUSY_ERROR_MESSAGE = "当前自动化正在处理中，请稍后重试。";
const AUTOMATION_ACTIVITY_RECENT_EVENTS_LIMIT = 12;

let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let schedulerStarted = false;
let schedulerBusy = false;
let schedulerTickPromise: Promise<void> | null = null;
let schedulerOwnerHandle: db.AutomationSchedulerOwnershipHandle | null = null;
let schedulerOwnerObservedAt: string | null = null;
let schedulerOwnerSource: AutomationDiagnosticsSource | null = null;
const schedulerInstanceId = `scheduler-${process.pid}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;
const activeUsers = new Set<number>();

function nowIso() {
  return new Date().toISOString();
}

function normalizeAutomationBusyError(error: unknown) {
  if (
    error instanceof Error &&
    error.message.startsWith("Automation state is busy")
  ) {
    return new Error(AUTOMATION_BUSY_ERROR_MESSAGE);
  }
  return error;
}

async function releaseSchedulerOwnership() {
  const handle = schedulerOwnerHandle;
  schedulerOwnerHandle = null;
  schedulerOwnerObservedAt = null;
  schedulerOwnerSource = null;

  if (!handle) return;

  try {
    await handle.release();
  } catch (error) {
    console.warn("[Automation] Failed to release scheduler ownership:", error);
  }
}

async function ensureSchedulerOwnership(source: AutomationDiagnosticsSource) {
  if (ENV.useLocalServerData) {
    if (!schedulerOwnerObservedAt) {
      schedulerOwnerObservedAt = nowIso();
    }
    schedulerOwnerSource = source;
    return true;
  }

  if (schedulerOwnerHandle) {
    const stillHeld = await schedulerOwnerHandle.isHeld();
    if (stillHeld) {
      schedulerOwnerSource = source;
      return true;
    }

    console.warn(
      "[Automation] Scheduler ownership was lost; returning to standby."
    );
    await releaseSchedulerOwnership();
  }

  try {
    const handle = await db.acquireAutomationSchedulerOwnership({
      ownerId: schedulerInstanceId,
      timeoutSeconds: 0,
    });

    if (!handle) {
      return false;
    }

    schedulerOwnerHandle = handle;
    schedulerOwnerObservedAt = handle.acquiredAt;
    schedulerOwnerSource = source;
    console.log(
      `[Automation] Scheduler ownership acquired by ${schedulerInstanceId}.`
    );
    return true;
  } catch (error) {
    console.warn("[Automation] Failed to acquire scheduler ownership:", error);
    return false;
  }
}

function normalizeMemoryTag(value: string) {
  return value.trim().toLowerCase();
}

function parseJsonSetting<T>(
  raw: string | null,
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

function parseTimeMinutes(value: string) {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return hour * 60 + minute;
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function getLocalDateKey(value: Date) {
  return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())}`;
}

function buildScheduledIso(date: Date, time: string) {
  const minutes = parseTimeMinutes(time) ?? 0;
  const scheduled = new Date(date);
  scheduled.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return scheduled.toISOString();
}

function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createStarterRule(input: {
  feature: AutomationFeature;
  label: string;
  scheduleType: "daily" | "weekly";
  time: string;
  weekday?: number | null;
  conditionType?: AutomationConditionType;
  conditionThreshold?: number;
  conditionWindow?: "today" | "week";
  conditionTag?: string;
  reviewPeriod?: "week" | "month";
  focus?: string;
  planHorizon?: "day" | "week";
  planGoal?: string;
  workflowPeriod?: "week" | "month";
  workflowHorizon?: "day" | "week";
  workflowObjective?: string;
}): AutomationRule {
  const now = nowIso();
  return automationRulesSchema.element.parse({
    id: createId("rule"),
    label: input.label,
    enabled: true,
    feature: input.feature,
    scheduleType: input.scheduleType,
    time: input.time,
    weekday: input.weekday ?? null,
    conditionType: input.conditionType ?? "none",
    conditionThreshold: input.conditionThreshold ?? 1,
    conditionWindow: input.conditionWindow ?? "today",
    conditionTag: input.conditionTag ?? "",
    reviewPeriod: input.reviewPeriod ?? "week",
    focus: input.focus ?? "",
    planHorizon: input.planHorizon ?? "week",
    planGoal: input.planGoal ?? "",
    workflowPeriod: input.workflowPeriod ?? "week",
    workflowHorizon: input.workflowHorizon ?? "week",
    workflowObjective: input.workflowObjective ?? "",
    createdAt: now,
    updatedAt: now,
    lastTriggeredAt: null,
    lastCompletedAt: null,
  });
}

const STARTER_AUTOMATION_RULES: AutomationRules = automationRulesSchema.parse([
  createStarterRule({
    feature: "alerts",
    label: "每日 AI Alerts",
    scheduleType: "daily",
    time: "21:00",
  }),
  createStarterRule({
    feature: "review",
    label: "周日周复盘",
    scheduleType: "weekly",
    time: "20:30",
    weekday: 0,
    reviewPeriod: "week",
  }),
  createStarterRule({
    feature: "planning",
    label: "周日周规划",
    scheduleType: "weekly",
    time: "20:45",
    weekday: 0,
    planHorizon: "week",
    planGoal: "根据最近状态，为下一周生成可执行的计划草稿",
  }),
  createStarterRule({
    feature: "workflow",
    label: "周日晚恢复计划",
    scheduleType: "weekly",
    time: "21:00",
    weekday: 0,
    workflowPeriod: "week",
    workflowHorizon: "week",
    workflowObjective: "根据最近状态，自动生成下一周的恢复型计划",
  }),
]);

function getStarterAutomationRules() {
  return STARTER_AUTOMATION_RULES;
}

function buildDueTrigger(rule: AutomationRule, now: Date) {
  const scheduledMinutes = parseTimeMinutes(rule.time);
  if (scheduledMinutes == null) return null;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  if (currentMinutes < scheduledMinutes) {
    return null;
  }

  const dateKey = getLocalDateKey(now);

  if (rule.scheduleType === "daily") {
    return {
      triggerKey: `daily:${dateKey}`,
      scheduledFor: buildScheduledIso(now, rule.time),
    };
  }

  if (rule.weekday == null || now.getDay() !== rule.weekday) {
    return null;
  }

  return {
    triggerKey: `weekly:${dateKey}`,
    scheduledFor: buildScheduledIso(now, rule.time),
  };
}

function startOfToday(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start;
}

function sleepHours(record: {
  bedTime: string;
  wakeTime: string;
  napMinutes?: number | null;
}) {
  const [bedHour, bedMinute] = record.bedTime.split(":").map(Number);
  const [wakeHour, wakeMinute] = record.wakeTime.split(":").map(Number);
  let hours = wakeHour - bedHour + (wakeMinute - bedMinute) / 60;
  if (hours < 0) hours += 24;
  return Math.round((hours + (record.napMinutes ?? 0) / 60) * 10) / 10;
}

function inWindow(dateKey: string, start: Date) {
  const parsed = new Date(dateKey);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() >= start.getTime();
}

function parseAiMemoryCardsFromAssets(raw: string | null) {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as { memoryCards?: unknown };
    return aiMemoryCardsSchema.parse(parsed.memoryCards ?? []);
  } catch {
    return [];
  }
}

type AutomationConditionContext = {
  pendingAiApprovals: number;
  staleAiApprovals: number;
  completedPomodorosToday: number;
  completedPomodorosWeek: number;
  sleepAvgToday: number;
  sleepAvgWeek: number;
  customRecordsToday: number;
  customRecordsWeek: number;
  activeMemoryTags: Set<string>;
  pinnedMemoryTags: Set<string>;
};

async function buildAutomationConditionContext(
  userId: number,
  now = new Date()
): Promise<AutomationConditionContext> {
  const [runs, pomodoros, sleepRecords, customRecords, aiAssets] =
    await Promise.all([
      ai.listAiRuns(userId),
      db.getPomodoroSessions(userId),
      db.getSleepRecords(userId),
      db.getCustomRecords(userId),
      db.getUserSetting(userId, AI_ASSISTANT_ASSETS_KEY),
    ]);

  const dayStart = startOfToday(now);
  const weekStart = new Date(dayStart);
  weekStart.setDate(weekStart.getDate() - 6);

  const dayPomodoros = pomodoros.filter(
    item => item.completed && inWindow(item.date, dayStart)
  );
  const weekPomodoros = pomodoros.filter(
    item => item.completed && inWindow(item.date, weekStart)
  );
  const daySleep = sleepRecords.filter(item => inWindow(item.date, dayStart));
  const weekSleep = sleepRecords.filter(item => inWindow(item.date, weekStart));
  const dayCustomRecords = customRecords.filter(item =>
    inWindow(item.date, dayStart)
  );
  const weekCustomRecords = customRecords.filter(item =>
    inWindow(item.date, weekStart)
  );
  const activeMemoryCards = parseAiMemoryCardsFromAssets(aiAssets).filter(
    item => !item.archived
  );
  const nowMs = now.getTime();
  const staleMs = 12 * 60 * 60 * 1000;
  const pendingRuns = runs.filter(run => run.status === "preview_ready");

  return {
    pendingAiApprovals: pendingRuns.length,
    staleAiApprovals: pendingRuns.filter(run => {
      const updatedAt = new Date(run.updatedAt).getTime();
      return Number.isFinite(updatedAt) && nowMs - updatedAt >= staleMs;
    }).length,
    completedPomodorosToday: dayPomodoros.length,
    completedPomodorosWeek: weekPomodoros.length,
    sleepAvgToday:
      daySleep.length === 0
        ? 0
        : daySleep.reduce((sum, item) => sum + sleepHours(item), 0) /
          daySleep.length,
    sleepAvgWeek:
      weekSleep.length === 0
        ? 0
        : weekSleep.reduce((sum, item) => sum + sleepHours(item), 0) /
          weekSleep.length,
    customRecordsToday: dayCustomRecords.length,
    customRecordsWeek: weekCustomRecords.length,
    activeMemoryTags: new Set(
      activeMemoryCards.flatMap(card =>
        card.tags.map(tag => normalizeMemoryTag(tag)).filter(Boolean)
      )
    ),
    pinnedMemoryTags: new Set(
      activeMemoryCards
        .filter(card => card.pinned)
        .flatMap(card =>
          card.tags.map(tag => normalizeMemoryTag(tag)).filter(Boolean)
        )
    ),
  };
}

function doesRuleConditionPass(
  rule: AutomationRule,
  context: AutomationConditionContext
) {
  const threshold = rule.conditionThreshold;
  const window = rule.conditionWindow;
  const conditionTag = normalizeMemoryTag(rule.conditionTag);

  switch (rule.conditionType) {
    case "pending-ai-approvals-at-least":
      return context.pendingAiApprovals >= threshold;
    case "stale-ai-approvals-at-least":
      return context.staleAiApprovals >= threshold;
    case "completed-pomodoros-below":
      return window === "week"
        ? context.completedPomodorosWeek < threshold
        : context.completedPomodorosToday < threshold;
    case "sleep-hours-below":
      return window === "week"
        ? context.sleepAvgWeek < threshold
        : context.sleepAvgToday < threshold;
    case "custom-records-below":
      return window === "week"
        ? context.customRecordsWeek < threshold
        : context.customRecordsToday < threshold;
    case "memory-tag-present":
      return (
        Boolean(conditionTag) && context.activeMemoryTags.has(conditionTag)
      );
    case "pinned-memory-tag-present":
      return (
        Boolean(conditionTag) && context.pinnedMemoryTags.has(conditionTag)
      );
    case "none":
    default:
      return true;
  }
}

async function getAutomationRules(userId: number) {
  const raw = await db.getUserSetting(userId, AUTOMATION_RULES_KEY);
  return parseJsonSetting(
    raw,
    getStarterAutomationRules(),
    automationRulesSchema
  );
}

async function saveAutomationRulesSetting(
  userId: number,
  rules: AutomationRules
) {
  await db.setUserSetting(userId, AUTOMATION_RULES_KEY, JSON.stringify(rules));
  return rules;
}

function normalizeRulesForSave(
  existingRules: AutomationRules,
  incomingRules: AutomationRules
) {
  const now = nowIso();
  const existingMap = new Map(existingRules.map(rule => [rule.id, rule]));

  return automationRulesSchema.parse(
    incomingRules.map(rule => {
      const existing = existingMap.get(rule.id);

      return {
        ...rule,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        lastTriggeredAt: existing?.lastTriggeredAt ?? null,
        lastCompletedAt: existing?.lastCompletedAt ?? null,
      } satisfies AutomationRule;
    })
  );
}

async function getAutomationJobs(userId: number) {
  const raw = await db.getUserSetting(userId, AUTOMATION_JOBS_KEY);
  return parseJsonSetting(raw, [] as AutomationJobLog, automationJobLogSchema);
}

async function saveAutomationJobsSetting(
  userId: number,
  jobs: AutomationJobLog
) {
  const trimmed = jobs.slice(0, MAX_STORED_AUTOMATION_JOBS);
  await db.setUserSetting(userId, AUTOMATION_JOBS_KEY, JSON.stringify(trimmed));
  return trimmed;
}

async function getAutomationEvaluations(userId: number) {
  const raw = await db.getUserSetting(userId, AUTOMATION_EVALUATIONS_KEY);
  return parseJsonSetting(
    raw,
    [] as AutomationEvaluationLog,
    automationEvaluationLogSchema
  );
}

async function saveAutomationEvaluationsSetting(
  userId: number,
  evaluations: AutomationEvaluationLog
) {
  const trimmed = evaluations.slice(0, MAX_STORED_AUTOMATION_EVALUATIONS);
  await db.setUserSetting(
    userId,
    AUTOMATION_EVALUATIONS_KEY,
    JSON.stringify(trimmed)
  );
  return trimmed;
}

function createEmptyAutomationTickSummary(): AutomationTickSummary {
  return {
    scannedRules: 0,
    dueRules: 0,
    enqueuedJobs: 0,
    skippedDisabled: 0,
    skippedConditionFailed: 0,
    skippedDuplicate: 0,
    completedJobs: 0,
    failedJobs: 0,
  };
}

async function getAutomationDiagnosticsSnapshot(userId: number) {
  const raw = await db.getUserSetting(userId, AUTOMATION_DIAGNOSTICS_KEY);
  return parseJsonSetting(
    raw,
    automationDiagnosticsSnapshotSchema.parse({}),
    automationDiagnosticsSnapshotSchema
  );
}

async function saveAutomationDiagnosticsSnapshot(
  userId: number,
  snapshot: AutomationDiagnosticsSnapshot
) {
  const parsed = automationDiagnosticsSnapshotSchema.parse(snapshot);
  await db.setUserSetting(
    userId,
    AUTOMATION_DIAGNOSTICS_KEY,
    JSON.stringify(parsed)
  );
  return parsed;
}

function resolveObservedOwnerSource(snapshot: AutomationDiagnosticsSnapshot) {
  switch (snapshot.lastTickSource) {
    case "embedded-local":
    case "embedded-server":
    case "worker":
      return snapshot.lastTickSource;
    default:
      return null;
  }
}

async function getAutomationRuntimeSummary(): Promise<AutomationSchedulerRuntimeSummary> {
  if (schedulerOwnerHandle) {
    const stillHeld = await schedulerOwnerHandle.isHeld();
    if (!stillHeld) {
      await releaseSchedulerOwnership();
    }
  }

  return automationSchedulerRuntimeSummarySchema.parse({
    embeddedEnabled: ENV.automationSchedulerEmbedded,
    started: schedulerStarted,
    busy: schedulerBusy,
    tickIntervalMs: AUTOMATION_TICK_MS,
    storageMode: ENV.useLocalServerData ? "local-server" : "database",
  });
}

async function getAutomationOwnerSummary(
  input?: {
    observedSource?: AutomationDiagnosticsSource | null;
    redactLabel?: boolean;
  }
): Promise<AutomationSchedulerOwnerSummary> {
  let status: "self" | "other" | "none" | "unknown" = ENV.useLocalServerData
    ? schedulerStarted
      ? "self"
      : "none"
    : "unknown";
  let source: AutomationDiagnosticsSource | null = null;
  let observedAt: string | null = null;
  let label: string | null = null;
  let connectionId: string | null = null;

  if (schedulerOwnerHandle || ENV.useLocalServerData) {
    status = schedulerStarted ? "self" : "none";
    source = schedulerStarted
      ? schedulerOwnerSource ?? (ENV.useLocalServerData ? "embedded-local" : null)
      : null;
    observedAt = schedulerStarted ? schedulerOwnerObservedAt : null;
    label = schedulerStarted ? schedulerInstanceId : null;
    connectionId = schedulerStarted ? schedulerOwnerHandle?.connectionId ?? null : null;
  } else {
    try {
      const observation = await db.observeAutomationSchedulerOwnership();
      status = observation.ownerConnectionId ? "other" : "none";
      source = observation.ownerConnectionId ? input?.observedSource ?? null : null;
      observedAt = observation.ownerConnectionId ? observation.observedAt : null;
      connectionId = observation.ownerConnectionId;
    } catch {
      status = "unknown";
      source = null;
      observedAt = null;
      connectionId = null;
    }
  }

  return automationSchedulerOwnerSummarySchema.parse({
    status,
    source,
    observedAt,
    label: input?.redactLabel ? null : label,
    connectionId,
  });
}

async function buildDiagnosticsRuntime(
  snapshot: AutomationDiagnosticsSnapshot,
  input?: {
    redactOwnerLabel?: boolean;
  }
) {
  const runtime = await getAutomationRuntimeSummary();
  const owner = await getAutomationOwnerSummary({
    observedSource: resolveObservedOwnerSource(snapshot),
    redactLabel: input?.redactOwnerLabel,
  });

  return automationSchedulerRuntimeSchema.parse({
    ...runtime,
    owner,
    ownershipStatus: owner.status,
    ownerSource: owner.source,
    ownerObservedAt: owner.observedAt,
    ownerLabel: owner.label,
  });
}

async function buildDiagnosticsRuntimeSafe(
  snapshot: AutomationDiagnosticsSnapshot,
  input?: {
    redactOwnerLabel?: boolean;
  }
) {
  try {
    return await buildDiagnosticsRuntime(snapshot, input);
  } catch (error) {
    console.warn("[Automation] Failed to build diagnostics runtime:", error);
    const runtime = await getAutomationRuntimeSummary().catch(() =>
      automationSchedulerRuntimeSummarySchema.parse({
        embeddedEnabled: ENV.automationSchedulerEmbedded,
        started: false,
        busy: false,
        tickIntervalMs: AUTOMATION_TICK_MS,
        storageMode: ENV.useLocalServerData ? "local-server" : "database",
      })
    );

    return automationSchedulerRuntimeSchema.parse({
      ...runtime,
      owner: {
        status: "unknown",
        source: null,
        observedAt: null,
        label: null,
        connectionId: null,
      },
      ownershipStatus: "unknown",
      ownerSource: null,
      ownerObservedAt: null,
      ownerLabel: null,
    });
  }
}

function getAutomationSnapshotActivityAt(snapshot: AutomationDiagnosticsSnapshot) {
  return (
    snapshot.lastTickCompletedAt ?? snapshot.updatedAt ?? snapshot.lastTickStartedAt
  );
}

function compareAutomationActivityAt(left: string | null, right: string | null) {
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return right.localeCompare(left);
}

type AutomationActivityBucketMutable = {
  bucketStartAt: string;
  granularity: "hour" | "day";
  activeUsers: Set<number>;
  scanOkCount: number;
  scanErrorCount: number;
  enqueuedEvaluations: number;
  skippedEvaluations: number;
  completedJobs: number;
  failedJobs: number;
};

type AutomationActivityWindowConfig = {
  key: AutomationActivityWindowKey;
  title: string;
  bucketCount: number;
  granularity: "hour" | "day";
};

type AutomationActivityWindowState = {
  key: AutomationActivityWindowKey;
  title: string;
  granularity: "hour" | "day";
  buckets: Map<string, AutomationActivityBucketMutable>;
};

const AUTOMATION_ACTIVITY_WINDOW_CONFIGS: AutomationActivityWindowConfig[] = [
  {
    key: "24h",
    title: "24 小时",
    bucketCount: 24,
    granularity: "hour",
  },
  {
    key: "7d",
    title: "7 天",
    bucketCount: 7,
    granularity: "day",
  },
  {
    key: "30d",
    title: "30 天",
    bucketCount: 30,
    granularity: "day",
  },
];

function getUtcBucketStartKey(value: string | Date, granularity: "hour" | "day") {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (granularity === "hour") {
    date.setUTCMinutes(0, 0, 0);
    return date.toISOString();
  }
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString();
}

function buildAutomationActivityWindowState(
  now: Date,
  config: AutomationActivityWindowConfig
) {
  const buckets = new Map<string, AutomationActivityBucketMutable>();

  for (let offset = config.bucketCount - 1; offset >= 0; offset -= 1) {
    const date = new Date(now);
    if (config.granularity === "hour") {
      date.setUTCMinutes(0, 0, 0);
      date.setUTCHours(date.getUTCHours() - offset);
    } else {
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - offset);
    }
    const key = getUtcBucketStartKey(date, config.granularity);
    if (!key) continue;
    buckets.set(key, {
      bucketStartAt: key,
      granularity: config.granularity,
      activeUsers: new Set<number>(),
      scanOkCount: 0,
      scanErrorCount: 0,
      enqueuedEvaluations: 0,
      skippedEvaluations: 0,
      completedJobs: 0,
      failedJobs: 0,
    });
  }

  return {
    key: config.key,
    title: config.title,
    granularity: config.granularity,
    buckets,
  } satisfies AutomationActivityWindowState;
}

function buildAutomationActivityWindowStates(now: Date) {
  return AUTOMATION_ACTIVITY_WINDOW_CONFIGS.map(config =>
    buildAutomationActivityWindowState(now, config)
  );
}

function buildAutomationActivitySourceRecordIndex(
  records: Array<{ id: number; title: string; recordType: string }>
) {
  return new Map(
    records.map(record => [
      record.id,
      {
        title: record.title.trim() || `记录 #${record.id}`,
        recordType: record.recordType.trim() || null,
      },
    ])
  );
}

function recordActivityUser(
  windows: AutomationActivityWindowState[],
  occurredAt: string | null | undefined,
  userId: number
) {
  if (!occurredAt) return [] as AutomationActivityBucketMutable[];
  return windows.flatMap(window => {
    const key = getUtcBucketStartKey(occurredAt, window.granularity);
    if (!key) return [];
    const bucket = window.buckets.get(key);
    if (!bucket) return [];
    bucket.activeUsers.add(userId);
    return [bucket];
  });
}

function pushAutomationActivityEvent(
  events: AutomationActivityEvent[],
  event: AutomationActivityEvent
) {
  events.push(automationActivityEventSchema.parse(event));
}

function buildAutomationActivityOverview(input: {
  windows: AutomationActivityWindowState[];
  events: AutomationActivityEvent[];
}) {
  return automationActivityOverviewSchema.parse({
    windows: input.windows.map(window =>
      automationActivityWindowSchema.parse({
        key: window.key,
        title: window.title,
        granularity: window.granularity,
        buckets: Array.from(window.buckets.values()).map(bucket =>
          automationActivityBucketSchema.parse({
            bucketStartAt: bucket.bucketStartAt,
            granularity: bucket.granularity,
            activeUsers: bucket.activeUsers.size,
            scanOkCount: bucket.scanOkCount,
            scanErrorCount: bucket.scanErrorCount,
            enqueuedEvaluations: bucket.enqueuedEvaluations,
            skippedEvaluations: bucket.skippedEvaluations,
            completedJobs: bucket.completedJobs,
            failedJobs: bucket.failedJobs,
          })
        ),
      })
    ),
    recentEvents: [...input.events]
      .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
      .slice(0, AUTOMATION_ACTIVITY_RECENT_EVENTS_LIMIT),
  });
}

function buildAutomationEvaluationEventKey(
  triggerKey: string
) {
  return triggerKey;
}

function buildAutomationEvaluationMetadata(
  rule: AutomationRule,
  outcome: AutomationEvaluationOutcome
) {
  switch (outcome) {
    case "enqueued":
      return {
        reasonCode: null,
        details: {},
        summary: "已加入执行队列",
      };
    case "skipped-disabled":
      return {
        reasonCode: "rule-disabled",
        details: {},
        summary: "规则已停用，因此本次调度未创建任务",
      };
    case "skipped-condition-failed":
      return {
        reasonCode: "condition-not-met",
        details: {
          conditionType: rule.conditionType,
          conditionThreshold: rule.conditionThreshold,
          conditionWindow: rule.conditionWindow,
          conditionTag: rule.conditionTag,
        },
        summary: `条件未满足：${rule.conditionType}`,
      };
    case "skipped-duplicate":
      return {
        reasonCode: "duplicate-trigger",
        details: {},
        summary: "当前调度槽位已经存在任务，本次不重复入队",
      };
  }
}

function hasAutomationEvaluationRecord(
  evaluations: AutomationEvaluationLog,
  input: {
    ruleId: string;
    eventKey: string;
    outcome: AutomationEvaluationOutcome;
  }
) {
  return evaluations.some(
    item =>
      item.ruleId === input.ruleId &&
      item.eventKey === input.eventKey &&
      item.outcome === input.outcome
  );
}

function upsertAutomationEvaluations(
  evaluations: AutomationEvaluationLog,
  inputs: Array<{
    rule: AutomationRule;
    triggerSource: "schedule" | "manual";
    outcome: AutomationEvaluationOutcome;
    eventKey: string;
    scheduledFor: string | null;
    triggeredAt: string;
    reasonCode: string | null;
    details: Record<string, unknown>;
    summary: string;
  }>
) {
  let next = [...evaluations];
  const now = nowIso();

  for (const input of inputs) {
    const existingIndex = next.findIndex(
      item =>
        item.ruleId === input.rule.id &&
        item.eventKey === input.eventKey &&
        item.outcome === input.outcome
    );
    const existing = existingIndex >= 0 ? next[existingIndex] : null;
    const nextRecord = automationEvaluationLogSchema.element.parse({
      id: existing?.id ?? createId("eval"),
      ruleId: input.rule.id,
      label: input.rule.label,
      feature: input.rule.feature,
      sourceKind: input.rule.sourceKind,
      sourceRecordId: input.rule.sourceRecordId,
      sourceRuleKind: input.rule.sourceRuleKind,
      triggerSource: input.triggerSource,
      outcome: input.outcome,
      eventKey: input.eventKey,
      scheduledFor: input.scheduledFor,
      triggeredAt: input.triggeredAt,
      reasonCode: input.reasonCode,
      details: input.details,
      summary: input.summary,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });

    if (existingIndex >= 0) {
      next = [
        nextRecord,
        ...next.filter((_, index) => index !== existingIndex),
      ];
      continue;
    }

    next = [nextRecord, ...next];
  }

  return automationEvaluationLogSchema.parse(
    next.slice(0, MAX_STORED_AUTOMATION_EVALUATIONS)
  );
}

function createJobFromRule(input: {
  rule: AutomationRule;
  triggerSource: "schedule" | "manual";
  triggerKey: string;
  scheduledFor: string;
}): AutomationJobRecord {
  const now = nowIso();
  return automationJobLogSchema.element.parse({
    id: createId("job"),
    ruleId: input.rule.id,
    label: input.rule.label,
    feature: input.rule.feature,
    sourceKind: input.rule.sourceKind,
    sourceRecordId: input.rule.sourceRecordId,
    sourceRuleKind: input.rule.sourceRuleKind,
    triggerSource: input.triggerSource,
    triggerKey: input.triggerKey,
    scheduledFor: input.scheduledFor,
    triggeredAt: now,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    completedAt: null,
    error: null,
    runId: null,
    resultSummary: "",
  });
}

function summarizeRun(run: { summary: string; responseText: string | null }) {
  return run.summary || run.responseText || "";
}

function buildAutomationResultSummary(
  result: AutomationExecutionResult,
  memorySaved: boolean
) {
  const baseSummary =
    result.kind === "ai-run"
      ? summarizeRun({
          summary: result.summary,
          responseText: result.responseText,
        }).trim()
      : result.summary.trim();
  const memoryNote = memorySaved ? "已自动沉淀为记忆卡片。" : "";

  return [baseSummary, memoryNote].filter(Boolean).join("\n\n");
}

type AutomationExecutionResult =
  | {
      kind: "ai-run";
      runId: string;
      summary: string;
      responseText: string | null;
    }
  | {
      kind: "learning-plan";
      runId: null;
      draftId: string;
      summary: string;
      responseText: null;
    };

async function saveAutomationRunAsMemoryCard(
  userId: number,
  rule: AutomationRule,
  result: AutomationExecutionResult
) {
  if (result.kind !== "ai-run") {
    return false;
  }

  try {
    await ai.saveAiRunAsMemoryCard(userId, {
      runId: result.runId,
      title: `自动化 · ${rule.label}`,
      extraTags: ["automation"],
    });
    return true;
  } catch {
    return false;
  }
}

async function executeJobForRule(
  userId: number,
  rule: AutomationRule,
  triggerKey: string
): Promise<AutomationExecutionResult> {
  switch (rule.feature) {
    case "alerts":
      return ai.generateAiAlerts(userId).then(run => ({
        kind: "ai-run",
        runId: run.id,
        summary: run.summary,
        responseText: run.responseText,
      }));
    case "review":
      return ai
        .generateAiReview(userId, {
          period: rule.reviewPeriod,
          focus: rule.focus || undefined,
        })
        .then(run => ({
          kind: "ai-run",
          runId: run.id,
          summary: run.summary,
          responseText: run.responseText,
        }));
    case "planning":
      if (rule.aiOperationMode === "learning-plan") {
        return ai
          .generateLearningPlanDraft(userId, {
            objective:
              rule.planGoal || "根据最近状态自动生成下一阶段的学习计划草稿",
            horizon: rule.planHorizon,
            reviewWindow: rule.reviewPeriod,
            idempotencyKey: `automation:${rule.id}:${triggerKey}`,
          })
          .then(result => ({
            kind: "learning-plan" as const,
            runId: null,
            draftId: result.draft.id,
            summary: `学习计划草稿已生成：${result.draft.title}\n${result.draft.summary}`,
            responseText: null,
          }));
      }
      return ai
        .generateAiPlan(userId, {
          goal: rule.planGoal || "根据最近状态自动生成下一阶段的计划草稿",
          horizon: rule.planHorizon,
        })
        .then(run => ({
          kind: "ai-run",
          runId: run.id,
          summary: run.summary,
          responseText: run.responseText,
        }));
    case "workflow":
      return ai
        .runAiWorkflow(userId, {
          period: rule.workflowPeriod,
          horizon: rule.workflowHorizon,
          objective:
            rule.workflowObjective || "根据最近状态自动生成下一阶段的恢复型计划",
        })
        .then(run => ({
          kind: "ai-run",
          runId: run.id,
          summary: run.summary,
          responseText: run.responseText,
        }));
  }
}

function updateRuleRunStateLocked(
  rules: AutomationRules,
  ruleId: string,
  updater: (rule: AutomationRule) => AutomationRule
) {
  return automationRulesSchema.parse(
    rules.map(rule => (rule.id === ruleId ? updater(rule) : rule))
  );
}

async function runPendingJobsForUserLocked(userId: number) {
  if (activeUsers.has(userId)) {
    return {
      completedJobs: 0,
      failedJobs: 0,
    };
  }
  activeUsers.add(userId);
  const metrics = {
    completedJobs: 0,
    failedJobs: 0,
  };

  try {
    let jobs = await getAutomationJobs(userId);
    let rules = await getAutomationRules(userId);

    for (const pendingJob of jobs.filter(job => job.status === "pending")) {
      const rule = rules.find(item => item.id === pendingJob.ruleId);
      if (
        !rule ||
        (!rule.enabled && pendingJob.triggerSource !== "manual")
      ) {
        jobs = automationJobLogSchema.parse(
          jobs.map(job =>
            job.id === pendingJob.id
              ? {
                  ...job,
                  status: "failed",
                  updatedAt: nowIso(),
                  completedAt: nowIso(),
                  error: "Automation rule is missing or disabled",
                }
              : job
          )
        );
        await saveAutomationJobsSetting(userId, jobs);
        metrics.failedJobs += 1;
        continue;
      }

      jobs = automationJobLogSchema.parse(
        jobs.map(job =>
          job.id === pendingJob.id
            ? {
                ...job,
                status: "running",
                startedAt: nowIso(),
                updatedAt: nowIso(),
                error: null,
              }
            : job
        )
      );
      await saveAutomationJobsSetting(userId, jobs);

      try {
        const result = await executeJobForRule(
          userId,
          rule,
          pendingJob.triggerKey
        );
        const finishedAt = nowIso();
        const memorySaved = await saveAutomationRunAsMemoryCard(
          userId,
          rule,
          result
        );

        jobs = automationJobLogSchema.parse(
          jobs.map(job =>
            job.id === pendingJob.id
              ? {
                  ...job,
                  status: "completed",
                  updatedAt: finishedAt,
                  completedAt: finishedAt,
                  runId: result.runId,
                  resultSummary: buildAutomationResultSummary(
                    result,
                    memorySaved
                  ),
                  error: null,
                }
              : job
          )
        );
        await saveAutomationJobsSetting(userId, jobs);
        metrics.completedJobs += 1;

        rules = automationRulesSchema.parse(
          rules.map(item =>
            item.id === rule.id
              ? {
                  ...item,
                  lastCompletedAt: finishedAt,
                  updatedAt: finishedAt,
                }
              : item
          )
        );
        await saveAutomationRulesSetting(userId, rules);
      } catch (error) {
        const finishedAt = nowIso();
        jobs = automationJobLogSchema.parse(
          jobs.map(job =>
            job.id === pendingJob.id
              ? {
                  ...job,
                  status: "failed",
                  updatedAt: finishedAt,
                  completedAt: finishedAt,
                  error: error instanceof Error ? error.message : String(error),
                }
              : job
          )
        );
        await saveAutomationJobsSetting(userId, jobs);
        metrics.failedJobs += 1;
      }
    }
  } finally {
    activeUsers.delete(userId);
  }

  return metrics;
}

async function enqueueDueJobsForUserLocked(userId: number, now = new Date()) {
  let rules = await getAutomationRules(userId);
  let jobs = await getAutomationJobs(userId);
  const currentEvaluations = await getAutomationEvaluations(userId);
  const nextEvaluationInputs: Array<{
    rule: AutomationRule;
    triggerSource: "schedule" | "manual";
    outcome: AutomationEvaluationOutcome;
    eventKey: string;
    scheduledFor: string | null;
    triggeredAt: string;
    reasonCode: string | null;
    details: Record<string, unknown>;
    summary: string;
  }> = [];
  let changed = false;
  const conditionContext = await buildAutomationConditionContext(userId, now);
  const tickTriggeredAt = nowIso();
  const metrics = createEmptyAutomationTickSummary();
  metrics.scannedRules = rules.length;
  let rulesChanged = false;

  for (const rule of rules) {
    const due = buildDueTrigger(rule, now);
    if (!due) continue;
    metrics.dueRules += 1;
    const eventKey = buildAutomationEvaluationEventKey(
      due.triggerKey
    );

    if (!rule.enabled) {
      const metadata = buildAutomationEvaluationMetadata(
        rule,
        "skipped-disabled"
      );
      metrics.skippedDisabled += 1;
      if (
        !hasAutomationEvaluationRecord(currentEvaluations, {
          ruleId: rule.id,
          eventKey,
          outcome: "skipped-disabled",
        })
      ) {
        nextEvaluationInputs.push({
          rule,
          triggerSource: "schedule",
          outcome: "skipped-disabled",
          eventKey,
          scheduledFor: due.scheduledFor,
          triggeredAt: tickTriggeredAt,
          reasonCode: metadata.reasonCode,
          details: metadata.details,
          summary: metadata.summary,
        });
      }
      continue;
    }

    if (!doesRuleConditionPass(rule, conditionContext)) {
      const metadata = buildAutomationEvaluationMetadata(
        rule,
        "skipped-condition-failed"
      );
      metrics.skippedConditionFailed += 1;
      if (
        !hasAutomationEvaluationRecord(currentEvaluations, {
          ruleId: rule.id,
          eventKey,
          outcome: "skipped-condition-failed",
        })
      ) {
        nextEvaluationInputs.push({
          rule,
          triggerSource: "schedule",
          outcome: "skipped-condition-failed",
          eventKey,
          scheduledFor: due.scheduledFor,
          triggeredAt: tickTriggeredAt,
          reasonCode: metadata.reasonCode,
          details: metadata.details,
          summary: metadata.summary,
        });
      }
      continue;
    }

    const exists = jobs.some(
      job => job.ruleId === rule.id && job.triggerKey === due.triggerKey
    );
    if (exists) {
      const metadata = buildAutomationEvaluationMetadata(
        rule,
        "skipped-duplicate"
      );
      metrics.skippedDuplicate += 1;
      if (
        !hasAutomationEvaluationRecord(currentEvaluations, {
          ruleId: rule.id,
          eventKey,
          outcome: "skipped-duplicate",
        }) &&
        !hasAutomationEvaluationRecord(currentEvaluations, {
          ruleId: rule.id,
          eventKey,
          outcome: "enqueued",
        })
      ) {
        nextEvaluationInputs.push({
          rule,
          triggerSource: "schedule",
          outcome: "skipped-duplicate",
          eventKey,
          scheduledFor: due.scheduledFor,
          triggeredAt: tickTriggeredAt,
          reasonCode: metadata.reasonCode,
          details: metadata.details,
          summary: metadata.summary,
        });
      }
      continue;
    }

    const createdJob = createJobFromRule({
      rule,
      triggerSource: "schedule",
      triggerKey: due.triggerKey,
      scheduledFor: due.scheduledFor,
    });
    jobs = automationJobLogSchema.parse([createdJob, ...jobs]);
    const metadata = buildAutomationEvaluationMetadata(rule, "enqueued");
    nextEvaluationInputs.push({
      rule,
      triggerSource: "schedule",
      outcome: "enqueued",
      eventKey,
      scheduledFor: due.scheduledFor,
      triggeredAt: tickTriggeredAt,
      reasonCode: metadata.reasonCode,
      details: metadata.details,
      summary: metadata.summary,
    });
    changed = true;
    metrics.enqueuedJobs += 1;

    rules = updateRuleRunStateLocked(rules, rule.id, current => ({
      ...current,
      lastTriggeredAt: nowIso(),
      updatedAt: nowIso(),
    }));
    rulesChanged = true;
  }

  if (changed) {
    await saveAutomationJobsSetting(userId, jobs);
  }
  if (rulesChanged) {
    await saveAutomationRulesSetting(userId, rules);
  }
  if (nextEvaluationInputs.length > 0) {
    await saveAutomationEvaluationsSetting(
      userId,
      upsertAutomationEvaluations(currentEvaluations, nextEvaluationInputs)
    );
  }

  return metrics;
}

export async function listAutomationRules(userId: number) {
  return getAutomationRules(userId);
}

export async function saveAutomationRules(
  userId: number,
  rules: AutomationRules
) {
  try {
    return await db.withAutomationUserLock(
      userId,
      async () => {
        const existingRules = await getAutomationRules(userId);
        const parsedRules = automationRulesInputSchema.parse(rules);
        return saveAutomationRulesSetting(
          userId,
          normalizeRulesForSave(existingRules, parsedRules)
        );
      },
      {
        timeoutSeconds: AUTOMATION_INTERACTIVE_LOCK_TIMEOUT_SECONDS,
      }
    );
  } catch (error) {
    throw normalizeAutomationBusyError(error);
  }
}

export async function listAutomationJobs(userId: number) {
  return getAutomationJobs(userId);
}

export async function listAutomationEvaluations(userId: number) {
  return getAutomationEvaluations(userId);
}

export async function getAutomationDiagnostics(
  userId: number
): Promise<AutomationDiagnostics> {
  const snapshot = await getAutomationDiagnosticsSnapshot(userId);
  return automationDiagnosticsSchema.parse({
    snapshot,
    runtime: await buildDiagnosticsRuntime(snapshot),
  });
}

export async function getAutomationSystemHealth(
  now = new Date()
): Promise<AutomationSystemHealth> {
  const runtime = await buildDiagnosticsRuntimeSafe(
    automationDiagnosticsSnapshotSchema.parse({}),
    {
      redactOwnerLabel: true,
    }
  );
  let userIds: number[] = [];
  try {
    userIds = await db.listUserIds();
  } catch (error) {
    console.warn("[Automation] Failed to list users for system health:", error);
    return automationSystemHealthSchema.parse({
      runtime,
      totalUsers: 0,
      trackedUsers: 0,
      okUsers: 0,
      errorUsers: 0,
      idleUsers: 0,
      neverScannedUsers: 0,
      staleUsers: 0,
      latestTick: null,
      activity: buildAutomationActivityOverview({
        windows: buildAutomationActivityWindowStates(now),
        events: [],
      }),
    });
  }
  const staleThresholdMs = Math.max(AUTOMATION_TICK_MS * 3, 5 * 60 * 1000);
  const staleThreshold = now.getTime() - staleThresholdMs;
  const activityWindows = buildAutomationActivityWindowStates(now);
  const activityEvents: AutomationActivityEvent[] = [];
  let trackedUsers = 0;
  let okUsers = 0;
  let errorUsers = 0;
  let idleUsers = 0;
  let neverScannedUsers = 0;
  let staleUsers = 0;
  let latestTick: {
    userId: number;
    source: AutomationDiagnosticsSource;
    status: AutomationDiagnosticsSnapshot["lastTickStatus"];
    completedAt: string | null;
    updatedAt: string | null;
    activityAt: string | null;
  } | null = null;

  for (const userId of userIds) {
    let snapshot: AutomationDiagnosticsSnapshot;
    try {
      snapshot = await getAutomationDiagnosticsSnapshot(userId);
    } catch (error) {
      console.warn(
        `[Automation] Failed to read diagnostics snapshot for user ${userId}:`,
        error
      );
      trackedUsers += 1;
      errorUsers += 1;
      continue;
    }
    let jobs: AutomationJobLog = [];
    let evaluations: AutomationEvaluationLog = [];

    try {
      jobs = await getAutomationJobs(userId);
    } catch (error) {
      console.warn(
        `[Automation] Failed to read job history for user ${userId}:`,
        error
      );
    }

    try {
      evaluations = await getAutomationEvaluations(userId);
    } catch (error) {
      console.warn(
        `[Automation] Failed to read evaluation history for user ${userId}:`,
        error
      );
    }

    const sourceRecordIds = Array.from(
      new Set(
        [...jobs, ...evaluations]
          .map(item => item.sourceRecordId)
          .filter((recordId): recordId is number => recordId != null)
      )
    );
    let sourceRecordsById = new Map<
      number,
      { title: string; recordType: string | null }
    >();

    if (sourceRecordIds.length > 0) {
      try {
        sourceRecordsById = buildAutomationActivitySourceRecordIndex(
          await db.getCustomRecordsByIds(userId, sourceRecordIds)
        );
      } catch (error) {
        console.warn(
          `[Automation] Failed to read source records for user ${userId}:`,
          error
        );
      }
    }

    const activityAt = getAutomationSnapshotActivityAt(snapshot);
    const hasScanRecord = Boolean(activityAt);

    if (activityAt) {
      const scanBuckets = recordActivityUser(activityWindows, activityAt, userId);
      if (snapshot.lastTickStatus === "ok" || snapshot.lastTickStatus === "error") {
        scanBuckets.forEach(bucket => {
          if (snapshot.lastTickStatus === "ok") {
            bucket.scanOkCount += 1;
          } else {
            bucket.scanErrorCount += 1;
          }
        });
        pushAutomationActivityEvent(activityEvents, {
          id: `scan:${userId}:${activityAt}`,
          kind:
            snapshot.lastTickStatus === "ok" ? "scan-ok" : "scan-error",
          severity:
            snapshot.lastTickStatus === "ok" ? "success" : "error",
          userId,
          scanSource: snapshot.lastTickSource,
          ownerStatus: runtime.ownershipStatus,
          ownerSource: runtime.ownerSource,
          ruleId: null,
          jobId: null,
          evaluationId: null,
          runId: null,
          sourceRecordId: null,
          sourceRecordTitle: null,
          sourceRecordType: null,
          sourceRuleKind: null,
          label: "最近扫描快照",
          summary:
            snapshot.lastTickStatus === "ok"
              ? "最近一次自动化扫描完成"
              : snapshot.lastTickError || "最近一次自动化扫描失败",
          occurredAt: activityAt,
        });
      }
    }

    for (const job of jobs) {
      const jobOccurredAt =
        job.completedAt ?? job.updatedAt ?? job.startedAt ?? job.createdAt;
      const jobBuckets = recordActivityUser(activityWindows, jobOccurredAt, userId);
      jobBuckets.forEach(bucket => {
        if (job.status === "completed") {
          bucket.completedJobs += 1;
        } else if (job.status === "failed") {
          bucket.failedJobs += 1;
        }
      });

      if (jobBuckets.length > 0 && (job.status === "completed" || job.status === "failed")) {
        const sourceRecord =
          job.sourceRecordId != null
            ? sourceRecordsById.get(job.sourceRecordId) ?? null
            : null;
        pushAutomationActivityEvent(activityEvents, {
          id: `job:${job.id}`,
          kind:
            job.status === "completed" ? "job-completed" : "job-failed",
          severity:
            job.status === "completed" ? "success" : "error",
          userId,
          scanSource: null,
          ownerStatus: null,
          ownerSource: null,
          ruleId: job.ruleId,
          jobId: job.id,
          evaluationId: null,
          runId: job.runId ?? null,
          sourceRecordId: job.sourceRecordId ?? null,
          sourceRecordTitle: sourceRecord?.title ?? null,
          sourceRecordType: sourceRecord?.recordType ?? null,
          sourceRuleKind: job.sourceRuleKind ?? null,
          label: job.label,
          summary:
            job.status === "completed"
              ? job.resultSummary || "任务已完成"
              : job.error || "任务执行失败",
          occurredAt: jobOccurredAt,
        });
      }
    }

    for (const evaluation of evaluations) {
      const evaluationOccurredAt =
        evaluation.triggeredAt ?? evaluation.updatedAt ?? evaluation.createdAt;
      const evaluationBuckets = recordActivityUser(
        activityWindows,
        evaluationOccurredAt,
        userId
      );
      evaluationBuckets.forEach(bucket => {
        if (evaluation.outcome === "enqueued") {
          bucket.enqueuedEvaluations += 1;
        } else {
          bucket.skippedEvaluations += 1;
        }
      });

      if (evaluationBuckets.length > 0) {
        const sourceRecord =
          evaluation.sourceRecordId != null
            ? sourceRecordsById.get(evaluation.sourceRecordId) ?? null
            : null;
        pushAutomationActivityEvent(activityEvents, {
          id: `evaluation:${evaluation.id}`,
          kind:
            evaluation.outcome === "enqueued"
              ? "evaluation-enqueued"
              : "evaluation-skipped",
          severity:
            evaluation.outcome === "enqueued" ? "info" : "warning",
          userId,
          scanSource: null,
          ownerStatus: null,
          ownerSource: null,
          ruleId: evaluation.ruleId,
          jobId: null,
          evaluationId: evaluation.id,
          runId: null,
          sourceRecordId: evaluation.sourceRecordId ?? null,
          sourceRecordTitle: sourceRecord?.title ?? null,
          sourceRecordType: sourceRecord?.recordType ?? null,
          sourceRuleKind: evaluation.sourceRuleKind ?? null,
          label: evaluation.label,
          summary: evaluation.summary,
          occurredAt: evaluationOccurredAt,
        });
      }
    }

    if (!hasScanRecord) {
      neverScannedUsers += 1;
      idleUsers += 1;
      continue;
    }

    trackedUsers += 1;

    switch (snapshot.lastTickStatus) {
      case "ok":
        okUsers += 1;
        break;
      case "error":
        errorUsers += 1;
        break;
      case "idle":
      default:
        idleUsers += 1;
        break;
    }

    const latestComparableAt = activityAt;
    if (
      latestComparableAt &&
      (!latestTick ||
        compareAutomationActivityAt(latestComparableAt, latestTick.activityAt) < 0)
    ) {
      latestTick = {
        userId,
        source: snapshot.lastTickSource,
        status: snapshot.lastTickStatus,
        completedAt: snapshot.lastTickCompletedAt,
        updatedAt: snapshot.updatedAt,
        activityAt: latestComparableAt,
      };
    }

    const staleAt = snapshot.lastTickCompletedAt ?? snapshot.updatedAt;
    if (staleAt) {
      const staleTime = new Date(staleAt).getTime();
      if (Number.isFinite(staleTime) && staleTime <= staleThreshold) {
        staleUsers += 1;
      }
    }
  }

  return automationSystemHealthSchema.parse({
    runtime,
    totalUsers: userIds.length,
    trackedUsers,
    okUsers,
    errorUsers,
    idleUsers,
    neverScannedUsers,
    staleUsers,
    latestTick: latestTick
      ? {
          userId: latestTick.userId,
          source: latestTick.source,
          status: latestTick.status,
          completedAt: latestTick.completedAt,
          updatedAt: latestTick.updatedAt,
        }
      : null,
    activity: buildAutomationActivityOverview({
      windows: activityWindows,
      events: activityEvents,
    }),
  });
}

export async function enqueueAutomationRuleNow(userId: number, ruleId: string) {
  try {
    return await db.withAutomationUserLock(
      userId,
      async () => {
        let rules = await getAutomationRules(userId);
        const rule = rules.find(item => item.id === ruleId);
        if (!rule) {
          throw new Error("Automation rule not found");
        }

        const jobs = await getAutomationJobs(userId);
        const job = createJobFromRule({
          rule,
          triggerSource: "manual",
          triggerKey: `manual:${Date.now()}`,
          scheduledFor: nowIso(),
        });

        await saveAutomationJobsSetting(
          userId,
          automationJobLogSchema.parse([job, ...jobs])
        );
        const evaluations = await getAutomationEvaluations(userId);
        const metadata = buildAutomationEvaluationMetadata(rule, "enqueued");
        await saveAutomationEvaluationsSetting(
          userId,
          upsertAutomationEvaluations(evaluations, [
            {
              rule,
              triggerSource: "manual",
              outcome: "enqueued",
              eventKey: job.triggerKey,
              scheduledFor: null,
              triggeredAt: job.triggeredAt ?? job.createdAt,
              reasonCode: metadata.reasonCode,
              details: metadata.details,
              summary: metadata.summary,
            },
          ])
        );

        rules = updateRuleRunStateLocked(rules, rule.id, current => ({
          ...current,
          lastTriggeredAt: nowIso(),
          updatedAt: nowIso(),
        }));
        await saveAutomationRulesSetting(userId, rules);
        await runPendingJobsForUserLocked(userId);
        return job;
      },
      {
        timeoutSeconds: AUTOMATION_INTERACTIVE_LOCK_TIMEOUT_SECONDS,
      }
    );
  } catch (error) {
    throw normalizeAutomationBusyError(error);
  }
}

export async function processAutomationForUser(
  userId: number,
  now = new Date(),
  source: AutomationDiagnosticsSource = "manual-scan"
) {
  const startedAt = nowIso();
  const shouldSkipWhenBusy = source !== "manual-scan";

  try {
    await db.withAutomationUserLock(
      userId,
      async () => {
        try {
          const enqueueMetrics = await enqueueDueJobsForUserLocked(userId, now);
          const runMetrics = await runPendingJobsForUserLocked(userId);
          await saveAutomationDiagnosticsSnapshot(userId, {
            lastTickSource: source,
            lastTickStatus: "ok",
            lastTickStartedAt: startedAt,
            lastTickCompletedAt: nowIso(),
            lastTickError: null,
            lastTickSummary: {
              ...enqueueMetrics,
              completedJobs: runMetrics.completedJobs,
              failedJobs: runMetrics.failedJobs,
            },
            updatedAt: nowIso(),
          });
        } catch (error) {
          await saveAutomationDiagnosticsSnapshot(userId, {
            lastTickSource: source,
            lastTickStatus: "error",
            lastTickStartedAt: startedAt,
            lastTickCompletedAt: nowIso(),
            lastTickError: error instanceof Error ? error.message : String(error),
            lastTickSummary: createEmptyAutomationTickSummary(),
            updatedAt: nowIso(),
          });
          throw error;
        }
      },
      shouldSkipWhenBusy
        ? {
            timeoutSeconds: 0,
            onUnavailable: async () => undefined,
          }
        : {
            timeoutSeconds: AUTOMATION_INTERACTIVE_LOCK_TIMEOUT_SECONDS,
          }
    );
  } catch (error) {
    throw normalizeAutomationBusyError(error);
  }
}

export async function processAutomationTick(
  now = new Date(),
  source: AutomationDiagnosticsSource = ENV.useLocalServerData
    ? "embedded-local"
    : "embedded-server"
) {
  if (schedulerBusy) return;
  schedulerBusy = true;
  try {
    const hasOwnership = await ensureSchedulerOwnership(source);
    if (!hasOwnership) return;

    const userIds = await db.listUserIds();
    for (const userId of userIds) {
      try {
        await processAutomationForUser(userId, now, source);
      } catch (error) {
        console.warn(
          `[Automation] Failed to process user ${userId}:`,
          error
        );
      }
    }
  } finally {
    schedulerBusy = false;
  }
}

function queueAutomationTick(
  now: Date,
  source: AutomationDiagnosticsSource
) {
  if (schedulerBusy) return;
  const tickPromise = processAutomationTick(now, source);
  schedulerTickPromise = tickPromise.finally(() => {
    if (schedulerTickPromise === tickPromise) {
      schedulerTickPromise = null;
    }
  });
}

export function startAutomationScheduler(input?: {
  force?: boolean;
  source?: AutomationDiagnosticsSource;
}) {
  if (schedulerStarted) return false;
  if (!input?.force && !ENV.automationSchedulerEmbedded) return false;
  schedulerStarted = true;
  const source =
    input?.source ??
    (ENV.useLocalServerData ? "embedded-local" : "embedded-server");
  queueAutomationTick(new Date(), source);
  schedulerTimer = setInterval(() => {
    queueAutomationTick(new Date(), source);
  }, AUTOMATION_TICK_MS);
  return true;
}

export async function stopAutomationScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  schedulerStarted = false;
  const activeTick = schedulerTickPromise;
  if (activeTick) {
    try {
      await activeTick;
    } catch (error) {
      console.warn("[Automation] Scheduler tick stopped after error:", error);
    }
  }
  await releaseSchedulerOwnership();
}

export function startAutomationWorker() {
  return startAutomationScheduler({
    force: true,
    source: "worker",
  });
}
