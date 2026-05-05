import type { AiProviderType } from "@shared/ai";

export type AiProviderNetworkScope = "local" | "hosted" | "gateway";

export type AiProviderSetupHint = {
  providerType: AiProviderType;
  label: string;
  configuredModel: string | null;
  configuredAnthropicVersion: string | null;
  endpointPreview: string;
  apiKeyRequirement: "required" | "optional" | "not-needed";
  networkScope: AiProviderNetworkScope;
  networkScopeLabel: string;
  privacyNote: string;
  setupChecklist: AiProviderSetupChecklistItem[];
  validationStatus: "ready" | "warning" | "action";
  validationChecks: AiProviderSetupValidationCheck[];
  modelExamples: string[];
  strengths: string[];
  cautions: string[];
};

export type AiProviderSetupChecklistItem = {
  key: string;
  label: string;
  detail: string;
};

export type AiProviderSetupValidationCheck = {
  key: string;
  label: string;
  status: "ok" | "warning" | "action";
  detail: string;
};

export type AiProviderSetupValidationSummary = {
  ok: number;
  warning: number;
  action: number;
  total: number;
};

export type AiProviderSetupPreset = {
  label: string;
  providerType: AiProviderType;
  providerLabel: string;
  baseUrl: string;
  model: string;
  anthropicVersion?: string;
  extraHeadersJson?: string;
};

export const AI_PROVIDER_SETUP_PRESETS = [
  {
    label: "Ollama",
    providerType: "ollama-chat",
    providerLabel: "Ollama",
    baseUrl: "http://127.0.0.1:11434",
    model: "qwen2.5:14b-instruct",
  },
  {
    label: "Ollama Host",
    providerType: "ollama-chat",
    providerLabel: "Ollama Host",
    baseUrl: "http://host.docker.internal:11434",
    model: "qwen2.5:14b-instruct",
  },
  {
    label: "Ollama v1",
    providerType: "ollama-openai-chat",
    providerLabel: "Ollama v1",
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "qwen2.5:14b-instruct",
  },
  {
    label: "Ollama v1 Host",
    providerType: "ollama-openai-chat",
    providerLabel: "Ollama v1 Host",
    baseUrl: "http://host.docker.internal:11434/v1",
    model: "qwen2.5:14b-instruct",
  },
  {
    label: "LM Studio",
    providerType: "openai-compatible-chat",
    providerLabel: "LM Studio",
    baseUrl: "http://127.0.0.1:1234/v1",
    model: "local-model",
  },
  {
    label: "LM Studio Host",
    providerType: "openai-compatible-chat",
    providerLabel: "LM Studio Host",
    baseUrl: "http://host.docker.internal:1234/v1",
    model: "local-model",
  },
  {
    label: "vLLM",
    providerType: "openai-compatible-chat",
    providerLabel: "vLLM",
    baseUrl: "http://127.0.0.1:8000/v1",
    model: "local-model",
  },
  {
    label: "OpenAI Resp",
    providerType: "openai-responses",
    providerLabel: "OpenAI Responses",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    label: "OpenAI Chat",
    providerType: "openai-chat-completions",
    providerLabel: "OpenAI Chat",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    label: "OpenAI Legacy",
    providerType: "openai-completions",
    providerLabel: "OpenAI Completions",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-3.5-turbo-instruct",
  },
  {
    label: "Anthropic",
    providerType: "anthropic-messages",
    providerLabel: "Anthropic",
    baseUrl: "https://api.anthropic.com",
    model: "claude-3-5-haiku-latest",
    anthropicVersion: "2023-06-01",
  },
] as const satisfies readonly AiProviderSetupPreset[];

export function buildAiProviderPresetFormPatch(preset: AiProviderSetupPreset) {
  return {
    providerType: preset.providerType,
    providerLabel: preset.providerLabel,
    baseUrl: preset.baseUrl,
    model: preset.model,
    anthropicVersion: preset.anthropicVersion ?? "",
    extraHeadersJson: preset.extraHeadersJson ?? "",
  };
}

export type AiTemperatureParseResult =
  | {
      ok: true;
      value: number;
    }
  | {
      ok: false;
      error: string;
    };

export type AiExtraHeadersParseResult =
  | {
      ok: true;
      headers: Record<string, string>;
    }
  | {
      ok: false;
      error: string;
    };

export type AiConfigPreflightResult =
  | {
      ok: true;
      temperature: number;
      extraHeaders: Record<string, string>;
    }
  | {
      ok: false;
      error: string;
    };

export type AiConfigPreflightInput = {
  providerLabel: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  anthropicVersion: string;
  extraHeadersJson: string;
  systemPrompt: string;
  temperature: string;
};

export function parseAiTemperatureInput(
  value: string
): AiTemperatureParseResult {
  const temperature = Number(value.trim());

  if (!Number.isFinite(temperature)) {
    return { ok: false, error: "温度必须是数字" };
  }

  if (temperature < 0 || temperature > 2) {
    return { ok: false, error: "温度需要在 0 到 2 之间" };
  }

  return { ok: true, value: temperature };
}

function validateExtraHeaderName(name: string) {
  return /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name);
}

const BLOCKED_EXTRA_HEADER_NAMES = new Set([
  "connection",
  "content-length",
  "host",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function isBlockedExtraHeaderName(name: string) {
  return BLOCKED_EXTRA_HEADER_NAMES.has(name.toLowerCase());
}

function validateExtraHeaderValue(value: string) {
  return !/[\r\n]/.test(value);
}

export function parseAiExtraHeadersInput(
  value: string
): AiExtraHeadersParseResult {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, headers: {} };
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "额外 Headers JSON 必须是对象" };
    }

    const headers: Record<string, string> = {};
    for (const [key, headerValue] of Object.entries(parsed)) {
      if (!validateExtraHeaderName(key)) {
        return {
          ok: false,
          error: `额外 Header 名称非法: ${key}`,
        };
      }
      if (isBlockedExtraHeaderName(key)) {
        return {
          ok: false,
          error: `额外 Header 不允许手动配置: ${key}`,
        };
      }

      const normalizedValue =
        typeof headerValue === "string"
          ? headerValue
          : JSON.stringify(headerValue);
      if (!validateExtraHeaderValue(normalizedValue)) {
        return {
          ok: false,
          error: `额外 Header 值不能包含换行: ${key}`,
        };
      }

      headers[key] = normalizedValue;
    }

    return {
      ok: true,
      headers,
    };
  } catch (error) {
    return {
      ok: false,
      error: `额外 Headers JSON 解析失败: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
}

export function validateAiConfigTextLimits(input: {
  providerLabel: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  anthropicVersion: string;
  extraHeadersJson: string;
  systemPrompt: string;
}) {
  const issues: string[] = [];
  const checks = [
    { label: "Provider 标签", value: input.providerLabel.trim(), max: 64 },
    { label: "Base URL", value: input.baseUrl.trim(), max: 512 },
    { label: "API Key", value: input.apiKey.trim(), max: 512 },
    { label: "模型名", value: input.model.trim(), max: 128 },
    {
      label: "Anthropic Version",
      value: input.anthropicVersion.trim(),
      max: 32,
    },
    { label: "额外 Headers JSON", value: input.extraHeadersJson, max: 4000 },
    { label: "附加系统提示词", value: input.systemPrompt, max: 4000 },
  ];

  for (const check of checks) {
    if (check.value.length > check.max) {
      issues.push(`${check.label} 不能超过 ${check.max} 个字符`);
    }
  }

  return issues;
}

export function validateAiConfigPreflight(
  input: AiConfigPreflightInput
): AiConfigPreflightResult {
  const textLimitIssues = validateAiConfigTextLimits(input);
  if (textLimitIssues.length > 0) {
    return { ok: false, error: textLimitIssues[0] };
  }

  const temperature = parseAiTemperatureInput(input.temperature);
  if (!temperature.ok) {
    return temperature;
  }

  const extraHeaders = parseAiExtraHeadersInput(input.extraHeadersJson);
  if (!extraHeaders.ok) {
    return extraHeaders;
  }

  return {
    ok: true,
    temperature: temperature.value,
    extraHeaders: extraHeaders.headers,
  };
}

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

function isLocalHostname(hostname: string) {
  const normalized = hostname.toLocaleLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "host.docker.internal" ||
    normalized === "0.0.0.0" ||
    normalized === "::1" ||
    normalized.startsWith("127.") ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local")
  );
}

function isLoopbackHostname(hostname: string) {
  const normalized = hostname.toLocaleLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "host.docker.internal" ||
    normalized === "::1" ||
    normalized.startsWith("127.") ||
    normalized.endsWith(".localhost")
  );
}

function isLoopbackBaseUrl(baseUrl: string) {
  try {
    const parsed = new URL(baseUrl);
    return isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function isBindAllBaseUrl(baseUrl: string) {
  try {
    const parsed = new URL(baseUrl);
    return parsed.hostname === "0.0.0.0";
  } catch {
    return false;
  }
}

function isLocalBaseUrl(baseUrl: string) {
  try {
    const parsed = new URL(baseUrl);
    return isLocalHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function inferNetworkScope(
  providerType: AiProviderType,
  baseUrl: string
): AiProviderNetworkScope {
  if (providerType === "ollama-chat" || providerType === "ollama-openai-chat") {
    return isLocalBaseUrl(baseUrl) || !baseUrl ? "local" : "gateway";
  }

  if (providerType === "openai-compatible-chat") {
    return isLocalBaseUrl(baseUrl) ? "local" : "gateway";
  }

  return "hosted";
}

function formatNetworkScopeLabel(scope: AiProviderNetworkScope) {
  switch (scope) {
    case "local":
      return "本地推理";
    case "hosted":
      return "托管云服务";
    case "gateway":
      return "兼容网关";
  }
}

function buildPrivacyNote(scope: AiProviderNetworkScope) {
  switch (scope) {
    case "local":
      return "请求通常只发往本机或局域网模型服务，更适合隐私敏感资料；仍需确认 Base URL 没有指向外部代理。";
    case "hosted":
      return "请求会发送到模型厂商云端，敏感记录、附件摘要和个人数据应先脱敏再调用。";
    case "gateway":
      return "请求会发送到兼容网关或自托管服务，隐私边界取决于网关部署方、日志策略和转发目标。";
  }
}

function buildModelExamples(providerType: AiProviderType) {
  switch (providerType) {
    case "openai-responses":
    case "openai-chat-completions":
      return ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"];
    case "openai-completions":
      return ["gpt-3.5-turbo-instruct"];
    case "openai-compatible-chat":
      return ["local-model", "Qwen2.5-7B-Instruct", "llama-3.1-8b-instruct"];
    case "anthropic-messages":
      return ["claude-3-5-haiku-latest", "claude-3-5-sonnet-latest"];
    case "ollama-chat":
    case "ollama-openai-chat":
      return ["qwen2.5:14b-instruct", "llama3.1:8b", "mistral:latest"];
  }
}

function buildSetupChecklist(input: {
  providerType: AiProviderType;
  baseUrl: string;
  endpointPreview: string;
  apiKeyRequirement: AiProviderSetupHint["apiKeyRequirement"];
  networkScope: AiProviderNetworkScope;
}) {
  const checklist: AiProviderSetupChecklistItem[] = [
    {
      key: "endpoint",
      label: "确认端点",
      detail: input.endpointPreview
        ? `实际请求会命中 ${input.endpointPreview}。`
        : "先填写 Base URL，系统会预览最终请求端点。",
    },
    {
      key: "model",
      label: "确认模型",
      detail:
        "模型名必须与服务端暴露的模型列表一致，本地模型尤其注意 tag 后缀。",
    },
    {
      key: "secret",
      label: "保护密钥",
      detail:
        input.apiKeyRequirement === "required"
          ? "API Key 只保存在本地配置中，避免写入截图、导出说明或公开仓库。"
          : "如网关不需要 API Key，可以留空；如需要，也不要把密钥写入备注或记录。",
    },
  ];

  if (input.networkScope === "local") {
    checklist.push({
      key: "local-service",
      label: "确认本地服务",
      detail:
        input.providerType === "ollama-chat"
          ? "Ollama 原生协议通常需要本机 11434 端口可访问。"
          : "确认本地兼容服务已启动，并且只监听可信地址。",
    });

    if (isLoopbackBaseUrl(input.baseUrl)) {
      checklist.push({
        key: "docker-loopback",
        label: "确认容器网络",
        detail:
          "如果 YurriTime 运行在 Docker / Debian 容器内，127.0.0.1 或 localhost 指向容器自身；访问宿主机模型服务可能需要 host.docker.internal 或宿主机局域网 IP。",
      });
    }
  }

  if (input.networkScope !== "local") {
    checklist.push({
      key: "privacy",
      label: "确认隐私边界",
      detail:
        "外部服务调用前先评估附件内容、记录正文和自动化上下文是否需要脱敏。",
    });
  }

  return checklist;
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
  const networkScope = inferNetworkScope(input.providerType, baseUrl);

  const withValidation = (
    hint: Omit<
      AiProviderSetupHint,
      | "validationStatus"
      | "validationChecks"
      | "networkScope"
      | "networkScopeLabel"
      | "privacyNote"
      | "setupChecklist"
      | "modelExamples"
      | "configuredModel"
      | "configuredAnthropicVersion"
    >
  ): AiProviderSetupHint => {
    const validationChecks = buildAiProviderValidationChecks({
      providerType: input.providerType,
      baseUrl,
      apiKey,
      model,
      anthropicVersion,
      apiKeyRequirement: hint.apiKeyRequirement,
      networkScope,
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
      configuredModel: model || null,
      configuredAnthropicVersion: anthropicVersion || null,
      networkScope,
      networkScopeLabel: formatNetworkScopeLabel(networkScope),
      privacyNote: buildPrivacyNote(networkScope),
      setupChecklist: buildSetupChecklist({
        providerType: input.providerType,
        baseUrl,
        endpointPreview,
        apiKeyRequirement: hint.apiKeyRequirement,
        networkScope,
      }),
      validationStatus,
      validationChecks,
      modelExamples: buildModelExamples(input.providerType),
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

function formatValidationStatusLabel(
  status: AiProviderSetupHint["validationStatus"]
) {
  switch (status) {
    case "ready":
      return "可测试";
    case "warning":
      return "有提醒";
    case "action":
    default:
      return "需处理";
  }
}

function formatValidationCheckStatusLabel(
  status: AiProviderSetupValidationCheck["status"]
) {
  switch (status) {
    case "ok":
      return "通过";
    case "warning":
      return "提醒";
    case "action":
    default:
      return "需处理";
  }
}

export function summarizeAiProviderValidationChecks(
  checks: AiProviderSetupValidationCheck[]
): AiProviderSetupValidationSummary {
  return checks.reduce<AiProviderSetupValidationSummary>(
    (summary, check) => ({
      ...summary,
      [check.status]: summary[check.status] + 1,
      total: summary.total + 1,
    }),
    {
      ok: 0,
      warning: 0,
      action: 0,
      total: 0,
    }
  );
}

export function getAiProviderSetupBlockingMessage(hint: AiProviderSetupHint) {
  const blockingCheck = hint.validationChecks.find(
    check => check.status === "action"
  );
  if (!blockingCheck) return null;
  return `${blockingCheck.label} 需处理：${blockingCheck.detail}`;
}

export function formatAiProviderSetupHintMarkdown(hint: AiProviderSetupHint) {
  const validationSummary = summarizeAiProviderValidationChecks(
    hint.validationChecks
  );

  return [
    "# YurriTime AI Provider 配置诊断",
    "",
    "## Provider",
    `- 类型：${hint.label}`,
    `- 协议：${hint.providerType}`,
    `- 端点预览：${hint.endpointPreview || "未填写"}`,
    `- API Key：${
      hint.apiKeyRequirement === "required"
        ? "必填"
        : hint.apiKeyRequirement === "not-needed"
          ? "通常不需要"
          : "按网关要求"
    }`,
    `- 网络边界：${hint.networkScopeLabel}`,
    `- 校验状态：${formatValidationStatusLabel(hint.validationStatus)}`,
    `- 校验统计：${validationSummary.ok} 通过 / ${validationSummary.warning} 提醒 / ${validationSummary.action} 需处理`,
    "",
    "## 隐私说明",
    `- ${hint.privacyNote}`,
    "",
    "## 适用场景",
    ...hint.strengths.map(item => `- ${item}`),
    "",
    "## 模型示例",
    ...hint.modelExamples.map(item => `- ${item}`),
    "",
    "## 注意事项",
    ...hint.cautions.map(item => `- ${item}`),
    "",
    "## 配置清单",
    ...hint.setupChecklist.map(item => `- ${item.label}：${item.detail}`),
    "",
    "## 校验项",
    ...hint.validationChecks.map(
      check =>
        `- ${check.label}（${formatValidationCheckStatusLabel(
          check.status
        )}）：${check.detail}`
    ),
    "",
  ].join("\n");
}

export function formatAiProviderSetupHintJson(hint: AiProviderSetupHint) {
  return JSON.stringify(
    {
      schema: "yurritime.aiProviderSetup.v1",
      provider: {
        label: hint.label,
        providerType: hint.providerType,
        configuredModel: hint.configuredModel,
        configuredAnthropicVersion: hint.configuredAnthropicVersion,
        endpointPreview: hint.endpointPreview || null,
        apiKeyRequirement: hint.apiKeyRequirement,
        networkScope: hint.networkScope,
        networkScopeLabel: hint.networkScopeLabel,
      },
      validation: {
        status: hint.validationStatus,
        summary: summarizeAiProviderValidationChecks(hint.validationChecks),
        checks: hint.validationChecks,
      },
      guidance: {
        privacyNote: hint.privacyNote,
        strengths: hint.strengths,
        cautions: hint.cautions,
        modelExamples: hint.modelExamples,
        setupChecklist: hint.setupChecklist,
      },
    },
    null,
    2
  );
}

function formatProviderTestHeaders(hint: AiProviderSetupHint) {
  const headers = ["Content-Type: application/json"];

  if (
    hint.providerType === "openai-responses" ||
    hint.providerType === "openai-chat-completions" ||
    hint.providerType === "openai-completions" ||
    hint.providerType === "openai-compatible-chat"
  ) {
    headers.push("Authorization: Bearer <API_KEY或网关占位符>");
  }

  if (hint.providerType === "ollama-openai-chat") {
    headers.push("Authorization: Bearer ollama");
  }

  if (hint.providerType === "anthropic-messages") {
    headers.push("x-api-key: <ANTHROPIC_API_KEY>");
    headers.push(
      `anthropic-version: ${hint.configuredAnthropicVersion ?? "2023-06-01"}`
    );
  }

  return headers;
}

function buildProviderTestBody(hint: AiProviderSetupHint) {
  const model = hint.configuredModel ?? "<MODEL_NAME>";

  switch (hint.providerType) {
    case "openai-responses":
      return {
        model,
        instructions: "Reply with one short readiness sentence.",
        input: "YurriTime provider test. Reply READY.",
        temperature: 0.2,
        max_output_tokens: 64,
      };
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat":
      return {
        model,
        temperature: 0.2,
        max_tokens: 64,
        messages: [
          {
            role: "system",
            content: "Reply with one short readiness sentence.",
          },
          {
            role: "user",
            content: "YurriTime provider test. Reply READY.",
          },
        ],
      };
    case "openai-completions":
      return {
        model,
        temperature: 0.2,
        max_tokens: 64,
        prompt:
          "SYSTEM:\\nReply with one short readiness sentence.\\n\\nUSER:\\nYurriTime provider test. Reply READY.",
      };
    case "anthropic-messages":
      return {
        model,
        system: "Reply with one short readiness sentence.",
        max_tokens: 64,
        temperature: 0.2,
        messages: [
          {
            role: "user",
            content: "YurriTime provider test. Reply READY.",
          },
        ],
      };
    case "ollama-chat":
      return {
        model,
        stream: false,
        messages: [
          {
            role: "system",
            content: "Reply with one short readiness sentence.",
          },
          {
            role: "user",
            content: "YurriTime provider test. Reply READY.",
          },
        ],
        options: {
          temperature: 0.2,
        },
      };
  }
}

export function formatAiProviderConnectionTestPlanMarkdown(
  hint: AiProviderSetupHint
) {
  const endpoint = hint.endpointPreview || "<先填写 Base URL>";
  const headers = formatProviderTestHeaders(hint);
  const body = JSON.stringify(buildProviderTestBody(hint), null, 2);

  return [
    "# YurriTime AI Provider 安全测试计划",
    "",
    "## 目标",
    `- Provider：${hint.label}`,
    `- 协议：${hint.providerType}`,
    `- 端点：${endpoint}`,
    `- 网络边界：${hint.networkScopeLabel}`,
    `- 模型：${hint.configuredModel ?? "未填写，请替换为当前模型名"}`,
    "",
    "## 安全约束",
    "- 不要把真实 API Key、Cookie、Authorization header 原文粘贴给他人或 AI。",
    "- 如果需要手工测试，把 <API_KEY或网关占位符> 替换为本机环境变量，不要写入记录正文。",
    "- 本地 Docker / Debian 容器内的 localhost 指向容器自身；宿主机模型服务可能需要 host.docker.internal 或宿主机局域网 IP。",
    "",
    "## 请求头",
    ...headers.map(header => `- ${header}`),
    "",
    "## 脱敏 curl 模板",
    "```bash",
    `curl -X POST '${endpoint}' \\`,
    ...headers.map((header, index) => {
      const suffix = index === headers.length - 1 ? " \\" : " \\";
      return `  -H '${header}'${suffix}`;
    }),
    "  --data @yurritime-provider-test.json",
    "```",
    "",
    "## 最小请求体",
    "```json",
    body,
    "```",
    "",
    "## 检查顺序",
    "- 先确认 YurriTime 页面中的校验项没有“需处理”。",
    "- 再点击页面内“测试连接”，优先使用应用内测试而不是外部 curl。",
    "- 如应用内失败，再根据端点、协议、模型名、网络边界逐项排查。",
    "- 如果是本地 Ollama / LM Studio / vLLM，优先检查模型是否已加载、端口是否在容器内可达。",
    "",
  ].join("\n");
}

export function formatAiProviderTroubleshootingPrompt(
  hint: AiProviderSetupHint
) {
  return [
    "你是 YurriTime 本地 AI Provider 配置排查助手。请基于下面的配置诊断报告，给出最小风险、可执行的排查步骤。",
    "",
    "要求：",
    "- 先判断当前配置是否可以直接测试连接。",
    "- 按 Base URL、接口协议、模型名、API Key、额外 Headers、网络边界分别排查。",
    "- 不要要求用户暴露 API Key、Cookie 或 Authorization header 的原文。",
    "- 如果是本地 Ollama / LM Studio / vLLM，优先检查本机端口、协议路径和模型 tag。",
    "- 如果是云端 OpenAI / Anthropic，优先检查 HTTPS、版本 header、模型名和密钥是否配置。",
    "- 输出用中文，分为“结论、最高优先级修复、逐项检查、仍需确认”。",
    "",
    "配置诊断报告：",
    "",
    formatAiProviderSetupHintMarkdown(hint),
  ].join("\n");
}

function getProviderEndpointFamily(providerType: AiProviderType) {
  switch (providerType) {
    case "openai-responses":
      return "responses";
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat":
      return "chat-completions";
    case "openai-completions":
      return "completions";
    case "anthropic-messages":
      return "messages";
    case "ollama-chat":
      return "ollama-chat";
  }
}

function detectEndpointPathFamily(baseUrl: string) {
  if (baseUrl.endsWith("/chat/completions")) return "chat-completions";
  if (baseUrl.endsWith("/api/chat")) return "ollama-chat";
  if (baseUrl.endsWith("/responses")) return "responses";
  if (baseUrl.endsWith("/messages")) return "messages";
  if (baseUrl.endsWith("/completions")) return "completions";
  return null;
}

function buildBaseUrlStructureChecks(
  baseUrl: string
): AiProviderSetupValidationCheck[] {
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    return [];
  }

  try {
    const parsed = new URL(baseUrl);
    const checks: AiProviderSetupValidationCheck[] = [];
    if (parsed.username || parsed.password) {
      checks.push({
        key: "base-url-credentials",
        label: "Base URL 密钥",
        status: "action",
        detail: "Base URL 不应包含用户名或密码，请改用 API Key 字段。",
      });
    }
    if (parsed.search || parsed.hash) {
      checks.push({
        key: "base-url-query",
        label: "Base URL 参数",
        status: "action",
        detail: "Base URL 不应包含查询参数或片段，避免最终请求端点不可预测。",
      });
    }
    return checks;
  } catch {
    return [
      {
        key: "base-url-parse",
        label: "Base URL 格式",
        status: "action",
        detail: "Base URL 需要是可解析的完整 http(s) 地址。",
      },
    ];
  }
}

function buildAiProviderValidationChecks(input: {
  providerType: AiProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  anthropicVersion: string;
  apiKeyRequirement: AiProviderSetupHint["apiKeyRequirement"];
  networkScope: AiProviderNetworkScope;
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
  checks.push(...buildBaseUrlStructureChecks(input.baseUrl));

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

  if (input.apiKey && input.apiKeyRequirement === "not-needed") {
    checks.push({
      key: "unused-api-key",
      label: "多余密钥",
      status: "warning",
      detail:
        "当前协议通常不需要 API Key。建议清空该字段，避免把旧密钥长期保存在本地配置中。",
    });
  }

  if (
    input.apiKey &&
    input.apiKeyRequirement === "optional" &&
    input.networkScope === "local"
  ) {
    checks.push({
      key: "local-optional-api-key",
      label: "本地密钥",
      status: "warning",
      detail:
        "当前兼容服务看起来在本机运行。如果本地服务没有启用鉴权，建议清空 API Key。",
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

  if (
    input.providerType === "openai-completions" &&
    /\bgpt-4|gpt-4o|gpt-4\.1|gpt-5/i.test(input.model)
  ) {
    checks.push({
      key: "model-protocol-mismatch",
      label: "模型协议",
      status: "warning",
      detail:
        "当前模型名看起来更适合 Responses 或 Chat Completions，不一定支持旧 Completions 协议。",
    });
  }

  if (
    (input.providerType === "openai-responses" ||
      input.providerType === "openai-chat-completions") &&
    /instruct/i.test(input.model)
  ) {
    checks.push({
      key: "model-protocol-mismatch",
      label: "模型协议",
      status: "warning",
      detail:
        "当前模型名看起来像旧补全模型；如连接失败，可切换 OpenAI Completions 或更换为 Chat/Responses 模型。",
    });
  }

  if (
    input.providerType === "anthropic-messages" &&
    input.model &&
    !input.model.startsWith("claude-")
  ) {
    checks.push({
      key: "anthropic-model-name",
      label: "Anthropic 模型",
      status: "warning",
      detail: "Anthropic Messages 通常使用 claude- 开头的模型名。",
    });
  }

  const endpointPathFamily = detectEndpointPathFamily(input.baseUrl);
  if (
    endpointPathFamily &&
    endpointPathFamily !== getProviderEndpointFamily(input.providerType)
  ) {
    checks.push({
      key: "base-url-endpoint-mismatch",
      label: "端点路径",
      status: "warning",
      detail:
        "Base URL 看起来已经包含其他协议的完整端点路径，当前协议可能会继续拼接路径；建议改成服务根地址或切换匹配的接口协议。",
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

  if (
    (input.providerType === "ollama-chat" ||
      input.providerType === "ollama-openai-chat") &&
    input.baseUrl &&
    input.networkScope !== "local"
  ) {
    checks.push({
      key: "ollama-network-scope",
      label: "Ollama 地址边界",
      status: "warning",
      detail:
        "当前 Ollama 协议指向非本地地址，请确认这是可信局域网服务或自有网关。",
    });
  }

  if (isBindAllBaseUrl(input.baseUrl)) {
    checks.push({
      key: "bind-all-base-url",
      label: "Base URL 地址",
      status: "warning",
      detail:
        "0.0.0.0 通常用于服务监听绑定，不建议作为客户端访问地址；请改用 127.0.0.1、localhost、host.docker.internal 或实际局域网 IP。",
    });
  }

  if (input.networkScope === "hosted" && input.baseUrl.startsWith("http://")) {
    checks.push({
      key: "hosted-https",
      label: "HTTPS",
      status: "warning",
      detail: "托管云服务建议使用 https://，避免请求内容在链路中明文传输。",
    });
  }

  return checks;
}
