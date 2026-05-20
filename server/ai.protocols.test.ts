import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { AiProviderType } from "../shared/ai";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-protocols-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai provider adapters", () => {
  let userId = 0;

  beforeAll(async () => {
    const localDb = await localDbPromise;
    const { user } = await localDb.registerLocalAuthUser({
      username: "proto",
      name: "Proto User",
      password: "secret123",
    });
    userId = user.id;
  }, 120000);

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function runProtocolCase(input: {
    providerType: AiProviderType;
    baseUrl: string;
    model: string;
    apiKey?: string;
    anthropicVersion?: string;
    expectedUrl: string;
    responseJson: unknown;
    assertRequest: (body: any, headers: HeadersInit | undefined) => void;
  }) {
    const ai = await aiPromise;

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      return new Response(JSON.stringify(input.responseJson), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: input.providerType,
      providerLabel: input.providerType,
      baseUrl: input.baseUrl,
      apiKey: input.apiKey,
      model: input.model,
      anthropicVersion: input.anthropicVersion,
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });

    expect(result.ok).toBe(true);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(1);
    const lastCall = fetchMock.mock.calls.at(-1);
    expect(lastCall?.[0]).toBe(input.expectedUrl);

    const init = lastCall?.[1];
    const body = JSON.parse(String(init?.body ?? "{}"));
    input.assertRequest(body, init?.headers);
  }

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

  async function saveStreamConfig(input: {
    providerType: AiProviderType;
    baseUrl: string;
    model: string;
    apiKey?: string;
    anthropicVersion?: string;
  }) {
    const ai = await aiPromise;
    await ai.saveAiConfig(userId, {
      enabled: true,
      providerType: input.providerType,
      providerLabel: input.providerType,
      baseUrl: input.baseUrl,
      apiKey: input.apiKey,
      model: input.model,
      anthropicVersion: input.anthropicVersion ?? "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });
    return ai;
  }

  it("supports OpenAI Responses API", async () => {
    await runProtocolCase({
      providerType: "openai-responses",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      apiKey: "test-key",
      expectedUrl: "https://api.openai.com/v1/responses",
      responseJson: {
        output_text: "READY from responses",
      },
      assertRequest(body, headers) {
        expect(body.model).toBe("gpt-4o-mini");
        expect(body.input).toContain("USER:");
        expect(body.instructions).toContain("Reply with a short confirmation");
        expect((headers as Record<string, string>).Authorization).toBe(
          "Bearer test-key"
        );
      },
    });
  }, 30000);

  it("supports OpenAI chat completions", async () => {
    await runProtocolCase({
      providerType: "openai-chat-completions",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      apiKey: "test-key",
      expectedUrl: "https://api.openai.com/v1/chat/completions",
      responseJson: {
        choices: [{ message: { content: "READY from chat" } }],
      },
      assertRequest(body, headers) {
        expect(body.messages).toHaveLength(2);
        expect(body.messages[0].role).toBe("system");
        expect(body.messages[1].role).toBe("user");
        expect((headers as Record<string, string>).Authorization).toBe(
          "Bearer test-key"
        );
      },
    });
  }, 30000);

  it("supports OpenAI completions", async () => {
    await runProtocolCase({
      providerType: "openai-completions",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-3.5-turbo-instruct",
      apiKey: "test-key",
      expectedUrl: "https://api.openai.com/v1/completions",
      responseJson: {
        choices: [{ text: "READY from completions" }],
      },
      assertRequest(body, headers) {
        expect(body.prompt).toContain("SYSTEM:");
        expect(body.prompt).toContain("USER:");
        expect((headers as Record<string, string>).Authorization).toBe(
          "Bearer test-key"
        );
      },
    });
  }, 30000);

  it("supports Anthropic messages", async () => {
    await runProtocolCase({
      providerType: "anthropic-messages",
      baseUrl: "https://api.anthropic.com",
      model: "claude-3-5-haiku-latest",
      apiKey: "anthropic-key",
      anthropicVersion: "2023-06-01",
      expectedUrl: "https://api.anthropic.com/v1/messages",
      responseJson: {
        content: [{ type: "text", text: "READY from anthropic" }],
      },
      assertRequest(body, headers) {
        expect(body.system).toContain("Reply with a short confirmation");
        expect(body.messages).toHaveLength(1);
        const typedHeaders = headers as Record<string, string>;
        expect(typedHeaders["x-api-key"]).toBe("anthropic-key");
        expect(typedHeaders["anthropic-version"]).toBe("2023-06-01");
      },
    });
  }, 30000);

  it("supports Anthropic messages base URL ending with /v1", async () => {
    await runProtocolCase({
      providerType: "anthropic-messages",
      baseUrl: "https://api.anthropic.com/v1",
      model: "claude-3-5-haiku-latest",
      apiKey: "anthropic-key",
      anthropicVersion: "2023-06-01",
      expectedUrl: "https://api.anthropic.com/v1/messages",
      responseJson: {
        content: [{ type: "text", text: "READY from anthropic" }],
      },
      assertRequest(body, headers) {
        expect(body.messages).toHaveLength(1);
        const typedHeaders = headers as Record<string, string>;
        expect(typedHeaders["x-api-key"]).toBe("anthropic-key");
      },
    });
  }, 30000);

  it("supports Ollama chat API", async () => {
    await runProtocolCase({
      providerType: "ollama-chat",
      baseUrl: "http://127.0.0.1:11434",
      model: "qwen2.5:14b-instruct",
      expectedUrl: "http://127.0.0.1:11434/api/chat",
      responseJson: {
        message: { content: "READY from ollama" },
      },
      assertRequest(body) {
        expect(body.model).toBe("qwen2.5:14b-instruct");
        expect(body.stream).toBe(false);
        expect(body.messages).toHaveLength(2);
      },
    });
  }, 30000);

  it("supports Ollama OpenAI-compatible chat", async () => {
    await runProtocolCase({
      providerType: "ollama-openai-chat",
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "qwen2.5:14b-instruct",
      expectedUrl: "http://127.0.0.1:11434/v1/chat/completions",
      responseJson: {
        choices: [{ message: { content: "READY from ollama compat" } }],
      },
      assertRequest(body, headers) {
        expect(body.messages).toHaveLength(2);
        expect((headers as Record<string, string>).Authorization).toBe(
          "Bearer ollama"
        );
      },
    });
  }, 30000);

  it("rejects mainstream hosted protocols without API keys before fetch", async () => {
    const ai = await aiPromise;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringContaining("当前接口协议需要 API Key"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);

  it("rejects mismatched Ollama protocol base URLs before fetch", async () => {
    const ai = await aiPromise;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const nativeResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "ollama-chat",
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "",
      model: "qwen2.5:14b-instruct",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });
    const compatibleResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "ollama-openai-chat",
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434",
      apiKey: "",
      model: "qwen2.5:14b-instruct",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });
    expect(nativeResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("Ollama Chat 原生协议"),
    });
    expect(compatibleResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("Ollama OpenAI-Compatible Chat"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);

  it("rejects unsafe base URL variants before fetch", async () => {
    const ai = await aiPromise;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const fileUrlResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "file:///tmp/model",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });
    const credentialUrlResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://user:pass@api.openai.com/v1",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });
    const queryUrlResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1?debug=true",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });

    expect(fileUrlResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("仅支持 http:// 或 https://"),
    });
    expect(credentialUrlResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("不应包含用户名或密码"),
    });
    expect(queryUrlResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("不应包含查询参数或片段"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);

  it("rejects unsafe extra headers before fetch", async () => {
    const ai = await aiPromise;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const badNameResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "ollama-chat",
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434",
      apiKey: "",
      model: "qwen2.5:14b-instruct",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: '{"Bad Header":"x"}',
    });
    const badValueResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "ollama-chat",
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434",
      apiKey: "",
      model: "qwen2.5:14b-instruct",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: '{"X-Test":"a\\nb"}',
    });
    const blockedHeaderResult = await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "ollama-chat",
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434",
      apiKey: "",
      model: "qwen2.5:14b-instruct",
      anthropicVersion: "2023-06-01",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: '{"Host":"evil.example"}',
    });

    expect(badNameResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("额外 Header 名称非法"),
    });
    expect(badValueResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("额外 Header 值不能包含换行"),
    });
    expect(blockedHeaderResult).toMatchObject({
      ok: false,
      message: expect.stringContaining("额外 Header 不允许手动配置"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);

  it("keeps the final SSE event when the stream lacks a trailing blank line", async () => {
    const ai = await saveStreamConfig({
      providerType: "openai-chat-completions",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      apiKey: "test-key",
    });
    const fetchMock = vi.fn(async () =>
      streamResponse(
        [
          'data: {"choices":[{"delta":{"content":"head "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"tail"}}]}',
        ],
        "text/event-stream"
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const deltas: string[] = [];
    await ai.streamAiMemoryQuestion(userId, "stream tail?", delta => {
      deltas.push(delta);
    });

    expect(deltas).toEqual(["head ", "tail"]);
  }, 30000);

  it("keeps the final Anthropic SSE event without a trailing blank line", async () => {
    const ai = await saveStreamConfig({
      providerType: "anthropic-messages",
      baseUrl: "https://api.anthropic.com/v1",
      model: "claude-3-5-haiku-latest",
      apiKey: "anthropic-key",
      anthropicVersion: "2023-06-01",
    });
    const fetchMock = vi.fn(async () =>
      streamResponse(
        [
          'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"claude "}}\n\n',
          'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"tail"}}',
        ],
        "text/event-stream"
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const deltas: string[] = [];
    await ai.streamAiMemoryQuestion(userId, "anthropic stream tail?", delta => {
      deltas.push(delta);
    });

    expect(deltas).toEqual(["claude ", "tail"]);
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(
      "https://api.anthropic.com/v1/messages"
    );
  }, 30000);

  it("keeps the final Ollama JSON line when the stream lacks a trailing newline", async () => {
    const ai = await saveStreamConfig({
      providerType: "ollama-chat",
      baseUrl: "http://127.0.0.1:11434",
      model: "qwen2.5:14b-instruct",
    });
    const fetchMock = vi.fn(async () =>
      streamResponse(
        [
          '{"message":{"content":"ollama "}}\n',
          '{"message":{"content":"tail"}}',
        ],
        "application/x-ndjson"
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const deltas: string[] = [];
    await ai.streamAiMemoryQuestion(userId, "ollama stream tail?", delta => {
      deltas.push(delta);
    });

    expect(deltas).toEqual(["ollama ", "tail"]);
  }, 30000);
});
