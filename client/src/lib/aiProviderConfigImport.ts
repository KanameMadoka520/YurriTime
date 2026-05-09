import {
  aiProviderConfigPackageSchema,
  type AiProviderConfigImportMode,
  type AiProviderConfigPackage,
} from "@shared/ai";
import { ZodError } from "zod";

export type AiProviderConfigImportPreview = {
  profileCount: number;
  activeProfileLabel: string | null;
  fallbackCount: number;
  routingAssignedCount: number;
  secretProfileCount: number;
  providerLabels: string[];
};

export type AiProviderConfigImportImpact = {
  currentProfileCount: number;
  importedProfileCount: number;
  addedProfileCount: number;
  removedProfileCount: number;
  sharedProfileCount: number;
  activeProfileChanged: boolean;
  routingAssignedDelta: number;
  fallbackCountDelta: number;
};

export function parseAiProviderConfigImportPayload(raw: string) {
  return aiProviderConfigPackageSchema.parse(JSON.parse(raw));
}

export function formatAiProviderConfigImportError(error: unknown) {
  if (error instanceof SyntaxError) {
    return "配置包不是合法 JSON";
  }
  if (error instanceof ZodError) {
    return "配置包结构无效，请确认是完整的 AI Provider 配置包";
  }
  return error instanceof Error ? error.message : "配置包解析失败";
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
    secretProfileCount: payload.profiles.filter(profile => profile.apiKey.trim()).length,
    providerLabels: payload.profiles.map(
      profile => profile.providerLabel || profile.model || profile.id
    ),
  };
}

export function buildAiProviderConfigImportImpact(input: {
  mode: AiProviderConfigImportMode;
  current: {
    activeProfileId: string | null;
    fallbackProfileIds: string[];
    routingPreferences: Record<string, string | null>;
    profiles: Array<{ id: string }>;
  };
  incoming: AiProviderConfigPackage;
}): AiProviderConfigImportImpact {
  const currentIds = new Set(input.current.profiles.map(profile => profile.id));
  const incomingIds = new Set(input.incoming.profiles.map(profile => profile.id));
  const addedProfileCount = input.incoming.profiles.filter(
    profile => !currentIds.has(profile.id)
  ).length;
  const removedProfileCount = input.current.profiles.filter(
    profile => !incomingIds.has(profile.id)
  ).length;
  const sharedProfileCount = input.incoming.profiles.filter(profile =>
    currentIds.has(profile.id)
  ).length;
  const currentRoutingAssignedCount = Object.values(
    input.current.routingPreferences
  ).filter(Boolean).length;
  const incomingRoutingAssignedCount = Object.values(
    input.incoming.routingPreferences
  ).filter(Boolean).length;

  if (input.mode === "merge") {
    return {
      currentProfileCount: input.current.profiles.length,
      importedProfileCount: input.current.profiles.length + input.incoming.profiles.length,
      addedProfileCount: input.incoming.profiles.length,
      removedProfileCount: 0,
      sharedProfileCount,
      activeProfileChanged: input.incoming.activeProfileId != null,
      routingAssignedDelta: Math.max(
        0,
        incomingRoutingAssignedCount - currentRoutingAssignedCount
      ),
      fallbackCountDelta: input.incoming.fallbackProfileIds.length,
    };
  }

  return {
    currentProfileCount: input.current.profiles.length,
    importedProfileCount: input.incoming.profiles.length,
    addedProfileCount,
    removedProfileCount,
    sharedProfileCount,
    activeProfileChanged:
      input.current.activeProfileId !== input.incoming.activeProfileId,
    routingAssignedDelta: incomingRoutingAssignedCount - currentRoutingAssignedCount,
    fallbackCountDelta:
      input.incoming.fallbackProfileIds.length - input.current.fallbackProfileIds.length,
  };
}
