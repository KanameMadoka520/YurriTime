import type { AiConfig } from "../shared/ai";

export function assertSafeAiBaseUrl(baseUrl: string) {
  const trimmed = baseUrl.trim();
  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("AI Base URL 格式无效，需要填写完整 http(s) 地址");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("AI Base URL 仅支持 http:// 或 https://");
  }
  if (parsed.username || parsed.password) {
    throw new Error("AI Base URL 不应包含用户名或密码，请改用 API Key 字段");
  }
  if (parsed.search || parsed.hash) {
    throw new Error("AI Base URL 不应包含查询参数或片段");
  }
}

export function ensureAiConfigUsable(
  config: AiConfig,
  options?: { requireEnabled?: boolean }
) {
  if (options?.requireEnabled !== false && !config.enabled) {
    throw new Error("AI 功能当前未启用，请先保存并启用 AI 配置");
  }
  if (!config.baseUrl.trim()) {
    throw new Error("请先填写 AI Base URL");
  }
  assertSafeAiBaseUrl(config.baseUrl);
  if (!config.model.trim()) {
    throw new Error("请先填写模型名称");
  }
  if (
    config.providerType === "anthropic-messages" &&
    !config.anthropicVersion.trim()
  ) {
    throw new Error("Anthropic 接口需要 anthropic-version");
  }
  if (
    (config.providerType === "openai-responses" ||
      config.providerType === "openai-chat-completions" ||
      config.providerType === "openai-completions" ||
      config.providerType === "anthropic-messages") &&
    !config.apiKey.trim()
  ) {
    throw new Error("当前接口协议需要 API Key，请先填写并保存");
  }
  if (
    config.providerType === "ollama-chat" &&
    config.baseUrl.trim().replace(/\/+$/, "").endsWith("/v1")
  ) {
    throw new Error("Ollama Chat 原生协议的 Base URL 通常不应以 /v1 结尾");
  }
  if (
    config.providerType === "ollama-openai-chat" &&
    !config.baseUrl.trim().replace(/\/+$/, "").endsWith("/v1")
  ) {
    throw new Error(
      "Ollama OpenAI-Compatible Chat 的 Base URL 通常应以 /v1 结尾"
    );
  }
}
