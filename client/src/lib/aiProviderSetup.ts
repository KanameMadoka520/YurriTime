import type { AiProviderType } from "@shared/ai";

export type AiProviderSetupHint = {
  providerType: AiProviderType;
  label: string;
  endpointPreview: string;
  apiKeyRequirement: "required" | "optional" | "not-needed";
  validationStatus: "ready" | "warning" | "action";
  validationChecks: AiProviderSetupValidationCheck[];
  strengths: string[];
  cautions: string[];
};

export type AiProviderSetupValidationCheck = {
  key: string;
  label: string;
  status: "ok" | "warning" | "action";
  detail: string;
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
  apiKey?: string | null;
  model?: string | null;
  anthropicVersion?: string | null;
}): AiProviderSetupHint {
  const endpointPreview = buildEndpointPreview(
    input.providerType,
    input.baseUrl
  );
  const baseUrl = trimBaseUrl(input.baseUrl);
  const apiKey = input.apiKey?.trim() ?? "";
  const model = input.model?.trim() ?? "";
  const anthropicVersion = input.anthropicVersion?.trim() ?? "";

  const withValidation = (
    hint: Omit<AiProviderSetupHint, "validationStatus" | "validationChecks">
  ): AiProviderSetupHint => {
    const validationChecks = buildAiProviderValidationChecks({
      providerType: input.providerType,
      baseUrl,
      apiKey,
      model,
      anthropicVersion,
      apiKeyRequirement: hint.apiKeyRequirement,
    });
    const validationStatus = validationChecks.some(
      check => check.status === "action"
    )
      ? "action"
      : validationChecks.some(check => check.status === "warning")
        ? "warning"
        : "ready";

    return {
      ...hint,
      validationStatus,
      validationChecks,
    };
  };

  switch (input.providerType) {
    case "openai-responses":
      return withValidation({
        providerType: input.providerType,
        label: "OpenAI Responses",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["适合新 OpenAI 模型", "支持统一 input/instructions"],
        cautions: ["Base URL 通常填写 https://api.openai.com/v1"],
      });
    case "openai-chat-completions":
      return withValidation({
        providerType: input.providerType,
        label: "OpenAI Chat Completions",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["兼容传统 Chat Completions", "第三方网关支持广泛"],
        cautions: ["如果服务只支持 Responses，请切换协议"],
      });
    case "openai-completions":
      return withValidation({
        providerType: input.providerType,
        label: "OpenAI Completions",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["适合少数旧模型或旧网关"],
        cautions: ["这是旧协议，不推荐作为新配置首选"],
      });
    case "openai-compatible-chat":
      return withValidation({
        providerType: input.providerType,
        label: "OpenAI Compatible Chat",
        endpointPreview,
        apiKeyRequirement: "optional",
        strengths: ["适合 LM Studio、vLLM、第三方兼容网关"],
        cautions: ["不同网关对工具调用和 JSON 模式支持差异较大"],
      });
    case "anthropic-messages":
      return withValidation({
        providerType: input.providerType,
        label: "Anthropic Messages",
        endpointPreview,
        apiKeyRequirement: "required",
        strengths: ["适合 Claude Messages API"],
        cautions: ["需要正确填写 anthropic-version 和 x-api-key"],
      });
    case "ollama-chat":
      return withValidation({
        providerType: input.providerType,
        label: "Ollama Chat",
        endpointPreview,
        apiKeyRequirement: "not-needed",
        strengths: ["适合纯本地 Ollama /api/chat", "无需 API Key"],
        cautions: ["Base URL 通常填写 http://127.0.0.1:11434，不要额外加 /v1"],
      });
    case "ollama-openai-chat":
      return withValidation({
        providerType: input.providerType,
        label: "Ollama OpenAI-Compatible Chat",
        endpointPreview,
        apiKeyRequirement: "not-needed",
        strengths: ["适合 Ollama OpenAI 兼容端点", "无需真实 API Key"],
        cautions: ["Base URL 通常填写 http://127.0.0.1:11434/v1"],
      });
  }
}

function buildAiProviderValidationChecks(input: {
  providerType: AiProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  anthropicVersion: string;
  apiKeyRequirement: AiProviderSetupHint["apiKeyRequirement"];
}): AiProviderSetupValidationCheck[] {
  const checks: AiProviderSetupValidationCheck[] = [
    {
      key: "base-url",
      label: "Base URL",
      status: !input.baseUrl
        ? "action"
        : /^https?:\/\//i.test(input.baseUrl)
          ? "ok"
          : "action",
      detail: !input.baseUrl
        ? "需要填写 Base URL。"
        : /^https?:\/\//i.test(input.baseUrl)
          ? "Base URL 格式可用。"
          : "Base URL 需要以 http:// 或 https:// 开头。",
    },
    {
      key: "model",
      label: "模型名",
      status: input.model ? "ok" : "action",
      detail: input.model ? "模型名已填写。" : "需要填写要调用的模型名。",
    },
  ];

  if (input.apiKeyRequirement === "required") {
    checks.push({
      key: "api-key",
      label: "API Key",
      status: input.apiKey ? "ok" : "action",
      detail: input.apiKey ? "API Key 已填写。" : "该协议通常需要 API Key。",
    });
  } else {
    checks.push({
      key: "api-key",
      label: "API Key",
      status: "ok",
      detail:
        input.apiKeyRequirement === "not-needed"
          ? "本地协议通常不需要 API Key。"
          : "是否需要 API Key 取决于兼容网关配置。",
    });
  }

  if (input.providerType === "anthropic-messages") {
    checks.push({
      key: "anthropic-version",
      label: "Anthropic Version",
      status: input.anthropicVersion ? "ok" : "action",
      detail: input.anthropicVersion
        ? "Anthropic Version 已填写。"
        : "Anthropic Messages 需要 anthropic-version。",
    });
  }

  if (input.providerType === "openai-completions") {
    checks.push({
      key: "legacy-completions",
      label: "旧协议提醒",
      status: "warning",
      detail: "Completions 是旧协议，只有旧模型或旧网关需要时再使用。",
    });
  }

  if (input.providerType === "ollama-chat" && input.baseUrl.endsWith("/v1")) {
    checks.push({
      key: "ollama-native-base-url",
      label: "Ollama 原生端点",
      status: "warning",
      detail: "Ollama Chat 原生协议通常不要在 Base URL 末尾添加 /v1。",
    });
  }

  if (
    input.providerType === "ollama-openai-chat" &&
    !input.baseUrl.endsWith("/v1")
  ) {
    checks.push({
      key: "ollama-openai-base-url",
      label: "Ollama 兼容端点",
      status: "warning",
      detail: "Ollama OpenAI 兼容协议通常使用 /v1 结尾的 Base URL。",
    });
  }

  return checks;
}
