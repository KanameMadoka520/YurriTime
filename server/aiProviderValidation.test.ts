import { describe, expect, it } from "vitest";
import {
  assertSafeAiBaseUrl,
  ensureAiConfigUsable,
} from "./aiProviderValidation";

describe("aiProviderValidation", () => {
  it("validates safe base urls", () => {
    expect(() => assertSafeAiBaseUrl("https://api.openai.com/v1")).not.toThrow();
    expect(() => assertSafeAiBaseUrl("file:///tmp/model")).toThrow("仅支持");
    expect(() =>
      assertSafeAiBaseUrl("https://user:pass@api.openai.com/v1")
    ).toThrow("不应包含用户名或密码");
  });

  it("validates provider-specific config requirements", () => {
    expect(() =>
      ensureAiConfigUsable({
        enabled: true,
        providerType: "ollama-openai-chat",
        providerLabel: "Ollama",
        baseUrl: "http://127.0.0.1:11434",
        apiKey: "",
        model: "qwen2.5:14b-instruct",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "",
        temperature: 0.2,
      })
    ).toThrow("应以 /v1 结尾");

    expect(() =>
      ensureAiConfigUsable({
        enabled: true,
        providerType: "openai-responses",
        providerLabel: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "",
        temperature: 0.2,
      })
    ).toThrow("需要 API Key");
  });
});
