import type { AiProviderType } from "@shared/ai";

export type AiProviderSetupHint = {
  providerType: AiProviderType;
  label: string;
  endpointPreview: string;
  apiKeyRequirement: "required" | "optional" | "not-needed";
  strengths: string[];
  cautions: string[];
};

function trimBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

function buildEndpointPreview(providerType: AiProviderType, baseUrl: string) {
  const trimmed = trimBaseUrl(baseUrl);
  if (!trimmed) return "";

  switch (providerType) {
    case "openai-responses":
      if (trimmed.endsWith("/responses")) return trimmed;
      return `${trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`}/responses`;
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat":
      if (trimmed.endsWith("/chat/completions")) return trimmed;
      return `${
        trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`
      }/chat/completions`;
    case "openai-completions":
      if (trimmed.endsWith("/completions")) return trimmed;
      return `${trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`}/completions`;
    case "anthropic-messages":
      if (trimmed.endsWith("/messages")) return trimmed;
      return `${trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`}/messages`;
    case "ollama-chat":
      if (trimmed.endsWith("/api/chat")) return trimmed;
      return `${trimmed}/api/chat`;
  }
}

export function buildAiProviderSetupHint(input: {
  providerType: AiProviderType;
  baseUrl: string;
}): AiProviderSetupHint {
  const endpointPreview = buildEndpointPreview(
    input.providerType,
    input.baseUrl
  );

  switch (input.providerType) {
    case "openai-responses":
      return {
        providerType: input.providerType,
        label: "OpenAI Responses",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["适合新 OpenAI 模型", "支持统一 input/instructions"],
        cautions: ["Base URL 通常填写 https://api.openai.com/v1"],
      };
    case "openai-chat-completions":
      return {
        providerType: input.providerType,
        label: "OpenAI Chat Completions",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["兼容传统 Chat Completions", "第三方网关支持广泛"],
        cautions: ["如果服务只支持 Responses，请切换协议"],
      };
    case "openai-completions":
      return {
        providerType: input.providerType,
        label: "OpenAI Completions",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["适合少数旧模型或旧网关"],
        cautions: ["这是旧协议，不推荐作为新配置首选"],
      };
    case "openai-compatible-chat":
      return {
        providerType: input.providerType,
        label: "OpenAI Compatible Chat",
        endpointPreview,
        apiKeyRequirement: "optional",
        strengths: ["适合 LM Studio、vLLM、第三方兼容网关"],
        cautions: ["不同网关对工具调用和 JSON 模式支持差异较大"],
      };
    case "anthropic-messages":
      return {
        providerType: input.providerType,
        label: "Anthropic Messages",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["适合 Claude Messages API"],
        cautions: ["需要正确填写 anthropic-version 和 x-api-key"],
      };
    case "ollama-chat":
      return {
        providerType: input.providerType,
        label: "Ollama Chat",
        endpointPreview,
        apiKeyRequirement: "not-needed",
        strengths: ["适合纯本地 Ollama /api/chat", "无需 API Key"],
        cautions: ["Base URL 通常填写 http://127.0.0.1:11434，不要额外加 /v1"],
      };
    case "ollama-openai-chat":
      return {
        providerType: input.providerType,
        label: "Ollama OpenAI-Compatible Chat",
        endpointPreview,
        apiKeyRequirement: "not-needed",
        strengths: ["适合 Ollama OpenAI 兼容端点", "无需真实 API Key"],
        cautions: ["Base URL 通常填写 http://127.0.0.1:11434/v1"],
      };
  }
}
