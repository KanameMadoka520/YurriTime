import { describe, expect, it } from "vitest";
import { buildAiProviderSetupHint } from "./aiProviderSetup";

describe("aiProviderSetup", () => {
  it("builds endpoint previews for mainstream provider protocols", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1",
      })
    ).toMatchObject({
      label: "OpenAI Responses",
      endpointPreview: "https://api.openai.com/v1/responses",
      apiKeyRequirement: "required",
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-chat-completions",
        baseUrl: "https://api.openai.com/v1",
      }).endpointPreview
    ).toBe("https://api.openai.com/v1/chat/completions");
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-completions",
        baseUrl: "https://api.openai.com/v1",
      }).cautions
    ).toContain("这是旧协议，不推荐作为新配置首选");
    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: "https://api.anthropic.com",
      })
    ).toMatchObject({
      endpointPreview: "https://api.anthropic.com/v1/messages",
      apiKeyRequirement: "required",
    });
  });

  it("separates native Ollama chat from OpenAI-compatible Ollama chat", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://127.0.0.1:11434",
      })
    ).toMatchObject({
      endpointPreview: "http://127.0.0.1:11434/api/chat",
      apiKeyRequirement: "not-needed",
      cautions: ["Base URL 通常填写 http://127.0.0.1:11434，不要额外加 /v1"],
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-openai-chat",
        baseUrl: "http://127.0.0.1:11434/v1",
      })
    ).toMatchObject({
      endpointPreview: "http://127.0.0.1:11434/v1/chat/completions",
      apiKeyRequirement: "not-needed",
    });
  });
});
