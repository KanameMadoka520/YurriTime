import {
  aiProviderConfigPackageSchema,
  type AiProviderConfigPackage,
} from "@shared/ai";

export type AiProviderConfigImportPreview = {
  profileCount: number;
  activeProfileLabel: string | null;
  fallbackCount: number;
  routingAssignedCount: number;
  providerLabels: string[];
};

export function parseAiProviderConfigImportPayload(raw: string) {
  return aiProviderConfigPackageSchema.parse(JSON.parse(raw));
}

export function buildAiProviderConfigImportPreview(
  payload: AiProviderConfigPackage
): AiProviderConfigImportPreview {
  const activeProfile =
    payload.profiles.find(profile => profile.id === payload.activeProfileId) ?? null;
  const routingAssignedCount = Object.values(payload.routingPreferences).filter(
    Boolean
  ).length;

  return {
    profileCount: payload.profiles.length,
    activeProfileLabel:
      activeProfile?.providerLabel || activeProfile?.model || activeProfile?.id || null,
    fallbackCount: payload.fallbackProfileIds.length,
    routingAssignedCount,
    providerLabels: payload.profiles.map(
      profile => profile.providerLabel || profile.model || profile.id
    ),
  };
}
