import { createHash } from "node:crypto";
import type { AiConfig, AiProviderProfile, AiRunRecord } from "../shared/ai";

function buildNormalizedBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function buildProviderConfigFingerprint(config: AiConfig) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        providerType: config.providerType,
        baseUrl: buildNormalizedBaseUrl(config.baseUrl),
        model: config.model.trim(),
        apiKey: config.apiKey.trim(),
        anthropicVersion: config.anthropicVersion.trim(),
        extraHeadersJson: config.extraHeadersJson.trim(),
      })
    )
    .digest("hex");
}

export function buildProviderSnapshot(config: AiConfig) {
  return {
    profileId: "",
    providerType: config.providerType,
    providerLabel: config.providerLabel,
    baseUrl: config.baseUrl,
    model: config.model,
    configFingerprint: buildProviderConfigFingerprint(config),
  };
}

export function buildProviderSnapshotFromProfile(profile: AiProviderProfile) {
  return {
    profileId: profile.id,
    providerType: profile.providerType,
    providerLabel: profile.providerLabel,
    baseUrl: profile.baseUrl,
    model: profile.model,
    configFingerprint: buildProviderConfigFingerprint(profile),
  };
}

export function providerSnapshotMatchesConfig(
  provider:
    | Pick<
        AiRunRecord["provider"],
        | "profileId"
        | "providerType"
        | "baseUrl"
        | "model"
        | "configFingerprint"
      >
    | null
    | undefined,
  config: AiConfig
) {
  if (!provider?.configFingerprint) {
    return false;
  }
  return provider.configFingerprint === buildProviderConfigFingerprint(config);
}

export function providerSnapshotMatchesProfile(
  provider: Pick<AiRunRecord["provider"], "profileId" | "configFingerprint">,
  profile: AiProviderProfile
) {
  if (provider.profileId) {
    if (provider.profileId !== profile.id) {
      return false;
    }
    if (provider.configFingerprint) {
      return provider.configFingerprint === buildProviderConfigFingerprint(profile);
    }
    return true;
  }

  return provider.configFingerprint === buildProviderConfigFingerprint(profile);
}
