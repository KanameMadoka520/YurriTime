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
