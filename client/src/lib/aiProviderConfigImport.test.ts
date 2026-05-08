import { describe, expect, it } from "vitest";
import {
  buildAiProviderConfigImportPreview,
  formatAiProviderConfigImportError,
  parseAiProviderConfigImportPayload,
} from "./aiProviderConfigImport";

const payloadJson = JSON.stringify({
  type: "yurritime-ai-provider-config",
  version: 1,
  exportedAt: "2026-05-08T10:00:00.000Z",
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
      createdAt: "2026-05-08T09:00:00.000Z",
      updatedAt: "2026-05-08T09:00:00.000Z",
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
      createdAt: "2026-05-08T09:05:00.000Z",
      updatedAt: "2026-05-08T09:05:00.000Z",
    },
  ],
});

describe("aiProviderConfigImport", () => {
  it("parses payloads and builds import previews", () => {
    const payload = parseAiProviderConfigImportPayload(payloadJson);
    const preview = buildAiProviderConfigImportPreview(payload);

    expect(preview.profileCount).toBe(2);
    expect(preview.activeProfileLabel).toBe("Cloud");
    expect(preview.fallbackCount).toBe(1);
    expect(preview.routingAssignedCount).toBe(9);
    expect(preview.providerLabels).toEqual(["Local", "Cloud"]);
  });

  it("formats parse errors for users", () => {
    expect(formatAiProviderConfigImportError(new SyntaxError("bad"))).toContain(
      "合法 JSON"
    );
    expect(
      formatAiProviderConfigImportError(new Error("custom failure"))
    ).toContain("custom failure");
  });
});
