import { describe, expect, it } from "vitest";
import {
  buildProviderConfigFingerprint,
  buildProviderSnapshot,
  buildProviderSnapshotFromProfile,
  providerSnapshotMatchesConfig,
  providerSnapshotMatchesProfile,
} from "./aiProviderIdentity";

describe("aiProviderIdentity", () => {
  it("builds stable fingerprints and matches snapshots", () => {
    const config = {
      enabled: true,
      providerType: "openai-responses" as const,
      providerLabel: "Cloud",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "secret",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
    };

    const profile = {
      ...config,
      id: "profile-1",
      createdAt: "2026-05-09T09:00:00.000Z",
      updatedAt: "2026-05-09T09:00:00.000Z",
    };

    const fingerprint = buildProviderConfigFingerprint(config);
    const snapshot = buildProviderSnapshot(config);
    const profileSnapshot = buildProviderSnapshotFromProfile(profile);

    expect(snapshot.configFingerprint).toBe(fingerprint);
    expect(profileSnapshot.profileId).toBe("profile-1");
    expect(providerSnapshotMatchesConfig(snapshot, config)).toBe(true);
    expect(providerSnapshotMatchesProfile(profileSnapshot, profile)).toBe(true);
  });
});
