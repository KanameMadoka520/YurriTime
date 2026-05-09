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

export const AI_RUN_LOG_PRESETS_KEY = "ai_run_log_presets_v1";
const MAX_AI_RUN_LOG_PRESETS = 16;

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
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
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
      toTime(right.updatedAt) - toTime(left.updatedAt) ||
      left.label.localeCompare(right.label)
  );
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
          pinned: item.pinned === true,
          createdAt,
          updatedAt,
          ...normalizeAiRunLogPresetState(item),
        } satisfies AiRunLogPreset;
      })
      .filter((item): item is AiRunLogPreset => Boolean(item))
      .sort(
        (left, right) =>
          Number(right.pinned) - Number(left.pinned) ||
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
      pinned: preset.pinned,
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

export function createAiRunLogPreset(input: {
  label: string;
  state: Partial<AiRunLogPresetState>;
  now?: string;
  existingId?: string | null;
  pinned?: boolean;
}) {
  const now = input.now ?? new Date().toISOString();
  const label = normalizeAiRunLogPresetLabel(input.label);

  return {
    id:
      input.existingId?.trim() ||
      `ai-run-log-preset-${now}-${Math.random().toString(36).slice(2, 8)}`,
    label: label || buildAiRunLogPresetLabel(input.state),
    pinned: input.pinned === true,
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
        pinned: preset.pinned || existing.pinned,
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
