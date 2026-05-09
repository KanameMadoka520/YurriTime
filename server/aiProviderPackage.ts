import { randomUUID } from "node:crypto";
import type {
  AiConfigProfilesState,
  AiProviderConfigImportMode,
  AiProviderConfigPackage,
} from "../shared/ai";
import {
  aiProviderConfigPackageSchema,
  type AiProviderProfile,
} from "../shared/ai";
import {
  DEFAULT_AI_CONFIG_STATE,
  normalizeAiProviderProfile,
  sanitizeProfilesState,
} from "./aiProviderState";

export function exportAiProviderConfigPackagePayload(
  state: AiConfigProfilesState,
  options?: { includeSecrets?: boolean }
): AiProviderConfigPackage {
  const includeSecrets = options?.includeSecrets === true;
  return aiProviderConfigPackageSchema.parse({
    type: "yurritime-ai-provider-config",
    version: 1,
    exportedAt: new Date().toISOString(),
    activeProfileId: state.activeProfileId,
    fallbackProfileIds: state.fallbackProfileIds,
    routingPreferences: state.routingPreferences,
    profiles: state.profiles.map(profile => ({
      ...profile,
      apiKey: includeSecrets ? profile.apiKey : "",
    })),
  });
}

function normalizeImportedProfiles(payload: AiProviderConfigPackage) {
  return payload.profiles.map(profile =>
    normalizeAiProviderProfile(profile, {
      id: profile.id,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    })
  );
}

function mergeImportedProfiles(
  currentState: AiConfigProfilesState,
  importedProfiles: AiProviderProfile[],
  payload: AiProviderConfigPackage
) {
  const currentIds = new Set(currentState.profiles.map(profile => profile.id));
  const idMap = new Map<string, string>();
  const mergedImportedProfiles = importedProfiles.map(profile => {
    const nextId =
      currentIds.has(profile.id) || idMap.has(profile.id)
        ? randomUUID()
        : profile.id;
    idMap.set(profile.id, nextId);
    return normalizeAiProviderProfile(profile, {
      id: nextId,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    });
  });

  return sanitizeProfilesState({
    version: 2,
    activeProfileId:
      (payload.activeProfileId
        ? idMap.get(payload.activeProfileId) ?? null
        : null) ?? currentState.activeProfileId,
    fallbackProfileIds: [
      ...currentState.fallbackProfileIds,
      ...payload.fallbackProfileIds
        .map(profileId => idMap.get(profileId) ?? null)
        .filter((profileId): profileId is string => Boolean(profileId)),
    ],
    routingPreferences: {
      ...currentState.routingPreferences,
      ...Object.fromEntries(
        Object.entries(payload.routingPreferences).map(([scope, profileId]) => [
          scope,
          profileId ? (idMap.get(profileId) ?? null) : null,
        ])
      ),
    },
    profiles: [...mergedImportedProfiles, ...currentState.profiles],
  });
}

export function importAiProviderConfigPackageState(input: {
  currentState?: AiConfigProfilesState | null;
  payload: unknown;
  mode?: AiProviderConfigImportMode;
}) {
  const parsed = aiProviderConfigPackageSchema.parse(input.payload);
  const importedProfiles = normalizeImportedProfiles(parsed);

  if (input.mode === "merge") {
    return mergeImportedProfiles(
      input.currentState ?? DEFAULT_AI_CONFIG_STATE,
      importedProfiles,
      parsed
    );
  }

  return sanitizeProfilesState({
    version: 2,
    activeProfileId: parsed.activeProfileId,
    fallbackProfileIds: parsed.fallbackProfileIds,
    routingPreferences: parsed.routingPreferences,
    profiles: importedProfiles,
  });
}
