import { afterEach, describe, expect, it, vi } from "vitest";
import { streamChatCompletion } from "./aiProviderStreaming";

function streamResponse(chunks: string[], contentType: string) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    }),
    {
      status: 200,
      headers: { "Content-Type": contentType },
    }
  );
}

describe("aiProviderStreaming", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("keeps final SSE event without trailing blank line", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      streamResponse(
        [
          'data: {"choices":[{"delta":{"content":"head "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"tail"}}]}',
        ],
        "text/event-stream"
      )
    ));

    const deltas: string[] = [];
    await streamChatCompletion(
      {
        enabled: true,
        providerType: "openai-chat-completions",
        providerLabel: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "secret",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "",
        temperature: 0.2,
      },
      [{ role: "user", content: "hello" }],
      delta => {
        deltas.push(delta);
      },
      value => value
    );

    expect(deltas).toEqual(["head ", "tail"]);
  });

  it("keeps final Ollama JSON line without trailing newline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      streamResponse(
        ['{"message":{"content":"ollama "}}\n', '{"message":{"content":"tail"}}'],
        "application/x-ndjson"
      )
    ));

    const deltas: string[] = [];
    await streamChatCompletion(
      {
        enabled: true,
        providerType: "ollama-chat",
        providerLabel: "Ollama",
        baseUrl: "http://127.0.0.1:11434",
        apiKey: "",
        model: "qwen2.5:14b-instruct",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "",
        temperature: 0.2,
      },
      [{ role: "user", content: "hello" }],
      delta => {
        deltas.push(delta);
      },
      value => value
    );

    expect(deltas).toEqual(["ollama ", "tail"]);
  });
});
