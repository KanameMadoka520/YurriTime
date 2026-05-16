import { z } from "zod";

function isValidAutomationTime(value: string) {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return (
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59
  );
}

export const automationFeatureSchema = z.enum([
  "review",
  "planning",
  "alerts",
  "workflow",
]);
export type AutomationFeature = z.infer<typeof automationFeatureSchema>;

export const automationAiOperationModeSchema = z.enum([
  "legacy",
  "learning-plan",
]);
export type AutomationAiOperationMode = z.infer<
  typeof automationAiOperationModeSchema
>;

export const automationScheduleTypeSchema = z.enum(["daily", "weekly"]);
export type AutomationScheduleType = z.infer<
  typeof automationScheduleTypeSchema
>;

export const automationConditionTypeSchema = z.enum([
  "none",
  "pending-ai-approvals-at-least",
  "stale-ai-approvals-at-least",
  "completed-pomodoros-below",
  "sleep-hours-below",
  "custom-records-below",
  "memory-tag-present",
  "pinned-memory-tag-present",
]);
export type AutomationConditionType = z.infer<
  typeof automationConditionTypeSchema
>;

export const automationConditionWindowSchema = z.enum(["today", "week"]);
export type AutomationConditionWindow = z.infer<
  typeof automationConditionWindowSchema
>;

export const automationJobStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
]);
export type AutomationJobStatus = z.infer<typeof automationJobStatusSchema>;

export const automationTriggerSourceSchema = z.enum(["schedule", "manual"]);
export type AutomationTriggerSource = z.infer<
  typeof automationTriggerSourceSchema
>;

export const automationDiagnosticsSourceSchema = z.enum([
  "embedded-local",
  "embedded-server",
  "worker",
  "manual-scan",
  "unknown",
]);
export type AutomationDiagnosticsSource = z.infer<
  typeof automationDiagnosticsSourceSchema
>;

export const automationDiagnosticsStatusSchema = z.enum([
  "idle",
  "ok",
  "error",
]);
export type AutomationDiagnosticsStatus = z.infer<
  typeof automationDiagnosticsStatusSchema
>;

export const automationOwnershipStatusSchema = z.enum([
  "self",
  "other",
  "none",
  "unknown",
]);
export type AutomationOwnershipStatus = z.infer<
  typeof automationOwnershipStatusSchema
>;

export const automationEvaluationOutcomeSchema = z.enum([
  "enqueued",
  "skipped-disabled",
  "skipped-condition-failed",
  "skipped-duplicate",
]);
export type AutomationEvaluationOutcome = z.infer<
  typeof automationEvaluationOutcomeSchema
>;

export const automationRuleSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(128),
  enabled: z.boolean().default(true),
  aiOperationMode: automationAiOperationModeSchema.optional(),
  sourceKind: z.enum(["project"]).optional(),
  sourceRecordId: z.number().int().positive().optional(),
  sourceRuleKind: z.enum(["planning", "workflow"]).optional(),
  feature: automationFeatureSchema,
  scheduleType: automationScheduleTypeSchema.default("daily"),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  weekday: z.number().int().min(0).max(6).nullable().default(null),
  conditionType: automationConditionTypeSchema.default("none"),
  conditionThreshold: z.number().min(0).max(999).default(1),
  conditionWindow: automationConditionWindowSchema.default("today"),
  conditionTag: z.string().trim().max(32).default(""),
  reviewPeriod: z.enum(["week", "month"]).default("week"),
  focus: z.string().trim().max(500).default(""),
  planHorizon: z.enum(["day", "week"]).default("week"),
  planGoal: z.string().trim().max(2000).default(""),
  workflowPeriod: z.enum(["week", "month"]).default("week"),
  workflowHorizon: z.enum(["day", "week"]).default("week"),
  workflowObjective: z.string().trim().max(2000).default(""),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  lastTriggeredAt: z.string().nullable().default(null),
  lastCompletedAt: z.string().nullable().default(null),
});
export type AutomationRule = z.infer<typeof automationRuleSchema>;

export const automationRulesSchema = z.array(automationRuleSchema).max(32);
export type AutomationRules = z.infer<typeof automationRulesSchema>;

export const automationRuleInputSchema = automationRuleSchema.superRefine(
  (rule, ctx) => {
    if (!isValidAutomationTime(rule.time)) {
      ctx.addIssue({
        code: "custom",
        path: ["time"],
        message: "Automation time must be within 00:00 to 23:59",
      });
    }

    if (rule.scheduleType === "weekly" && rule.weekday == null) {
      ctx.addIssue({
        code: "custom",
        path: ["weekday"],
        message: "Weekly automation rules require a weekday",
      });
    }

    if (rule.sourceKind === "project") {
      if (rule.sourceRecordId == null) {
        ctx.addIssue({
          code: "custom",
          path: ["sourceRecordId"],
          message: "Project automation rules require a source record id",
        });
      }

      if (rule.sourceRuleKind == null) {
        ctx.addIssue({
          code: "custom",
          path: ["sourceRuleKind"],
          message: "Project automation rules require a source rule kind",
        });
      }

      if (
        rule.sourceRuleKind &&
        (rule.feature !== "planning" && rule.feature !== "workflow")
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["feature"],
          message:
            "Project automation rule source kinds only support planning or workflow features",
        });
      }

      if (rule.sourceRuleKind && rule.feature !== rule.sourceRuleKind) {
        ctx.addIssue({
          code: "custom",
          path: ["sourceRuleKind"],
          message: "Project automation rule source kind must match feature",
        });
      }
    }
  }
);

export const automationRulesInputSchema = z
  .array(automationRuleInputSchema)
  .max(32)
  .superRefine((rules, ctx) => {
    const seenIds = new Set<string>();

    rules.forEach((rule, index) => {
      if (seenIds.has(rule.id)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "id"],
          message: "Automation rule ids must be unique",
        });
        return;
      }

      seenIds.add(rule.id);
    });
  });

export const automationRuleDraftSchema = z.object({
  label: z.string().trim().min(1).max(128),
  feature: automationFeatureSchema,
  aiOperationMode: automationAiOperationModeSchema.optional(),
  scheduleType: automationScheduleTypeSchema.default("weekly"),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  weekday: z.number().int().min(0).max(6).nullable().default(null),
  conditionType: automationConditionTypeSchema.default("none"),
  conditionThreshold: z.number().min(0).max(999).default(1),
  conditionWindow: automationConditionWindowSchema.default("today"),
  conditionTag: z.string().trim().max(32).default(""),
  reviewPeriod: z.enum(["week", "month"]).default("week"),
  focus: z.string().trim().max(500).default(""),
  planHorizon: z.enum(["day", "week"]).default("week"),
  planGoal: z.string().trim().max(2000).default(""),
  workflowPeriod: z.enum(["week", "month"]).default("week"),
  workflowHorizon: z.enum(["day", "week"]).default("week"),
  workflowObjective: z.string().trim().max(2000).default(""),
});
export type AutomationRuleDraft = z.infer<typeof automationRuleDraftSchema>;

export const learningAutomationRecommendationKindSchema = z.enum([
  "plan-review",
  "memory-review",
  "risk-guardrail",
]);
export type LearningAutomationRecommendationKind = z.infer<
  typeof learningAutomationRecommendationKindSchema
>;

export const learningAutomationRecommendationStatusSchema = z.enum([
  "draft",
  "approved",
  "dismissed",
  "applied",
]);
export type LearningAutomationRecommendationStatus = z.infer<
  typeof learningAutomationRecommendationStatusSchema
>;

export const learningAutomationRecommendationSchema = z.object({
  id: z.string().min(1).max(64),
  draftId: z.string().min(1).max(64),
  planId: z.string().min(1).max(64).nullable().default(null),
  kind: learningAutomationRecommendationKindSchema,
  status: learningAutomationRecommendationStatusSchema.default("draft"),
  title: z.string().trim().min(1).max(160),
  reason: z.string().trim().min(1).max(500),
  sourceAgentId: z.string().min(1).max(64).nullable().default(null),
  governanceActionId: z.string().min(1).max(64).nullable().default(null),
  ruleDraft: automationRuleDraftSchema,
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
  appliedRuleId: z.string().min(1).max(64).nullable().default(null),
  appliedAt: z.string().min(1).max(64).nullable().default(null),
  undoneAt: z.string().min(1).max(64).nullable().default(null),
});
export type LearningAutomationRecommendation = z.infer<
  typeof learningAutomationRecommendationSchema
>;

export const learningAutomationRecommendationsSchema = z
  .array(learningAutomationRecommendationSchema)
  .max(48)
  .default([]);
export type LearningAutomationRecommendations = z.infer<
  typeof learningAutomationRecommendationsSchema
>;

export const automationJobRecordSchema = z.object({
  id: z.string().min(1).max(64),
  ruleId: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(128),
  feature: automationFeatureSchema,
  sourceKind: z.enum(["project"]).optional(),
  sourceRecordId: z.number().int().positive().optional(),
  sourceRuleKind: z.enum(["planning", "workflow"]).optional(),
  triggerSource: automationTriggerSourceSchema,
  triggerKey: z.string().trim().min(1).max(128),
  scheduledFor: z.string().min(1),
  triggeredAt: z.string().nullable().optional(),
  status: automationJobStatusSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  startedAt: z.string().nullable().default(null),
  completedAt: z.string().nullable().default(null),
  error: z.string().nullable().default(null),
  runId: z.string().nullable().default(null),
  resultSummary: z.string().max(4000).default(""),
});
export type AutomationJobRecord = z.infer<typeof automationJobRecordSchema>;

export const automationJobLogSchema = z
  .array(automationJobRecordSchema)
  .max(120);
export type AutomationJobLog = z.infer<typeof automationJobLogSchema>;

export const automationEvaluationRecordSchema = z.object({
  id: z.string().min(1).max(64),
  ruleId: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(128),
  feature: automationFeatureSchema,
  sourceKind: z.enum(["project"]).optional(),
  sourceRecordId: z.number().int().positive().optional(),
  sourceRuleKind: z.enum(["planning", "workflow"]).optional(),
  triggerSource: automationTriggerSourceSchema.default("schedule"),
  outcome: automationEvaluationOutcomeSchema,
  eventKey: z.string().trim().min(1).max(128),
  scheduledFor: z.string().nullable().default(null),
  triggeredAt: z.string().nullable().optional(),
  reasonCode: z.string().trim().max(64).nullable().default(null),
  details: z
    .object({
      conditionType: automationConditionTypeSchema.optional(),
      conditionThreshold: z.number().min(0).max(999).optional(),
      conditionWindow: automationConditionWindowSchema.optional(),
      conditionTag: z.string().trim().max(32).optional(),
    })
    .passthrough()
    .default({}),
  summary: z.string().trim().max(500).default(""),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type AutomationEvaluationRecord = z.infer<
  typeof automationEvaluationRecordSchema
>;

export const automationEvaluationLogSchema = z
  .array(automationEvaluationRecordSchema)
  .max(240);
export type AutomationEvaluationLog = z.infer<
  typeof automationEvaluationLogSchema
>;

export const automationTickSummarySchema = z.object({
  scannedRules: z.number().int().min(0).default(0),
  dueRules: z.number().int().min(0).default(0),
  enqueuedJobs: z.number().int().min(0).default(0),
  skippedDisabled: z.number().int().min(0).default(0),
  skippedConditionFailed: z.number().int().min(0).default(0),
  skippedDuplicate: z.number().int().min(0).default(0),
  completedJobs: z.number().int().min(0).default(0),
  failedJobs: z.number().int().min(0).default(0),
});
export type AutomationTickSummary = z.infer<
  typeof automationTickSummarySchema
>;

export const automationDiagnosticsSnapshotSchema = z.object({
  lastTickSource: automationDiagnosticsSourceSchema.default("unknown"),
  lastTickStatus: automationDiagnosticsStatusSchema.default("idle"),
  lastTickStartedAt: z.string().nullable().default(null),
  lastTickCompletedAt: z.string().nullable().default(null),
  lastTickError: z.string().nullable().default(null),
  lastTickSummary: automationTickSummarySchema.default({
    scannedRules: 0,
    dueRules: 0,
    enqueuedJobs: 0,
    skippedDisabled: 0,
    skippedConditionFailed: 0,
    skippedDuplicate: 0,
    completedJobs: 0,
    failedJobs: 0,
  }),
  updatedAt: z.string().nullable().default(null),
});
export type AutomationDiagnosticsSnapshot = z.infer<
  typeof automationDiagnosticsSnapshotSchema
>;

export const automationSchedulerRuntimeBaseSchema = z.object({
  embeddedEnabled: z.boolean().default(false),
  started: z.boolean().default(false),
  busy: z.boolean().default(false),
  tickIntervalMs: z.number().int().positive().default(60_000),
  storageMode: z.enum(["local-server", "database"]).default("local-server"),
});
export type AutomationSchedulerRuntimeBase = z.infer<
  typeof automationSchedulerRuntimeBaseSchema
>;

export const automationSchedulerOwnerSummarySchema = z.object({
  status: automationOwnershipStatusSchema.default("unknown"),
  source: automationDiagnosticsSourceSchema.nullable().default(null),
  observedAt: z.string().nullable().default(null),
  label: z.string().trim().max(128).nullable().default(null),
  connectionId: z.string().trim().max(128).nullable().default(null),
});
export type AutomationSchedulerOwnerSummary = z.infer<
  typeof automationSchedulerOwnerSummarySchema
>;

export const automationSchedulerRuntimeSchema = automationSchedulerRuntimeBaseSchema.extend({
  owner: automationSchedulerOwnerSummarySchema,
  ownershipStatus: automationOwnershipStatusSchema.default("unknown"),
  ownerSource: automationDiagnosticsSourceSchema.nullable().default(null),
  ownerObservedAt: z.string().nullable().default(null),
  ownerLabel: z.string().trim().max(128).nullable().default(null),
});
export type AutomationSchedulerRuntime = z.infer<
  typeof automationSchedulerRuntimeSchema
>;

export const automationSchedulerRuntimeSummarySchema =
  automationSchedulerRuntimeBaseSchema;
export type AutomationSchedulerRuntimeSummary = z.infer<
  typeof automationSchedulerRuntimeSummarySchema
>;

export const automationDiagnosticsSchema = z.object({
  snapshot: automationDiagnosticsSnapshotSchema,
  runtime: automationSchedulerRuntimeSchema,
});
export type AutomationDiagnostics = z.infer<
  typeof automationDiagnosticsSchema
>;

export const automationSystemLatestTickSchema = z.object({
  userId: z.number().int().positive().nullable().default(null),
  source: automationDiagnosticsSourceSchema.default("unknown"),
  status: automationDiagnosticsStatusSchema.default("idle"),
  completedAt: z.string().nullable().default(null),
  updatedAt: z.string().nullable().default(null),
});
export type AutomationSystemLatestTick = z.infer<
  typeof automationSystemLatestTickSchema
>;

export const automationActivityEventSeveritySchema = z.enum([
  "info",
  "success",
  "warning",
  "error",
]);
export type AutomationActivityEventSeverity = z.infer<
  typeof automationActivityEventSeveritySchema
>;

export const automationActivityEventKindSchema = z.enum([
  "scan-ok",
  "scan-error",
  "job-completed",
  "job-failed",
  "evaluation-enqueued",
  "evaluation-skipped",
]);
export type AutomationActivityEventKind = z.infer<
  typeof automationActivityEventKindSchema
>;

export const automationActivityWindowKeySchema = z.enum(["24h", "7d", "30d"]);
export type AutomationActivityWindowKey = z.infer<
  typeof automationActivityWindowKeySchema
>;

export const automationActivityBucketGranularitySchema = z.enum([
  "hour",
  "day",
]);
export type AutomationActivityBucketGranularity = z.infer<
  typeof automationActivityBucketGranularitySchema
>;

export const automationActivityBucketSchema = z.object({
  bucketStartAt: z.string().min(1),
  granularity: automationActivityBucketGranularitySchema,
  activeUsers: z.number().int().min(0).default(0),
  scanOkCount: z.number().int().min(0).default(0),
  scanErrorCount: z.number().int().min(0).default(0),
  enqueuedEvaluations: z.number().int().min(0).default(0),
  skippedEvaluations: z.number().int().min(0).default(0),
  completedJobs: z.number().int().min(0).default(0),
  failedJobs: z.number().int().min(0).default(0),
});
export type AutomationActivityBucket = z.infer<
  typeof automationActivityBucketSchema
>;

export const automationActivityWindowSchema = z.object({
  key: automationActivityWindowKeySchema,
  title: z.string().trim().min(1).max(32),
  granularity: automationActivityBucketGranularitySchema,
  buckets: z.array(automationActivityBucketSchema).max(48).default([]),
});
export type AutomationActivityWindow = z.infer<
  typeof automationActivityWindowSchema
>;

export const automationActivityEventSchema = z.object({
  id: z.string().min(1).max(128),
  kind: automationActivityEventKindSchema,
  severity: automationActivityEventSeveritySchema.default("info"),
  userId: z.number().int().positive().nullable().default(null),
  scanSource: automationDiagnosticsSourceSchema.nullable().default(null),
  ownerStatus: automationOwnershipStatusSchema.nullable().default(null),
  ownerSource: automationDiagnosticsSourceSchema.nullable().default(null),
  ruleId: z.string().min(1).max(64).nullable().default(null),
  jobId: z.string().min(1).max(64).nullable().default(null),
  evaluationId: z.string().min(1).max(64).nullable().default(null),
  runId: z.string().min(1).max(64).nullable().default(null),
  sourceRecordId: z.number().int().positive().nullable().default(null),
  sourceRecordTitle: z.string().trim().min(1).max(256).nullable().default(null),
  sourceRecordType: z.string().trim().min(1).max(64).nullable().default(null),
  sourceRuleKind: z.enum(["planning", "workflow"]).nullable().optional(),
  label: z.string().trim().min(1).max(160),
  summary: z.string().trim().max(500).default(""),
  occurredAt: z.string().min(1),
});
export type AutomationActivityEvent = z.infer<
  typeof automationActivityEventSchema
>;

export const automationActivityOverviewSchema = z.object({
  windows: z.array(automationActivityWindowSchema).max(3).default([]),
  recentEvents: z.array(automationActivityEventSchema).max(48).default([]),
});
export type AutomationActivityOverview = z.infer<
  typeof automationActivityOverviewSchema
>;

export const automationSystemHealthSchema = z.object({
  runtime: automationSchedulerRuntimeSchema,
  totalUsers: z.number().int().min(0).default(0),
  trackedUsers: z.number().int().min(0).default(0),
  okUsers: z.number().int().min(0).default(0),
  errorUsers: z.number().int().min(0).default(0),
  idleUsers: z.number().int().min(0).default(0),
  neverScannedUsers: z.number().int().min(0).default(0),
  staleUsers: z.number().int().min(0).default(0),
  latestTick: automationSystemLatestTickSchema.nullable().default(null),
  activity: automationActivityOverviewSchema.default({
    windows: [],
    recentEvents: [],
  }),
});
export type AutomationSystemHealth = z.infer<
  typeof automationSystemHealthSchema
>;
