import { randomUUID } from "node:crypto";
import {
  aiConfigProfilesStateSchema,
  aiConfigSchema,
  type AiConfig,
  type AiConfigProfilesState,
  type AiProviderProfile,
  type AiProviderRouteScope,
} from "../shared/ai";

export const MAX_AI_PROVIDER_PROFILES = 12;
const MAX_AI_FALLBACK_PROFILES = 4;

export const DEFAULT_AI_CONFIG: AiConfig = aiConfigSchema.parse({
  enabled: false,
  providerType: "openai-compatible-chat",
  providerLabel: "Custom",
  baseUrl: "",
  apiKey: "",
  model: "",
  anthropicVersion: "2023-06-01",
  extraHeadersJson: "",
  systemPrompt: "",
  temperature: 0.2,
});

export const DEFAULT_AI_CONFIG_STATE: AiConfigProfilesState =
  aiConfigProfilesStateSchema.parse({
    version: 2,
    activeProfileId: null,
    fallbackProfileIds: [],
    routingPreferences: {},
    profiles: [],
  });

export function normalizeAiProviderProfile(
  input: AiConfig,
  options?: {
    id?: string;
    createdAt?: string;
    updatedAt?: string;
  }
): AiProviderProfile {
  const now = new Date().toISOString();
  return {
    ...aiConfigSchema.parse(input),
    id: options?.id?.trim() || randomUUID(),
    createdAt: options?.createdAt ?? now,
    updatedAt: options?.updatedAt ?? now,
  };
}

export function migrateLegacyAiConfigToState(
  config: AiConfig
): AiConfigProfilesState {
  const shouldCreateDefaultProfile = Boolean(
    config.providerLabel.trim() ||
      config.baseUrl.trim() ||
      config.model.trim() ||
      config.apiKey.trim() ||
      config.enabled
  );

  if (!shouldCreateDefaultProfile) {
    return { ...DEFAULT_AI_CONFIG_STATE };
  }

  const profile = normalizeAiProviderProfile(config, {
    id: "primary",
  });

  return aiConfigProfilesStateSchema.parse({
    version: 2,
    activeProfileId: profile.id,
    fallbackProfileIds: [],
    routingPreferences: {},
    profiles: [profile],
  });
}

export function sanitizeProfilesState(
  state: AiConfigProfilesState
): AiConfigProfilesState {
  const profiles = state.profiles.slice(0, MAX_AI_PROVIDER_PROFILES);
  const profileIds = new Set(profiles.map(profile => profile.id));
  const activeProfileId =
    state.activeProfileId && profileIds.has(state.activeProfileId)
      ? state.activeProfileId
      : profiles[0]?.id ?? null;
  const fallbackProfileIds = state.fallbackProfileIds
    .filter(profileId => profileIds.has(profileId) && profileId !== activeProfileId)
    .slice(0, MAX_AI_FALLBACK_PROFILES);
  const routingPreferences = Object.fromEntries(
    Object.entries(state.routingPreferences ?? {}).map(([scope, profileId]) => [
      scope,
      profileId && profileIds.has(profileId) ? profileId : null,
    ])
  ) as AiConfigProfilesState["routingPreferences"];

  return aiConfigProfilesStateSchema.parse({
    version: 2,
    activeProfileId,
    fallbackProfileIds,
    routingPreferences,
    profiles,
  });
}

export function getActiveAiProfile(state: AiConfigProfilesState) {
  if (!state.activeProfileId) return null;
  return state.profiles.find(profile => profile.id === state.activeProfileId) ?? null;
}

export function getFallbackAiProfiles(state: AiConfigProfilesState) {
  const lookup = new Map(state.profiles.map(profile => [profile.id, profile]));
  return state.fallbackProfileIds
    .map(profileId => lookup.get(profileId) ?? null)
    .filter((profile): profile is AiProviderProfile => Boolean(profile));
}

export function listConfiguredAiProfilesInPriorityOrder(
  state: AiConfigProfilesState
) {
  const activeProfile = getActiveAiProfile(state);
  const fallbackProfiles = getFallbackAiProfiles(state);
  const seen = new Set<string>();
  const ordered = [activeProfile, ...fallbackProfiles]
    .filter((profile): profile is AiProviderProfile => Boolean(profile))
    .filter(profile => {
      if (seen.has(profile.id)) return false;
      seen.add(profile.id);
      return true;
    });

  for (const profile of state.profiles) {
    if (!seen.has(profile.id)) {
      ordered.push(profile);
      seen.add(profile.id);
    }
  }

  return ordered;
}

export function getScopedPreferredProfile(
  state: AiConfigProfilesState,
  scope?: AiProviderRouteScope
) {
  if (!scope) return null;
  const preferredProfileId = state.routingPreferences?.[scope] ?? null;
  if (!preferredProfileId) return null;
  return (
    state.profiles.find(profile => profile.id === preferredProfileId) ?? null
  );
}
