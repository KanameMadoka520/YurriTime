import type {
  AiProviderRouteScope,
  AiProviderType,
  AiRunFeature,
  AiRunStatus,
} from "@shared/ai";
import { formatFeatureLabel, formatRunStatus } from "./aiDisplay";
import { AI_PROVIDER_ROUTE_SCOPE_OPTIONS } from "./aiProviderRouting";
import {
  AI_RUN_SCOPE_FILTER_OPTIONS,
  type AiRunScopeFilter,
} from "./aiRunFilters";
import type { AiRunIssueCluster } from "./aiRunInsights";
import { buildAiRunLogFiltersForIssueCluster } from "./aiRunLogRoute";
import type { DashboardAiGovernanceProviderHealth } from "./dashboardAiGovernance";

export const AI_RUN_LOG_PRESETS_KEY = "ai_run_log_presets_v1";
const MAX_AI_RUN_LOG_PRESETS = 16;

export type AiRunLogPresetSourceType =
  | "manual"
  | "issue-cluster"
  | "route-scope"
  | "provider-health";

export type AiRunLogPresetState = {
  searchText: string;
  feature: AiRunFeature | "all";
  status: AiRunStatus | "all";
  providerType: AiProviderType | "all";
  routeScope: AiProviderRouteScope | "all";
  scope: AiRunScopeFilter;
};

export type AiRunLogPreset = AiRunLogPresetState & {
  id: string;
  label: string;
  sourceType: AiRunLogPresetSourceType;
  sourceLabel: string | null;
  pinned: boolean;
  usageCount: number;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AiRunLogPresetRecommendation = {
  recommendationKey: string;
  preset: AiRunLogPreset;
  reason: string;
  source: "issue-cluster" | "provider-health";
};

export type AiRunLogPresetDuplicateGroup = {
  stateKey: string;
  presets: AiRunLogPreset[];
};

export type AiRunLogPresetMaintenanceSignals = {
  stalePresets: AiRunLogPreset[];
  duplicateGroups: AiRunLogPresetDuplicateGroup[];
  totalIssues: number;
};

export type AiRunLogPresetDuplicateMergePreview = {
  stateKey: string;
  keptPreset: AiRunLogPreset;
  removedPresets: AiRunLogPreset[];
  mergedUsageCount: number;
  mergedLastOpenedAt: string | null;
  mergedPinned: boolean;
};

export type AiRunLogPresetMaintenancePreview = {
  stalePresets: AiRunLogPreset[];
  duplicateMergePreviews: AiRunLogPresetDuplicateMergePreview[];
  removedByCleanupCount: number;
  removedByMergeCount: number;
};

export type AiRunLogPresetMaintenanceActionResult =
  | {
      action: "cleanup-stale";
      removedPresets: AiRunLogPreset[];
      removedCount: number;
    }
  | {
      action: "merge-duplicates";
      keptPresets: AiRunLogPreset[];
      removedPresets: AiRunLogPreset[];
      removedCount: number;
      mergedUsageCount: number;
    };

function normalizeAiRunLogPresetState(
  state: Partial<AiRunLogPresetState>
): AiRunLogPresetState {
  return {
    searchText: state.searchText?.trim() ?? "",
    feature: state.feature ?? "all",
    status: state.status ?? "all",
    providerType: state.providerType ?? "all",
    routeScope: state.routeScope ?? "all",
    scope: state.scope ?? "all",
  };
}

export const normalizeAiRunLogPresetFilters = normalizeAiRunLogPresetState;

function normalizeAiRunLogPresetLabel(label: string) {
  return label.trim().slice(0, 80);
}

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function sortAiRunLogPresets(presets: readonly AiRunLogPreset[]) {
  return [...presets].sort(
    (left, right) =>
      Number(right.pinned) - Number(left.pinned) ||
      toTime(right.lastOpenedAt) - toTime(left.lastOpenedAt) ||
      right.usageCount - left.usageCount ||
      toTime(right.updatedAt) - toTime(left.updatedAt) ||
      left.label.localeCompare(right.label)
  );
}

export function formatAiRunLogPresetSourceLabel(
  sourceType: AiRunLogPresetSourceType,
  sourceLabel: string | null | undefined
) {
  const normalizedLabel = sourceLabel?.trim() || null;

  switch (sourceType) {
    case "issue-cluster":
      return normalizedLabel ? `问题簇 · ${normalizedLabel}` : "问题簇";
    case "route-scope":
      return normalizedLabel ? `能力域 · ${normalizedLabel}` : "能力域";
    case "provider-health":
      return normalizedLabel ? `Provider · ${normalizedLabel}` : "Provider";
    case "manual":
    default:
      return "手动";
  }
}

const ROUTE_SCOPE_LABEL_BY_VALUE = new Map(
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS.map(option => [option.scope, option.label])
);
const RUN_SCOPE_LABEL_BY_VALUE = new Map(
  AI_RUN_SCOPE_FILTER_OPTIONS.map(option => [option.value, option.label])
);

export function buildAiRunLogPresetLabel(
  state: Partial<AiRunLogPresetState>
) {
  const normalized = normalizeAiRunLogPresetState(state);
  const parts = [
    normalized.scope === "all"
      ? null
      : RUN_SCOPE_LABEL_BY_VALUE.get(normalized.scope) ?? normalized.scope,
    normalized.status === "all" ? null : formatRunStatus(normalized.status),
    normalized.feature === "all" ? null : formatFeatureLabel(normalized.feature),
    normalized.routeScope === "all"
      ? null
      : ROUTE_SCOPE_LABEL_BY_VALUE.get(normalized.routeScope) ??
        normalized.routeScope,
    normalized.providerType === "all" ? null : normalized.providerType,
    normalized.searchText ? `搜索 ${normalized.searchText.slice(0, 18)}` : null,
  ].filter((part): part is string => Boolean(part));

  return parts.join(" · ") || "全部运行";
}

export function parseAiRunLogPresets(raw: string | null | undefined) {
  if (!raw) return [] as AiRunLogPreset[];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [] as AiRunLogPreset[];

    return parsed
      .map(item => {
        if (!item || typeof item !== "object") return null;
        const id =
          typeof item.id === "string" && item.id.trim() ? item.id.trim() : null;
        const label =
          typeof item.label === "string" && item.label.trim()
            ? normalizeAiRunLogPresetLabel(item.label)
            : null;
        const createdAt =
          typeof item.createdAt === "string" && item.createdAt.trim()
            ? item.createdAt.trim()
            : new Date(0).toISOString();
        const updatedAt =
          typeof item.updatedAt === "string" && item.updatedAt.trim()
            ? item.updatedAt.trim()
            : createdAt;

        if (!id || !label) return null;

        return {
          id,
          label,
          sourceType:
            item.sourceType === "issue-cluster" ||
            item.sourceType === "route-scope" ||
            item.sourceType === "provider-health"
              ? item.sourceType
              : "manual",
          sourceLabel:
            typeof item.sourceLabel === "string" && item.sourceLabel.trim()
              ? item.sourceLabel.trim()
              : null,
          pinned: item.pinned === true,
          usageCount:
            typeof item.usageCount === "number" && Number.isFinite(item.usageCount)
              ? Math.max(0, Math.round(item.usageCount))
              : 0,
          lastOpenedAt:
            typeof item.lastOpenedAt === "string" && item.lastOpenedAt.trim()
              ? item.lastOpenedAt.trim()
              : null,
          createdAt,
          updatedAt,
          ...normalizeAiRunLogPresetState(item),
        } satisfies AiRunLogPreset;
      })
      .filter((item): item is AiRunLogPreset => Boolean(item))
      .sort(
        (left, right) =>
          Number(right.pinned) - Number(left.pinned) ||
          toTime(right.lastOpenedAt) - toTime(left.lastOpenedAt) ||
          right.usageCount - left.usageCount ||
          toTime(right.updatedAt) - toTime(left.updatedAt) ||
          left.label.localeCompare(right.label)
      )
      .slice(0, MAX_AI_RUN_LOG_PRESETS);
  } catch {
    return [] as AiRunLogPreset[];
  }
}

export function serializeAiRunLogPresets(presets: readonly AiRunLogPreset[]) {
  return JSON.stringify(
    presets.slice(0, MAX_AI_RUN_LOG_PRESETS).map(preset => ({
      id: preset.id,
      label: preset.label,
      sourceType: preset.sourceType,
      sourceLabel: preset.sourceLabel,
      pinned: preset.pinned,
      usageCount: preset.usageCount,
      lastOpenedAt: preset.lastOpenedAt,
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
      ...normalizeAiRunLogPresetState(preset),
    }))
  );
}

export function isAiRunLogPresetActive(
  preset: AiRunLogPreset,
  state: Partial<AiRunLogPresetState>
) {
  const normalized = normalizeAiRunLogPresetState(state);
  return (
    preset.searchText === normalized.searchText &&
    preset.feature === normalized.feature &&
    preset.status === normalized.status &&
    preset.providerType === normalized.providerType &&
    preset.routeScope === normalized.routeScope &&
    preset.scope === normalized.scope
  );
}

export function findMatchingAiRunLogPreset(
  presets: readonly AiRunLogPreset[],
  state: Partial<AiRunLogPresetState>
) {
  return presets.find(preset => isAiRunLogPresetActive(preset, state)) ?? null;
}

export function getAiRunLogPresetStateKey(
  state: Partial<AiRunLogPresetState>
) {
  const normalized = normalizeAiRunLogPresetState(state);
  return JSON.stringify([
    normalized.searchText,
    normalized.feature,
    normalized.status,
    normalized.providerType,
    normalized.routeScope,
    normalized.scope,
  ]);
}

export function createAiRunLogPreset(input: {
  label: string;
  state: Partial<AiRunLogPresetState>;
  now?: string;
  existingId?: string | null;
  sourceType?: AiRunLogPresetSourceType;
  sourceLabel?: string | null;
  pinned?: boolean;
  usageCount?: number;
  lastOpenedAt?: string | null;
}) {
  const now = input.now ?? new Date().toISOString();
  const label = normalizeAiRunLogPresetLabel(input.label);

  return {
    id:
      input.existingId?.trim() ||
      `ai-run-log-preset-${now}-${Math.random().toString(36).slice(2, 8)}`,
    label: label || buildAiRunLogPresetLabel(input.state),
    sourceType: input.sourceType ?? "manual",
    sourceLabel: input.sourceLabel?.trim() || null,
    pinned: input.pinned === true,
    usageCount:
      typeof input.usageCount === "number" && Number.isFinite(input.usageCount)
        ? Math.max(0, Math.round(input.usageCount))
        : 0,
    lastOpenedAt: input.lastOpenedAt?.trim() || null,
    createdAt: now,
    updatedAt: now,
    ...normalizeAiRunLogPresetState(input.state),
  } satisfies AiRunLogPreset;
}

export function buildAiRunLogPresetDraftForIssueCluster(
  cluster: Pick<
    AiRunIssueCluster,
    "key" | "label" | "searchText" | "features" | "providers" | "failedCount"
  >
) {
  const filters = buildAiRunLogFiltersForIssueCluster(cluster);
  const state = normalizeAiRunLogPresetState({
    searchText: filters.searchText ?? "",
    feature: filters.feature ?? "all",
    status: filters.status ?? "all",
    providerType: filters.providerType ?? "all",
    routeScope: "all",
    scope: filters.scope ?? "all",
  });

  return {
    label: `问题簇 · ${cluster.label}`,
    sourceType: "issue-cluster" as const,
    sourceLabel: cluster.label,
    state,
  };
}

export function buildAiRunLogPresetDraftForRouteScope(input: {
  scope: AiProviderRouteScope;
  label: string;
  failedOnly?: boolean;
}) {
  return {
    label: `能力域 · ${input.label}`,
    sourceType: "route-scope" as const,
    sourceLabel: input.label,
    state: normalizeAiRunLogPresetState({
      routeScope: input.scope,
      status: input.failedOnly ? "failed" : "all",
      scope: input.failedOnly ? "has-error" : "all",
    }),
  };
}

export function upsertAiRunLogPreset(
  presets: readonly AiRunLogPreset[],
  preset: AiRunLogPreset
) {
  const existing = presets.find(item => item.id === preset.id) ?? null;
  const nextPreset = existing
    ? {
        ...preset,
        createdAt: existing.createdAt,
        sourceType: preset.sourceType || existing.sourceType,
        sourceLabel: preset.sourceLabel ?? existing.sourceLabel,
        pinned: preset.pinned || existing.pinned,
        usageCount: preset.usageCount || existing.usageCount,
        lastOpenedAt: preset.lastOpenedAt ?? existing.lastOpenedAt,
      }
    : preset;

  return sortAiRunLogPresets([
    nextPreset,
    ...presets.filter(item => item.id !== preset.id),
  ]).slice(0, MAX_AI_RUN_LOG_PRESETS);
}

export function removeAiRunLogPreset(
  presets: readonly AiRunLogPreset[],
  presetId: string
) {
  return presets.filter(preset => preset.id !== presetId);
}

export function removeStaleAiRunLogPresets(
  presets: readonly AiRunLogPreset[],
  options: {
    now?: string;
    staleAfterDays?: number;
  } = {}
) {
  const stalePresetIds = new Set(
    buildAiRunLogPresetMaintenanceSignals(presets, options).stalePresets.map(
      preset => preset.id
    )
  );
  if (stalePresetIds.size === 0) return sortAiRunLogPresets(presets);
  return sortAiRunLogPresets(
    presets.filter(preset => !stalePresetIds.has(preset.id))
  );
}

export function toggleAiRunLogPresetPinned(
  presets: readonly AiRunLogPreset[],
  presetId: string,
  now = new Date().toISOString()
) {
  return sortAiRunLogPresets(
    presets.map(preset =>
      preset.id === presetId
        ? {
            ...preset,
            pinned: !preset.pinned,
            updatedAt: now,
          }
        : preset
    )
  );
}

export function markAiRunLogPresetOpened(
  presets: readonly AiRunLogPreset[],
  presetId: string,
  now = new Date().toISOString()
) {
  return sortAiRunLogPresets(
    presets.map(preset =>
      preset.id === presetId
        ? {
            ...preset,
            usageCount: preset.usageCount + 1,
            lastOpenedAt: now,
            updatedAt: now,
          }
        : preset
    )
  );
}

export function formatAiRunLogPresetUsageSummary(
  preset: Pick<AiRunLogPreset, "usageCount" | "lastOpenedAt">
) {
  const parts = [`已开 ${preset.usageCount} 次`];
  if (preset.lastOpenedAt) {
    parts.push(preset.lastOpenedAt.replace("T", " ").slice(0, 16));
  }
  return parts.join(" · ");
}

export function buildAiRunLogPresetMaintenancePreview(
  presets: readonly AiRunLogPreset[],
  options: {
    now?: string;
    staleAfterDays?: number;
  } = {}
): AiRunLogPresetMaintenancePreview {
  const signals = buildAiRunLogPresetMaintenanceSignals(presets, options);
  const duplicateMergePreviews = signals.duplicateGroups.flatMap(group => {
    const sortedGroup = sortAiRunLogPresets(group.presets);
    const keptPreset = sortedGroup[0];
    if (!keptPreset) return [];

    const lastOpenedAt =
      sortedGroup
        .map(preset => preset.lastOpenedAt)
        .filter((value): value is string => Boolean(value))
        .sort((left, right) => toTime(right) - toTime(left))[0] ?? null;

    return [
      {
        stateKey: group.stateKey,
        keptPreset,
        removedPresets: sortedGroup.slice(1),
        mergedUsageCount: sortedGroup.reduce(
          (total, preset) => total + preset.usageCount,
          0
        ),
        mergedLastOpenedAt: lastOpenedAt,
        mergedPinned: sortedGroup.some(preset => preset.pinned),
      } satisfies AiRunLogPresetDuplicateMergePreview,
    ];
  });

  return {
    stalePresets: signals.stalePresets,
    duplicateMergePreviews,
    removedByCleanupCount: signals.stalePresets.length,
    removedByMergeCount: duplicateMergePreviews.reduce(
      (total, preview) => total + preview.removedPresets.length,
      0
    ),
  };
}

export function buildAiRunLogPresetCleanupResult(
  preview: AiRunLogPresetMaintenancePreview
): AiRunLogPresetMaintenanceActionResult | null {
  if (preview.stalePresets.length === 0) return null;

  return {
    action: "cleanup-stale",
    removedPresets: preview.stalePresets,
    removedCount: preview.stalePresets.length,
  };
}

export function buildAiRunLogPresetMergeResult(
  preview: AiRunLogPresetMaintenancePreview
): AiRunLogPresetMaintenanceActionResult | null {
  if (preview.duplicateMergePreviews.length === 0) return null;

  return {
    action: "merge-duplicates",
    keptPresets: preview.duplicateMergePreviews.map(item => item.keptPreset),
    removedPresets: preview.duplicateMergePreviews.flatMap(
      item => item.removedPresets
    ),
    removedCount: preview.removedByMergeCount,
    mergedUsageCount: preview.duplicateMergePreviews.reduce(
      (total, item) => total + item.mergedUsageCount,
      0
    ),
  };
}

export function mergeAiRunLogPresetDuplicateGroups(
  presets: readonly AiRunLogPreset[],
  now = new Date().toISOString()
) {
  const duplicateMergePreviews =
    buildAiRunLogPresetMaintenancePreview(presets).duplicateMergePreviews;
  if (duplicateMergePreviews.length === 0) return sortAiRunLogPresets(presets);

  const mergedByStateKey = new Map<string, AiRunLogPreset>();
  for (const preview of duplicateMergePreviews) {
    const allPresets = [preview.keptPreset, ...preview.removedPresets];
    mergedByStateKey.set(preview.stateKey, {
      ...preview.keptPreset,
      pinned: preview.mergedPinned,
      usageCount: preview.mergedUsageCount,
      lastOpenedAt: preview.mergedLastOpenedAt,
      createdAt: allPresets
        .map(preset => preset.createdAt)
        .sort((left, right) => toTime(left) - toTime(right))[0] ?? now,
      updatedAt: now,
    });
  }

  return sortAiRunLogPresets([
    ...presets.filter(
      preset => !mergedByStateKey.has(getAiRunLogPresetStateKey(preset))
    ),
    ...Array.from(mergedByStateKey.values()),
  ]);
}

export function buildAiRunLogPresetMaintenanceSignals(
  presets: readonly AiRunLogPreset[],
  options: {
    now?: string;
    staleAfterDays?: number;
  } = {}
): AiRunLogPresetMaintenanceSignals {
  const nowTs = toTime(options.now ?? new Date().toISOString());
  const staleAfterDays = Math.max(1, options.staleAfterDays ?? 21);
  const staleAfterMs = staleAfterDays * 24 * 60 * 60 * 1000;

  const stalePresets = sortAiRunLogPresets(
    presets.filter(preset => {
      if (preset.pinned) return false;
      const lastActiveAt = toTime(
        preset.lastOpenedAt ?? preset.updatedAt ?? preset.createdAt
      );
      return nowTs - lastActiveAt >= staleAfterMs;
    })
  );

  const duplicateGroups = Array.from(
    presets.reduce((groups, preset) => {
      const stateKey = getAiRunLogPresetStateKey(preset);
      const current = groups.get(stateKey) ?? [];
      current.push(preset);
      groups.set(stateKey, current);
      return groups;
    }, new Map<string, AiRunLogPreset[]>())
  )
    .map(([stateKey, group]) => ({
      stateKey,
      presets: sortAiRunLogPresets(group),
    }))
    .filter(group => group.presets.length > 1)
    .sort(
      (left, right) =>
        right.presets.length - left.presets.length ||
        toTime(right.presets[0]?.lastOpenedAt) -
          toTime(left.presets[0]?.lastOpenedAt) ||
        left.presets[0]?.label.localeCompare(right.presets[0]?.label ?? "") ||
        left.stateKey.localeCompare(right.stateKey)
    );

  return {
    stalePresets,
    duplicateGroups,
    totalIssues: stalePresets.length + duplicateGroups.length,
  };
}

function scoreAiRunLogPresetMatch(
  preset: AiRunLogPreset,
  state: AiRunLogPresetState
) {
  let score = 0;
  if (preset.pinned) score += 100;
  if (preset.searchText === state.searchText) score += 20;
  if (preset.feature === state.feature) score += 12;
  if (preset.status === state.status) score += 10;
  if (preset.providerType === state.providerType) score += 8;
  if (preset.routeScope === state.routeScope) score += 8;
  if (preset.scope === state.scope) score += 8;
  return score;
}

function pickBestRecommendedPreset(
  presets: readonly AiRunLogPreset[],
  state: AiRunLogPresetState
) {
  const scored = presets
    .map(preset => ({
      preset,
      score: scoreAiRunLogPresetMatch(preset, state),
    }))
    .filter(item => item.score > 100)
    .sort(
      (left, right) =>
        right.score - left.score ||
        toTime(right.preset.lastOpenedAt) - toTime(left.preset.lastOpenedAt) ||
        right.preset.usageCount - left.preset.usageCount ||
        toTime(right.preset.updatedAt) - toTime(left.preset.updatedAt) ||
        left.preset.label.localeCompare(right.preset.label)
    );

  return scored[0]?.preset ?? null;
}

export function recommendAiRunLogPresetForIssueClusters(
  presets: readonly AiRunLogPreset[],
  clusters: readonly Pick<
    AiRunIssueCluster,
    "key" | "label" | "searchText" | "features" | "providers" | "failedCount"
  >[]
) {
  for (const cluster of clusters) {
    const draft = buildAiRunLogPresetDraftForIssueCluster(cluster);
    const preset = pickBestRecommendedPreset(presets, draft.state);
    if (preset) {
      return {
        recommendationKey: `issue-cluster:${cluster.key}:${preset.id}`,
        preset,
        reason: `最近问题簇「${cluster.label}」与该预设高度匹配`,
        source: "issue-cluster",
      } satisfies AiRunLogPresetRecommendation;
    }
  }

  return null;
}

export function recommendAiRunLogPresetForProviderHealth(
  presets: readonly AiRunLogPreset[],
  providers: readonly Pick<
    DashboardAiGovernanceProviderHealth,
    "label" | "providerType" | "latestError"
  >[]
) {
  for (const provider of providers) {
    const state = normalizeAiRunLogPresetState({
      searchText: provider.latestError ?? provider.label,
      feature: provider.latestError?.includes("规划") ? "planning" : "all",
      status: "failed",
      providerType: provider.providerType,
      routeScope: "all",
      scope: "all",
    });
    const preset = pickBestRecommendedPreset(presets, state);
    if (preset) {
      return {
        recommendationKey: `provider-health:${provider.providerType}:${provider.label}:${preset.id}`,
        preset,
        reason: `Provider「${provider.label}」的失败特征与该预设匹配`,
        source: "provider-health",
      } satisfies AiRunLogPresetRecommendation;
    }
  }

  return null;
}
