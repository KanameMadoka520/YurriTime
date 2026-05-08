import {
  aiProviderConfigPackageSchema,
  type AiProviderConfigPackage,
} from "@shared/ai";
import { ZodError } from "zod";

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
    providerLabels: payload.profiles.map(
      profile => profile.providerLabel || profile.model || profile.id
    ),
  };
}
