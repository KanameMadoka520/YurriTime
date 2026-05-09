import { describe, expect, it } from "vitest";
import {
  exportAiProviderConfigPackagePayload,
  importAiProviderConfigPackageState,
} from "./aiProviderPackage";

const payload = {
  type: "yurritime-ai-provider-config",
  version: 1,
  exportedAt: "2026-05-09T12:00:00.000Z",
  activeProfileId: "cloud",
  fallbackProfileIds: ["local"],
  routingPreferences: {
    configTest: "cloud",
    preview: "local",
    records: "local",
    analysis: "local",
    review: "cloud",
    planning: "cloud",
    memory: "local",
    alerts: "local",
    workflow: "cloud",
  },
  profiles: [
    {
      id: "local",
      enabled: true,
      providerType: "ollama-openai-chat",
      providerLabel: "Local",
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "",
      model: "qwen2.5:14b-instruct",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
      createdAt: "2026-05-09T09:00:00.000Z",
      updatedAt: "2026-05-09T09:00:00.000Z",
    },
    {
      id: "cloud",
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "Cloud",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "secret",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
      createdAt: "2026-05-09T09:05:00.000Z",
      updatedAt: "2026-05-09T09:05:00.000Z",
    },
  ],
} as const;

describe("aiProviderPackage", () => {
  it("exports package payloads from state", () => {
    const exported = exportAiProviderConfigPackagePayload({
      version: 2,
      activeProfileId: "cloud",
      fallbackProfileIds: ["local"],
      routingPreferences: payload.routingPreferences,
      profiles: [...payload.profiles],
    });

    expect(exported.type).toBe("yurritime-ai-provider-config");
    expect(exported.activeProfileId).toBe("cloud");
    expect(exported.fallbackProfileIds).toEqual(["local"]);
    expect(exported.profiles[1]?.apiKey).toBe("");

    const exportedWithSecrets = exportAiProviderConfigPackagePayload(
      {
        version: 2,
        activeProfileId: "cloud",
        fallbackProfileIds: ["local"],
        routingPreferences: payload.routingPreferences,
        profiles: [...payload.profiles],
      },
      { includeSecrets: true }
    );
    expect(exportedWithSecrets.profiles[1]?.apiKey).toBe("secret");
  });

  it("imports replace mode exactly", () => {
    const nextState = importAiProviderConfigPackageState({
      payload,
      mode: "replace",
    });

    expect(nextState.profiles).toHaveLength(2);
    expect(nextState.activeProfileId).toBe("cloud");
    expect(nextState.fallbackProfileIds).toEqual(["local"]);
  });

  it("imports merge mode without removing current profiles", () => {
    const nextState = importAiProviderConfigPackageState({
      currentState: {
        version: 2,
        activeProfileId: "legacy",
        fallbackProfileIds: [],
        routingPreferences: {
          configTest: null,
          preview: null,
          records: null,
          analysis: null,
          review: null,
          planning: null,
          memory: null,
          alerts: null,
          workflow: null,
        },
        profiles: [
          {
            id: "local",
            enabled: true,
            providerType: "ollama-openai-chat",
            providerLabel: "Legacy Local",
            baseUrl: "http://127.0.0.1:11434/v1",
            apiKey: "",
            model: "old-model",
            anthropicVersion: "2023-06-01",
            extraHeadersJson: "",
            systemPrompt: "",
            temperature: 0.2,
            createdAt: "2026-05-08T09:00:00.000Z",
            updatedAt: "2026-05-08T09:00:00.000Z",
          },
          {
            id: "legacy",
            enabled: true,
            providerType: "openai-responses",
            providerLabel: "Legacy Cloud",
            baseUrl: "https://api.openai.com/v1",
            apiKey: "secret",
            model: "gpt-4o-mini",
            anthropicVersion: "2023-06-01",
            extraHeadersJson: "",
            systemPrompt: "",
            temperature: 0.2,
            createdAt: "2026-05-08T09:00:00.000Z",
            updatedAt: "2026-05-08T09:00:00.000Z",
          },
        ],
      },
      payload,
      mode: "merge",
    });

    expect(nextState.profiles.length).toBeGreaterThanOrEqual(4);
    expect(nextState.activeProfileId).not.toBe("legacy");
    expect(nextState.fallbackProfileIds.length).toBeGreaterThanOrEqual(1);
  });
});
