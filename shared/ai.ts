import { z } from "zod";
import {
  learningMemoryAssetSchema,
  learningMemoryAssetsSchema,
} from "./aiMemory";
import {
  learningAutomationRecommendationSchema,
  learningAutomationRecommendationsSchema,
} from "./automation";

export const aiProviderTypeSchema = z.enum([
  "openai-responses",
  "openai-chat-completions",
  "openai-completions",
  "openai-compatible-chat",
  "anthropic-messages",
  "ollama-chat",
  "ollama-openai-chat",
]);

export type AiProviderType = z.infer<typeof aiProviderTypeSchema>;

export const aiConfigSchema = z.object({
  enabled: z.boolean().default(false),
  providerType: aiProviderTypeSchema.default("openai-compatible-chat"),
  providerLabel: z.string().trim().max(64).default("Custom"),
  baseUrl: z.string().trim().max(512).default(""),
  apiKey: z.string().trim().max(512).default(""),
  model: z.string().trim().max(128).default(""),
  anthropicVersion: z.string().trim().max(32).default("2023-06-01"),
  extraHeadersJson: z.string().max(4000).default(""),
  systemPrompt: z.string().max(4000).default(""),
  temperature: z.number().min(0).max(2).default(0.2),
});

export type AiConfig = z.infer<typeof aiConfigSchema>;

export const aiConfigInputSchema = aiConfigSchema.extend({
  apiKey: z.string().trim().max(512).optional(),
});

export type AiConfigInput = z.infer<typeof aiConfigInputSchema>;

export const aiProviderProfileIdSchema = z.string().trim().min(1).max(64);

export const aiProviderProfileSchema = aiConfigSchema.extend({
  id: aiProviderProfileIdSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type AiProviderProfile = z.infer<typeof aiProviderProfileSchema>;

export const aiProviderRouteScopeSchema = z.enum([
  "configTest",
  "preview",
  "records",
  "analysis",
  "review",
  "planning",
  "memory",
  "alerts",
  "workflow",
]);

export type AiProviderRouteScope = z.infer<typeof aiProviderRouteScopeSchema>;

export const aiProviderRoutingPreferencesSchema = z.object({
  configTest: aiProviderProfileIdSchema.nullable().default(null),
  preview: aiProviderProfileIdSchema.nullable().default(null),
  records: aiProviderProfileIdSchema.nullable().default(null),
  analysis: aiProviderProfileIdSchema.nullable().default(null),
  review: aiProviderProfileIdSchema.nullable().default(null),
  planning: aiProviderProfileIdSchema.nullable().default(null),
  memory: aiProviderProfileIdSchema.nullable().default(null),
  alerts: aiProviderProfileIdSchema.nullable().default(null),
  workflow: aiProviderProfileIdSchema.nullable().default(null),
});

export type AiProviderRoutingPreferences = z.infer<
  typeof aiProviderRoutingPreferencesSchema
>;

export const aiProviderConfigImportModeSchema = z.enum([
  "replace",
  "merge",
]);

export type AiProviderConfigImportMode = z.infer<
  typeof aiProviderConfigImportModeSchema
>;

const AI_PROVIDER_ROUTING_PREFERENCES_DEFAULT = {
  configTest: null,
  preview: null,
  records: null,
  analysis: null,
  review: null,
  planning: null,
  memory: null,
  alerts: null,
  workflow: null,
} as const;

export const aiConfigProfilesStateSchema = z.object({
  version: z.literal(2).default(2),
  activeProfileId: aiProviderProfileIdSchema.nullable().default(null),
  fallbackProfileIds: z.array(aiProviderProfileIdSchema).max(4).default([]),
  routingPreferences: aiProviderRoutingPreferencesSchema.default(
    AI_PROVIDER_ROUTING_PREFERENCES_DEFAULT
  ),
  profiles: z.array(aiProviderProfileSchema).max(12).default([]),
});

export type AiConfigProfilesState = z.infer<typeof aiConfigProfilesStateSchema>;

export const aiConfigUpsertInputSchema = aiConfigInputSchema.extend({
  action: z.literal("upsert").default("upsert"),
  profileId: aiProviderProfileIdSchema.optional(),
});

export const aiConfigSetPrimaryInputSchema = z.object({
  action: z.literal("set-primary"),
  profileId: aiProviderProfileIdSchema,
});

export const aiConfigSetFallbacksInputSchema = z.object({
  action: z.literal("set-fallbacks"),
  fallbackProfileIds: z.array(aiProviderProfileIdSchema).max(4).default([]),
});

export const aiConfigDeleteProfileInputSchema = z.object({
  action: z.literal("delete-profile"),
  profileId: aiProviderProfileIdSchema,
});

export const aiConfigCloneProfileInputSchema = z.object({
  action: z.literal("clone-profile"),
  profileId: aiProviderProfileIdSchema,
});

export const aiConfigSetRoutingInputSchema = z.object({
  action: z.literal("set-routing"),
  routingPreferences: aiProviderRoutingPreferencesSchema,
});

export const aiProviderConfigPackageSchema = z.object({
  type: z.literal("yurritime-ai-provider-config"),
  version: z.literal(1),
  exportedAt: z.string().min(1),
  activeProfileId: aiProviderProfileIdSchema.nullable().default(null),
  fallbackProfileIds: z.array(aiProviderProfileIdSchema).max(4).default([]),
  routingPreferences: aiProviderRoutingPreferencesSchema,
  profiles: z.array(aiProviderProfileSchema).max(12).default([]),
});

export type AiProviderConfigPackage = z.infer<
  typeof aiProviderConfigPackageSchema
>;

export const aiConfigMutationInputSchema = z.union([
  aiConfigUpsertInputSchema,
  aiConfigSetPrimaryInputSchema,
  aiConfigSetFallbacksInputSchema,
  aiConfigDeleteProfileInputSchema,
  aiConfigCloneProfileInputSchema,
  aiConfigSetRoutingInputSchema,
]);

export type AiConfigMutationInput = z.input<
  typeof aiConfigMutationInputSchema
>;

export const aiConfigTestInputSchema = aiConfigInputSchema.extend({
  profileId: aiProviderProfileIdSchema.optional(),
});

export type AiConfigTestInput = z.input<typeof aiConfigTestInputSchema>;

type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = {
  [key: string]: JsonValue;
};

const jsonPrimitiveSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    jsonPrimitiveSchema,
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

export const jsonObjectSchema = z.record(z.string(), jsonValueSchema);

export const learningPlanHorizonSchema = z.enum(["day", "week", "month"]);
export type LearningPlanHorizon = z.infer<typeof learningPlanHorizonSchema>;

export const learningReviewWindowSchema = z.enum(["week", "month"]);
export type LearningReviewWindow = z.infer<typeof learningReviewWindowSchema>;

export const learningPlanDraftLifecycleStateSchema = z.enum([
  "draft",
  "validated",
  "approved",
  "executed",
  "replayed",
  "rejected",
  "undone",
]);
export type LearningPlanDraftLifecycleState = z.infer<
  typeof learningPlanDraftLifecycleStateSchema
>;

export const learningPlanStatusSchema = z.enum([
  "active",
  "superseded",
  "rolled_back",
  "archived",
]);
export type LearningPlanStatus = z.infer<typeof learningPlanStatusSchema>;

export const learningPlanStepModeSchema = z.enum([
  "study",
  "practice",
  "review",
  "rest",
  "project",
]);
export type LearningPlanStepMode = z.infer<typeof learningPlanStepModeSchema>;

export const learningMetricSourceSchema = z.enum([
  "contest",
  "problem",
  "pomodoro",
  "sleep",
  "custom-record",
  "schedule",
  "daily-goal",
  "memory",
  "manual",
]);
export type LearningMetricSource = z.infer<typeof learningMetricSourceSchema>;

export const learningAgentRoleSchema = z.enum([
  "planner",
  "memory-curator",
  "risk-assessor",
  "governance-coordinator",
]);
export type LearningAgentRole = z.infer<typeof learningAgentRoleSchema>;

export const learningAgentActionSchema = z.enum([
  "generate-plan",
  "curate-memory",
  "assess-risk",
  "review-governance",
]);
export type LearningAgentAction = z.infer<typeof learningAgentActionSchema>;

export const learningAgentExecutionStatusSchema = z.enum([
  "completed",
  "failed",
]);
export type LearningAgentExecutionStatus = z.infer<
  typeof learningAgentExecutionStatusSchema
>;

export const learningGovernanceResourceTypeSchema = z.enum([
  "draft",
  "plan",
  "risk",
  "memory",
  "automation",
  "agent-envelope",
  "governance-action",
]);
export type LearningGovernanceResourceType = z.infer<
  typeof learningGovernanceResourceTypeSchema
>;

export const learningGovernanceActionTypeSchema = z.enum([
  "approve-draft",
  "activate-plan",
  "review-risk",
  "review-memory",
  "review-automation",
  "replay-draft",
  "undo-plan",
]);
export type LearningGovernanceActionType = z.infer<
  typeof learningGovernanceActionTypeSchema
>;

export const learningGovernanceActionStatusSchema = z.enum([
  "pending",
  "approved",
  "executed",
  "dismissed",
  "undone",
]);
export type LearningGovernanceActionStatus = z.infer<
  typeof learningGovernanceActionStatusSchema
>;

export const learningRiskSeveritySchema = z.enum([
  "low",
  "medium",
  "high",
  "critical",
]);
export type LearningRiskSeverity = z.infer<typeof learningRiskSeveritySchema>;

export const learningRiskStatusSchema = z.enum([
  "open",
  "mitigating",
  "accepted",
  "closed",
]);
export type LearningRiskStatus = z.infer<typeof learningRiskStatusSchema>;

export const learningAuditActorSchema = z.enum([
  "user",
  "system",
  "planner",
  "memory-curator",
  "risk-assessor",
  "governance-coordinator",
]);
export type LearningAuditActor = z.infer<typeof learningAuditActorSchema>;

export const learningAuditEventTypeSchema = z.enum([
  "draft-created",
  "draft-validated",
  "draft-approved",
  "plan-activated",
  "plan-undone",
  "draft-replayed",
  "agent-failed",
  "governance-updated",
]);
export type LearningAuditEventType = z.infer<
  typeof learningAuditEventTypeSchema
>;

export const learningMutationActionSchema = z.enum([
  "generate-draft",
  "approve-draft",
  "activate-draft",
  "replay-draft",
  "apply-automation-recommendation",
  "resolve-governance-action",
  "undo-automation-recommendation",
  "undo-plan",
]);
export type LearningMutationAction = z.infer<
  typeof learningMutationActionSchema
>;

export const learningPlanWindowSchema = z.object({
  startDate: z.string().min(1).max(32),
  endDate: z.string().min(1).max(32),
  timezone: z.string().trim().min(1).max(64).default("Etc/UTC"),
});
export type LearningPlanWindow = z.infer<typeof learningPlanWindowSchema>;

export const learningPlanMetricSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(120),
  target: z.string().trim().min(1).max(64),
  unit: z.string().trim().max(32).default(""),
  source: learningMetricSourceSchema,
  notes: z.string().trim().max(280).default(""),
});
export type LearningPlanMetric = z.infer<typeof learningPlanMetricSchema>;

export const learningPlanStepSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  objective: z.string().trim().min(1).max(500),
  mode: learningPlanStepModeSchema,
  plannedDate: z.string().min(1).max(32),
  plannedMinutes: z.number().int().min(15).max(720).default(60),
  successSignal: z.string().trim().min(1).max(280),
  dependencies: z.array(z.string().min(1).max(64)).max(8).default([]),
  evidenceRecordTypes: z
    .array(z.string().trim().min(1).max(64))
    .max(8)
    .default([]),
  notes: z.string().trim().max(600).default(""),
});
export type LearningPlanStep = z.infer<typeof learningPlanStepSchema>;

export const learningReviewSignalSchema = z.object({
  metric: z.string().trim().min(1).max(64),
  detail: z.string().trim().min(1).max(280),
});
export type LearningReviewSignal = z.infer<typeof learningReviewSignalSchema>;

export const learningReviewSummarySchema = z.object({
  summary: z.string().trim().min(1).max(800),
  wins: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
  gaps: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
  signals: z.array(learningReviewSignalSchema).max(8).default([]),
});
export type LearningReviewSummary = z.infer<typeof learningReviewSummarySchema>;

export const learningPlanCoreSchema = z.object({
  title: z.string().trim().min(1).max(160),
  objective: z.string().trim().min(1).max(500),
  summary: z.string().trim().min(1).max(800),
  horizon: learningPlanHorizonSchema,
  reviewWindow: learningReviewWindowSchema,
  window: learningPlanWindowSchema,
  assumptions: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
  successMetrics: z.array(learningPlanMetricSchema).max(8).default([]),
  steps: z.array(learningPlanStepSchema).min(1).max(16),
});
export type LearningPlanCore = z.infer<typeof learningPlanCoreSchema>;

export const learningRiskDraftSchema = z.object({
  title: z.string().trim().min(1).max(128),
  severity: learningRiskSeveritySchema,
  summary: z.string().trim().min(1).max(400),
  triggerSignal: z.string().trim().min(1).max(240),
  mitigation: z.string().trim().min(1).max(400),
  ownerRole: learningAgentRoleSchema,
  relatedStepIds: z.array(z.string().min(1).max(64)).max(8).default([]),
});
export type LearningRiskDraft = z.infer<typeof learningRiskDraftSchema>;

export const learningRiskSchema = learningRiskDraftSchema.extend({
  id: z.string().min(1).max(64),
  draftId: z.string().min(1).max(64).nullable().default(null),
  planId: z.string().min(1).max(64).nullable().default(null),
  status: learningRiskStatusSchema.default("open"),
  governanceActionId: z.string().min(1).max(64).nullable().default(null),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
  closedAt: z.string().min(1).max(64).nullable().default(null),
});
export type LearningRisk = z.infer<typeof learningRiskSchema>;

export const learningRisksSchema = z
  .array(learningRiskSchema)
  .max(96)
  .default([]);
export type LearningRisks = z.infer<typeof learningRisksSchema>;

export const learningMemoryAssetDraftSchema = learningMemoryAssetSchema.omit({
  id: true,
  sourceDraftId: true,
  sourcePlanId: true,
  sourceAgentId: true,
  createdAt: true,
  updatedAt: true,
  lastAppliedAt: true,
});
export type LearningMemoryAssetDraft = z.infer<
  typeof learningMemoryAssetDraftSchema
>;

export const learningPlanDraftSchema = learningPlanCoreSchema.extend({
  id: z.string().min(1).max(64),
  state: learningPlanDraftLifecycleStateSchema,
  revision: z.number().int().min(1).default(1),
  idempotencyKey: z.string().trim().min(1).max(128),
  source: z.enum(["ai", "replay"]).default("ai"),
  sourceDraftId: z.string().min(1).max(64).nullable().default(null),
  review: learningReviewSummarySchema,
  riskIds: z.array(z.string().min(1).max(64)).max(12).default([]),
  memoryAssetIds: z.array(z.string().min(1).max(64)).max(12).default([]),
  automationRecommendationIds: z
    .array(z.string().min(1).max(64))
    .max(12)
    .default([]),
  governanceActionIds: z.array(z.string().min(1).max(64)).max(16).default([]),
  agentEnvelopeIds: z.array(z.string().min(1).max(64)).max(16).default([]),
  approvedAt: z.string().min(1).max(64).nullable().default(null),
  executedAt: z.string().min(1).max(64).nullable().default(null),
  rejectedAt: z.string().min(1).max(64).nullable().default(null),
  undoneAt: z.string().min(1).max(64).nullable().default(null),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
});
export type LearningPlanDraft = z.infer<typeof learningPlanDraftSchema>;

export const learningPlanDraftsSchema = z
  .array(learningPlanDraftSchema)
  .max(16)
  .default([]);
export type LearningPlanDrafts = z.infer<typeof learningPlanDraftsSchema>;

export const learningPlanSnapshotSchema = learningPlanCoreSchema.extend({
  id: z.string().min(1).max(64),
  sourceDraftId: z.string().min(1).max(64),
  version: z.number().int().min(1).default(1),
  status: learningPlanStatusSchema.default("active"),
  previousPlanId: z.string().min(1).max(64).nullable().default(null),
  supersededByPlanId: z.string().min(1).max(64).nullable().default(null),
  activatedAt: z.string().min(1).max(64),
  archivedAt: z.string().min(1).max(64).nullable().default(null),
  rolledBackAt: z.string().min(1).max(64).nullable().default(null),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
});
export type LearningPlanSnapshot = z.infer<typeof learningPlanSnapshotSchema>;

export const learningPlanSnapshotsSchema = z
  .array(learningPlanSnapshotSchema)
  .max(16)
  .default([]);
export type LearningPlanSnapshots = z.infer<typeof learningPlanSnapshotsSchema>;

export const learningAgentValidationIssueSchema = z.object({
  path: z.array(z.union([z.string(), z.number()])).max(12).default([]),
  severity: z.enum(["info", "warning", "error"]).default("error"),
  message: z.string().trim().min(1).max(280),
});
export type LearningAgentValidationIssue = z.infer<
  typeof learningAgentValidationIssueSchema
>;

export const learningAgentErrorSchema = z.object({
  code: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(400),
  retryable: z.boolean().default(false),
  details: jsonObjectSchema.nullable().default(null),
});
export type LearningAgentError = z.infer<typeof learningAgentErrorSchema>;

export const learningAgentDefinitionSchema = z.object({
  id: z.string().min(1).max(64),
  role: learningAgentRoleSchema,
  responsibility: z.string().trim().min(1).max(280),
  inputSchema: z.string().trim().min(1).max(64),
  outputSchema: z.string().trim().min(1).max(64),
  errorSchema: z.string().trim().min(1).max(64),
  validationRuleIds: z.array(z.string().min(1).max(64)).max(12).default([]),
  logFields: z.array(z.string().min(1).max(64)).max(24).default([]),
});
export type LearningAgentDefinition = z.infer<
  typeof learningAgentDefinitionSchema
>;

const learningAgentProviderSnapshotSchema = z.object({
  profileId: z.string().max(64).optional(),
  providerType: aiProviderTypeSchema,
  providerLabel: z.string().max(64),
  baseUrl: z.string().max(512),
  model: z.string().max(128),
  configFingerprint: z.string().max(128).default(""),
});

export const learningAgentEnvelopeSchema = z.object({
  id: z.string().min(1).max(64),
  traceId: z.string().min(1).max(64),
  workflowId: z.string().min(1).max(64),
  agent: learningAgentDefinitionSchema,
  action: learningAgentActionSchema,
  status: learningAgentExecutionStatusSchema,
  inputSchema: z.string().trim().min(1).max(64),
  inputPayload: jsonObjectSchema,
  outputSchema: z.string().trim().min(1).max(64).nullable().default(null),
  outputPayload: jsonObjectSchema.nullable().default(null),
  validation: z.object({
    passed: z.boolean().default(false),
    issues: z.array(learningAgentValidationIssueSchema).max(24).default([]),
  }),
  error: learningAgentErrorSchema.nullable().default(null),
  log: z.object({
    idempotencyKey: z.string().trim().max(128).default(""),
    routeScope: aiProviderRouteScopeSchema,
    startedAt: z.string().min(1).max(64),
    completedAt: z.string().min(1).max(64),
    durationMs: z.number().int().min(0).default(0),
    provider: learningAgentProviderSnapshotSchema.nullable().default(null),
  }),
  createdAt: z.string().min(1).max(64),
});
export type LearningAgentEnvelope = z.infer<typeof learningAgentEnvelopeSchema>;

export const learningAgentEnvelopesSchema = z
  .array(learningAgentEnvelopeSchema)
  .max(240)
  .default([]);
export type LearningAgentEnvelopes = z.infer<
  typeof learningAgentEnvelopesSchema
>;

export const learningGovernanceActionSchema = z.object({
  id: z.string().min(1).max(64),
  type: learningGovernanceActionTypeSchema,
  status: learningGovernanceActionStatusSchema.default("pending"),
  resourceType: learningGovernanceResourceTypeSchema,
  resourceId: z.string().min(1).max(64),
  draftId: z.string().min(1).max(64).nullable().default(null),
  planId: z.string().min(1).max(64).nullable().default(null),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(400),
  requiresApproval: z.boolean().default(true),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
  approvedAt: z.string().min(1).max(64).nullable().default(null),
  executedAt: z.string().min(1).max(64).nullable().default(null),
  undoneAt: z.string().min(1).max(64).nullable().default(null),
});
export type LearningGovernanceAction = z.infer<
  typeof learningGovernanceActionSchema
>;

export const learningGovernanceActionsSchema = z
  .array(learningGovernanceActionSchema)
  .max(96)
  .default([]);
export type LearningGovernanceActions = z.infer<
  typeof learningGovernanceActionsSchema
>;

export const learningAuditEventSchema = z.object({
  id: z.string().min(1).max(64),
  type: learningAuditEventTypeSchema,
  actor: learningAuditActorSchema,
  entityType: learningGovernanceResourceTypeSchema,
  entityId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().max(128).nullable().default(null),
  summary: z.string().trim().min(1).max(400),
  snapshot: jsonObjectSchema.nullable().default(null),
  createdAt: z.string().min(1).max(64),
  undoneAt: z.string().min(1).max(64).nullable().default(null),
});
export type LearningAuditEvent = z.infer<typeof learningAuditEventSchema>;

export const learningAuditLogSchema = z
  .array(learningAuditEventSchema)
  .max(240)
  .default([]);
export type LearningAuditLog = z.infer<typeof learningAuditLogSchema>;

export const learningMutationReceiptSchema = z.object({
  idempotencyKey: z.string().trim().min(1).max(128),
  action: learningMutationActionSchema,
  resourceType: learningGovernanceResourceTypeSchema,
  resourceId: z.string().min(1).max(64),
  responseSnapshot: jsonObjectSchema,
  createdAt: z.string().min(1).max(64),
});
export type LearningMutationReceipt = z.infer<
  typeof learningMutationReceiptSchema
>;

export const learningMutationReceiptsSchema = z
  .array(learningMutationReceiptSchema)
  .max(64)
  .default([]);
export type LearningMutationReceipts = z.infer<
  typeof learningMutationReceiptsSchema
>;

export const learningPlannerInputSchema = z.object({
  objective: z.string().trim().min(1).max(500),
  horizon: learningPlanHorizonSchema,
  reviewWindow: learningReviewWindowSchema,
  dataContext: jsonObjectSchema,
  activePlan: z
    .object({
      id: z.string().min(1).max(64),
      title: z.string().trim().min(1).max(160),
      summary: z.string().trim().min(1).max(800),
      horizon: learningPlanHorizonSchema,
    })
    .nullable()
    .default(null),
  openRisks: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().trim().min(1).max(128),
        severity: learningRiskSeveritySchema,
        summary: z.string().trim().min(1).max(400),
      })
    )
    .max(12)
    .default([]),
  memoryAssets: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().trim().min(1).max(128),
        kind: z.string().trim().min(1).max(32),
        summary: z.string().trim().min(1).max(600),
        tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
      })
    )
    .max(12)
    .default([]),
});
export type LearningPlannerInput = z.infer<typeof learningPlannerInputSchema>;

export const learningPlannerOutputSchema = z.object({
  review: learningReviewSummarySchema,
  plan: learningPlanCoreSchema,
});
export type LearningPlannerOutput = z.infer<typeof learningPlannerOutputSchema>;

export const learningRiskAgentInputSchema = z.object({
  review: learningReviewSummarySchema,
  plan: learningPlanCoreSchema,
  dataContext: jsonObjectSchema,
  openRisks: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().trim().min(1).max(128),
        severity: learningRiskSeveritySchema,
        summary: z.string().trim().min(1).max(400),
      })
    )
    .max(12)
    .default([]),
});
export type LearningRiskAgentInput = z.infer<
  typeof learningRiskAgentInputSchema
>;

export const learningRiskAgentOutputSchema = z.object({
  risks: z.array(learningRiskDraftSchema).max(8).default([]),
});
export type LearningRiskAgentOutput = z.infer<
  typeof learningRiskAgentOutputSchema
>;

export const learningMemoryAgentInputSchema = z.object({
  review: learningReviewSummarySchema,
  plan: learningPlanCoreSchema,
  dataContext: jsonObjectSchema,
  existingMemoryAssets: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().trim().min(1).max(128),
        kind: z.string().trim().min(1).max(32),
        summary: z.string().trim().min(1).max(600),
        tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
      })
    )
    .max(12)
    .default([]),
});
export type LearningMemoryAgentInput = z.infer<
  typeof learningMemoryAgentInputSchema
>;

export const learningMemoryAgentOutputSchema = z.object({
  memoryAssets: z.array(learningMemoryAssetDraftSchema).max(8).default([]),
});
export type LearningMemoryAgentOutput = z.infer<
  typeof learningMemoryAgentOutputSchema
>;

export const learningPlanGenerationInputSchema = z.object({
  objective: z.string().trim().min(1).max(500),
  horizon: learningPlanHorizonSchema.default("week"),
  reviewWindow: learningReviewWindowSchema.default("week"),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningPlanGenerationInput = z.input<
  typeof learningPlanGenerationInputSchema
>;

export const learningPlanApprovalInputSchema = z.object({
  draftId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningPlanApprovalInput = z.input<
  typeof learningPlanApprovalInputSchema
>;

export const learningPlanActivationInputSchema = z.object({
  draftId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningPlanActivationInput = z.input<
  typeof learningPlanActivationInputSchema
>;

export const learningPlanReplayInputSchema = z.object({
  draftId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningPlanReplayInput = z.input<
  typeof learningPlanReplayInputSchema
>;

export const learningPlanUndoInputSchema = z.object({
  planId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningPlanUndoInput = z.input<
  typeof learningPlanUndoInputSchema
>;

export const learningAutomationRecommendationApplyInputSchema = z.object({
  recommendationId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningAutomationRecommendationApplyInput = z.input<
  typeof learningAutomationRecommendationApplyInputSchema
>;

export const learningAutomationRecommendationUndoInputSchema = z.object({
  recommendationId: z.string().min(1).max(64),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningAutomationRecommendationUndoInput = z.input<
  typeof learningAutomationRecommendationUndoInputSchema
>;

export const learningGovernanceActionResolutionInputSchema = z.object({
  actionId: z.string().min(1).max(64),
  outcome: z.enum(["approved", "dismissed"]),
  idempotencyKey: z.string().trim().min(1).max(128),
});
export type LearningGovernanceActionResolutionInput = z.input<
  typeof learningGovernanceActionResolutionInputSchema
>;

export const learningCenterStateSchema = z.object({
  version: z.literal(1).default(1),
  activePlanId: z.string().min(1).max(64).nullable().default(null),
  latestDraftId: z.string().min(1).max(64).nullable().default(null),
  drafts: learningPlanDraftsSchema,
  plans: learningPlanSnapshotsSchema,
  risks: learningRisksSchema,
  memoryAssets: learningMemoryAssetsSchema,
  automationRecommendations: learningAutomationRecommendationsSchema,
  governanceActions: learningGovernanceActionsSchema,
  agentEnvelopes: learningAgentEnvelopesSchema,
  auditLog: learningAuditLogSchema,
  receipts: learningMutationReceiptsSchema,
});
export type LearningCenterState = z.infer<typeof learningCenterStateSchema>;

export const learningPlanGenerationResultSchema = z.object({
  draft: learningPlanDraftSchema,
  risks: z.array(learningRiskSchema).max(12).default([]),
  memoryAssets: z.array(learningMemoryAssetSchema).max(12).default([]),
  automationRecommendations: z
    .array(learningAutomationRecommendationSchema)
    .max(12)
    .default([]),
  governanceActions: z
    .array(learningGovernanceActionSchema)
    .max(16)
    .default([]),
  agentEnvelopes: z.array(learningAgentEnvelopeSchema).max(16).default([]),
});
export type LearningPlanGenerationResult = z.infer<
  typeof learningPlanGenerationResultSchema
>;

export const learningPlanApprovalResultSchema = z.object({
  draft: learningPlanDraftSchema,
  governanceAction: learningGovernanceActionSchema,
});
export type LearningPlanApprovalResult = z.infer<
  typeof learningPlanApprovalResultSchema
>;

export const learningPlanActivationResultSchema = z.object({
  draft: learningPlanDraftSchema,
  plan: learningPlanSnapshotSchema,
  previousPlanId: z.string().min(1).max(64).nullable().default(null),
  governanceAction: learningGovernanceActionSchema,
});
export type LearningPlanActivationResult = z.infer<
  typeof learningPlanActivationResultSchema
>;

export const learningPlanReplayResultSchema = z.object({
  sourceDraftId: z.string().min(1).max(64),
  draft: learningPlanDraftSchema,
  governanceActions: z
    .array(learningGovernanceActionSchema)
    .max(16)
    .default([]),
});
export type LearningPlanReplayResult = z.infer<
  typeof learningPlanReplayResultSchema
>;

export const learningPlanUndoResultSchema = z.object({
  plan: learningPlanSnapshotSchema,
  restoredPlanId: z.string().min(1).max(64).nullable().default(null),
});
export type LearningPlanUndoResult = z.infer<
  typeof learningPlanUndoResultSchema
>;

export const learningAutomationRecommendationApplyResultSchema = z.object({
  recommendation: learningAutomationRecommendationSchema,
  governanceAction: learningGovernanceActionSchema,
  automationRuleId: z.string().min(1).max(64),
});
export type LearningAutomationRecommendationApplyResult = z.infer<
  typeof learningAutomationRecommendationApplyResultSchema
>;

export const learningAutomationRecommendationUndoResultSchema = z.object({
  recommendation: learningAutomationRecommendationSchema,
  governanceAction: learningGovernanceActionSchema,
  removedRuleId: z.string().min(1).max(64),
});
export type LearningAutomationRecommendationUndoResult = z.infer<
  typeof learningAutomationRecommendationUndoResultSchema
>;

export const learningGovernanceActionResolutionResultSchema = z.object({
  governanceAction: learningGovernanceActionSchema,
});
export type LearningGovernanceActionResolutionResult = z.infer<
  typeof learningGovernanceActionResolutionResultSchema
>;

const contestOperationSchema = z.object({
  date: z.string().min(1).max(32),
  platform: z.string().min(1).max(32),
  type: z.string().min(1).max(64),
  solved: z.number().int().min(0).max(100).default(0),
  ratingBefore: z.number().int().min(0).max(10000).default(0),
  ratingAfter: z.number().int().min(0).max(10000).default(0),
  ratingChange: z.number().int().min(-5000).max(5000).default(0),
  notes: z.string().max(2000).optional(),
});

const problemOperationSchema = z.object({
  date: z.string().min(1).max(32),
  title: z.string().min(1).max(256),
  link: z.string().max(2000).optional(),
  difficulty: z.number().int().min(0).max(10000).default(1200),
  tags: z.array(z.string().max(64)).default([]),
  status: z.string().max(16).default("AC"),
  notes: z.string().max(2000).optional(),
});

const pomodoroOperationSchema = z.object({
  date: z.string().min(1).max(32),
  startTime: z.string().min(1).max(16),
  duration: z.number().int().min(1).max(480),
  category: z.string().max(32).default("other"),
  taskNote: z.string().max(512).optional(),
  completed: z.boolean().default(true),
});

const sleepOperationSchema = z.object({
  date: z.string().min(1).max(32),
  bedTime: z.string().min(1).max(16),
  wakeTime: z.string().min(1).max(16),
  napMinutes: z.number().int().min(0).max(600).default(0),
  quality: z.number().int().min(1).max(5).default(3),
});

const customRecordOperationSchema = z.object({
  date: z.string().min(1).max(32),
  recordType: z.string().min(1).max(64),
  title: z.string().min(1).max(256),
  value: z.number().nullable().optional(),
  unit: z.string().max(32).optional(),
  tags: z.array(z.string().max(64)).default([]),
  notes: z.string().max(2000).optional(),
});

const scheduleBlockOperationSchema = z.object({
  title: z.string().min(1).max(256),
  category: z.string().max(32).default("other"),
  dayOfWeek: z.number().int().min(0).max(6),
  startHour: z.number().int().min(0).max(23),
  startMinute: z.number().int().min(0).max(59),
  endHour: z.number().int().min(0).max(23),
  endMinute: z.number().int().min(0).max(59),
  color: z.string().max(16).optional(),
});

const dailyGoalOperationSchema = z.object({
  date: z.string().min(1).max(32),
  targetProblems: z.number().int().min(0).max(100),
});

export const aiDraftOperationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("addContest"),
    data: contestOperationSchema,
  }),
  z.object({
    kind: z.literal("addProblem"),
    data: problemOperationSchema,
  }),
  z.object({
    kind: z.literal("addPomodoroSession"),
    data: pomodoroOperationSchema,
  }),
  z.object({
    kind: z.literal("addSleepRecord"),
    data: sleepOperationSchema,
  }),
  z.object({
    kind: z.literal("addCustomRecord"),
    data: customRecordOperationSchema,
  }),
  z.object({
    kind: z.literal("addScheduleBlock"),
    data: scheduleBlockOperationSchema,
  }),
  z.object({
    kind: z.literal("setDailyGoal"),
    data: dailyGoalOperationSchema,
  }),
]);

export type AiDraftOperation = z.infer<typeof aiDraftOperationSchema>;

export const aiPreviewSchema = z.object({
  summary: z.string().default(""),
  warnings: z.array(z.string()).default([]),
  followUpQuestions: z.array(z.string()).default([]),
  operations: z.array(aiDraftOperationSchema).max(24).default([]),
});

export type AiPreview = z.infer<typeof aiPreviewSchema>;

export const aiRunArtifactSchema = z.object({
  title: z.string().trim().min(1).max(128),
  content: z.string().trim().min(1).max(4000),
});

export type AiRunArtifact = z.infer<typeof aiRunArtifactSchema>;

export const aiRunFeatureSchema = z.enum([
  "config-test",
  "inbox-preview",
  "file-record-preview",
  "file-query",
  "file-workflow",
  "review",
  "planning",
  "memory-query",
  "alerts",
  "file-analysis",
  "workflow",
]);
export type AiRunFeature = z.infer<typeof aiRunFeatureSchema>;

export function mapAiRunFeatureToRouteScope(
  feature: AiRunFeature
): AiProviderRouteScope {
  switch (feature) {
    case "review":
      return "review";
    case "planning":
      return "planning";
    case "memory-query":
      return "memory";
    case "alerts":
      return "alerts";
    case "file-analysis":
      return "analysis";
    case "workflow":
    case "file-workflow":
      return "workflow";
    case "config-test":
      return "configTest";
    case "inbox-preview":
      return "preview";
    case "file-record-preview":
    case "file-query":
      return "records";
  }
}

export const aiRunStatusSchema = z.enum([
  "tested",
  "completed",
  "preview_ready",
  "applied",
  "undone",
  "failed",
]);

export type AiRunStatus = z.infer<typeof aiRunStatusSchema>;

const dailyGoalUndoSnapshotSchema = z.object({
  mode: z.enum(["delete", "restore"]),
  date: z.string().min(1).max(32),
  targetProblems: z.number().int().min(0).max(100).nullable().default(null),
  completedProblems: z.number().int().min(0).max(1000).nullable().default(null),
});

export const aiAppliedOperationSchema = z.object({
  kind: z.enum([
    "addContest",
    "addProblem",
    "addPomodoroSession",
    "addSleepRecord",
    "addCustomRecord",
    "addScheduleBlock",
    "setDailyGoal",
  ]),
  entityId: z.number().int().positive(),
  label: z.string().max(256),
  undoSnapshot: dailyGoalUndoSnapshotSchema.nullable().default(null),
});

export type AiAppliedOperation = z.infer<typeof aiAppliedOperationSchema>;

export const aiProviderSnapshotSchema = z.object({
  profileId: z.string().max(64).optional(),
  providerType: aiProviderTypeSchema,
  providerLabel: z.string().max(64),
  baseUrl: z.string().max(512),
  model: z.string().max(128),
  configFingerprint: z.string().max(128).default(""),
});

export type AiProviderSnapshot = z.infer<typeof aiProviderSnapshotSchema>;

export const aiRunRecordSchema = z.object({
  id: z.string().min(1).max(64),
  feature: aiRunFeatureSchema,
  status: aiRunStatusSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  confirmedAt: z.string().nullable().default(null),
  undoneAt: z.string().nullable().default(null),
  inputText: z.string().max(8000).default(""),
  summary: z.string().max(8000).default(""),
  warnings: z.array(z.string()).default([]),
  followUpQuestions: z.array(z.string()).default([]),
  artifacts: z.array(aiRunArtifactSchema).default([]),
  operations: z.array(aiDraftOperationSchema).default([]),
  appliedOperations: z.array(aiAppliedOperationSchema).default([]),
  responseText: z.string().max(4000).nullable().default(null),
  error: z.string().max(4000).nullable().default(null),
  provider: aiProviderSnapshotSchema,
});

export type AiRunRecord = z.infer<typeof aiRunRecordSchema>;

export const aiRunLogSchema = z.array(aiRunRecordSchema);
export type AiRunLog = z.infer<typeof aiRunLogSchema>;
