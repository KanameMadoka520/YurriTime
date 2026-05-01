import { z } from "zod";
import type { AiPreview, AiRunRecord } from "@shared/ai";
import { aiPreviewSchema, aiRunFeatureSchema } from "@shared/ai";
import {
  aiMemoryCardSchema,
  aiMemoryTimelineEventSchema,
  type AiMemoryCard,
  type AiMemoryTimelineEvent,
  type AiMemoryTimelineEventType,
} from "@shared/aiMemory";
import { formatFeatureLabel } from "./aiDisplay";
import { buildAiRunRecipeTitle, parseAiRunReplayPlan } from "./aiRunReplay";

export const AI_ASSISTANT_DRAFTS_KEY = "ai-assistant-drafts-v1";
export const AI_ASSISTANT_ASSETS_KEY = "ai-assistant-assets-v1";
export const AI_WORKSPACE_IMPORT_PROFILES_KEY =
  "ai-workspace-import-profiles-v1";
export const AI_WORKSPACE_IMPORT_HISTORY_KEY = "ai-workspace-import-history-v1";

export const aiPromptPresetTargetSchema = z.enum([
  "inbox",
  "review-focus",
  "plan-goal",
  "memory-question",
  "file-prompt",
  "file-question",
  "workflow-objective",
]);

export type AiPromptPresetTarget = z.infer<typeof aiPromptPresetTargetSchema>;

const aiAssistantDraftsSchema = z.object({
  draftText: z.string().max(4000).default(""),
  reviewPeriod: z.enum(["week", "month"]).default("week"),
  reviewFocus: z.string().max(500).default(""),
  planHorizon: z.enum(["day", "week"]).default("week"),
  planGoal: z.string().max(2000).default(""),
  memoryQuestion: z.string().max(2000).default(""),
  selectedFileId: z.string().max(64).default(""),
  filePrompt: z.string().max(1000).default(""),
  fileQuestion: z.string().max(2000).default(""),
  workflowPeriod: z.enum(["week", "month"]).default("week"),
  workflowHorizon: z.enum(["day", "week"]).default("week"),
  workflowObjective: z.string().max(2000).default(""),
});

export type AiAssistantDrafts = z.infer<typeof aiAssistantDraftsSchema>;

const aiPromptPresetSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  target: aiPromptPresetTargetSchema,
  content: z.string().trim().min(1).max(4000),
  createdAt: z.string().min(1).max(64),
  sourceFeature: z.string().trim().min(1).max(64),
});

export type AiPromptPreset = z.infer<typeof aiPromptPresetSchema>;

const aiPreviewTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  sourceFeature: z.string().trim().min(1).max(64),
  createdAt: z.string().min(1).max(64),
  preview: aiPreviewSchema,
});

export type AiPreviewTemplate = z.infer<typeof aiPreviewTemplateSchema>;

const aiDraftInboxItemSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  content: z.string().trim().min(1).max(4000),
  createdAt: z.string().min(1).max(64),
});

export type AiDraftInboxItem = z.infer<typeof aiDraftInboxItemSchema>;

const aiRunRecipeSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(128),
  feature: aiRunFeatureSchema,
  inputText: z.string().max(8000),
  createdAt: z.string().min(1).max(64),
});

export type AiRunRecipe = z.infer<typeof aiRunRecipeSchema>;

const aiWorkspaceAssetsSchema = z.object({
  promptPresets: z.array(aiPromptPresetSchema).max(24).default([]),
  previewTemplates: z.array(aiPreviewTemplateSchema).max(24).default([]),
  draftInboxItems: z.array(aiDraftInboxItemSchema).max(24).default([]),
  runRecipes: z.array(aiRunRecipeSchema).max(24).default([]),
  memoryCards: z.array(aiMemoryCardSchema).max(48).default([]),
});

const aiWorkspaceExportBundleSchema = z.object({
  type: z.literal("yurritime-ai-workspace"),
  version: z.literal(1),
  exportedAt: z.string().min(1).max(64),
  assets: aiWorkspaceAssetsSchema,
});

export type AiWorkspaceAssets = z.infer<typeof aiWorkspaceAssetsSchema>;
export type AiWorkspaceExportBundle = z.infer<
  typeof aiWorkspaceExportBundleSchema
>;
export type AiWorkspaceImportSource =
  | "workspace-bundle"
  | "workspace-assets"
  | "data-safety-export";
export type AiWorkspaceImportPayload = {
  assets: AiWorkspaceAssets;
  exportedAt: string | null;
  source: AiWorkspaceImportSource;
  availableKinds: AiWorkspaceAssetKind[];
};
export type AiWorkspaceAssetSummary = {
  draftInboxItems: number;
  promptPresets: number;
  previewTemplates: number;
  runRecipes: number;
  memoryCards: number;
  total: number;
};
export type AiWorkspaceAssetKind =
  | "draftInboxItems"
  | "promptPresets"
  | "previewTemplates"
  | "runRecipes"
  | "memoryCards";
export const AI_WORKSPACE_ASSET_KIND_ORDER: AiWorkspaceAssetKind[] = [
  "draftInboxItems",
  "promptPresets",
  "previewTemplates",
  "runRecipes",
  "memoryCards",
];
export const AI_WORKSPACE_ASSET_KINDS = [
  "draftInboxItems",
  "promptPresets",
  "previewTemplates",
  "runRecipes",
  "memoryCards",
] as const satisfies readonly AiWorkspaceAssetKind[];
export type AiWorkspaceImportChangeSample = {
  title: string;
  change: "added" | "imported-wins" | "current-wins" | "removed";
};
export type AiWorkspaceImportDiffItem = {
  key: AiWorkspaceAssetKind;
  label: string;
  currentCount: number;
  importedCount: number;
  resultCount: number;
  addedCount: number;
  overlapCount: number;
  importedWinCount: number;
  currentWinCount: number;
  removedCount: number;
  hasChanges: boolean;
  samples: AiWorkspaceImportChangeSample[];
};

export const AI_WORKSPACE_ASSET_KIND_LABELS: Record<
  AiWorkspaceAssetKind,
  string
> = {
  draftInboxItems: "草稿 Inbox",
  promptPresets: "提示词",
  previewTemplates: "模板",
  runRecipes: "运行配方",
  memoryCards: "记忆卡片",
};

const aiWorkspaceImportHistoryItemSchema = z.object({
  id: z.string().min(1).max(64),
  fileName: z.string().trim().min(1).max(256),
  source: z.enum([
    "workspace-bundle",
    "workspace-assets",
    "data-safety-export",
  ]),
  mode: z.enum(["merge", "replace"]),
  selectedKinds: z.array(z.enum(AI_WORKSPACE_ASSET_KINDS)).min(1).max(5),
  importedTotal: z.number().int().min(0).max(999),
  resultTotal: z.number().int().min(0).max(999),
  createdAt: z.string().min(1).max(64),
});

const aiWorkspaceImportHistorySchema = z
  .array(aiWorkspaceImportHistoryItemSchema)
  .max(16)
  .default([]);

const aiWorkspaceImportProfileSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(80),
  selectedKinds: z.array(z.enum(AI_WORKSPACE_ASSET_KINDS)).min(1).max(5),
  mode: z.enum(["merge", "replace"]),
  createdAt: z.string().min(1).max(64),
  updatedAt: z.string().min(1).max(64),
});

const aiWorkspaceImportProfilesSchema = z
  .array(aiWorkspaceImportProfileSchema)
  .max(12)
  .default([]);

export type AiWorkspaceImportProfile = z.infer<
  typeof aiWorkspaceImportProfileSchema
>;
export type AiWorkspaceImportHistoryItem = z.infer<
  typeof aiWorkspaceImportHistoryItemSchema
>;
export type AiWorkspaceImportSelection = {
  mode: "merge" | "replace";
  selectedKinds: AiWorkspaceAssetKind[];
};

export type AiMemorySuggestion =
  | {
      id: string;
      sourceType: "run";
      sourceRunId: string;
      title: string;
      summary: string;
      createdAt: string;
      featureLabel: string;
    }
  | {
      id: string;
      sourceType: "record";
      sourceRecordId: number;
      title: string;
      summary: string;
      createdAt: string;
      featureLabel: string;
    };

export type AiMemoryManagementSuggestion = {
  id: string;
  cardId: string;
  action: "pin" | "archive";
  cardTitle: string;
  summary: string;
  reason: string;
  createdAt: string;
};

export type AiMemoryReviewSuggestion = {
  id: string;
  cardId: string;
  cardTitle: string;
  summary: string;
  reason: string;
  createdAt: string;
  lastReviewedAt: string | null;
  reviewCount: number;
};

export type AiMemoryFollowUpSuggestion = {
  id: string;
  cardId: string;
  cardTitle: string;
  summary: string;
  action: "planning" | "workflow" | "automation" | "record-preview";
  reason: string;
  createdAt: string;
  actionTag: string;
};

export type AiMemoryBulkAction = "pin" | "unpin" | "archive" | "restore";

export type AiMemoryTimelineItem = {
  id: string;
  cardId: string;
  cardTitle: string;
  eventType: AiMemoryTimelineEventType;
  label: string;
  detail: string;
  createdAt: string;
};

const DEFAULT_AI_ASSISTANT_DRAFTS: AiAssistantDrafts =
  aiAssistantDraftsSchema.parse({});
const DEFAULT_AI_WORKSPACE_ASSETS: AiWorkspaceAssets =
  aiWorkspaceAssetsSchema.parse({});
const DEFAULT_AI_WORKSPACE_IMPORT_PROFILES =
  aiWorkspaceImportProfilesSchema.parse([]);
const DEFAULT_AI_WORKSPACE_IMPORT_HISTORY =
  aiWorkspaceImportHistorySchema.parse([]);
const PINNABLE_MEMORY_FEATURES = new Set([
  "review",
  "memory-query",
  "alerts",
  "workflow",
]);
const HIGH_VALUE_MEMORY_TAGS = new Set([
  "insight",
  "memory",
  "sleep",
  "workflow",
  "alert",
  "review",
  "plan",
]);
const MEMORY_REVIEW_PRIORITY_TAGS = new Set([
  "automation",
  "insight",
  "sleep",
  "workflow",
  "alert",
]);
const MEMORY_FOLLOW_UP_GENERIC_TAGS = new Set(["ai", "record"]);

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

function createAssetId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function nowIsoString() {
  return new Date().toISOString();
}

function createMemoryTimelineEvent(input: {
  type: AiMemoryTimelineEventType;
  label: string;
  detail?: string;
  createdAt?: string;
}): AiMemoryTimelineEvent {
  return aiMemoryTimelineEventSchema.parse({
    id: createAssetId("memory_event"),
    type: input.type,
    label: input.label,
    detail: input.detail?.trim() ?? "",
    createdAt: input.createdAt ?? nowIsoString(),
  });
}

function appendMemoryTimelineEvent(
  card: AiMemoryCard,
  event: AiMemoryTimelineEvent
): AiMemoryCard {
  return aiMemoryCardSchema.parse({
    ...card,
    timelineEvents: [event, ...card.timelineEvents].slice(0, 24),
  });
}

function summarizeMemoryText(value: string, maxLength = 220) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength - 3)}...`
    : normalized;
}

function toIsoString(value: string | Date | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function toTimestamp(value: string | Date | null | undefined) {
  const isoString = toIsoString(value);
  if (!isoString) return 0;
  return new Date(isoString).getTime();
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function normalizeMemoryTag(value: string) {
  return value.trim().toLowerCase();
}

export function parseAiMemoryTags(value: string) {
  return Array.from(
    new Set(
      value
        .split(",")
        .map(tag => normalizeMemoryTag(tag))
        .filter(Boolean)
    )
  ).slice(0, 12);
}

function createMemoryTagsFromFeature(feature: AiRunRecord["feature"]) {
  switch (feature) {
    case "review":
      return ["ai", "review", "insight"];
    case "planning":
      return ["ai", "plan"];
    case "memory-query":
      return ["ai", "memory"];
    case "alerts":
      return ["ai", "alert"];
    case "workflow":
      return ["ai", "workflow"];
    case "file-analysis":
    case "file-query":
    case "file-record-preview":
    case "file-workflow":
      return ["ai", "file"];
    case "inbox-preview":
      return ["ai", "draft"];
    case "config-test":
    default:
      return ["ai"];
  }
}

export function getDefaultAiAssistantDrafts() {
  return DEFAULT_AI_ASSISTANT_DRAFTS;
}

export function getDefaultAiWorkspaceAssets() {
  return DEFAULT_AI_WORKSPACE_ASSETS;
}

export function summarizeAiWorkspaceAssets(
  assets: AiWorkspaceAssets
): AiWorkspaceAssetSummary {
  return {
    draftInboxItems: assets.draftInboxItems.length,
    promptPresets: assets.promptPresets.length,
    previewTemplates: assets.previewTemplates.length,
    runRecipes: assets.runRecipes.length,
    memoryCards: assets.memoryCards.length,
    total:
      assets.draftInboxItems.length +
      assets.promptPresets.length +
      assets.previewTemplates.length +
      assets.runRecipes.length +
      assets.memoryCards.length,
  };
}

export function formatAiWorkspaceAssetKindLabel(kind: AiWorkspaceAssetKind) {
  switch (kind) {
    case "draftInboxItems":
      return "草稿 Inbox";
    case "promptPresets":
      return "提示词";
    case "previewTemplates":
      return "模板";
    case "runRecipes":
      return "运行配方";
    case "memoryCards":
      return "记忆卡片";
  }
}

export function pickAiWorkspaceAssets(
  assets: AiWorkspaceAssets,
  selectedKinds: AiWorkspaceAssetKind[]
) {
  const selected = new Set<AiWorkspaceAssetKind>(selectedKinds);

  return aiWorkspaceAssetsSchema.parse({
    draftInboxItems: selected.has("draftInboxItems")
      ? assets.draftInboxItems
      : [],
    promptPresets: selected.has("promptPresets") ? assets.promptPresets : [],
    previewTemplates: selected.has("previewTemplates")
      ? assets.previewTemplates
      : [],
    runRecipes: selected.has("runRecipes") ? assets.runRecipes : [],
    memoryCards: selected.has("memoryCards") ? assets.memoryCards : [],
  });
}

export function listNonEmptyAiWorkspaceAssetKinds(
  assets: AiWorkspaceAssets
): AiWorkspaceAssetKind[] {
  const summary = summarizeAiWorkspaceAssets(assets);

  return AI_WORKSPACE_ASSET_KINDS.filter(kind => summary[kind] > 0);
}

export function formatAiWorkspaceImportProfileScope(
  profile: Pick<AiWorkspaceImportProfile, "mode" | "selectedKinds">
) {
  const kindLabels = profile.selectedKinds
    .map(kind => formatAiWorkspaceAssetKindLabel(kind))
    .join(" / ");
  return `${profile.mode === "replace" ? "替换" : "合并"} · ${kindLabels}`;
}

export function upsertAiWorkspaceImportProfile(
  profiles: AiWorkspaceImportProfile[],
  input: {
    title: string;
    selectedKinds: AiWorkspaceAssetKind[];
    mode: "merge" | "replace";
    profileId?: string;
  }
) {
  const now = nowIsoString();
  const nextProfile = aiWorkspaceImportProfileSchema.parse({
    id: input.profileId ?? createAssetId("workspace_import_profile"),
    title: input.title.trim(),
    selectedKinds: Array.from(new Set(input.selectedKinds)).slice(0, 5),
    mode: input.mode,
    createdAt:
      profiles.find(profile => profile.id === input.profileId)?.createdAt ??
      now,
    updatedAt: now,
  });

  return aiWorkspaceImportProfilesSchema.parse(
    [nextProfile, ...profiles.filter(profile => profile.id !== nextProfile.id)]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .slice(0, 12)
  );
}

export function deleteAiWorkspaceImportProfile(
  profiles: AiWorkspaceImportProfile[],
  profileId: string
) {
  return aiWorkspaceImportProfilesSchema.parse(
    profiles.filter(profile => profile.id !== profileId)
  );
}

export function appendAiWorkspaceImportHistory(
  history: AiWorkspaceImportHistoryItem[],
  input: Omit<AiWorkspaceImportHistoryItem, "id" | "createdAt"> & {
    createdAt?: string | Date;
  }
) {
  const createdAt =
    input.createdAt instanceof Date
      ? input.createdAt.toISOString()
      : (input.createdAt ?? nowIsoString());

  return aiWorkspaceImportHistorySchema.parse(
    [
      {
        id: createAssetId("workspace_import_history"),
        ...input,
        createdAt,
      },
      ...history,
    ].slice(0, 16)
  );
}

export function trimAiWorkspaceImportHistory(
  history: AiWorkspaceImportHistoryItem[],
  limit: number
) {
  return aiWorkspaceImportHistorySchema.parse(
    history.slice(0, Math.max(0, limit))
  );
}

export function clearAiWorkspaceImportHistory() {
  return aiWorkspaceImportHistorySchema.parse([]);
}

export function getAiWorkspaceImportHistoryReplaySelection(
  item: AiWorkspaceImportSelection,
  availableKinds?: AiWorkspaceAssetKind[]
) {
  const availableKindSet =
    availableKinds != null ? new Set(availableKinds) : null;

  return {
    mode: item.mode,
    selectedKinds:
      availableKindSet == null
        ? item.selectedKinds
        : item.selectedKinds.filter(kind => availableKindSet.has(kind)),
  };
}

export function formatAiWorkspaceImportHistorySummary(
  item: Pick<
    AiWorkspaceImportHistoryItem,
    "mode" | "selectedKinds" | "importedTotal" | "resultTotal"
  >
) {
  return `${formatAiWorkspaceImportProfileScope(item)} · 导入 ${item.importedTotal} 项 · 当前共 ${item.resultTotal} 项`;
}

export function parseAiAssistantDrafts(raw: string | null | undefined) {
  return parseJsonValue(
    raw,
    DEFAULT_AI_ASSISTANT_DRAFTS,
    aiAssistantDraftsSchema
  );
}

export function parseAiWorkspaceAssets(raw: string | null | undefined) {
  return parseJsonValue(
    raw,
    DEFAULT_AI_WORKSPACE_ASSETS,
    aiWorkspaceAssetsSchema
  );
}

export function parseAiWorkspaceImportProfiles(raw: string | null | undefined) {
  return parseJsonValue(
    raw,
    DEFAULT_AI_WORKSPACE_IMPORT_PROFILES,
    aiWorkspaceImportProfilesSchema
  );
}

export function parseAiWorkspaceImportHistory(raw: string | null | undefined) {
  return parseJsonValue(
    raw,
    DEFAULT_AI_WORKSPACE_IMPORT_HISTORY,
    aiWorkspaceImportHistorySchema
  );
}

export function serializeAiAssistantDrafts(value: AiAssistantDrafts) {
  return JSON.stringify(aiAssistantDraftsSchema.parse(value));
}

export function serializeAiWorkspaceAssets(value: AiWorkspaceAssets) {
  return JSON.stringify(aiWorkspaceAssetsSchema.parse(value));
}

export function serializeAiWorkspaceImportProfiles(
  value: AiWorkspaceImportProfile[]
) {
  return JSON.stringify(aiWorkspaceImportProfilesSchema.parse(value));
}

export function serializeAiWorkspaceImportHistory(
  value: AiWorkspaceImportHistoryItem[]
) {
  return JSON.stringify(aiWorkspaceImportHistorySchema.parse(value));
}

export function createAiWorkspaceExportBundle(
  assets: AiWorkspaceAssets,
  options?: { exportedAt?: string | Date }
) {
  return aiWorkspaceExportBundleSchema.parse({
    type: "yurritime-ai-workspace",
    version: 1,
    exportedAt:
      toIsoString(options?.exportedAt ?? nowIsoString()) || nowIsoString(),
    assets,
  });
}

export function serializeAiWorkspaceExportBundle(
  assets: AiWorkspaceAssets,
  options?: { exportedAt?: string | Date }
) {
  return JSON.stringify(
    createAiWorkspaceExportBundle(assets, options),
    null,
    2
  );
}

function parseAiWorkspaceImportFromDataSafetyExport(
  value: unknown
): AiWorkspaceImportPayload | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as {
    exportedAt?: unknown;
    data?: {
      userSettings?: Array<{
        key?: unknown;
        value?: unknown;
      }>;
    };
  };
  const userSettings = candidate.data?.userSettings;
  if (!Array.isArray(userSettings)) return null;

  const setting = userSettings.find(
    item => item?.key === AI_ASSISTANT_ASSETS_KEY
  );
  if (!setting || typeof setting.value !== "string") {
    throw new Error("导入文件中未找到 AI 工作区资产");
  }

  let explicitKinds: AiWorkspaceAssetKind[] = [];
  try {
    explicitKinds = listDeclaredAiWorkspaceAssetKinds(
      JSON.parse(setting.value)
    );
  } catch {
    explicitKinds = [];
  }

  return {
    assets: parseAiWorkspaceAssets(setting.value),
    exportedAt:
      typeof candidate.exportedAt === "string" ? candidate.exportedAt : null,
    source: "data-safety-export",
    availableKinds: explicitKinds,
  };
}

function listDeclaredAiWorkspaceAssetKinds(
  value: unknown
): AiWorkspaceAssetKind[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return [];
  }

  return AI_WORKSPACE_ASSET_KINDS.filter(kind =>
    Object.prototype.hasOwnProperty.call(value, kind)
  );
}

export function parseAiWorkspaceImportPayload(
  value: string | unknown
): AiWorkspaceImportPayload {
  let parsedValue: unknown = value;
  if (typeof value === "string") {
    parsedValue = JSON.parse(value);
  }

  const exportBundle = aiWorkspaceExportBundleSchema.safeParse(parsedValue);
  if (exportBundle.success) {
    const exportBundleCandidate = parsedValue as { assets?: unknown };
    return {
      assets: exportBundle.data.assets,
      exportedAt: exportBundle.data.exportedAt,
      source: "workspace-bundle",
      availableKinds: listDeclaredAiWorkspaceAssetKinds(
        exportBundleCandidate.assets
      ),
    };
  }

  const dataSafetyPayload =
    parseAiWorkspaceImportFromDataSafetyExport(parsedValue);
  if (dataSafetyPayload) {
    return dataSafetyPayload;
  }

  const directAssets = aiWorkspaceAssetsSchema.safeParse(parsedValue);
  if (directAssets.success) {
    return {
      assets: directAssets.data,
      exportedAt: null,
      source: "workspace-assets",
      availableKinds: listDeclaredAiWorkspaceAssetKinds(parsedValue),
    };
  }

  throw new Error(
    "无法识别导入文件：请使用 AI 工作区导出包或包含用户设置的备份 JSON"
  );
}

export function formatAiWorkspaceImportSourceLabel(
  source: AiWorkspaceImportSource
) {
  switch (source) {
    case "workspace-bundle":
      return "AI 工作区导出包";
    case "workspace-assets":
      return "AI 工作区原始 JSON";
    case "data-safety-export":
      return "整库备份 JSON";
  }
}

function mergeNewestItems<T extends { createdAt: string }>(
  current: T[],
  imported: T[],
  limit: number,
  getKey: (item: T) => string
) {
  const seen = new Set<string>();

  return [...imported, ...current]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .filter(item => {
      const key = getKey(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

function getAiMemoryCardMergeKey(card: AiMemoryCard) {
  if (card.sourceRunId) return `run:${card.sourceRunId}`;
  if (card.sourceRecordId != null) return `record:${card.sourceRecordId}`;
  return `id:${card.id}`;
}

function getAiDraftInboxItemMergeKey(item: AiDraftInboxItem) {
  return `${item.title}::${item.content}`;
}

function getAiPromptPresetMergeKey(item: AiPromptPreset) {
  return `${item.target}::${item.title}::${item.content}::${item.sourceFeature}`;
}

function getAiPreviewTemplateMergeKey(item: AiPreviewTemplate) {
  return `${item.title}::${item.sourceFeature}::${JSON.stringify(item.preview)}`;
}

function getAiRunRecipeMergeKey(item: AiRunRecipe) {
  return `${item.feature}::${item.inputText}`;
}

function getLatestAssetTime<T extends { createdAt: string }>(item: T) {
  return item.createdAt;
}

function getLatestMemoryCardTime(card: AiMemoryCard) {
  return card.updatedAt || card.createdAt;
}

export function mergeAiWorkspaceAssets(
  current: AiWorkspaceAssets,
  imported: AiWorkspaceAssets
) {
  const memoryCards = [...imported.memoryCards, ...current.memoryCards]
    .sort(
      (left, right) =>
        getLatestMemoryCardTime(right).localeCompare(
          getLatestMemoryCardTime(left)
        ) || right.createdAt.localeCompare(left.createdAt)
    )
    .filter((card, index, items) => {
      const key = getAiMemoryCardMergeKey(card);
      return (
        items.findIndex(item => getAiMemoryCardMergeKey(item) === key) === index
      );
    })
    .slice(0, 48);

  return aiWorkspaceAssetsSchema.parse({
    draftInboxItems: mergeNewestItems(
      current.draftInboxItems,
      imported.draftInboxItems,
      24,
      getAiDraftInboxItemMergeKey
    ),
    promptPresets: mergeNewestItems(
      current.promptPresets,
      imported.promptPresets,
      24,
      getAiPromptPresetMergeKey
    ),
    previewTemplates: mergeNewestItems(
      current.previewTemplates,
      imported.previewTemplates,
      24,
      getAiPreviewTemplateMergeKey
    ),
    runRecipes: mergeNewestItems(
      current.runRecipes,
      imported.runRecipes,
      24,
      getAiRunRecipeMergeKey
    ),
    memoryCards,
  });
}

export function replaceAiWorkspaceAssetsByKinds(
  current: AiWorkspaceAssets,
  imported: AiWorkspaceAssets,
  kinds: AiWorkspaceAssetKind[]
) {
  const selectedKinds = new Set(kinds);

  return aiWorkspaceAssetsSchema.parse({
    draftInboxItems: selectedKinds.has("draftInboxItems")
      ? imported.draftInboxItems
      : current.draftInboxItems,
    promptPresets: selectedKinds.has("promptPresets")
      ? imported.promptPresets
      : current.promptPresets,
    previewTemplates: selectedKinds.has("previewTemplates")
      ? imported.previewTemplates
      : current.previewTemplates,
    runRecipes: selectedKinds.has("runRecipes")
      ? imported.runRecipes
      : current.runRecipes,
    memoryCards: selectedKinds.has("memoryCards")
      ? imported.memoryCards
      : current.memoryCards,
  });
}

export function applyAiWorkspaceImport(
  current: AiWorkspaceAssets,
  imported: AiWorkspaceAssets,
  kinds: AiWorkspaceAssetKind[],
  mode: "merge" | "replace"
) {
  const selectedImported = pickAiWorkspaceAssets(imported, kinds);
  return mode === "replace"
    ? replaceAiWorkspaceAssetsByKinds(current, selectedImported, kinds)
    : mergeAiWorkspaceAssets(current, selectedImported);
}

export function compareAiWorkspaceImport(
  current: AiWorkspaceAssets,
  imported: AiWorkspaceAssets,
  kinds: AiWorkspaceAssetKind[],
  mode: "merge" | "replace"
) {
  const selectedKinds = new Set(kinds);
  const selectedImported = pickAiWorkspaceAssets(imported, kinds);

  return [
    compareWorkspaceAssetArrays({
      key: "draftInboxItems",
      label: "草稿 Inbox",
      current: current.draftInboxItems,
      imported: selectedKinds.has("draftInboxItems")
        ? selectedImported.draftInboxItems
        : [],
      mode: selectedKinds.has("draftInboxItems") ? mode : "merge",
      limit: 24,
      getKey: getAiDraftInboxItemMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "promptPresets",
      label: "提示词",
      current: current.promptPresets,
      imported: selectedKinds.has("promptPresets")
        ? selectedImported.promptPresets
        : [],
      mode: selectedKinds.has("promptPresets") ? mode : "merge",
      limit: 24,
      getKey: getAiPromptPresetMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "previewTemplates",
      label: "模板",
      current: current.previewTemplates,
      imported: selectedKinds.has("previewTemplates")
        ? selectedImported.previewTemplates
        : [],
      mode: selectedKinds.has("previewTemplates") ? mode : "merge",
      limit: 24,
      getKey: getAiPreviewTemplateMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "runRecipes",
      label: "运行配方",
      current: current.runRecipes,
      imported: selectedKinds.has("runRecipes")
        ? selectedImported.runRecipes
        : [],
      mode: selectedKinds.has("runRecipes") ? mode : "merge",
      limit: 24,
      getKey: getAiRunRecipeMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "memoryCards",
      label: "记忆卡片",
      current: current.memoryCards,
      imported: selectedKinds.has("memoryCards")
        ? selectedImported.memoryCards
        : [],
      mode: selectedKinds.has("memoryCards") ? mode : "merge",
      limit: 48,
      getKey: getAiMemoryCardMergeKey,
      getTitle: item => item.title,
      getTime: getLatestMemoryCardTime,
    }),
  ];
}

function compareWorkspaceAssetArrays<T>(input: {
  key: AiWorkspaceAssetKind;
  label: string;
  current: T[];
  imported: T[];
  mode: "merge" | "replace";
  limit: number;
  getKey: (item: T) => string;
  getTitle: (item: T) => string;
  getTime: (item: T) => string;
}) {
  const currentMap = new Map(
    input.current.map(item => [input.getKey(item), item])
  );
  const importedMap = new Map(
    input.imported.map(item => [input.getKey(item), item])
  );
  const resultItems =
    input.mode === "replace"
      ? [...input.imported]
      : mergeNewestItems(
          input.current as Array<{ createdAt: string } & T>,
          input.imported as Array<{ createdAt: string } & T>,
          input.limit,
          input.getKey as (item: { createdAt: string } & T) => string
        );
  const samples: AiWorkspaceImportChangeSample[] = [];
  let addedCount = 0;
  let overlapCount = 0;
  let importedWinCount = 0;
  let currentWinCount = 0;
  let removedCount = 0;

  for (const item of input.imported) {
    const key = input.getKey(item);
    const currentItem = currentMap.get(key);
    if (!currentItem) {
      addedCount += 1;
      if (samples.length < 3) {
        samples.push({
          title: input.getTitle(item),
          change: "added",
        });
      }
      continue;
    }

    overlapCount += 1;
    const importedWins =
      input.mode === "replace" ||
      input.getTime(item).localeCompare(input.getTime(currentItem)) >= 0;
    if (importedWins) {
      importedWinCount += 1;
    } else {
      currentWinCount += 1;
    }
    if (samples.length < 3) {
      samples.push({
        title: input.getTitle(importedWins ? item : currentItem),
        change: importedWins ? "imported-wins" : "current-wins",
      });
    }
  }

  if (input.mode === "replace") {
    for (const item of input.current) {
      const key = input.getKey(item);
      if (importedMap.has(key)) continue;
      removedCount += 1;
      if (samples.length < 4) {
        samples.push({
          title: input.getTitle(item),
          change: "removed",
        });
      }
    }
  }

  return {
    key: input.key,
    label: input.label,
    currentCount: input.current.length,
    importedCount: input.imported.length,
    resultCount: resultItems.length,
    addedCount,
    overlapCount,
    importedWinCount,
    currentWinCount,
    removedCount,
    hasChanges: addedCount > 0 || importedWinCount > 0 || removedCount > 0,
    samples,
  } satisfies AiWorkspaceImportDiffItem;
}

export function compareAiWorkspaceAssets(
  current: AiWorkspaceAssets,
  imported: AiWorkspaceAssets,
  mode: "merge" | "replace",
  kinds?: AiWorkspaceAssetKind[]
) {
  const items = [
    compareWorkspaceAssetArrays({
      key: "draftInboxItems",
      label: "草稿 Inbox",
      current: current.draftInboxItems,
      imported: imported.draftInboxItems,
      mode,
      limit: 24,
      getKey: getAiDraftInboxItemMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "promptPresets",
      label: "提示词",
      current: current.promptPresets,
      imported: imported.promptPresets,
      mode,
      limit: 24,
      getKey: getAiPromptPresetMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "previewTemplates",
      label: "模板",
      current: current.previewTemplates,
      imported: imported.previewTemplates,
      mode,
      limit: 24,
      getKey: getAiPreviewTemplateMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "runRecipes",
      label: "运行配方",
      current: current.runRecipes,
      imported: imported.runRecipes,
      mode,
      limit: 24,
      getKey: getAiRunRecipeMergeKey,
      getTitle: item => item.title,
      getTime: getLatestAssetTime,
    }),
    compareWorkspaceAssetArrays({
      key: "memoryCards",
      label: "记忆卡片",
      current: current.memoryCards,
      imported: imported.memoryCards,
      mode,
      limit: 48,
      getKey: getAiMemoryCardMergeKey,
      getTitle: item => item.title,
      getTime: getLatestMemoryCardTime,
    }),
  ];

  if (!kinds || kinds.length === 0) {
    return items;
  }

  const selectedKinds = new Set(kinds);
  return items.filter(item => selectedKinds.has(item.key));
}

export function formatPromptPresetTarget(target: AiPromptPresetTarget) {
  switch (target) {
    case "inbox":
      return "自然语言草稿";
    case "review-focus":
      return "复盘关注点";
    case "plan-goal":
      return "计划目标";
    case "memory-question":
      return "数据问答";
    case "file-prompt":
      return "文件提示";
    case "file-question":
      return "文件问题";
    case "workflow-objective":
      return "工作流目标";
  }
}

export function formatAiMemorySourceLabel(
  sourceFeature: AiMemoryCard["sourceFeature"]
) {
  if (sourceFeature === "custom-record") {
    return "自定义记录";
  }

  return formatFeatureLabel(sourceFeature);
}

export function serializeAiMemoryCardForExport(
  card: AiMemoryCard,
  options?: { exportedAt?: string | Date }
) {
  const exportedAt =
    toIsoString(options?.exportedAt ?? nowIsoString()) || nowIsoString();

  return JSON.stringify(
    {
      type: "yurritime-ai-memory-card",
      version: 1,
      exportedAt,
      card: aiMemoryCardSchema.parse(card),
    },
    null,
    2
  );
}

export function formatAiMemoryCardAsMarkdown(
  card: AiMemoryCard,
  options?: { exportedAt?: string | Date }
) {
  const parsedCard = aiMemoryCardSchema.parse(card);
  const exportedAt =
    toIsoString(options?.exportedAt ?? nowIsoString()) || nowIsoString();
  const lines = [
    `# ${parsedCard.title}`,
    "",
    `- 导出时间：${exportedAt}`,
    `- 来源模块：${formatAiMemorySourceLabel(parsedCard.sourceFeature)}`,
    `- 创建时间：${parsedCard.createdAt}`,
    `- 最近更新：${parsedCard.updatedAt}`,
    `- 最近复查：${parsedCard.lastReviewedAt ?? "尚未复查"}`,
    `- 复查次数：${parsedCard.reviewCount}`,
    `- 当前状态：${parsedCard.archived ? "已归档" : "活跃"}${parsedCard.pinned ? " / 已置顶" : ""}`,
    `- 来源运行：${parsedCard.sourceRunId ?? "无"}`,
    `- 来源记录：${parsedCard.sourceRecordId ?? "无"}`,
    "",
    "## 摘要",
    "",
    parsedCard.summary,
    "",
    "## 标签",
    "",
    parsedCard.tags.length > 0
      ? parsedCard.tags.map(tag => `- ${tag}`).join("\n")
      : "- 无",
    "",
    "## 完整内容",
    "",
    parsedCard.content,
    "",
    "## 时间线",
    "",
    parsedCard.timelineEvents.length > 0
      ? parsedCard.timelineEvents
          .map(event =>
            [
              `### ${event.label}`,
              `- 类型：${event.type}`,
              `- 时间：${event.createdAt}`,
              event.detail ? `- 说明：${event.detail}` : null,
              "",
            ]
              .filter(Boolean)
              .join("\n")
          )
          .join("\n")
      : "暂无时间线事件",
  ];

  return lines.join("\n");
}

function decodePromptTargetFromRun(
  run: Pick<AiRunRecord, "feature" | "inputText">
): { target: AiPromptPresetTarget; content: string } | null {
  const inputText = run.inputText.trim();
  if (!inputText) return null;

  switch (run.feature) {
    case "inbox-preview":
      return {
        target: "inbox",
        content: inputText,
      };
    case "review": {
      const [_period, ...rest] = inputText.split(":");
      const content = rest.join(":").trim();
      return content ? { target: "review-focus", content } : null;
    }
    case "planning": {
      const [_horizon, ...rest] = inputText.split(":");
      const content = rest.join(":").trim();
      return content ? { target: "plan-goal", content } : null;
    }
    case "memory-query":
      return {
        target: "memory-question",
        content: inputText,
      };
    case "file-record-preview":
    case "file-analysis": {
      const [_prefix, _fileId, ...rest] = inputText.split(":");
      const content = rest.join(":").trim();
      return content ? { target: "file-prompt", content } : null;
    }
    case "file-query": {
      const [_prefix, _fileId, ...rest] = inputText.split(":");
      const content = rest.join(":").trim();
      return content ? { target: "file-question", content } : null;
    }
    case "workflow": {
      const [_period, _horizon, ...rest] = inputText.split(":");
      const content = rest.join(":").trim();
      return content ? { target: "workflow-objective", content } : null;
    }
    default:
      return null;
  }
}

export function createPromptPresetFromRun(
  run: Pick<AiRunRecord, "feature" | "inputText">
): AiPromptPreset | null {
  const decoded = decodePromptTargetFromRun(run);
  if (!decoded) return null;

  return {
    id: createAssetId("prompt"),
    title: `${formatPromptPresetTarget(decoded.target)} ${new Date()
      .toISOString()
      .slice(0, 10)}`,
    target: decoded.target,
    content: decoded.content,
    createdAt: nowIsoString(),
    sourceFeature: run.feature,
  };
}

export function createPreviewTemplateFromRun(
  run: Pick<
    AiRunRecord,
    "feature" | "summary" | "warnings" | "followUpQuestions" | "operations"
  >,
  selectedOperationIndexes: number[]
): AiPreviewTemplate | null {
  const operations =
    selectedOperationIndexes.length > 0
      ? selectedOperationIndexes
          .map(index => run.operations[index])
          .filter(Boolean)
      : [];

  if (operations.length === 0) {
    return null;
  }

  const preview: AiPreview = aiPreviewSchema.parse({
    summary: run.summary,
    warnings: run.warnings,
    followUpQuestions: run.followUpQuestions,
    operations,
  });

  return {
    id: createAssetId("template"),
    title: `${formatFeatureLabel(run.feature)} 模板 ${new Date()
      .toISOString()
      .slice(0, 10)}`,
    sourceFeature: run.feature,
    createdAt: nowIsoString(),
    preview,
  };
}

export function createAiMemoryCardFromRun(
  run: Pick<
    AiRunRecord,
    "id" | "feature" | "summary" | "responseText" | "createdAt"
  >
): AiMemoryCard | null {
  const content = run.responseText?.trim() ?? "";
  if (!content) return null;

  const summary =
    summarizeMemoryText(run.summary, 180) ||
    summarizeMemoryText(content, 180) ||
    "AI 记忆卡片";

  return aiMemoryCardSchema.parse({
    id: createAssetId("memory"),
    title: `${formatFeatureLabel(run.feature)} ${new Date(run.createdAt)
      .toISOString()
      .slice(0, 10)}`,
    summary,
    content,
    tags: createMemoryTagsFromFeature(run.feature),
    sourceFeature: run.feature,
    sourceRunId: run.id,
    sourceRecordId: null,
    createdAt: nowIsoString(),
    updatedAt: nowIsoString(),
    lastReviewedAt: null,
    reviewCount: 0,
    timelineEvents: [
      createMemoryTimelineEvent({
        type: "created",
        label: "记忆已创建",
        detail: `来源：${formatFeatureLabel(run.feature)}`,
        createdAt: toIsoString(run.createdAt),
      }),
    ],
    pinned: false,
    archived: false,
  });
}

export function createAiMemoryCardFromCustomRecord(input: {
  id: number;
  date: string;
  title: string;
  recordType: string;
  value: number | null;
  unit: string;
  tags: string[];
  plainNotes: string;
  templateName?: string | null;
  structuredFields?: readonly { key: string; label: string; text: string }[];
  createdAt: string;
}) {
  const structuredFields = (input.structuredFields ?? []).filter(
    field => field.label.trim() && field.text.trim()
  );
  const structuredSummary = structuredFields
    .slice(0, 3)
    .map(field => `${field.label}：${field.text}`)
    .join("；");
  const summaryParts = [
    input.recordType,
    input.templateName ? `模板 ${input.templateName}` : null,
    input.value != null
      ? `${input.value}${input.unit ? ` ${input.unit}` : ""}`
      : null,
    structuredSummary || null,
    input.plainNotes ? summarizeMemoryText(input.plainNotes, 120) : null,
  ].filter(Boolean);

  const contentLines = [
    `日期：${input.date}`,
    `类型：${input.recordType}`,
    input.templateName ? `模板：${input.templateName}` : null,
    input.value != null
      ? `数值：${input.value}${input.unit ? ` ${input.unit}` : ""}`
      : null,
    input.tags.length > 0 ? `标签：${input.tags.join(", ")}` : null,
    structuredFields.length > 0
      ? `结构化字段：\n${structuredFields
          .map(field => `- ${field.label}：${field.text}`)
          .join("\n")}`
      : null,
    input.plainNotes ? `备注：${input.plainNotes}` : null,
  ].filter(Boolean);

  return aiMemoryCardSchema.parse({
    id: createAssetId("memory"),
    title: `${input.title} · ${input.date}`,
    summary: summaryParts.join(" · ") || input.title,
    content: contentLines.join("\n"),
    tags: Array.from(
      new Set(
        [
          "record",
          input.templateName ? "template" : "",
          input.recordType,
          ...input.tags,
        ].filter(Boolean)
      )
    ).slice(0, 12),
    sourceFeature: "custom-record",
    sourceRunId: null,
    sourceRecordId: input.id,
    createdAt: nowIsoString(),
    updatedAt: nowIsoString(),
    lastReviewedAt: null,
    reviewCount: 0,
    timelineEvents: [
      createMemoryTimelineEvent({
        type: "created",
        label: "记忆已创建",
        detail: `来源记录：${input.recordType}`,
        createdAt: toIsoString(input.createdAt),
      }),
    ],
    pinned: false,
    archived: false,
  });
}

export function upsertPromptPreset(
  assets: AiWorkspaceAssets,
  preset: AiPromptPreset
) {
  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    promptPresets: [preset, ...assets.promptPresets].slice(0, 24),
  });
}

export function upsertPreviewTemplate(
  assets: AiWorkspaceAssets,
  template: AiPreviewTemplate
) {
  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    previewTemplates: [template, ...assets.previewTemplates].slice(0, 24),
  });
}

export function createDraftInboxItem(content: string): AiDraftInboxItem {
  const trimmed = content.trim();
  return aiDraftInboxItemSchema.parse({
    id: createAssetId("draft"),
    title:
      trimmed.length > 24
        ? `${trimmed.slice(0, 24)}...`
        : trimmed || "未命名草稿",
    content: trimmed,
    createdAt: nowIsoString(),
  });
}

export function upsertDraftInboxItem(
  assets: AiWorkspaceAssets,
  item: AiDraftInboxItem
) {
  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    draftInboxItems: [item, ...assets.draftInboxItems].slice(0, 24),
  });
}

export function createRunRecipeFromRun(
  run: Pick<AiRunRecord, "feature" | "inputText">
): AiRunRecipe | null {
  if (!parseAiRunReplayPlan(run)) {
    return null;
  }

  return aiRunRecipeSchema.parse({
    id: createAssetId("recipe"),
    title: buildAiRunRecipeTitle(
      run.feature,
      run.inputText,
      formatFeatureLabel
    ),
    feature: run.feature,
    inputText: run.inputText,
    createdAt: nowIsoString(),
  });
}

export function upsertRunRecipe(
  assets: AiWorkspaceAssets,
  recipe: AiRunRecipe
) {
  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    runRecipes: [recipe, ...assets.runRecipes].slice(0, 24),
  });
}

export function upsertAiMemoryCard(
  assets: AiWorkspaceAssets,
  card: AiMemoryCard
) {
  const existingCard =
    assets.memoryCards.find(item => {
      if (item.id === card.id) return true;
      if (card.sourceRunId && item.sourceRunId === card.sourceRunId) {
        return true;
      }
      if (
        card.sourceRecordId != null &&
        item.sourceRecordId === card.sourceRecordId
      ) {
        return true;
      }
      return false;
    }) ?? null;
  const nextCard = existingCard
    ? aiMemoryCardSchema.parse({
        ...existingCard,
        ...card,
        timelineEvents:
          existingCard.timelineEvents.length > 0
            ? existingCard.timelineEvents
            : card.timelineEvents,
      })
    : card;
  const deduped = assets.memoryCards.filter(item => {
    if (item.id === card.id) return false;
    if (card.sourceRunId && item.sourceRunId === card.sourceRunId) {
      return false;
    }
    if (
      card.sourceRecordId != null &&
      item.sourceRecordId === card.sourceRecordId
    ) {
      return false;
    }
    return true;
  });
  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: [nextCard, ...deduped].slice(0, 48),
  });
}

export function updateAiMemoryCardTags(
  assets: AiWorkspaceAssets,
  input: { cardId: string; tags: string[] }
) {
  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: assets.memoryCards.map(card =>
      card.id === input.cardId
        ? appendMemoryTimelineEvent(
            {
              ...card,
              tags: Array.from(
                new Set(
                  input.tags.map(tag => normalizeMemoryTag(tag)).filter(Boolean)
                )
              ).slice(0, 12),
              updatedAt: nowIsoString(),
            },
            createMemoryTimelineEvent({
              type: "tags-updated",
              label: "标签已更新",
              detail: input.tags.join(", "),
            })
          )
        : card
    ),
  });
}

export function markAiMemoryCardReviewed(
  assets: AiWorkspaceAssets,
  input: { cardId: string; reviewedAt?: string | Date }
) {
  const reviewedAt = toIsoString(input.reviewedAt ?? nowIsoString());

  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: assets.memoryCards.map(card =>
      card.id === input.cardId
        ? appendMemoryTimelineEvent(
            {
              ...card,
              lastReviewedAt: reviewedAt,
              reviewCount: Math.min((card.reviewCount ?? 0) + 1, 999),
              updatedAt: reviewedAt,
            },
            createMemoryTimelineEvent({
              type: "reviewed",
              label: "已标记为复查",
              createdAt: reviewedAt,
            })
          )
        : card
    ),
  });
}

export function applyAiMemoryReviewResult(
  assets: AiWorkspaceAssets,
  input: {
    cardId: string;
    reviewedAt?: string | Date;
    summary: string;
  }
) {
  const reviewedAt = toIsoString(input.reviewedAt ?? nowIsoString());
  const nextSummary = summarizeMemoryText(input.summary, 220);

  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: assets.memoryCards.map(card =>
      card.id === input.cardId
        ? appendMemoryTimelineEvent(
            {
              ...card,
              summary: nextSummary || card.summary,
              lastReviewedAt: reviewedAt,
              reviewCount: Math.min((card.reviewCount ?? 0) + 1, 999),
              updatedAt: reviewedAt,
            },
            createMemoryTimelineEvent({
              type: "summary-refreshed",
              label: "复查结论已回写",
              detail: nextSummary || card.summary,
              createdAt: reviewedAt,
            })
          )
        : card
    ),
  });
}

export function applyAiMemoryBulkAction(
  assets: AiWorkspaceAssets,
  input: { cardIds: string[]; action: AiMemoryBulkAction }
) {
  const targetIds = new Set(input.cardIds);

  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: assets.memoryCards.map(card => {
      if (!targetIds.has(card.id)) return card;

      switch (input.action) {
        case "pin":
          return appendMemoryTimelineEvent(
            {
              ...card,
              pinned: true,
              updatedAt: nowIsoString(),
            },
            createMemoryTimelineEvent({
              type: "pinned",
              label: "已置顶",
            })
          );
        case "unpin":
          return appendMemoryTimelineEvent(
            {
              ...card,
              pinned: false,
              updatedAt: nowIsoString(),
            },
            createMemoryTimelineEvent({
              type: "unpinned",
              label: "已取消置顶",
            })
          );
        case "archive":
          return appendMemoryTimelineEvent(
            {
              ...card,
              archived: true,
              updatedAt: nowIsoString(),
            },
            createMemoryTimelineEvent({
              type: "archived",
              label: "已归档",
            })
          );
        case "restore":
          return appendMemoryTimelineEvent(
            {
              ...card,
              archived: false,
              updatedAt: nowIsoString(),
            },
            createMemoryTimelineEvent({
              type: "restored",
              label: "已恢复",
            })
          );
      }
    }),
  });
}

export function applyAiMemoryManagementSuggestions(
  assets: AiWorkspaceAssets,
  suggestions: AiMemoryManagementSuggestion[]
) {
  const pinCardIds = new Set(
    suggestions.filter(item => item.action === "pin").map(item => item.cardId)
  );
  const archiveCardIds = new Set(
    suggestions
      .filter(item => item.action === "archive")
      .map(item => item.cardId)
  );

  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: assets.memoryCards.map(card => {
      if (!pinCardIds.has(card.id) && !archiveCardIds.has(card.id)) {
        return card;
      }

      const nextCard = {
        ...card,
        pinned: pinCardIds.has(card.id) ? true : card.pinned,
        archived: archiveCardIds.has(card.id) ? true : card.archived,
        updatedAt: nowIsoString(),
      };

      if (pinCardIds.has(card.id)) {
        return appendMemoryTimelineEvent(
          nextCard,
          createMemoryTimelineEvent({
            type: "pinned",
            label: "已按建议置顶",
          })
        );
      }

      return appendMemoryTimelineEvent(
        nextCard,
        createMemoryTimelineEvent({
          type: "archived",
          label: "已按建议归档",
        })
      );
    }),
  });
}

export function appendAiMemoryFollowUpEvent(
  assets: AiWorkspaceAssets,
  input: {
    cardId: string;
    action:
      | "follow-up-planning"
      | "follow-up-workflow"
      | "follow-up-automation"
      | "follow-up-record-preview";
    label: string;
    detail?: string;
    createdAt?: string | Date;
  }
) {
  const createdAt = toIsoString(input.createdAt ?? nowIsoString());

  return aiWorkspaceAssetsSchema.parse({
    ...assets,
    memoryCards: assets.memoryCards.map(card =>
      card.id === input.cardId
        ? appendMemoryTimelineEvent(
            {
              ...card,
              updatedAt: createdAt,
            },
            createMemoryTimelineEvent({
              type: input.action,
              label: input.label,
              detail: input.detail,
              createdAt,
            })
          )
        : card
    ),
  });
}

export function listAiMemorySuggestions(input: {
  runs: Array<
    Pick<
      AiRunRecord,
      "id" | "feature" | "summary" | "responseText" | "createdAt"
    >
  >;
  records: Array<{
    id: number;
    title: string;
    recordType: string;
    plainNotes: string;
    value: number | null;
    unit: string;
    templateName?: string | null;
    structuredFields?: readonly { key: string; label: string; text: string }[];
    createdAt: string | Date;
  }>;
  memoryCards: AiMemoryCard[];
  limit?: number;
}): AiMemorySuggestion[] {
  const limit = input.limit ?? 8;
  const savedRunIds = new Set(
    input.memoryCards
      .map(card => card.sourceRunId)
      .filter((id): id is string => Boolean(id))
  );
  const savedRecordIds = new Set(
    input.memoryCards
      .map(card => card.sourceRecordId)
      .filter((id): id is number => typeof id === "number")
  );

  const runSuggestions: AiMemorySuggestion[] = input.runs
    .filter(run => !savedRunIds.has(run.id))
    .filter(run => Boolean(run.responseText?.trim()))
    .map(run => ({
      id: `run:${run.id}`,
      sourceType: "run",
      sourceRunId: run.id,
      title: `${formatFeatureLabel(run.feature)} 运行`,
      summary:
        summarizeMemoryText(run.summary, 120) ||
        summarizeMemoryText(run.responseText ?? "", 120) ||
        "可保存为记忆卡片",
      createdAt: toIsoString(run.createdAt),
      featureLabel: formatFeatureLabel(run.feature),
    }));

  const recordSuggestions: AiMemorySuggestion[] = input.records
    .filter(record => !savedRecordIds.has(record.id))
    .filter(
      record =>
        Boolean(record.plainNotes.trim()) ||
        record.value != null ||
        record.recordType.length > 0 ||
        Boolean(record.templateName) ||
        Boolean(record.structuredFields?.length)
    )
    .map(record => {
      const structuredSummary =
        record.structuredFields
          ?.slice(0, 3)
          .map(field => `${field.label}：${field.text}`)
          .join("；") ?? "";
      return {
        id: `record:${record.id}`,
        sourceType: "record",
        sourceRecordId: record.id,
        title: record.title,
        summary:
          structuredSummary ||
          summarizeMemoryText(record.plainNotes, 120) ||
          `${record.recordType}${record.value != null ? ` · ${record.value}${record.unit ? ` ${record.unit}` : ""}` : ""}`,
        createdAt: toIsoString(record.createdAt),
        featureLabel: record.templateName
          ? `模板记录 · ${record.templateName}`
          : `记录 · ${record.recordType}`,
      } satisfies AiMemorySuggestion;
    });

  return [...runSuggestions, ...recordSuggestions]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

function getMemoryReviewIntervalDays(card: AiMemoryCard) {
  const normalizedTags = card.tags.map(tag => normalizeMemoryTag(tag));

  if (card.pinned) return 10;
  if (normalizedTags.includes("automation")) return 14;
  if (normalizedTags.some(tag => MEMORY_REVIEW_PRIORITY_TAGS.has(tag))) {
    return 14;
  }
  if (
    card.sourceFeature === "review" ||
    card.sourceFeature === "memory-query" ||
    card.sourceFeature === "planning" ||
    card.sourceFeature === "workflow" ||
    card.sourceFeature === "alerts"
  ) {
    return 16;
  }
  return 21;
}

function getMemoryActionableTags(card: AiMemoryCard) {
  const normalizedTags = Array.from(
    new Set(card.tags.map(tag => normalizeMemoryTag(tag)).filter(Boolean))
  );
  const meaningfulTags = normalizedTags.filter(
    tag => !MEMORY_FOLLOW_UP_GENERIC_TAGS.has(tag)
  );

  return meaningfulTags.length > 0 ? meaningfulTags : normalizedTags;
}

function buildFallbackMemoryTimelineItems(
  card: AiMemoryCard
): AiMemoryTimelineItem[] {
  const items: AiMemoryTimelineItem[] = [
    {
      id: `fallback:created:${card.id}`,
      cardId: card.id,
      cardTitle: card.title,
      eventType: "created",
      label: "记忆已创建",
      detail: `来源：${card.sourceFeature}`,
      createdAt: toIsoString(card.createdAt),
    },
  ];

  if (card.lastReviewedAt) {
    items.push({
      id: `fallback:reviewed:${card.id}`,
      cardId: card.id,
      cardTitle: card.title,
      eventType: "reviewed",
      label: "已完成复查",
      detail: `累计复查 ${card.reviewCount ?? 0} 次`,
      createdAt: toIsoString(card.lastReviewedAt),
    });
  }

  return items;
}

export function listAiMemoryTimelineEvents(input: {
  memoryCards: AiMemoryCard[];
  limit?: number;
}): AiMemoryTimelineItem[] {
  const limit = input.limit ?? 18;

  return input.memoryCards
    .flatMap(card => {
      const items =
        card.timelineEvents.length > 0
          ? card.timelineEvents.map(event => ({
              id: `${card.id}:${event.id}`,
              cardId: card.id,
              cardTitle: card.title,
              eventType: event.type,
              label: event.label,
              detail: event.detail,
              createdAt: toIsoString(event.createdAt),
            }))
          : buildFallbackMemoryTimelineItems(card);

      return items.filter(item => Boolean(item.createdAt));
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

export function listAiMemoryReviewSuggestions(input: {
  memoryCards: AiMemoryCard[];
  limit?: number;
  now?: Date;
}): AiMemoryReviewSuggestion[] {
  const limit = input.limit ?? 5;
  const now = input.now ?? new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  return input.memoryCards
    .filter(card => !card.archived)
    .flatMap(card => {
      const referenceTimestamp = toTimestamp(
        card.lastReviewedAt || card.updatedAt || card.createdAt
      );
      if (referenceTimestamp <= 0) return [];

      const reviewIntervalDays = getMemoryReviewIntervalDays(card);
      const dueAt = addDays(new Date(referenceTimestamp), reviewIntervalDays);
      const overdueMs = now.getTime() - dueAt.getTime();
      if (overdueMs < 0) return [];

      const daysSinceReview = Math.max(
        1,
        Math.floor((now.getTime() - referenceTimestamp) / dayMs)
      );
      const overdueDays = Math.max(1, Math.floor(overdueMs / dayMs));
      const normalizedTags = Array.from(
        new Set(card.tags.map(tag => normalizeMemoryTag(tag)).filter(Boolean))
      );
      const reasons = [
        card.lastReviewedAt
          ? `距离上次复查已 ${daysSinceReview} 天`
          : `自保存后已 ${daysSinceReview} 天未复查`,
        `建议周期 ${reviewIntervalDays} 天`,
        normalizedTags.includes("automation") ? "来自自动化结果" : null,
        card.pinned ? "当前为置顶记忆" : null,
      ].filter(Boolean);
      const priority =
        overdueDays +
        (card.pinned ? 3 : 0) +
        (normalizedTags.includes("automation") ? 2 : 0) +
        (normalizedTags.some(tag => MEMORY_REVIEW_PRIORITY_TAGS.has(tag))
          ? 1
          : 0);

      return [
        {
          suggestion: {
            id: `review:${card.id}`,
            cardId: card.id,
            cardTitle: card.title,
            summary: card.summary,
            reason: reasons.join("；"),
            createdAt: toIsoString(card.updatedAt || card.createdAt),
            lastReviewedAt: card.lastReviewedAt,
            reviewCount: card.reviewCount ?? 0,
          },
          priority,
          dueAt: dueAt.getTime(),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.priority - left.priority || left.dueAt - right.dueAt
    )
    .slice(0, limit)
    .map(item => item.suggestion);
}

export function listAiMemoryFollowUpSuggestions(input: {
  memoryCards: AiMemoryCard[];
  limit?: number;
  now?: Date;
}): AiMemoryFollowUpSuggestion[] {
  const limit = input.limit ?? 6;
  const now = input.now ?? new Date();
  const recentWindowMs = 3 * 24 * 60 * 60 * 1000;

  return input.memoryCards
    .filter(card => !card.archived)
    .flatMap(card => {
      const reviewedAt = toTimestamp(card.lastReviewedAt);
      if (reviewedAt <= 0 || now.getTime() - reviewedAt > recentWindowMs) {
        return [];
      }

      const tags = getMemoryActionableTags(card);
      const primaryTag = tags[0] ?? card.sourceFeature;
      const suggestions: AiMemoryFollowUpSuggestion[] = [];
      const hasPlanTag = tags.some(tag =>
        ["insight", "review", "plan", "goal", "project"].includes(tag)
      );
      const hasWorkflowTag = tags.some(tag =>
        [
          "sleep",
          "workflow",
          "automation",
          "habit",
          "routine",
          "alert",
        ].includes(tag)
      );

      if (
        hasPlanTag ||
        card.sourceFeature === "review" ||
        card.sourceFeature === "planning" ||
        card.sourceFeature === "memory-query"
      ) {
        suggestions.push({
          id: `followup:planning:${card.id}`,
          cardId: card.id,
          cardTitle: card.title,
          summary: card.summary,
          action: "planning",
          reason: "刚完成复查，适合把最新结论转成下一阶段计划目标。",
          createdAt: toIsoString(card.lastReviewedAt || card.updatedAt),
          actionTag: primaryTag,
        });
      }

      if (
        hasWorkflowTag ||
        card.sourceFeature === "workflow" ||
        card.sourceFeature === "alerts"
      ) {
        suggestions.push({
          id: `followup:workflow:${card.id}`,
          cardId: card.id,
          cardTitle: card.title,
          summary: card.summary,
          action: "workflow",
          reason: "刚完成复查，适合马上生成执行动作或恢复流程。",
          createdAt: toIsoString(card.lastReviewedAt || card.updatedAt),
          actionTag: primaryTag,
        });
      }

      if (tags.length > 0) {
        suggestions.push({
          id: `followup:automation:${card.id}`,
          cardId: card.id,
          cardTitle: card.title,
          summary: card.summary,
          action: "automation",
          reason: "如果这条结论会持续出现，可以直接转成自动化追踪规则。",
          createdAt: toIsoString(card.lastReviewedAt || card.updatedAt),
          actionTag: primaryTag,
        });
      }

      suggestions.push({
        id: `followup:record-preview:${card.id}`,
        cardId: card.id,
        cardTitle: card.title,
        summary: card.summary,
        action: "record-preview",
        reason:
          "把这次复查结论直接转成可确认的记录 / 待办草稿，便于快速写入系统。",
        createdAt: toIsoString(card.lastReviewedAt || card.updatedAt),
        actionTag: primaryTag,
      });

      return suggestions;
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

export function listAiMemoryManagementSuggestions(input: {
  memoryCards: AiMemoryCard[];
  limit?: number;
  now?: Date;
}): AiMemoryManagementSuggestion[] {
  const limit = input.limit ?? 6;
  const now = input.now ?? new Date();

  const pinSuggestions = input.memoryCards
    .filter(card => !card.archived && !card.pinned)
    .flatMap(card => {
      const matchedTags = Array.from(
        new Set(
          card.tags
            .map(tag => normalizeMemoryTag(tag))
            .filter(tag => HIGH_VALUE_MEMORY_TAGS.has(tag))
        )
      );
      const reasons: string[] = [];
      let score = 0;

      if (PINNABLE_MEMORY_FEATURES.has(card.sourceFeature)) {
        score += 2;
        reasons.push(`${card.sourceFeature} 输出更适合作为长期上下文`);
      }
      if (matchedTags.length > 0) {
        score += 2;
        reasons.push(`包含高价值标签：${matchedTags.slice(0, 3).join(" / ")}`);
      }
      if (card.summary.length >= 48 || card.content.length >= 160) {
        score += 1;
        reasons.push("内容较完整，后续复用价值更高");
      }

      if (score < 3) {
        return [];
      }

      return [
        {
          suggestion: {
            id: `pin:${card.id}`,
            cardId: card.id,
            action: "pin" as const,
            cardTitle: card.title,
            summary: card.summary,
            reason: reasons.join("；"),
            createdAt: toIsoString(card.updatedAt || card.createdAt),
          },
          score,
          updatedAt: toTimestamp(card.updatedAt || card.createdAt),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.score - left.score || right.updatedAt - left.updatedAt
    )
    .slice(0, Math.min(3, limit));

  const pinSuggestionCardIds = new Set(
    pinSuggestions.map(item => item.suggestion.cardId)
  );

  const archiveSuggestions = input.memoryCards
    .filter(card => !card.archived && !card.pinned)
    .filter(card => !pinSuggestionCardIds.has(card.id))
    .flatMap(card => {
      const updatedAt = toTimestamp(card.updatedAt || card.createdAt);
      const ageDays =
        updatedAt <= 0
          ? 0
          : Math.floor((now.getTime() - updatedAt) / (24 * 60 * 60 * 1000));
      const normalizedTags = Array.from(
        new Set(card.tags.map(tag => normalizeMemoryTag(tag)).filter(Boolean))
      );
      const lowSignal =
        normalizedTags.length <= 1 ||
        card.summary.length < 32 ||
        card.content.length < 120;

      if (ageDays < 21 || !lowSignal) {
        return [];
      }

      const reasons = [
        `已超过 ${ageDays} 天未更新`,
        normalizedTags.length <= 1 ? "标签较少" : null,
        card.summary.length < 32 ? "摘要较短" : null,
        card.content.length < 120 ? "内容较短" : null,
      ].filter(Boolean);

      return [
        {
          suggestion: {
            id: `archive:${card.id}`,
            cardId: card.id,
            action: "archive" as const,
            cardTitle: card.title,
            summary: card.summary,
            reason: reasons.join("；"),
            createdAt: toIsoString(card.updatedAt || card.createdAt),
          },
          ageDays,
        },
      ];
    })
    .sort((left, right) => right.ageDays - left.ageDays)
    .slice(0, Math.max(0, limit - pinSuggestions.length));

  return [...pinSuggestions, ...archiveSuggestions]
    .map(item => item.suggestion)
    .slice(0, limit);
}
