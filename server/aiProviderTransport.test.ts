import { describe, expect, it } from "vitest";
import {
  buildProviderRequest,
  extractProviderText,
  parseExtraHeaders,
} from "./aiProviderTransport";

describe("aiProviderTransport", () => {
  it("parses safe extra headers", () => {
    expect(parseExtraHeaders('{"X-Test":"ok"}')).toEqual({ "X-Test": "ok" });
    expect(() => parseExtraHeaders('{"Host":"evil"}')).toThrow(
      "额外 Header 不允许手动配置"
    );
  });

  it("builds OpenAI responses requests and extracts text", () => {
    const { url, headers, body } = buildProviderRequest(
      {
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
      },
      [
        { role: "system", content: "reply shortly" },
        { role: "user", content: "hello" },
      ]
    );

    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(headers.Authorization).toBe("Bearer secret");
    expect(body.model).toBe("gpt-4o-mini");
    expect(extractProviderText("openai-responses", { output_text: "READY" })).toBe(
      "READY"
    );
  });
});
