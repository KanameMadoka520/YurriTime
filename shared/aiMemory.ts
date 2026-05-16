import { z } from "zod";

export const aiMemoryTimelineEventTypeSchema = z.enum([
  "created",
  "reviewed",
  "summary-refreshed",
  "tags-updated",
  "pinned",
  "unpinned",
  "archived",
  "restored",
  "follow-up-planning",
  "follow-up-workflow",
  "follow-up-automation",
  "follow-up-record-preview",
]);
export type AiMemoryTimelineEventType = z.infer<
  typeof aiMemoryTimelineEventTypeSchema
>;

export const aiMemoryTimelineEventSchema = z.object({
  id: z.string().min(1).max(64),
  type: aiMemoryTimelineEventTypeSchema,
  label: z.string().trim().min(1).max(80),
  detail: z.string().trim().max(600).default(""),
  createdAt: z.string().min(1).max(64),
});
export type AiMemoryTimelineEvent = z.infer<typeof aiMemoryTimelineEventSchema>;

export const aiMemoryCardSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  summary: z.string().trim().min(1).max(600),
  content: z.string().trim().min(1).max(4000),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  sourceFeature: z.string().trim().min(1).max(64),
  sourceRunId: z.string().min(1).max(64).nullable().default(null),
  sourceRecordId: z.number().int().positive().nullable().default(null),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
  lastReviewedAt: z.string().min(1).max(64).nullable().default(null),
  reviewCount: z.number().int().min(0).max(999).default(0),
  timelineEvents: z.array(aiMemoryTimelineEventSchema).max(24).default([]),
  pinned: z.boolean().default(false),
  archived: z.boolean().default(false),
});

export type AiMemoryCard = z.infer<typeof aiMemoryCardSchema>;

export const aiMemoryCardsSchema = z
  .array(aiMemoryCardSchema)
  .max(48)
  .default([]);
export type AiMemoryCards = z.infer<typeof aiMemoryCardsSchema>;

export const learningMemoryAssetKindSchema = z.enum([
  "insight",
  "pattern",
  "anti-pattern",
  "resource",
  "checkpoint",
]);
export type LearningMemoryAssetKind = z.infer<
  typeof learningMemoryAssetKindSchema
>;

export const learningMemoryAssetStatusSchema = z.enum([
  "draft",
  "accepted",
  "archived",
  "applied",
]);
export type LearningMemoryAssetStatus = z.infer<
  typeof learningMemoryAssetStatusSchema
>;

export const learningMemoryEvidenceSchema = z.object({
  label: z.string().trim().min(1).max(120),
  detail: z.string().trim().min(1).max(280),
});
export type LearningMemoryEvidence = z.infer<
  typeof learningMemoryEvidenceSchema
>;

export const learningMemoryAssetSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  kind: learningMemoryAssetKindSchema,
  status: learningMemoryAssetStatusSchema.default("accepted"),
  summary: z.string().trim().min(1).max(600),
  detail: z.string().trim().min(1).max(2000),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  evidence: z.array(learningMemoryEvidenceSchema).max(6).default([]),
  confidence: z.number().int().min(0).max(100).default(70),
  suggestedAction: z.string().trim().max(280).default(""),
  sourceDraftId: z.string().min(1).max(64).nullable().default(null),
  sourcePlanId: z.string().min(1).max(64).nullable().default(null),
  sourceAgentId: z.string().min(1).max(64).nullable().default(null),
  relatedStepIds: z.array(z.string().min(1).max(64)).max(8).default([]),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
  lastAppliedAt: z.string().min(1).max(64).nullable().default(null),
});
export type LearningMemoryAsset = z.infer<typeof learningMemoryAssetSchema>;

export const learningMemoryAssetsSchema = z
  .array(learningMemoryAssetSchema)
  .max(96)
  .default([]);
export type LearningMemoryAssets = z.infer<typeof learningMemoryAssetsSchema>;
