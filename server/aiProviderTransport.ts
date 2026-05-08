import type { AiConfig } from "../shared/ai";

type ProviderMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

function buildNormalizedBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

function buildChatCompletionsUrl(baseUrl: string) {
  const trimmed = buildNormalizedBaseUrl(baseUrl);
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

function buildResponsesUrl(baseUrl: string) {
  const trimmed = buildNormalizedBaseUrl(baseUrl);
  if (trimmed.endsWith("/responses")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/responses`;
  return `${trimmed}/v1/responses`;
}

function buildCompletionsUrl(baseUrl: string) {
  const trimmed = buildNormalizedBaseUrl(baseUrl);
  if (trimmed.endsWith("/completions")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/completions`;
  return `${trimmed}/v1/completions`;
}

function buildAnthropicMessagesUrl(baseUrl: string) {
  const trimmed = buildNormalizedBaseUrl(baseUrl);
  if (trimmed.endsWith("/messages")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/messages`;
  return `${trimmed}/v1/messages`;
}

function buildOllamaChatUrl(baseUrl: string) {
  const trimmed = buildNormalizedBaseUrl(baseUrl);
  if (trimmed.endsWith("/api/chat")) return trimmed;
  return `${trimmed}/api/chat`;
}

function normalizeConversation(messages: ProviderMessage[]) {
  const systemText = messages
    .filter(item => item.role === "system")
    .map(item => item.content)
    .join("\n\n")
    .trim();
  const nonSystemMessages = messages.filter(item => item.role !== "system");
  const promptText = nonSystemMessages
    .map(item => `${item.role.toUpperCase()}:\n${item.content}`)
    .join("\n\n")
    .trim();

  return {
    systemText,
    nonSystemMessages,
    promptText,
  };
}

export function parseExtraHeaders(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return {} as Record<string, string>;

  const blockedHeaderNames = new Set([
    "connection",
    "content-length",
    "host",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
  ]);

  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("额外 Headers JSON 必须是对象");
    }

    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(key)) {
        throw new Error(`额外 Header 名称非法: ${key}`);
      }
      if (blockedHeaderNames.has(key.toLowerCase())) {
        throw new Error(`额外 Header 不允许手动配置: ${key}`);
      }

      const normalizedValue =
        typeof value === "string" ? value : JSON.stringify(value);
      if (/[\r\n]/.test(normalizedValue)) {
        throw new Error(`额外 Header 值不能包含换行: ${key}`);
      }

      headers[key] = normalizedValue;
    }

    return headers;
  } catch (error) {
    throw new Error(
      `额外 Headers JSON 解析失败: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export function buildProviderRequest(
  config: AiConfig,
  messages: ProviderMessage[],
  options?: { stream?: boolean }
) {
  const extraHeaders = parseExtraHeaders(config.extraHeadersJson);
  const { systemText, nonSystemMessages, promptText } =
    normalizeConversation(messages);
  const stream = options?.stream ?? false;

  let url = "";
  let headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  let body: Record<string, unknown> = {};

  switch (config.providerType) {
    case "openai-responses":
      url = buildResponsesUrl(config.baseUrl);
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }
      body = {
        model: config.model,
        instructions: systemText || undefined,
        input: promptText,
        temperature: config.temperature,
        max_output_tokens: 1400,
        stream,
      };
      break;
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat":
      url = buildChatCompletionsUrl(config.baseUrl);
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      } else if (config.providerType === "ollama-openai-chat") {
        headers.Authorization = "Bearer ollama";
      }
      body = {
        model: config.model,
        temperature: config.temperature,
        max_tokens: 1400,
        messages,
        stream,
      };
      break;
    case "openai-completions":
      url = buildCompletionsUrl(config.baseUrl);
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }
      body = {
        model: config.model,
        temperature: config.temperature,
        max_tokens: 1400,
        prompt: `${systemText ? `SYSTEM:\n${systemText}\n\n` : ""}${promptText}`,
        stream,
      };
      break;
    case "anthropic-messages":
      url = buildAnthropicMessagesUrl(config.baseUrl);
      headers["x-api-key"] = config.apiKey.trim();
      headers["anthropic-version"] = config.anthropicVersion.trim();
      body = {
        model: config.model,
        system: systemText || undefined,
        max_tokens: 1400,
        temperature: config.temperature,
        messages: nonSystemMessages.map(message => ({
          role: message.role,
          content: message.content,
        })),
        stream,
      };
      break;
    case "ollama-chat":
      url = buildOllamaChatUrl(config.baseUrl);
      body = {
        model: config.model,
        stream,
        messages,
        options: {
          temperature: config.temperature,
        },
      };
      break;
  }

  return { url, headers, body };
}

function extractTextFromOpenAiChatLike(payload: any) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map(part =>
        typeof part?.text === "string"
          ? part.text
          : typeof part?.content === "string"
            ? part.content
            : ""
      )
      .join("\n")
      .trim();
  }
  throw new Error("AI 返回格式不受支持");
}

function extractTextFromResponsesApi(payload: any) {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text;
  }

  const outputs = Array.isArray(payload?.output) ? payload.output : [];
  const texts = outputs.flatMap((item: any) =>
    Array.isArray(item?.content)
      ? item.content
          .map((part: any) =>
            typeof part?.text === "string"
              ? part.text
              : typeof part?.content === "string"
                ? part.content
                : ""
          )
          .filter(Boolean)
      : []
  );
  if (texts.length > 0) {
    return texts.join("\n").trim();
  }

  throw new Error("Responses API 返回中未找到文本内容");
}

function extractTextFromAnthropic(payload: any) {
  const content = Array.isArray(payload?.content) ? payload.content : [];
  const texts = content
    .map((part: any) =>
      typeof part?.text === "string"
        ? part.text
        : typeof part?.content === "string"
          ? part.content
          : ""
    )
    .filter(Boolean);

  if (texts.length > 0) {
    return texts.join("\n").trim();
  }
  throw new Error("Anthropic 返回中未找到文本内容");
}

function extractTextFromOllama(payload: any) {
  const content = payload?.message?.content;
  if (typeof content === "string") return content;
  throw new Error("Ollama 返回中未找到文本内容");
}

export function extractProviderText(
  providerType: AiConfig["providerType"],
  payload: any
) {
  switch (providerType) {
    case "openai-responses":
      return extractTextFromResponsesApi(payload);
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat":
      return extractTextFromOpenAiChatLike(payload);
    case "openai-completions": {
      const text = payload?.choices?.[0]?.text;
      if (typeof text === "string") return text;
      throw new Error("Completions API 返回中未找到文本内容");
    }
    case "anthropic-messages":
      return extractTextFromAnthropic(payload);
    case "ollama-chat":
      return extractTextFromOllama(payload);
  }
}

export function extractProviderStreamDelta(
  providerType: AiConfig["providerType"],
  payload: any
) {
  switch (providerType) {
    case "openai-responses":
      return typeof payload?.delta === "string"
        ? payload.delta
        : typeof payload?.output_text === "string"
          ? payload.output_text
          : "";
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat":
      return (
        payload?.choices?.[0]?.delta?.content ??
        payload?.choices?.[0]?.text ??
        ""
      );
    case "openai-completions":
      return payload?.choices?.[0]?.text ?? "";
    case "anthropic-messages":
      return payload?.type === "content_block_delta"
        ? (payload?.delta?.text ?? "")
        : "";
    case "ollama-chat":
      return payload?.message?.content ?? "";
  }
}
