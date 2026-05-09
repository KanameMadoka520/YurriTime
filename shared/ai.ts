import { z } from "zod";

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
