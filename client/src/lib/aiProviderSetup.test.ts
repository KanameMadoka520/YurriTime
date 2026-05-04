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

  it("validates required provider fields before connection tests", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "api.openai.com/v1",
        model: "",
        apiKey: "",
      })
    ).toMatchObject({
      validationStatus: "action",
      validationChecks: expect.arrayContaining([
        expect.objectContaining({
          key: "base-url",
          status: "action",
        }),
        expect.objectContaining({
          key: "model",
          status: "action",
        }),
        expect.objectContaining({
          key: "api-key",
          status: "action",
        }),
      ]),
    });

    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationStatus
    ).toBe("ready");
  });

  it("warns about legacy and protocol-specific base URL mismatches", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-completions",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-3.5-turbo-instruct",
        apiKey: "sk-test",
      })
    ).toMatchObject({
      validationStatus: "warning",
      validationChecks: expect.arrayContaining([
        expect.objectContaining({
          key: "legacy-completions",
          status: "warning",
        }),
      ]),
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://127.0.0.1:11434/v1",
        model: "qwen2.5:14b-instruct",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "ollama-native-base-url",
        status: "warning",
      })
    );
    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: "https://api.anthropic.com",
        model: "claude-3-5-haiku-latest",
        apiKey: "sk-ant",
        anthropicVersion: "",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "anthropic-version",
        status: "action",
      })
    );
  });
});
