import { describe, expect, it } from "vitest";
import {
  buildAiProviderConfigImportImpact,
  buildAiProviderConfigImportPreview,
  formatAiProviderConfigImportError,
  parseAiProviderConfigImportPayload,
} from "./aiProviderConfigImport";

const validPayloadJson = JSON.stringify({
  type: "yurritime-ai-provider-config",
  version: 1,
  exportedAt: "2026-05-09T10:00:00.000Z",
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
});

describe("aiProviderConfigImport", () => {
  it("parses payloads and builds preview summaries", () => {
    const payload = parseAiProviderConfigImportPayload(validPayloadJson);
    const preview = buildAiProviderConfigImportPreview(payload);
    const impact = buildAiProviderConfigImportImpact({
      current: {
        activeProfileId: "local",
        fallbackProfileIds: [],
        routingPreferences: {
          configTest: null,
          preview: "local",
          records: null,
          analysis: null,
          review: null,
          planning: null,
          memory: null,
          alerts: null,
          workflow: null,
        },
        profiles: [{ id: "local" }, { id: "legacy" }],
      },
      incoming: payload,
    });

    expect(preview.profileCount).toBe(2);
    expect(preview.activeProfileLabel).toBe("Cloud");
    expect(preview.fallbackCount).toBe(1);
    expect(preview.routingAssignedCount).toBe(9);
    expect(preview.secretProfileCount).toBe(1);
    expect(preview.providerLabels).toEqual(["Local", "Cloud"]);
    expect(impact.currentProfileCount).toBe(2);
    expect(impact.importedProfileCount).toBe(2);
    expect(impact.addedProfileCount).toBe(1);
    expect(impact.removedProfileCount).toBe(1);
    expect(impact.sharedProfileCount).toBe(1);
    expect(impact.activeProfileChanged).toBe(true);
    expect(impact.routingAssignedDelta).toBe(8);
    expect(impact.fallbackCountDelta).toBe(1);
  });

  it("computes merge import impact without removals", () => {
    const payload = parseAiProviderConfigImportPayload(validPayloadJson);
    const impact = buildAiProviderConfigImportImpact({
      mode: "merge",
      current: {
        activeProfileId: "local",
        fallbackProfileIds: [],
        routingPreferences: {
          configTest: null,
          preview: "local",
          records: null,
          analysis: null,
          review: null,
          planning: null,
          memory: null,
          alerts: null,
          workflow: null,
        },
        profiles: [{ id: "local" }, { id: "legacy" }],
      },
      incoming: payload,
    });

    expect(impact.currentProfileCount).toBe(2);
    expect(impact.importedProfileCount).toBe(4);
    expect(impact.addedProfileCount).toBe(2);
    expect(impact.removedProfileCount).toBe(0);
    expect(impact.sharedProfileCount).toBe(1);
    expect(impact.activeProfileChanged).toBe(true);
    expect(impact.routingAssignedDelta).toBe(8);
    expect(impact.fallbackCountDelta).toBe(1);
  });

  it("formats user-facing parse errors", () => {
    expect(formatAiProviderConfigImportError(new SyntaxError("bad json"))).toContain(
      "合法 JSON"
    );
    expect(formatAiProviderConfigImportError(new Error("boom"))).toContain("boom");
  });
});
