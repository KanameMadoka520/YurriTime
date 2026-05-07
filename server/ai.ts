import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PDFParse } from "pdf-parse";
import { createWorker } from "tesseract.js";
import { z } from "zod";
import type {
  InsertContest,
  InsertCustomRecord,
  InsertPomodoroSession,
  InsertProblem,
  InsertScheduleBlock,
  InsertSleepRecord,
} from "../drizzle/schema";
import {
  aiConfigMutationInputSchema,
  aiConfigProfilesStateSchema,
  aiConfigTestInputSchema,
  aiConfigInputSchema,
  aiConfigSchema,
  aiPreviewSchema,
  aiRunLogSchema,
  aiRunRecordSchema,
  type AiAppliedOperation,
  type AiConfig,
  type AiConfigInput,
  type AiConfigMutationInput,
  type AiConfigProfilesState,
  type AiConfigTestInput,
  type AiDraftOperation,
  type AiPreview,
  type AiRunArtifact,
  type AiRunFeature,
  type AiProviderProfile,
  type AiProviderRouteScope,
  type AiRunRecord,
} from "../shared/ai";
import {
  aiMemoryCardSchema,
  aiMemoryCardsSchema,
  type AiMemoryCard,
} from "../shared/aiMemory";
import { systemAiHealthSchema, type SystemAiHealth } from "../shared/system";
import * as db from "./db";
import { getLocalUploadAbsolutePath, getUploadsPublicRoot } from "./storage";

const AI_CONFIG_SETTING_KEY = "ai-config-v1";
const AI_CONFIG_PROFILES_SETTING_KEY = "ai-config-profiles-v2";
const AI_RUN_LOG_SETTING_KEY = "ai-run-log-v1";
const AI_FILE_CACHE_SETTING_KEY = "ai-file-cache-v1";
const AI_ASSISTANT_ASSETS_KEY = "ai-assistant-assets-v1";
const MAX_STORED_RUNS = 15;
const MAX_STORED_FILE_CACHE_ENTRIES = 4;
const MAX_STORED_FILE_CACHE_TEXT = 10000;
const MAX_AI_PROVIDER_PROFILES = 12;
const MAX_AI_FALLBACK_PROFILES = 4;
const CUSTOM_RECORD_META_START = "[[YURRITIME_CUSTOM_RECORD_META]]";
const CUSTOM_RECORD_META_END = "[[/YURRITIME_CUSTOM_RECORD_META]]";

const aiFileCacheEntrySchema = z.object({
  fileId: z.number().int().positive(),
  fileKey: z.string().min(1).max(512),
  filename: z.string().min(1).max(512),
  mimeType: z.string().max(128).nullable().default(null),
  size: z.number().int().min(0),
  extractedText: z.string().min(1).max(MAX_STORED_FILE_CACHE_TEXT),
  extractedAt: z.string().min(1),
});

const aiFileCacheSchema = z
  .array(aiFileCacheEntrySchema)
  .max(MAX_STORED_FILE_CACHE_ENTRIES);

type AiFileCacheEntry = z.infer<typeof aiFileCacheEntrySchema>;

const DEFAULT_AI_CONFIG: AiConfig = aiConfigSchema.parse({
  enabled: false,
  providerType: "openai-compatible-chat",
  providerLabel: "Custom",
  baseUrl: "",
  apiKey: "",
  model: "",
  anthropicVersion: "2023-06-01",
  extraHeadersJson: "",
  systemPrompt: "",
  temperature: 0.2,
});

const DEFAULT_AI_CONFIG_STATE: AiConfigProfilesState =
  aiConfigProfilesStateSchema.parse({
    version: 2,
    activeProfileId: null,
    fallbackProfileIds: [],
    routingPreferences: {},
    profiles: [],
  });

const SCHEDULE_CATEGORY_COLORS: Record<string, string> = {
  study: "#3b82f6",
  algorithm: "#4f46e5",
  dl: "#7c3aed",
  exercise: "#059669",
  sleep: "#6366f1",
  meal: "#f59e0b",
  break: "#8b5cf6",
  other: "#6b7280",
};

const SCHEDULE_CATEGORIES = new Set(Object.keys(SCHEDULE_CATEGORY_COLORS));
const POMODORO_CATEGORIES = new Set([
  "algorithm",
  "dl",
  "research",
  "reading",
  "other",
]);
const PROBLEM_STATUSES = new Set(["AC", "WA", "TLE", "RE", "MLE"]);

function trimStoredText(value: string | null | undefined, max = 4000) {
  if (!value) return null;
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function trimArtifactContent(value: string | null | undefined, max = 4000) {
  return trimStoredText(value, max) ?? "";
}

function sanitizeString(value: string | null | undefined, fallback = "") {
  return (value ?? fallback).trim();
}

function parseStructuredCustomRecordNotes(notes: string | null | undefined) {
  const raw = notes ?? "";
  if (!raw.startsWith(CUSTOM_RECORD_META_START)) {
    return {
      plainNotes: raw,
      meta: null as null | {
        templateId: string;
        templateName: string;
        fieldValues: Record<string, unknown>;
      },
    };
  }

  const endIndex = raw.indexOf(CUSTOM_RECORD_META_END);
  if (endIndex < 0) {
    return { plainNotes: raw, meta: null };
  }

  try {
    const parsed = JSON.parse(
      raw.slice(CUSTOM_RECORD_META_START.length, endIndex)
    ) as {
      version?: unknown;
      templateId?: unknown;
      templateName?: unknown;
      fieldValues?: unknown;
    };
    const fieldValues =
      parsed.fieldValues &&
      typeof parsed.fieldValues === "object" &&
      !Array.isArray(parsed.fieldValues)
        ? (parsed.fieldValues as Record<string, unknown>)
        : {};

    if (
      parsed.version !== 1 ||
      typeof parsed.templateId !== "string" ||
      typeof parsed.templateName !== "string"
    ) {
      return { plainNotes: raw, meta: null };
    }

    return {
      plainNotes: raw
        .slice(endIndex + CUSTOM_RECORD_META_END.length)
        .replace(/^\n+/, ""),
      meta: {
        templateId: parsed.templateId,
        templateName: parsed.templateName,
        fieldValues,
      },
    };
  } catch {
    return { plainNotes: raw, meta: null };
  }
}

function formatStructuredCustomRecordFieldValue(value: unknown) {
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .join(", ");
  }
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  return String(value).trim();
}

function summarizeStructuredCustomRecordFields(
  fieldValues: Record<string, unknown>
) {
  return Object.entries(fieldValues)
    .map(([key, value]) => ({
      key,
      value: formatStructuredCustomRecordFieldValue(value),
    }))
    .filter(item => item.value)
    .slice(0, 8);
}

function parseJsonSetting<T>(
  raw: string | null,
  fallback: T,
  schema: { parse: (value: unknown) => T }
) {
  if (!raw) return fallback;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function buildProviderSnapshot(config: AiConfig) {
  return {
    profileId: "",
    providerType: config.providerType,
    providerLabel: config.providerLabel,
    baseUrl: config.baseUrl,
    model: config.model,
    configFingerprint: buildProviderConfigFingerprint(config),
  };
}

function buildProviderSnapshotFromProfile(profile: AiProviderProfile) {
  return {
    profileId: profile.id,
    providerType: profile.providerType,
    providerLabel: profile.providerLabel,
    baseUrl: profile.baseUrl,
    model: profile.model,
    configFingerprint: buildProviderConfigFingerprint(profile),
  };
}

function buildProviderConfigFingerprint(config: AiConfig) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        providerType: config.providerType,
        baseUrl: buildNormalizedBaseUrl(config.baseUrl),
        model: config.model.trim(),
        apiKey: config.apiKey.trim(),
        anthropicVersion: config.anthropicVersion.trim(),
        extraHeadersJson: config.extraHeadersJson.trim(),
      })
    )
    .digest("hex");
}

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
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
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

function assertSafeAiBaseUrl(baseUrl: string) {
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

function normalizeConversation(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>
) {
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

function buildProviderRequest(
  config: AiConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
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
    case "openai-responses": {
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
    }
    case "openai-chat-completions":
    case "openai-compatible-chat":
    case "ollama-openai-chat": {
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
    }
    case "openai-completions": {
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
    }
    case "anthropic-messages": {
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
    }
    case "ollama-chat": {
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
  }

  return { url, headers, body };
}

function parseExtraHeaders(raw: string) {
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

function extractProviderText(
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

function extractProviderStreamDelta(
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

async function readTextStream(
  stream: ReadableStream<Uint8Array>,
  onChunk: (chunk: string) => Promise<void> | void
) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      await onChunk(decoder.decode(value, { stream: true }));
    }
    const tail = decoder.decode();
    if (tail) await onChunk(tail);
  } finally {
    reader.releaseLock();
  }
}

async function consumeSseEvent(
  rawEvent: string,
  providerType: AiConfig["providerType"],
  onDelta: (delta: string) => Promise<void> | void
) {
  const trimmed = rawEvent.trim();
  if (!trimmed) return;

  const dataLines = trimmed
    .split(/\r?\n/)
    .filter(line => line.startsWith("data:"))
    .map(line => line.slice(5).trim());

  for (const data of dataLines) {
    if (!data || data === "[DONE]") continue;
    try {
      const payload = JSON.parse(data);
      const delta = extractProviderStreamDelta(providerType, payload);
      if (delta) {
        await onDelta(delta);
      }
    } catch {
      // ignore malformed event blocks
    }
  }
}

async function consumeSseStream(
  stream: ReadableStream<Uint8Array>,
  providerType: AiConfig["providerType"],
  onDelta: (delta: string) => Promise<void> | void
) {
  let buffer = "";

  await readTextStream(stream, async chunk => {
    buffer += chunk;
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? "";

    for (const rawEvent of events) {
      await consumeSseEvent(rawEvent, providerType, onDelta);
    }
  });

  if (buffer.trim()) {
    await consumeSseEvent(buffer, providerType, onDelta);
  }
}

async function consumeJsonLine(
  line: string,
  providerType: AiConfig["providerType"],
  onDelta: (delta: string) => Promise<void> | void
) {
  const trimmed = line.trim();
  if (!trimmed) return;

  try {
    const payload = JSON.parse(trimmed);
    const delta = extractProviderStreamDelta(providerType, payload);
    if (delta) {
      await onDelta(delta);
    }
  } catch {
    // ignore malformed json lines
  }
}

async function consumeJsonLineStream(
  stream: ReadableStream<Uint8Array>,
  providerType: AiConfig["providerType"],
  onDelta: (delta: string) => Promise<void> | void
) {
  let buffer = "";

  await readTextStream(stream, async chunk => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      await consumeJsonLine(line, providerType, onDelta);
    }
  });

  if (buffer.trim()) {
    await consumeJsonLine(buffer, providerType, onDelta);
  }
}

async function streamChatCompletion(
  config: AiConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  onDelta: (delta: string) => Promise<void> | void
) {
  const { url, headers, body } = buildProviderRequest(config, messages, {
    stream: true,
  });

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(
      `AI 流式请求失败 (${response.status} ${response.statusText}): ${trimStoredText(errorText, 1000)}`
    );
  }

  if (!response.body) {
    throw new Error("流式响应不可用");
  }

  switch (config.providerType) {
    case "ollama-chat":
      await consumeJsonLineStream(response.body, config.providerType, onDelta);
      return;
    default:
      await consumeSseStream(response.body, config.providerType, onDelta);
  }
}

function ensureAiConfigUsable(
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

function compareIsoDescending(
  left: string | null | undefined,
  right: string | null | undefined
) {
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return right.localeCompare(left);
}

function maxIso(value: string | null, candidate: string | null | undefined) {
  if (!candidate) return value;
  if (!value) return candidate;
  return compareIsoDescending(candidate, value) < 0 ? candidate : value;
}

function providerSnapshotMatchesConfig(
  provider:
    | Pick<
        AiRunRecord["provider"],
        | "profileId"
        | "providerType"
        | "baseUrl"
        | "model"
        | "configFingerprint"
      >
    | null
    | undefined,
  config: AiConfig
) {
  if (!provider) return false;
  if (!provider.configFingerprint) {
    return false;
  }
  return provider.configFingerprint === buildProviderConfigFingerprint(config);
}

function providerSnapshotMatchesProfile(
  provider: Pick<AiRunRecord["provider"], "profileId" | "configFingerprint">,
  profile: AiProviderProfile
) {
  if (provider.profileId) {
    return provider.profileId === profile.id;
  }

  return provider.configFingerprint === buildProviderConfigFingerprint(profile);
}

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function normalizeDate(value: string, fallback = getTodayDateString()) {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toISOString().slice(0, 10);
}

function normalizeTime(
  value: string,
  withSeconds = false,
  fallback = withSeconds ? "09:00:00" : "23:00"
) {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return fallback;

  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  const second = Math.min(59, Math.max(0, Number(match[3] ?? "0")));

  if (withSeconds) {
    return `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
  }
  return `${pad2(hour)}:${pad2(minute)}`;
}

function normalizeScheduleCategory(value: string) {
  const trimmed = value.trim().toLowerCase();
  return SCHEDULE_CATEGORIES.has(trimmed) ? trimmed : "other";
}

function normalizePomodoroCategory(value: string) {
  const trimmed = value.trim().toLowerCase();
  return POMODORO_CATEGORIES.has(trimmed) ? trimmed : "other";
}

function normalizeProblemStatus(value: string) {
  const trimmed = value.trim().toUpperCase();
  return PROBLEM_STATUSES.has(trimmed) ? trimmed : "AC";
}

function normalizeOperation(operation: AiDraftOperation): AiDraftOperation {
  switch (operation.kind) {
    case "addContest": {
      const ratingBefore = Math.max(
        0,
        Math.round(operation.data.ratingBefore ?? 0)
      );
      const ratingAfter = Math.max(
        0,
        Math.round(operation.data.ratingAfter ?? 0)
      );
      return {
        kind: operation.kind,
        data: {
          date: normalizeDate(operation.data.date),
          platform: sanitizeString(
            operation.data.platform,
            "other"
          ).toLowerCase(),
          type: sanitizeString(operation.data.type, "General"),
          solved: Math.max(0, Math.round(operation.data.solved ?? 0)),
          ratingBefore,
          ratingAfter,
          ratingChange: ratingAfter - ratingBefore,
          notes: trimStoredText(operation.data.notes, 2000) ?? undefined,
        },
      };
    }
    case "addProblem":
      return {
        kind: operation.kind,
        data: {
          date: normalizeDate(operation.data.date),
          title: sanitizeString(operation.data.title, "Untitled problem"),
          link: trimStoredText(operation.data.link, 2000) ?? undefined,
          difficulty: Math.max(
            0,
            Math.round(operation.data.difficulty ?? 1200)
          ),
          tags: operation.data.tags
            .map(tag => sanitizeString(tag))
            .filter(Boolean)
            .slice(0, 12),
          status: normalizeProblemStatus(operation.data.status),
          notes: trimStoredText(operation.data.notes, 2000) ?? undefined,
        },
      };
    case "addPomodoroSession":
      return {
        kind: operation.kind,
        data: {
          date: normalizeDate(operation.data.date),
          startTime: normalizeTime(operation.data.startTime, true),
          duration: Math.max(
            1,
            Math.min(480, Math.round(operation.data.duration))
          ),
          category: normalizePomodoroCategory(operation.data.category),
          taskNote: trimStoredText(operation.data.taskNote, 512) ?? undefined,
          completed: operation.data.completed ?? true,
        },
      };
    case "addSleepRecord":
      return {
        kind: operation.kind,
        data: {
          date: normalizeDate(operation.data.date),
          bedTime: normalizeTime(operation.data.bedTime, false, "23:00"),
          wakeTime: normalizeTime(operation.data.wakeTime, false, "07:00"),
          napMinutes: Math.max(
            0,
            Math.min(600, Math.round(operation.data.napMinutes ?? 0))
          ),
          quality: Math.max(
            1,
            Math.min(5, Math.round(operation.data.quality ?? 3))
          ),
        },
      };
    case "addCustomRecord":
      return {
        kind: operation.kind,
        data: {
          date: normalizeDate(operation.data.date),
          recordType: sanitizeString(
            operation.data.recordType,
            "note"
          ).toLowerCase(),
          title: sanitizeString(operation.data.title, "AI imported note"),
          value:
            operation.data.value == null || Number.isNaN(operation.data.value)
              ? null
              : operation.data.value,
          unit: trimStoredText(operation.data.unit, 32) ?? undefined,
          tags: operation.data.tags
            .map(tag => sanitizeString(tag))
            .filter(Boolean)
            .slice(0, 12),
          notes: trimStoredText(operation.data.notes, 2000) ?? undefined,
        },
      };
    case "addScheduleBlock": {
      const category = normalizeScheduleCategory(operation.data.category);
      const startHour = Math.max(
        0,
        Math.min(23, Math.round(operation.data.startHour))
      );
      const startMinute = Math.max(
        0,
        Math.min(59, Math.round(operation.data.startMinute))
      );
      let endHour = Math.max(
        0,
        Math.min(23, Math.round(operation.data.endHour))
      );
      let endMinute = Math.max(
        0,
        Math.min(59, Math.round(operation.data.endMinute))
      );
      const startTotal = startHour * 60 + startMinute;
      let endTotal = endHour * 60 + endMinute;
      if (endTotal <= startTotal) {
        endTotal = Math.min(23 * 60 + 59, startTotal + 60);
        endHour = Math.floor(endTotal / 60);
        endMinute = endTotal % 60;
      }

      return {
        kind: operation.kind,
        data: {
          title: sanitizeString(operation.data.title, "AI planned block"),
          category,
          dayOfWeek: Math.max(
            0,
            Math.min(6, Math.round(operation.data.dayOfWeek))
          ),
          startHour,
          startMinute,
          endHour,
          endMinute,
          color:
            operation.data.color?.trim() || SCHEDULE_CATEGORY_COLORS[category],
        },
      };
    }
    case "setDailyGoal":
      return {
        kind: operation.kind,
        data: {
          date: normalizeDate(operation.data.date),
          targetProblems: Math.max(
            0,
            Math.min(100, Math.round(operation.data.targetProblems))
          ),
        },
      };
  }
}

function describeOperation(operation: AiDraftOperation) {
  switch (operation.kind) {
    case "addContest":
      return `比赛 · ${operation.data.platform} ${operation.data.type}`;
    case "addProblem":
      return `刷题 · ${operation.data.title}`;
    case "addPomodoroSession":
      return `番茄钟 · ${operation.data.duration} 分钟`;
    case "addSleepRecord":
      return `睡眠 · ${operation.data.date}`;
    case "addCustomRecord":
      return `自定义 · ${operation.data.title}`;
    case "addScheduleBlock":
      return `日程 · ${operation.data.title}`;
    case "setDailyGoal":
      return `目标 · ${operation.data.date} ${operation.data.targetProblems} 题`;
  }
}

function sortByDateDesc<T extends { date: string }>(rows: T[]) {
  return [...rows].sort((a, b) => b.date.localeCompare(a.date));
}

function sortByTimeDesc<T extends { createdAt?: Date | string | null }>(
  rows: T[]
) {
  return [...rows].sort((a, b) => {
    const left = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const right = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return right - left;
  });
}

function sleepHours(record: {
  bedTime: string;
  wakeTime: string;
  napMinutes?: number | null;
}) {
  const [bedHour, bedMinute] = record.bedTime.split(":").map(Number);
  const [wakeHour, wakeMinute] = record.wakeTime.split(":").map(Number);
  let hours = wakeHour - bedHour + (wakeMinute - bedMinute) / 60;
  if (hours < 0) hours += 24;
  return Math.round((hours + (record.napMinutes ?? 0) / 60) * 10) / 10;
}

function startOfWindow(period: "week" | "month") {
  const now = new Date();
  if (period === "week") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  const start = new Date(now);
  start.setDate(now.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  return start;
}

function inDateWindow(dateKey: string, start: Date) {
  const parsed = new Date(dateKey);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() >= start.getTime();
}

function chunkText(value: string, maxChars = 12000) {
  return value.length <= maxChars ? value : `${value.slice(0, maxChars - 1)}…`;
}

function formatIsoDate(value?: Date | string | null) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function parseAiMemoryCardsFromAssets(raw: string | null) {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as { memoryCards?: unknown };
    return aiMemoryCardsSchema.parse(parsed.memoryCards ?? []);
  } catch {
    return [];
  }
}

function parseAiAssistantAssetsObject(raw: string | null) {
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function summarizeAiMemoryText(value: string | null | undefined, max = 180) {
  const normalized = (value ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length > max
    ? `${normalized.slice(0, max - 3)}...`
    : normalized;
}

function normalizeAiMemoryTag(value: string) {
  return value.trim().toLowerCase();
}

function buildRunMemoryTags(
  run: Pick<AiRunRecord, "feature" | "inputText" | "artifacts">,
  extraTags: string[] = []
) {
  const featureTags = (() => {
    switch (run.feature) {
      case "review":
        return ["ai", "review", "insight"];
      case "planning":
        return ["ai", "plan"];
      case "memory-query":
        return ["ai", "memory"];
      case "alerts":
        return ["ai", "alert"];
      case "workflow":
        return ["ai", "workflow"];
      case "file-analysis":
      case "file-query":
      case "file-record-preview":
      case "file-workflow":
        return ["ai", "file"];
      case "inbox-preview":
        return ["ai", "draft"];
      case "config-test":
      default:
        return ["ai"];
    }
  })();

  return Array.from(
    new Set(
      [...featureTags, ...buildRunRecordTags(run), ...extraTags]
        .map(tag => normalizeAiMemoryTag(tag))
        .filter(Boolean)
    )
  ).slice(0, 12);
}

function buildRunMemorySummary(
  run: Pick<AiRunRecord, "summary" | "responseText" | "feature" | "inputText">
) {
  return (
    summarizeAiMemoryText(run.summary, 180) ||
    summarizeAiMemoryText(run.responseText, 180) ||
    buildRunRecordTitle(run)
  );
}

function buildRunMemoryContent(run: AiRunRecord) {
  return (
    trimStoredText(buildRunRecordNotes(run), 4000) ??
    trimStoredText(run.responseText, 4000) ??
    trimStoredText(run.summary, 4000) ??
    ""
  );
}

function isSameAiMemorySource(left: AiMemoryCard, right: AiMemoryCard) {
  if (left.id === right.id) return true;
  if (
    left.sourceRunId &&
    right.sourceRunId &&
    left.sourceRunId === right.sourceRunId
  ) {
    return true;
  }
  if (
    left.sourceRecordId != null &&
    right.sourceRecordId != null &&
    left.sourceRecordId === right.sourceRecordId
  ) {
    return true;
  }
  return false;
}

function upsertStoredAiMemoryCard(
  cards: AiMemoryCard[],
  nextCard: AiMemoryCard
) {
  const existing = cards.find(card => isSameAiMemorySource(card, nextCard));
  const mergedCard = aiMemoryCardSchema.parse(
    existing
      ? {
          ...existing,
          title: nextCard.title,
          summary: nextCard.summary,
          content: nextCard.content,
          tags: Array.from(new Set([...existing.tags, ...nextCard.tags])).slice(
            0,
            12
          ),
          sourceFeature: nextCard.sourceFeature,
          sourceRunId: nextCard.sourceRunId,
          sourceRecordId: nextCard.sourceRecordId,
          updatedAt: nextCard.updatedAt,
        }
      : nextCard
  );

  return aiMemoryCardsSchema.parse(
    [
      mergedCard,
      ...cards.filter(card => !isSameAiMemorySource(card, nextCard)),
    ].slice(0, 48)
  );
}

function buildCustomRecordTemplateStats(
  customRecords: Awaited<ReturnType<typeof db.getCustomRecords>>,
  windows: { weekStart: Date; monthStart: Date }
) {
  const templateCounts = new Map<
    string,
    {
      templateId: string;
      templateName: string;
      count: number;
      weeklyCount: number;
      monthlyCount: number;
      latestDate: string;
    }
  >();
  let structuredRecords = 0;
  let weeklyStructuredRecords = 0;
  let monthlyStructuredRecords = 0;

  for (const record of customRecords) {
    const parsed = parseStructuredCustomRecordNotes(record.notes);
    if (!parsed.meta) continue;

    structuredRecords += 1;
    if (inDateWindow(record.date, windows.weekStart)) {
      weeklyStructuredRecords += 1;
    }
    if (inDateWindow(record.date, windows.monthStart)) {
      monthlyStructuredRecords += 1;
    }

    const current = templateCounts.get(parsed.meta.templateId) ?? {
      templateId: parsed.meta.templateId,
      templateName: parsed.meta.templateName,
      count: 0,
      weeklyCount: 0,
      monthlyCount: 0,
      latestDate: record.date,
    };

    current.count += 1;
    current.latestDate =
      record.date.localeCompare(current.latestDate) > 0
        ? record.date
        : current.latestDate;
    if (inDateWindow(record.date, windows.weekStart)) {
      current.weeklyCount += 1;
    }
    if (inDateWindow(record.date, windows.monthStart)) {
      current.monthlyCount += 1;
    }
    templateCounts.set(parsed.meta.templateId, current);
  }

  return {
    structuredRecords,
    freeformRecords: Math.max(customRecords.length - structuredRecords, 0),
    weeklyStructuredRecords,
    monthlyStructuredRecords,
    topTemplates: Array.from(templateCounts.values())
      .sort(
        (left, right) =>
          right.count - left.count ||
          right.latestDate.localeCompare(left.latestDate) ||
          left.templateName.localeCompare(right.templateName)
      )
      .slice(0, 8),
  };
}

async function buildUserDataContext(userId: number) {
  const [
    contests,
    problems,
    pomodoros,
    sleepRecords,
    customRecords,
    scheduleBlocks,
    dailyGoals,
    files,
    aiAssets,
  ] = await Promise.all([
    db.getContests(userId),
    db.getProblems(userId),
    db.getPomodoroSessions(userId),
    db.getSleepRecords(userId),
    db.getCustomRecords(userId),
    db.getScheduleBlocks(userId),
    db.getDailyGoals(userId),
    db.getUserFiles(userId),
    db.getUserSetting(userId, AI_ASSISTANT_ASSETS_KEY),
  ]);

  const weekStart = startOfWindow("week");
  const monthStart = startOfWindow("month");
  const completedPomodoros = pomodoros.filter(item => item.completed);
  const weeklySleep = sleepRecords.filter(item =>
    inDateWindow(item.date, weekStart)
  );
  const monthlySleep = sleepRecords.filter(item =>
    inDateWindow(item.date, monthStart)
  );
  const memoryCards = parseAiMemoryCardsFromAssets(aiAssets);
  const activeMemoryCards = [...memoryCards]
    .filter(item => !item.archived)
    .sort(
      (left, right) =>
        Number(right.pinned) - Number(left.pinned) ||
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
    );
  const customRecordTemplateStats = buildCustomRecordTemplateStats(
    customRecords,
    {
      weekStart,
      monthStart,
    }
  );

  return {
    today: getTodayDateString(),
    counts: {
      contests: contests.length,
      problems: problems.length,
      pomodoros: pomodoros.length,
      sleepRecords: sleepRecords.length,
      customRecords: customRecords.length,
      scheduleBlocks: scheduleBlocks.length,
      dailyGoals: dailyGoals.length,
      files: files.length,
      memoryCards: memoryCards.length,
    },
    customRecordTemplateStats,
    weeklyStats: {
      contests: contests.filter(item => inDateWindow(item.date, weekStart))
        .length,
      problems: problems.filter(item => inDateWindow(item.date, weekStart))
        .length,
      pomodoros: completedPomodoros.filter(item =>
        inDateWindow(item.date, weekStart)
      ).length,
      sleepAvgHours:
        weeklySleep.length === 0
          ? 0
          : weeklySleep.reduce((sum, item) => sum + sleepHours(item), 0) /
            weeklySleep.length,
      customRecords: customRecords.filter(item =>
        inDateWindow(item.date, weekStart)
      ).length,
      structuredCustomRecords:
        customRecordTemplateStats.weeklyStructuredRecords,
    },
    monthlyStats: {
      contests: contests.filter(item => inDateWindow(item.date, monthStart))
        .length,
      problems: problems.filter(item => inDateWindow(item.date, monthStart))
        .length,
      pomodoros: completedPomodoros.filter(item =>
        inDateWindow(item.date, monthStart)
      ).length,
      sleepAvgHours:
        monthlySleep.length === 0
          ? 0
          : monthlySleep.reduce((sum, item) => sum + sleepHours(item), 0) /
            monthlySleep.length,
      customRecords: customRecords.filter(item =>
        inDateWindow(item.date, monthStart)
      ).length,
      structuredCustomRecords:
        customRecordTemplateStats.monthlyStructuredRecords,
      memoryCards: activeMemoryCards.length,
    },
    recent: {
      contests: sortByDateDesc(contests)
        .slice(0, 8)
        .map(item => ({
          date: item.date,
          platform: item.platform,
          type: item.type,
          solved: item.solved,
          ratingAfter: item.ratingAfter,
          ratingChange: item.ratingChange,
        })),
      problems: sortByDateDesc(problems)
        .slice(0, 15)
        .map(item => ({
          date: item.date,
          title: item.title,
          difficulty: item.difficulty,
          status: item.status,
          tags: (() => {
            try {
              const parsed = JSON.parse(item.tags ?? "[]");
              return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
            } catch {
              return [];
            }
          })(),
        })),
      pomodoros: sortByDateDesc(completedPomodoros)
        .slice(0, 15)
        .map(item => ({
          date: item.date,
          duration: item.duration,
          category: item.category,
          taskNote: item.taskNote ?? "",
        })),
      sleep: sortByDateDesc(sleepRecords)
        .slice(0, 12)
        .map(item => ({
          date: item.date,
          bedTime: item.bedTime,
          wakeTime: item.wakeTime,
          napMinutes: item.napMinutes,
          quality: item.quality,
          hours: sleepHours(item),
        })),
      customRecords: sortByDateDesc(customRecords)
        .slice(0, 18)
        .map(item => {
          const parsedNotes = parseStructuredCustomRecordNotes(item.notes);
          return {
            date: item.date,
            recordType: item.recordType,
            title: item.title,
            value: item.value,
            unit: item.unit,
            notes: trimStoredText(parsedNotes.plainNotes, 200) ?? "",
            templateId: parsedNotes.meta?.templateId ?? null,
            templateName: parsedNotes.meta?.templateName ?? null,
            structuredFields: parsedNotes.meta
              ? summarizeStructuredCustomRecordFields(
                  parsedNotes.meta.fieldValues
                )
              : [],
          };
        }),
      scheduleBlocks: [...scheduleBlocks]
        .sort(
          (a, b) =>
            a.dayOfWeek - b.dayOfWeek ||
            a.startHour - b.startHour ||
            a.startMinute - b.startMinute
        )
        .slice(0, 20)
        .map(item => ({
          dayOfWeek: item.dayOfWeek,
          title: item.title,
          category: item.category,
          start: `${pad2(item.startHour)}:${pad2(item.startMinute)}`,
          end: `${pad2(item.endHour)}:${pad2(item.endMinute)}`,
        })),
      dailyGoals: sortByDateDesc(dailyGoals)
        .slice(0, 10)
        .map(item => ({
          date: item.date,
          targetProblems: item.targetProblems,
          completedProblems: item.completedProblems,
        })),
      files: sortByTimeDesc(files)
        .slice(0, 12)
        .map(item => ({
          id: item.id,
          filename: item.filename,
          mimeType: item.mimeType,
          size: item.size,
          category: item.category,
          createdAt: formatIsoDate(item.createdAt),
        })),
      memoryCards: activeMemoryCards.slice(0, 12).map(item => ({
        title: item.title,
        summary: item.summary,
        tags: item.tags,
        sourceFeature: item.sourceFeature,
        pinned: item.pinned,
        updatedAt: formatIsoDate(item.updatedAt),
      })),
    },
  };
}

function buildDataContextText(data: unknown) {
  return chunkText(JSON.stringify(data, null, 2), 16000);
}

async function createCompletedRun(
  userId: number,
  feature: AiRunFeature,
  inputText: string,
  summary: string,
  responseText: string,
  provider: ReturnType<typeof buildProviderSnapshot>,
  warnings: string[] = [],
  followUpQuestions: string[] = [],
  artifacts: AiRunArtifact[] = []
) {
  const now = new Date().toISOString();
  const run = aiRunRecordSchema.parse({
    id: randomUUID(),
    feature,
    status: "completed",
    createdAt: now,
    updatedAt: now,
    confirmedAt: null,
    undoneAt: null,
    inputText,
    summary: trimStoredText(summary, 4000) ?? "",
    warnings,
    followUpQuestions,
    artifacts,
    operations: [],
    appliedOperations: [],
    responseText: trimStoredText(responseText, 4000),
    error: null,
    provider,
  });
  await appendAiRun(userId, run);
  return run;
}

function buildInboxPrompt(inputText: string, config: AiConfig) {
  const extraPrompt = config.systemPrompt.trim();

  return [
    "你是 YurriTime 的结构化记录助手。",
    "你的任务是把用户的自然语言更新，转换成可执行的 JSON 草稿。",
    "你只能返回 JSON，不要返回 Markdown，不要写解释。",
    "顶层格式必须是：",
    '{"summary":"简短总结","warnings":[],"followUpQuestions":[],"operations":[...]}',
    "支持的操作 kind：addContest, addProblem, addPomodoroSession, addSleepRecord, addCustomRecord, addScheduleBlock, setDailyGoal。",
    `今天日期是 ${getTodayDateString()}。`,
    "规则：",
    "- 日期统一输出 YYYY-MM-DD。",
    "- 睡眠时间输出 HH:mm。",
    "- 番茄钟开始时间输出 HH:mm:ss。",
    "- schedule 的 dayOfWeek 使用 0=周日 到 6=周六。",
    "- 如果信息不足，不要强行生成复杂模块；优先退化为 addCustomRecord。",
    "- 不要生成 update 或 delete 操作。",
    "- summary 用中文，简洁说明你提取了什么。",
    extraPrompt ? `额外系统要求：${extraPrompt}` : "",
    `用户原文：${inputText}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildReviewPrompt(
  period: "week" | "month",
  focus: string,
  dataContextText: string,
  config: AiConfig
) {
  const periodLabel = period === "week" ? "最近一周" : "最近一个月";
  return [
    "你是 YurriTime 的 AI Review Agent。",
    `请基于用户的结构化数据，生成 ${periodLabel} 的中文复盘。`,
    "要求：",
    "- 只依据给定数据，不要编造不存在的事实。",
    "- 输出要具体，不要空泛鼓励。",
    "- 结构包含：总体判断、做得好的地方、风险/波动、下一步建议。",
    "- 如果用户特别关注某个方向，要优先展开。",
    focus ? `用户关注点：${focus}` : "",
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "下面是用户数据上下文（JSON）：",
    dataContextText,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildPlanningPrompt(
  horizon: "day" | "week",
  goal: string,
  dataContextText: string,
  config: AiConfig
) {
  const horizonLabel = horizon === "day" ? "明天/下一天" : "下一周";
  return [
    "你是 YurriTime 的 AI Planning Agent。",
    `请根据用户目标和历史情况，为 ${horizonLabel} 生成可执行计划，并输出 JSON 草稿。`,
    "你只能返回 JSON，不要返回 Markdown。",
    '顶层格式必须是：{"summary":"","warnings":[],"followUpQuestions":[],"operations":[...]}',
    "支持的操作 kind：addScheduleBlock, setDailyGoal, addCustomRecord, addPomodoroSession, addSleepRecord, addProblem, addContest。",
    "优先生成 addScheduleBlock 和 setDailyGoal；只有当确实合理时才生成其他类型。",
    "规则：",
    "- 不要生成 update 或 delete。",
    "- schedule 时间块要现实，避免结束早于开始。",
    "- summary 用中文，说明你怎么安排。",
    `用户目标/请求：${goal}`,
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "下面是用户数据上下文（JSON）：",
    dataContextText,
  ].join("\n");
}

function buildMemoryPrompt(
  question: string,
  dataContextText: string,
  config: AiConfig
) {
  return [
    "你是 YurriTime 的个人数据问答助手。",
    "请只基于给定的用户数据回答问题。",
    "如果上下文里包含 memoryCards，它们代表用户主动沉淀的长期记忆，应优先作为高价值线索参考。",
    "回答要求：",
    "- 中文回答",
    "- 先给结论，再给依据",
    "- 如果数据不足，要明确说数据不足",
    `用户问题：${question}`,
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "下面是用户数据上下文（JSON）：",
    dataContextText,
  ].join("\n");
}

function buildAlertsPrompt(dataContextText: string, config: AiConfig) {
  return [
    "你是 YurriTime 的 AI Alert Agent。",
    "请基于用户数据，输出当前最值得提醒的 3-5 个点。",
    "要求：",
    "- 中文",
    "- 必须基于数据，不要编造",
    "- 每条提醒包含：现象、为什么值得关注、建议动作",
    "- 如果没有明显风险，也可以输出稳态提醒和可强化的好习惯",
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "下面是用户数据上下文（JSON）：",
    dataContextText,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildFileAnalysisPrompt(
  fileName: string,
  mimeType: string,
  prompt: string,
  fileText: string,
  config: AiConfig
) {
  return [
    "你是 YurriTime 的文件理解助手。",
    "请基于给定文件内容，生成中文总结，并在最后给出可执行建议。",
    "如果内容适合转换成结构化记录，请指出可能的记录方向，但不要虚构没有的字段。",
    `文件名：${fileName}`,
    `MIME：${mimeType}`,
    prompt ? `用户追加问题：${prompt}` : "",
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "文件文本如下：",
    chunkText(fileText, 12000),
  ]
    .filter(Boolean)
    .join("\n");
}

function buildFileRecordPreviewPrompt(
  fileName: string,
  mimeType: string,
  prompt: string,
  fileText: string,
  config: AiConfig
) {
  return [
    "你是 YurriTime 的文件转记录助手。",
    "请基于给定文件内容，输出可执行的 JSON 草稿。",
    "你只能返回 JSON，不要返回 Markdown，不要写解释。",
    "顶层格式必须是：",
    '{"summary":"简短总结","warnings":[],"followUpQuestions":[],"operations":[...]}',
    "支持的操作 kind：addContest, addProblem, addPomodoroSession, addSleepRecord, addCustomRecord, addScheduleBlock, setDailyGoal。",
    `今天日期是 ${getTodayDateString()}。`,
    "规则：",
    "- 只抽取文件中能明确支持的记录，不要猜不存在的字段。",
    "- 如果信息不足，不要强行映射复杂模块；优先退化为 addCustomRecord。",
    "- 不要生成 update 或 delete 操作。",
    "- summary 用中文，简洁说明你从文件里提取了什么。",
    `文件名：${fileName}`,
    `MIME：${mimeType}`,
    prompt ? `用户提取要求：${prompt}` : "",
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "文件文本如下：",
    chunkText(fileText, 12000),
  ]
    .filter(Boolean)
    .join("\n");
}

function buildFileQuestionPrompt(
  fileName: string,
  mimeType: string,
  question: string,
  fileText: string,
  config: AiConfig
) {
  return [
    "你是 YurriTime 的文件问答助手。",
    "请只基于给定文件内容回答问题，不要编造文件里没有的信息。",
    "回答要求：",
    "- 中文回答",
    "- 先给结论，再给依据",
    "- 如果文件内容不足以回答，要明确说信息不足",
    `文件名：${fileName}`,
    `MIME：${mimeType}`,
    `用户问题：${question}`,
    config.systemPrompt.trim()
      ? `额外系统要求：${config.systemPrompt.trim()}`
      : "",
    "文件文本如下：",
    chunkText(fileText, 12000),
  ]
    .filter(Boolean)
    .join("\n");
}

function buildWorkflowReviewPrompt(
  period: "week" | "month",
  objective: string,
  dataContextText: string
) {
  const periodLabel = period === "week" ? "最近一周" : "最近一个月";
  return [
    "请先阅读下面的用户数据，并为后续计划生成一段简明中文复盘。",
    `目标是支持 ${periodLabel} -> 未来计划 的工作流。`,
    `用户目标：${objective}`,
    "只输出一段简短中文复盘，不要输出 JSON。",
    "数据上下文：",
    dataContextText,
  ].join("\n");
}

function buildWorkflowPlanningPrompt(
  horizon: "day" | "week",
  objective: string,
  reviewSummary: string,
  dataContextText: string
) {
  const horizonLabel = horizon === "day" ? "下一天" : "下一周";
  return [
    "你是 YurriTime 的多步工作流规划助手。",
    `请结合已有复盘，为 ${horizonLabel} 生成 JSON 草稿。`,
    "你只能返回 JSON，不要返回 Markdown。",
    '顶层格式必须是：{"summary":"","warnings":[],"followUpQuestions":[],"operations":[...]}',
    "优先使用 addScheduleBlock 和 setDailyGoal；必要时可以生成 addCustomRecord 或 addPomodoroSession。",
    `用户目标：${objective}`,
    `上一步复盘摘要：${reviewSummary}`,
    "用户数据上下文：",
    dataContextText,
  ].join("\n");
}

function isTextLikeFile(file: { filename: string; mimeType: string | null }) {
  const mimeType = file.mimeType ?? "";
  if (
    mimeType.startsWith("text/") ||
    [
      "application/json",
      "application/xml",
      "application/javascript",
      "application/x-javascript",
      "text/csv",
      "application/csv",
      "text/markdown",
    ].includes(mimeType)
  ) {
    return true;
  }

  const ext = path.extname(file.filename).toLowerCase();
  return [
    ".txt",
    ".md",
    ".json",
    ".csv",
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".html",
  ].includes(ext);
}

function isPdfFile(file: { filename: string; mimeType: string | null }) {
  return (
    (file.mimeType ?? "").toLowerCase() === "application/pdf" ||
    path.extname(file.filename).toLowerCase() === ".pdf"
  );
}

function isImageFile(file: { filename: string; mimeType: string | null }) {
  return (file.mimeType ?? "").toLowerCase().startsWith("image/");
}

async function extractPdfText(absPath: string, fileSize: number) {
  if (fileSize > 8 * 1024 * 1024) {
    throw new Error("当前仅支持 8MB 以内的 PDF 文本提取");
  }

  const parser = new PDFParse({ data: fs.readFileSync(absPath) });
  try {
    const result = await parser.getText();
    const text = result.text?.trim() ?? "";
    if (!text) {
      throw new Error("PDF 中未提取到文本内容");
    }
    return text;
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function extractImageText(absPath: string, fileSize: number) {
  if (fileSize > 8 * 1024 * 1024) {
    throw new Error("当前仅支持 8MB 以内的图片 OCR");
  }

  const worker = await createWorker("eng+chi_sim");
  try {
    const result = await worker.recognize(absPath);
    const text = result.data.text?.trim() ?? "";
    if (!text) {
      throw new Error("OCR 未识别到可用文本");
    }
    return text;
  } finally {
    await worker.terminate();
  }
}

async function readLocalTextFile(file: {
  fileKey: string;
  filename: string;
  mimeType: string | null;
  size: number;
}) {
  if (getUploadsPublicRoot().driver !== "local") {
    throw new Error("文件智能当前仅支持本地存储驱动");
  }

  const absPath = getLocalUploadAbsolutePath(file.fileKey);
  if (!fs.existsSync(absPath)) {
    throw new Error("附件文件不存在");
  }

  if (isTextLikeFile(file)) {
    if (file.size > 256 * 1024) {
      throw new Error("当前仅支持 256KB 以内的文本类附件分析");
    }
    return fs.readFileSync(absPath, "utf-8");
  }

  if (isPdfFile(file)) {
    return extractPdfText(absPath, file.size);
  }

  if (isImageFile(file)) {
    return extractImageText(absPath, file.size);
  }

  throw new Error("当前仅支持文本、PDF、图片 OCR 三类附件分析");
}

function extractJsonPayload(text: string) {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("模型没有返回内容");
  }

  const fencedMatch =
    trimmed.match(/```json\s*([\s\S]*?)```/i) ??
    trimmed.match(/```\s*([\s\S]*?)```/);
  const candidate = fencedMatch?.[1]?.trim() || trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("模型返回中未找到合法 JSON");
  }

  return candidate.slice(firstBrace, lastBrace + 1);
}

async function callChatCompletion(
  config: AiConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>
) {
  const { url, headers, body } = buildProviderRequest(config, messages, {
    stream: false,
  });

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(
      `AI 请求失败 (${response.status} ${response.statusText}): ${trimStoredText(errorText, 1000)}`
    );
  }

  const payload = await response.json();
  return extractProviderText(config.providerType, payload);
}

type ResolvedAiProvider = {
  profile: AiProviderProfile;
  snapshot: ReturnType<typeof buildProviderSnapshotFromProfile>;
};

function getScopedPreferredProfile(
  state: AiConfigProfilesState,
  scope?: AiProviderRouteScope
) {
  if (!scope) return null;
  const preferredProfileId = state.routingPreferences?.[scope] ?? null;
  if (!preferredProfileId) return null;
  return (
    state.profiles.find(profile => profile.id === preferredProfileId) ?? null
  );
}

async function resolveAiProvidersForUser(
  userId: number,
  scope?: AiProviderRouteScope
) {
  const state = await getStoredAiConfigState(userId);
  const activeProfile = getActiveAiProfile(state);
  if (!activeProfile) {
    throw new Error("请先创建并保存至少一个 AI provider 配置");
  }

  const scopedPreferredProfile = getScopedPreferredProfile(state, scope);
  const prioritizedProfiles = [
    scopedPreferredProfile,
    ...listConfiguredAiProfilesInPriorityOrder(state),
  ].filter((profile, index, collection): profile is AiProviderProfile => {
    if (!profile) return false;
    return collection.findIndex(item => item?.id === profile.id) === index;
  });

  return prioritizedProfiles.map(profile => ({
    profile,
    snapshot: buildProviderSnapshotFromProfile(profile),
  }));
}

async function executeWithAiProviderFallback<T>(
  userId: number,
  scope: AiProviderRouteScope | undefined,
  executor: (resolved: ResolvedAiProvider) => Promise<T>
) {
  const providers = await resolveAiProvidersForUser(userId, scope);
  let lastError: unknown = null;

  for (const resolved of providers) {
    try {
      ensureAiConfigUsable(resolved.profile);
      return await executor(resolved);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("没有可用的 AI provider");
}

async function getPrimaryProviderSnapshotForUser(userId: number) {
  try {
    const providers = await resolveAiProvidersForUser(userId);
    return providers[0]?.snapshot ?? buildProviderSnapshot(DEFAULT_AI_CONFIG);
  } catch {
    return buildProviderSnapshot(DEFAULT_AI_CONFIG);
  }
}

async function executeAiChatWithFallback(
  userId: number,
  scope: AiProviderRouteScope,
  buildMessages: (
    profile: AiProviderProfile
  ) => Promise<Array<{ role: "system" | "user" | "assistant"; content: string }>> |
    Array<{ role: "system" | "user" | "assistant"; content: string }>
) {
  return executeWithAiProviderFallback(
    userId,
    scope,
    async ({ profile, snapshot }) => {
      const messages = await buildMessages(profile);
      const responseText = await callChatCompletion(profile, messages);
      return {
        profile,
        provider: snapshot,
        responseText,
      };
    }
  );
}

async function executeAiStreamWithFallback(
  userId: number,
  scope: AiProviderRouteScope,
  buildMessages: (
    profile: AiProviderProfile
  ) => Promise<Array<{ role: "system" | "user" | "assistant"; content: string }>> |
    Array<{ role: "system" | "user" | "assistant"; content: string }>,
  onDelta: (delta: string) => Promise<void> | void
) {
  return executeWithAiProviderFallback(
    userId,
    scope,
    async ({ profile, snapshot }) => {
      const messages = await buildMessages(profile);
      let responseText = "";
      await streamChatCompletion(profile, messages, async delta => {
        responseText += delta;
        await onDelta(delta);
      });
      return {
        profile,
        provider: snapshot,
        responseText,
      };
    }
  );
}

async function getStoredAiConfig(userId: number) {
  const raw = await db.getUserSetting(userId, AI_CONFIG_SETTING_KEY);
  return parseJsonSetting(raw, DEFAULT_AI_CONFIG, aiConfigSchema);
}

async function setStoredAiConfig(userId: number, config: AiConfig) {
  await db.setUserSetting(
    userId,
    AI_CONFIG_SETTING_KEY,
    JSON.stringify(config)
  );
}

function normalizeAiProviderProfile(
  input: AiConfig,
  options?: {
    id?: string;
    createdAt?: string;
    updatedAt?: string;
  }
): AiProviderProfile {
  const now = new Date().toISOString();
  return {
    ...aiConfigSchema.parse(input),
    id: options?.id?.trim() || randomUUID(),
    createdAt: options?.createdAt ?? now,
    updatedAt: options?.updatedAt ?? now,
  };
}

function migrateLegacyAiConfigToState(config: AiConfig): AiConfigProfilesState {
  const shouldCreateDefaultProfile = Boolean(
    config.providerLabel.trim() ||
      config.baseUrl.trim() ||
      config.model.trim() ||
      config.apiKey.trim() ||
      config.enabled
  );

  if (!shouldCreateDefaultProfile) {
    return { ...DEFAULT_AI_CONFIG_STATE };
  }

  const profile = normalizeAiProviderProfile(config, {
    id: "primary",
  });

  return aiConfigProfilesStateSchema.parse({
    version: 2,
    activeProfileId: profile.id,
    fallbackProfileIds: [],
    profiles: [profile],
  });
}

function sanitizeProfilesState(
  state: AiConfigProfilesState
): AiConfigProfilesState {
  const profiles = state.profiles.slice(0, MAX_AI_PROVIDER_PROFILES);
  const profileIds = new Set(profiles.map(profile => profile.id));
  const activeProfileId =
    state.activeProfileId && profileIds.has(state.activeProfileId)
      ? state.activeProfileId
      : profiles[0]?.id ?? null;
  const fallbackProfileIds = state.fallbackProfileIds.filter(
    profileId =>
      profileIds.has(profileId) &&
      profileId !== activeProfileId
  ).slice(0, MAX_AI_FALLBACK_PROFILES);

  return aiConfigProfilesStateSchema.parse({
    version: 2,
    activeProfileId,
    fallbackProfileIds,
    profiles,
  });
}

async function getStoredAiConfigState(userId: number) {
  const raw = await db.getUserSetting(userId, AI_CONFIG_PROFILES_SETTING_KEY);
  if (raw) {
    return sanitizeProfilesState(
      parseJsonSetting(raw, DEFAULT_AI_CONFIG_STATE, aiConfigProfilesStateSchema)
    );
  }

  const legacyConfig = await getStoredAiConfig(userId);
  const migrated = migrateLegacyAiConfigToState(legacyConfig);
  await setStoredAiConfigState(userId, migrated);
  return migrated;
}

async function setStoredAiConfigState(
  userId: number,
  state: AiConfigProfilesState
) {
  const sanitized = sanitizeProfilesState(state);
  await db.setUserSetting(
    userId,
    AI_CONFIG_PROFILES_SETTING_KEY,
    JSON.stringify(sanitized)
  );

  const activeProfile =
    sanitized.profiles.find(profile => profile.id === sanitized.activeProfileId) ??
    null;
  await setStoredAiConfig(userId, activeProfile ?? DEFAULT_AI_CONFIG);
}

function getActiveAiProfile(state: AiConfigProfilesState) {
  if (!state.activeProfileId) return null;
  return state.profiles.find(profile => profile.id === state.activeProfileId) ?? null;
}

function getFallbackAiProfiles(state: AiConfigProfilesState) {
  const lookup = new Map(state.profiles.map(profile => [profile.id, profile]));
  return state.fallbackProfileIds
    .map(profileId => lookup.get(profileId) ?? null)
    .filter((profile): profile is AiProviderProfile => Boolean(profile));
}

function listConfiguredAiProfilesInPriorityOrder(state: AiConfigProfilesState) {
  const activeProfile = getActiveAiProfile(state);
  const fallbackProfiles = getFallbackAiProfiles(state);
  const seen = new Set<string>();
  const ordered = [activeProfile, ...fallbackProfiles]
    .filter((profile): profile is AiProviderProfile => Boolean(profile))
    .filter(profile => {
      if (seen.has(profile.id)) return false;
      seen.add(profile.id);
      return true;
    });

  for (const profile of state.profiles) {
    if (!seen.has(profile.id)) {
      ordered.push(profile);
      seen.add(profile.id);
    }
  }

  return ordered;
}

async function getStoredFileCache(userId: number) {
  const raw = await db.getUserSetting(userId, AI_FILE_CACHE_SETTING_KEY);
  return parseJsonSetting(raw, [] as AiFileCacheEntry[], aiFileCacheSchema);
}

async function setStoredFileCache(userId: number, entries: AiFileCacheEntry[]) {
  const normalized = entries
    .slice()
    .sort((a, b) => String(b.extractedAt).localeCompare(String(a.extractedAt)))
    .slice(0, MAX_STORED_FILE_CACHE_ENTRIES)
    .map(entry =>
      aiFileCacheEntrySchema.parse({
        ...entry,
        extractedText: chunkText(
          entry.extractedText,
          MAX_STORED_FILE_CACHE_TEXT
        ),
      })
    );
  await db.setUserSetting(
    userId,
    AI_FILE_CACHE_SETTING_KEY,
    JSON.stringify(normalized)
  );
}

async function getCachedFileText(
  userId: number,
  file: {
    id: number;
    fileKey: string;
    filename: string;
    mimeType: string | null;
    size: number;
  }
) {
  const entries = await getStoredFileCache(userId);
  const cached = entries.find(
    entry =>
      entry.fileId === file.id &&
      entry.fileKey === file.fileKey &&
      entry.size === file.size &&
      entry.filename === file.filename &&
      entry.mimeType === (file.mimeType ?? null)
  );
  return cached?.extractedText ?? null;
}

async function cacheFileText(
  userId: number,
  file: {
    id: number;
    fileKey: string;
    filename: string;
    mimeType: string | null;
    size: number;
  },
  extractedText: string
) {
  const entries = await getStoredFileCache(userId);
  const nextEntry = aiFileCacheEntrySchema.parse({
    fileId: file.id,
    fileKey: file.fileKey,
    filename: file.filename,
    mimeType: file.mimeType ?? null,
    size: file.size,
    extractedText: chunkText(extractedText.trim(), MAX_STORED_FILE_CACHE_TEXT),
    extractedAt: new Date().toISOString(),
  });
  const nextEntries = [
    nextEntry,
    ...entries.filter(
      entry =>
        !(
          entry.fileId === nextEntry.fileId &&
          entry.fileKey === nextEntry.fileKey &&
          entry.size === nextEntry.size
        )
    ),
  ];
  await setStoredFileCache(userId, nextEntries);
  return nextEntry.extractedText;
}

async function getExtractedFileText(
  userId: number,
  file: {
    id: number;
    fileKey: string;
    filename: string;
    mimeType: string | null;
    size: number;
  }
) {
  const cachedText = await getCachedFileText(userId, file);
  if (cachedText) {
    return cachedText;
  }

  const extractedText = await readLocalTextFile(file);
  return cacheFileText(userId, file, extractedText);
}

async function getStoredAiRuns(userId: number) {
  const raw = await db.getUserSetting(userId, AI_RUN_LOG_SETTING_KEY);
  return parseJsonSetting(raw, [] as AiRunRecord[], aiRunLogSchema);
}

async function setStoredAiRuns(userId: number, runs: AiRunRecord[]) {
  const trimmed = runs.slice(0, MAX_STORED_RUNS).map(run =>
    aiRunRecordSchema.parse({
      ...run,
      summary: run.summary.slice(0, 8000),
      artifacts: run.artifacts.map(artifact => ({
        ...artifact,
        content: trimArtifactContent(artifact.content, 4000),
      })),
      responseText: trimStoredText(run.responseText, 4000),
      error: trimStoredText(run.error, 4000),
    })
  );
  await db.setUserSetting(
    userId,
    AI_RUN_LOG_SETTING_KEY,
    JSON.stringify(trimmed)
  );
}

async function appendAiRun(userId: number, run: AiRunRecord) {
  const existing = await getStoredAiRuns(userId);
  const nextRuns = [run, ...existing].slice(0, MAX_STORED_RUNS);
  await setStoredAiRuns(userId, nextRuns);
}

async function updateAiRun(
  userId: number,
  runId: string,
  updater: (run: AiRunRecord) => AiRunRecord
) {
  const runs = await getStoredAiRuns(userId);
  const nextRuns = runs.map(run => (run.id === runId ? updater(run) : run));
  await setStoredAiRuns(userId, nextRuns);
  const updated = nextRuns.find(run => run.id === runId);
  if (!updated) {
    throw new Error("AI run not found");
  }
  return updated;
}

async function createFailedRun(
  userId: number,
  feature: AiRunFeature,
  provider: ReturnType<typeof buildProviderSnapshot>,
  inputText: string,
  error: unknown
) {
  const now = new Date().toISOString();
  const run = aiRunRecordSchema.parse({
    id: randomUUID(),
    feature,
    status: "failed",
    createdAt: now,
    updatedAt: now,
    confirmedAt: null,
    undoneAt: null,
    inputText,
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: error instanceof Error ? error.message : String(error),
    provider,
  });
  await appendAiRun(userId, run);
  return run;
}

function toInsertContest(
  operation: Extract<AiDraftOperation, { kind: "addContest" }>
): Omit<InsertContest, "userId"> {
  return {
    ...operation.data,
    notes: operation.data.notes ?? null,
  };
}

function toInsertProblem(
  operation: Extract<AiDraftOperation, { kind: "addProblem" }>
): Omit<InsertProblem, "userId"> {
  return {
    ...operation.data,
    tags: JSON.stringify(operation.data.tags),
    link: operation.data.link ?? null,
    notes: operation.data.notes ?? null,
  };
}

function toInsertPomodoro(
  operation: Extract<AiDraftOperation, { kind: "addPomodoroSession" }>
): Omit<InsertPomodoroSession, "userId"> {
  return {
    ...operation.data,
    taskNote: operation.data.taskNote ?? null,
    completed: operation.data.completed,
  };
}

function toInsertSleep(
  operation: Extract<AiDraftOperation, { kind: "addSleepRecord" }>
): Omit<InsertSleepRecord, "userId"> {
  return {
    ...operation.data,
  };
}

function toInsertCustomRecord(
  operation: Extract<AiDraftOperation, { kind: "addCustomRecord" }>
): Omit<InsertCustomRecord, "userId"> {
  return {
    ...operation.data,
    value: operation.data.value ?? null,
    unit: operation.data.unit ?? null,
    tags: JSON.stringify(operation.data.tags),
    notes: operation.data.notes ?? null,
  };
}

function toInsertScheduleBlock(
  operation: Extract<AiDraftOperation, { kind: "addScheduleBlock" }>
): Omit<InsertScheduleBlock, "userId"> {
  return {
    ...operation.data,
    color:
      operation.data.color ??
      SCHEDULE_CATEGORY_COLORS[operation.data.category] ??
      SCHEDULE_CATEGORY_COLORS.other,
  };
}

async function applyDraftOperation(
  userId: number,
  operation: AiDraftOperation
): Promise<AiAppliedOperation> {
  switch (operation.kind) {
    case "addContest": {
      const result = await db.addContest({
        ...toInsertContest(operation),
        userId,
      });
      return {
        kind: operation.kind,
        entityId: result.id,
        label: describeOperation(operation),
        undoSnapshot: null,
      };
    }
    case "addProblem": {
      const result = await db.addProblem({
        ...toInsertProblem(operation),
        userId,
      });
      return {
        kind: operation.kind,
        entityId: result.id,
        label: describeOperation(operation),
        undoSnapshot: null,
      };
    }
    case "addPomodoroSession": {
      const result = await db.addPomodoroSession({
        ...toInsertPomodoro(operation),
        userId,
      });
      return {
        kind: operation.kind,
        entityId: result.id,
        label: describeOperation(operation),
        undoSnapshot: null,
      };
    }
    case "addSleepRecord": {
      const result = await db.addSleepRecord({
        ...toInsertSleep(operation),
        userId,
      });
      return {
        kind: operation.kind,
        entityId: result.id,
        label: describeOperation(operation),
        undoSnapshot: null,
      };
    }
    case "addCustomRecord": {
      const result = await db.addCustomRecord({
        ...toInsertCustomRecord(operation),
        userId,
      });
      return {
        kind: operation.kind,
        entityId: result.id,
        label: describeOperation(operation),
        undoSnapshot: null,
      };
    }
    case "addScheduleBlock": {
      const result = await db.addScheduleBlock({
        ...toInsertScheduleBlock(operation),
        userId,
      });
      return {
        kind: operation.kind,
        entityId: result.id,
        label: describeOperation(operation),
        undoSnapshot: null,
      };
    }
    case "setDailyGoal": {
      const existing = await db.getDailyGoalByDate(userId, operation.data.date);
      const resultId = await db.upsertDailyGoal(
        userId,
        operation.data.date,
        operation.data.targetProblems
      );
      return {
        kind: operation.kind,
        entityId: resultId,
        label: describeOperation(operation),
        undoSnapshot: existing
          ? {
              mode: "restore",
              date: existing.date,
              targetProblems: existing.targetProblems,
              completedProblems: existing.completedProblems,
            }
          : {
              mode: "delete",
              date: operation.data.date,
              targetProblems: null,
              completedProblems: null,
            },
      };
    }
  }
}

async function undoAppliedOperation(
  userId: number,
  operation: AiAppliedOperation
) {
  switch (operation.kind) {
    case "addContest":
      await db.deleteContest(operation.entityId, userId);
      return;
    case "addProblem":
      await db.deleteProblem(operation.entityId, userId);
      return;
    case "addPomodoroSession":
      await db.deletePomodoroSession(operation.entityId, userId);
      return;
    case "addSleepRecord":
      await db.deleteSleepRecord(operation.entityId, userId);
      return;
    case "addCustomRecord":
      await db.deleteCustomRecord(operation.entityId, userId);
      return;
    case "addScheduleBlock":
      await db.deleteScheduleBlock(operation.entityId, userId);
      return;
    case "setDailyGoal":
      if (!operation.undoSnapshot) return;
      if (operation.undoSnapshot.mode === "delete") {
        await db.deleteDailyGoal(operation.entityId, userId);
        return;
      }
      await db.updateDailyGoal(operation.entityId, userId, {
        date: operation.undoSnapshot.date,
        targetProblems: operation.undoSnapshot.targetProblems ?? 0,
        completedProblems: operation.undoSnapshot.completedProblems ?? 0,
      });
      return;
  }
}

export async function getAiConfigState(userId: number) {
  const state = await getStoredAiConfigState(userId);
  const activeProfile = getActiveAiProfile(state);
  const fallbackProfiles = getFallbackAiProfiles(state);
  const runs = await getStoredAiRuns(userId);
  return {
    config: {
      ...(activeProfile ?? DEFAULT_AI_CONFIG),
      apiKey: "",
    },
    hasApiKey: Boolean(activeProfile?.apiKey),
    activeProfileId: activeProfile?.id ?? null,
    fallbackProfileIds: fallbackProfiles.map(profile => profile.id),
    routingPreferences: state.routingPreferences,
    profiles: state.profiles.map(profile => ({
      ...(function () {
        const matchingRuns = runs.filter(run =>
          providerSnapshotMatchesProfile(run.provider, profile)
        );
        const latestConfigTest =
          matchingRuns.find(run => run.feature === "config-test") ?? null;
        const latestWorkflowRun =
          matchingRuns.find(run => run.feature !== "config-test") ?? null;

        return {
          latestTestedAt:
            latestConfigTest?.updatedAt ?? latestConfigTest?.createdAt ?? null,
          latestRunAt:
            latestWorkflowRun?.updatedAt ?? latestWorkflowRun?.createdAt ?? null,
          latestRunStatus: latestWorkflowRun?.status ?? null,
          latestError:
            latestConfigTest?.status === "failed"
              ? latestConfigTest.error
              : latestWorkflowRun?.status === "failed"
                ? latestWorkflowRun.error
                : null,
        };
      })(),
      ...profile,
      apiKey: "",
      hasApiKey: Boolean(profile.apiKey),
      isActive: profile.id === state.activeProfileId,
      isFallback: state.fallbackProfileIds.includes(profile.id),
    })),
  };
}

export async function getAiSystemHealth(
  userIds?: number[],
  now = new Date()
): Promise<SystemAiHealth> {
  const checkedAt = now.toISOString();
  const staleThresholdMs = 7 * 24 * 60 * 60 * 1000;
  const ids = userIds ?? (await db.listUserIds());
  let enabledUsers = 0;
  let validConfigUsers = 0;
  let invalidConfigUsers = 0;
  let unverifiedUsers = 0;
  let connectionVerifiedUsers = 0;
  let workflowProvenUsers = 0;
  let degradedUsers = 0;
  let staleUsers = 0;
  let latestActivityAt: string | null = null;

  for (const userId of ids) {
    try {
      const state = await getStoredAiConfigState(userId);
      const activeProfile = getActiveAiProfile(state);
      if (!activeProfile?.enabled) {
        continue;
      }

      enabledUsers += 1;

      try {
        ensureAiConfigUsable(activeProfile);
        validConfigUsers += 1;
      } catch {
        invalidConfigUsers += 1;
        degradedUsers += 1;
        continue;
      }

      const runs = await getStoredAiRuns(userId);
      const matchingRuns = runs.filter(run =>
        providerSnapshotMatchesProfile(run.provider, activeProfile)
      );
      const latestConfigTest = matchingRuns.find(
        run => run.feature === "config-test"
      );
      const latestWorkflowRun = matchingRuns.find(
        run => run.feature !== "config-test"
      );

      latestActivityAt = maxIso(
        latestActivityAt,
        matchingRuns[0]?.updatedAt ?? matchingRuns[0]?.createdAt ?? null
      );

      const latestSuccessfulAt = maxIso(
        latestConfigTest?.status === "tested"
          ? (latestConfigTest.updatedAt ?? latestConfigTest.createdAt)
          : null,
        latestWorkflowRun && latestWorkflowRun.status !== "failed"
          ? (latestWorkflowRun.updatedAt ?? latestWorkflowRun.createdAt)
          : null
      );

      if (latestConfigTest?.status === "tested") {
        connectionVerifiedUsers += 1;
      }

      if (latestWorkflowRun && latestWorkflowRun.status !== "failed") {
        workflowProvenUsers += 1;
      }

      if (
        latestConfigTest?.status === "failed" ||
        latestWorkflowRun?.status === "failed"
      ) {
        degradedUsers += 1;
        continue;
      }

      if (!latestSuccessfulAt) {
        unverifiedUsers += 1;
        continue;
      }

      const successfulAtTime = new Date(latestSuccessfulAt).getTime();
      if (
        Number.isFinite(successfulAtTime) &&
        now.getTime() - successfulAtTime >= staleThresholdMs
      ) {
        staleUsers += 1;
      }
    } catch (error) {
      console.warn(
        `[AI] Failed to build system health for user ${userId}:`,
        error
      );
      degradedUsers += 1;
    }
  }

  let status: SystemAiHealth["status"] = "not-configured";
  if (enabledUsers === 0) {
    status = "not-configured";
  } else if (invalidConfigUsers > 0 || degradedUsers > 0 || staleUsers > 0) {
    status = "degraded";
  } else if (unverifiedUsers > 0) {
    status = "unknown";
  } else {
    status = "ok";
  }

  return systemAiHealthSchema.parse({
    status,
    checkedAt,
    enabledUsers,
    validConfigUsers,
    invalidConfigUsers,
    unverifiedUsers,
    connectionVerifiedUsers,
    workflowProvenUsers,
    degradedUsers,
    staleUsers,
    latestActivityAt,
  });
}

export async function saveAiConfig(
  userId: number,
  input: AiConfigInput | AiConfigMutationInput
) {
  const parsedInput = aiConfigMutationInputSchema.safeParse(input);

  if (!parsedInput.success) {
    const legacyParsedInput = aiConfigInputSchema.parse(input);
    const state = await getStoredAiConfigState(userId);
    const activeProfile = getActiveAiProfile(state);
    const currentProfile = activeProfile ?? DEFAULT_AI_CONFIG;
    const nextConfig = aiConfigSchema.parse({
      ...currentProfile,
      ...legacyParsedInput,
      apiKey:
        legacyParsedInput.apiKey === undefined ||
        legacyParsedInput.apiKey.trim().length === 0
          ? currentProfile.apiKey
          : legacyParsedInput.apiKey.trim(),
    });
    const profileId = activeProfile?.id ?? randomUUID();
    const nextProfile = normalizeAiProviderProfile(nextConfig, {
      id: profileId,
      createdAt: activeProfile?.createdAt,
    });
    const profiles = [
      nextProfile,
      ...state.profiles.filter(profile => profile.id !== profileId),
    ].slice(0, MAX_AI_PROVIDER_PROFILES);
    const nextState = sanitizeProfilesState({
      ...state,
      profiles,
      activeProfileId: profileId,
    });
    await setStoredAiConfigState(userId, nextState);
    return getAiConfigState(userId);
  }

  const state = await getStoredAiConfigState(userId);
  const mutationInput = parsedInput.data;

  if (mutationInput.action === "set-primary") {
    const nextState = sanitizeProfilesState({
      ...state,
      activeProfileId: mutationInput.profileId,
    });
    await setStoredAiConfigState(userId, nextState);
    return getAiConfigState(userId);
  }

  if (mutationInput.action === "set-fallbacks") {
    const nextState = sanitizeProfilesState({
      ...state,
      fallbackProfileIds: mutationInput.fallbackProfileIds,
    });
    await setStoredAiConfigState(userId, nextState);
    return getAiConfigState(userId);
  }

  if (mutationInput.action === "set-routing") {
    const nextState = sanitizeProfilesState({
      ...state,
      routingPreferences: mutationInput.routingPreferences,
    });
    await setStoredAiConfigState(userId, nextState);
    return getAiConfigState(userId);
  }

  if (mutationInput.action === "delete-profile") {
    const profiles = state.profiles.filter(
      profile => profile.id !== mutationInput.profileId
    );
    const nextState = sanitizeProfilesState({
      ...state,
      profiles,
      activeProfileId:
        state.activeProfileId === mutationInput.profileId
          ? profiles[0]?.id ?? null
          : state.activeProfileId,
      fallbackProfileIds: state.fallbackProfileIds.filter(
        profileId => profileId !== mutationInput.profileId
      ),
    });
    await setStoredAiConfigState(userId, nextState);
    return getAiConfigState(userId);
  }

  const activeProfile = getActiveAiProfile(state);
  const currentProfile =
    (mutationInput.profileId
      ? state.profiles.find(profile => profile.id === mutationInput.profileId)
      : null) ?? activeProfile;
  const baseConfig = currentProfile ?? DEFAULT_AI_CONFIG;
  const nextConfig = aiConfigSchema.parse({
    ...baseConfig,
    ...mutationInput,
    apiKey:
      mutationInput.apiKey === undefined ||
      mutationInput.apiKey.trim().length === 0
        ? baseConfig.apiKey
        : mutationInput.apiKey.trim(),
  });
  const profileId = currentProfile?.id ?? randomUUID();
  const nextProfile = normalizeAiProviderProfile(nextConfig, {
    id: profileId,
    createdAt: currentProfile?.createdAt,
  });
  const profiles = [
    nextProfile,
    ...state.profiles.filter(profile => profile.id !== profileId),
  ].slice(0, MAX_AI_PROVIDER_PROFILES);
  const nextState = sanitizeProfilesState({
    ...state,
    profiles,
    activeProfileId: profileId,
  });
  await setStoredAiConfigState(userId, nextState);
  return getAiConfigState(userId);
}

export async function testAiConnection(userId: number, input: AiConfigTestInput) {
  const parsedInput = aiConfigTestInputSchema.parse(input);
  const state = await getStoredAiConfigState(userId);
  const targetProfile =
    (parsedInput.profileId
      ? state.profiles.find(profile => profile.id === parsedInput.profileId)
      : null) ?? getActiveAiProfile(state);
  const baseConfig = targetProfile ?? DEFAULT_AI_CONFIG;
  const mergedConfig = aiConfigSchema.parse({
    ...baseConfig,
    ...parsedInput,
    apiKey:
      parsedInput.apiKey === undefined || parsedInput.apiKey.trim().length === 0
        ? baseConfig.apiKey
        : parsedInput.apiKey.trim(),
  });

  const provider = targetProfile
    ? buildProviderSnapshotFromProfile(
        normalizeAiProviderProfile(mergedConfig, {
          id: targetProfile.id,
          createdAt: targetProfile.createdAt,
          updatedAt: targetProfile.updatedAt,
        })
      )
    : buildProviderSnapshot(mergedConfig);
  const inputText = "Connection test";

  try {
    ensureAiConfigUsable(mergedConfig, { requireEnabled: false });
    const responseText = await callChatCompletion(mergedConfig, [
      {
        role: "system",
        content:
          "Reply with a short confirmation that includes the word READY.",
      },
      {
        role: "user",
        content: "Please confirm the provider is reachable.",
      },
    ]);

    const now = new Date().toISOString();
    const run = aiRunRecordSchema.parse({
      id: randomUUID(),
      feature: "config-test",
      status: "tested",
      createdAt: now,
      updatedAt: now,
      confirmedAt: null,
      undoneAt: null,
      inputText,
      summary: trimStoredText(responseText, 500) ?? "READY",
      warnings: [],
      followUpQuestions: [],
      operations: [],
      appliedOperations: [],
      responseText,
      error: null,
      provider,
    });
    await appendAiRun(userId, run);
    return {
      ok: true as const,
      message: responseText,
      run,
    };
  } catch (error) {
    const run = await createFailedRun(
      userId,
      "config-test",
      provider,
      inputText,
      error
    );
    return {
      ok: false as const,
      message: run.error ?? "Connection test failed",
      run,
    };
  }
}

export async function listAiRuns(userId: number) {
  return getStoredAiRuns(userId);
}

export async function createAiPreviewRunFromDraft(
  userId: number,
  feature: AiRunFeature,
  inputText: string,
  preview: AiPreview,
  provider: ReturnType<typeof buildProviderSnapshot>,
  responseText?: string | null,
  artifacts: AiRunArtifact[] = []
) {
  const now = new Date().toISOString();
  const run = aiRunRecordSchema.parse({
    id: randomUUID(),
    feature,
    status: "preview_ready",
    createdAt: now,
    updatedAt: now,
    confirmedAt: null,
    undoneAt: null,
    inputText,
    summary: trimStoredText(preview.summary, 4000) ?? "",
    warnings: preview.warnings,
    followUpQuestions: preview.followUpQuestions,
    artifacts,
    operations: preview.operations.map(normalizeOperation),
    appliedOperations: [],
    responseText: trimStoredText(responseText, 4000),
    error: null,
    provider,
  });
  await appendAiRun(userId, run);
  return run;
}

export async function updateAiPreviewRun(
  userId: number,
  runId: string,
  preview: AiPreview
) {
  const parsedPreview = aiPreviewSchema.parse(preview);
  const runs = await getStoredAiRuns(userId);
  const run = runs.find(item => item.id === runId);
  if (!run) {
    throw new Error("AI run not found");
  }
  if (run.status !== "preview_ready") {
    throw new Error("Only preview-ready runs can be edited");
  }

  return updateAiRun(userId, runId, current =>
    aiRunRecordSchema.parse({
      ...current,
      summary: trimStoredText(parsedPreview.summary, 4000) ?? "",
      warnings: parsedPreview.warnings,
      followUpQuestions: parsedPreview.followUpQuestions,
      operations: parsedPreview.operations.map(normalizeOperation),
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function createAiPreviewFromText(
  userId: number,
  inputText: string
) {
  try {
    const { responseText, provider } = await executeWithAiProviderFallback(
      userId,
      async ({ profile, snapshot }) => {
        const responseText = await callChatCompletion(profile, [
          {
            role: "system",
            content: buildInboxPrompt(inputText, profile),
          },
          {
            role: "user",
            content: inputText,
          },
        ]);
        return {
          responseText,
          provider: snapshot,
        };
      }
    );
    const parsed = aiPreviewSchema.parse(
      JSON.parse(extractJsonPayload(responseText))
    );
    return createAiPreviewRunFromDraft(
      userId,
      "inbox-preview",
      inputText,
      parsed,
      provider,
      responseText
    );
  } catch (error) {
    const fallbackProvider = buildProviderSnapshot(DEFAULT_AI_CONFIG);
    await createFailedRun(
      userId,
      "inbox-preview",
      fallbackProvider,
      inputText,
      error
    );
    throw error;
  }
}

export async function createAiPreviewFromFile(
  userId: number,
  input: { fileId: number; prompt?: string }
) {
  const file = await db.getUserFileById(input.fileId, userId);
  const inputText = `file-record-preview:${input.fileId}:${input.prompt ?? ""}`;

  if (!file) {
    throw new Error("文件不存在");
  }

  try {
    const fileText = await getExtractedFileText(userId, file);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "records",
      profile => [
        {
          role: "system",
          content: buildFileRecordPreviewPrompt(
            file.filename,
            file.mimeType ?? "application/octet-stream",
            input.prompt?.trim() ?? "",
            fileText,
            profile
          ),
        },
        {
          role: "user",
          content:
            input.prompt?.trim() ||
            `请从文件 ${file.filename} 提取可保存的记录草稿`,
        },
      ]
    );
    const parsed = aiPreviewSchema.parse(
      JSON.parse(extractJsonPayload(responseText))
    );
    return createAiPreviewRunFromDraft(
      userId,
      "file-record-preview",
      inputText,
      parsed,
      provider,
      responseText
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(
      userId,
      "file-record-preview",
      provider,
      inputText,
      error
    );
    throw error;
  }
}

export async function askAiFileQuestion(
  userId: number,
  input: { fileId: number; question: string }
) {
  const file = await db.getUserFileById(input.fileId, userId);
  const inputText = `file-query:${input.fileId}:${input.question}`;

  if (!file) {
    throw new Error("文件不存在");
  }

  try {
    const fileText = await getExtractedFileText(userId, file);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "records",
      profile => [
        {
          role: "system",
          content: buildFileQuestionPrompt(
            file.filename,
            file.mimeType ?? "application/octet-stream",
            input.question,
            fileText,
            profile
          ),
        },
        {
          role: "user",
          content: input.question,
        },
      ]
    );

    return createCompletedRun(
      userId,
      "file-query",
      inputText,
      responseText.split("\n").slice(0, 3).join(" ").trim(),
      responseText,
      provider
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "file-query", provider, inputText, error);
    throw error;
  }
}

export async function generateAiReview(
  userId: number,
  input: { period: "week" | "month"; focus?: string }
) {
  const inputText = `${input.period}:${input.focus ?? ""}`;

  try {
    const dataContext = await buildUserDataContext(userId);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "review",
      profile => [
        {
          role: "system",
          content: buildReviewPrompt(
            input.period,
            input.focus?.trim() ?? "",
            buildDataContextText(dataContext),
            profile
          ),
        },
        {
          role: "user",
          content: `请生成${input.period === "week" ? "周" : "月"}复盘`,
        },
      ]
    );

    return createCompletedRun(
      userId,
      "review",
      inputText,
      responseText.split("\n").slice(0, 4).join(" ").trim(),
      responseText,
      provider
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "review", provider, inputText, error);
    throw error;
  }
}

async function streamCompletedTextRun(
  userId: number,
  feature: AiRunFeature,
  inputText: string,
  buildMessages: (
    profile: AiProviderProfile
  ) => Promise<Array<{ role: "system" | "user" | "assistant"; content: string }>> |
    Array<{ role: "system" | "user" | "assistant"; content: string }>,
  onDelta: (delta: string) => Promise<void> | void
) {
  try {
    const { responseText, provider } = await executeAiStreamWithFallback(
      userId,
      feature === "review"
        ? "review"
        : feature === "memory-query"
          ? "memory"
          : feature === "alerts"
            ? "alerts"
            : feature === "file-analysis"
              ? "analysis"
              : "records",
      buildMessages,
      onDelta
    );

    const run = await createCompletedRun(
      userId,
      feature,
      inputText,
      responseText.split("\n").slice(0, 4).join(" ").trim(),
      responseText,
      provider
    );

    return {
      run,
      responseText,
    };
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, feature, provider, inputText, error);
    throw error;
  }
}

export async function streamAiReview(
  userId: number,
  input: { period: "week" | "month"; focus?: string },
  onDelta: (delta: string) => Promise<void> | void
) {
  const dataContext = await buildUserDataContext(userId);
  return streamCompletedTextRun(
    userId,
    "review",
    `${input.period}:${input.focus ?? ""}`,
    profile => [
      {
        role: "system",
        content: buildReviewPrompt(
          input.period,
          input.focus?.trim() ?? "",
          buildDataContextText(dataContext),
          profile
        ),
      },
      {
        role: "user",
        content: `请生成${input.period === "week" ? "周" : "月"}复盘`,
      },
    ],
    onDelta
  );
}

export async function generateAiPlan(
  userId: number,
  input: { goal: string; horizon: "day" | "week" }
) {
  const inputText = `${input.horizon}:${input.goal}`;

  try {
    const dataContext = await buildUserDataContext(userId);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "planning",
      profile => [
        {
          role: "system",
          content: buildPlanningPrompt(
            input.horizon,
            input.goal,
            buildDataContextText(dataContext),
            profile
          ),
        },
        {
          role: "user",
          content: input.goal,
        },
      ]
    );
    const parsed = aiPreviewSchema.parse(
      JSON.parse(extractJsonPayload(responseText))
    );
    return createAiPreviewRunFromDraft(
      userId,
      "planning",
      inputText,
      parsed,
      provider,
      responseText
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "planning", provider, inputText, error);
    throw error;
  }
}

export async function askAiMemoryQuestion(userId: number, question: string) {
  try {
    const dataContext = await buildUserDataContext(userId);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "memory",
      profile => [
        {
          role: "system",
          content: buildMemoryPrompt(
            question,
            buildDataContextText(dataContext),
            profile
          ),
        },
        {
          role: "user",
          content: question,
        },
      ]
    );

    return createCompletedRun(
      userId,
      "memory-query",
      question,
      responseText.split("\n").slice(0, 3).join(" ").trim(),
      responseText,
      provider
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "memory-query", provider, question, error);
    throw error;
  }
}

export async function streamAiMemoryQuestion(
  userId: number,
  question: string,
  onDelta: (delta: string) => Promise<void> | void
) {
  const dataContext = await buildUserDataContext(userId);
  return streamCompletedTextRun(
    userId,
    "memory-query",
    question,
    profile => [
      {
        role: "system",
        content: buildMemoryPrompt(
          question,
          buildDataContextText(dataContext),
          profile
        ),
      },
      {
        role: "user",
        content: question,
      },
    ],
    onDelta
  );
}

export async function generateAiAlerts(userId: number) {
  const inputText = "alerts";

  try {
    const dataContext = await buildUserDataContext(userId);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "alerts",
      profile => [
        {
          role: "system",
          content: buildAlertsPrompt(buildDataContextText(dataContext), profile),
        },
        {
          role: "user",
          content: "请给出当前最值得提醒的事项",
        },
      ]
    );

    return createCompletedRun(
      userId,
      "alerts",
      inputText,
      responseText.split("\n").slice(0, 3).join(" ").trim(),
      responseText,
      provider
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "alerts", provider, inputText, error);
    throw error;
  }
}

export async function streamAiAlerts(
  userId: number,
  onDelta: (delta: string) => Promise<void> | void
) {
  const dataContext = await buildUserDataContext(userId);
  return streamCompletedTextRun(
    userId,
    "alerts",
    "alerts",
    profile => [
      {
        role: "system",
        content: buildAlertsPrompt(buildDataContextText(dataContext), profile),
      },
      {
        role: "user",
        content: "请给出当前最值得提醒的事项",
      },
    ],
    onDelta
  );
}

export async function analyzeAiFile(
  userId: number,
  input: { fileId: number; prompt?: string }
) {
  const file = await db.getUserFileById(input.fileId, userId);
  const inputText = `file:${input.fileId}:${input.prompt ?? ""}`;

  if (!file) {
    throw new Error("文件不存在");
  }

  try {
    const fileText = await getExtractedFileText(userId, file);
    const { responseText, provider } = await executeAiChatWithFallback(
      userId,
      "analysis",
      profile => [
        {
          role: "system",
          content: buildFileAnalysisPrompt(
            file.filename,
            file.mimeType ?? "application/octet-stream",
            input.prompt?.trim() ?? "",
            fileText,
            profile
          ),
        },
        {
          role: "user",
          content: input.prompt?.trim() || `请分析文件 ${file.filename}`,
        },
      ]
    );

    return createCompletedRun(
      userId,
      "file-analysis",
      inputText,
      responseText.split("\n").slice(0, 3).join(" ").trim(),
      responseText,
      provider
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "file-analysis", provider, inputText, error);
    throw error;
  }
}

export async function streamAiFileAnalysis(
  userId: number,
  input: { fileId: number; prompt?: string },
  onDelta: (delta: string) => Promise<void> | void
) {
  const file = await db.getUserFileById(input.fileId, userId);
  const inputText = `file:${input.fileId}:${input.prompt ?? ""}`;

  if (!file) {
    throw new Error("文件不存在");
  }

  const fileText = await getExtractedFileText(userId, file);
  return streamCompletedTextRun(
    userId,
    "file-analysis",
    inputText,
    profile => [
      {
        role: "system",
        content: buildFileAnalysisPrompt(
          file.filename,
          file.mimeType ?? "application/octet-stream",
          input.prompt?.trim() ?? "",
          fileText,
          profile
        ),
      },
      {
        role: "user",
        content: input.prompt?.trim() || `请分析文件 ${file.filename}`,
      },
    ],
    onDelta
  );
}

export async function streamAiFileQuestion(
  userId: number,
  input: { fileId: number; question: string },
  onDelta: (delta: string) => Promise<void> | void
) {
  const file = await db.getUserFileById(input.fileId, userId);
  const inputText = `file-query:${input.fileId}:${input.question}`;

  if (!file) {
    throw new Error("文件不存在");
  }

  const fileText = await getExtractedFileText(userId, file);
  return streamCompletedTextRun(
    userId,
    "file-query",
    inputText,
    profile => [
      {
        role: "system",
        content: buildFileQuestionPrompt(
          file.filename,
          file.mimeType ?? "application/octet-stream",
          input.question,
          fileText,
          profile
        ),
      },
      {
        role: "user",
        content: input.question,
      },
    ],
    onDelta
  );
}

export async function runAiFileWorkflow(
  userId: number,
  input: { fileId: number; prompt?: string }
) {
  const file = await db.getUserFileById(input.fileId, userId);
  const inputText = `file-workflow:${input.fileId}:${input.prompt ?? ""}`;

  if (!file) {
    throw new Error("文件不存在");
  }

  try {
    const fileText = await getExtractedFileText(userId, file);
    const { provider, responseText: workflowResponseText } =
      await executeWithAiProviderFallback(
        userId,
        "workflow",
        async ({ profile, snapshot }) => {
        const analysisResponse = await callChatCompletion(profile, [
          {
            role: "system",
            content: buildFileAnalysisPrompt(
              file.filename,
              file.mimeType ?? "application/octet-stream",
              input.prompt?.trim() ?? "",
              fileText,
              profile
            ),
          },
          {
            role: "user",
            content:
              input.prompt?.trim() || `请先总结文件 ${file.filename} 的关键信息`,
          },
        ]);

        const recordResponse = await callChatCompletion(profile, [
          {
            role: "system",
            content: buildFileRecordPreviewPrompt(
              file.filename,
              file.mimeType ?? "application/octet-stream",
              [
                input.prompt?.trim(),
                `请参考这段文件摘要再生成记录草稿：${trimArtifactContent(analysisResponse, 1500)}`,
              ]
                .filter(Boolean)
                .join("\n"),
              fileText,
              profile
            ),
          },
          {
            role: "user",
            content:
              input.prompt?.trim() ||
              `请基于文件内容和摘要，为 ${file.filename} 生成可确认的记录草稿`,
          },
        ]);

          return {
            provider: snapshot,
            responseText: JSON.stringify({
              analysisResponse,
              recordResponse,
            }),
          };
        }
      );
    const parsedWorkflowPayload = JSON.parse(workflowResponseText) as {
      analysisResponse: string;
      recordResponse: string;
    };
    const analysisResponse = parsedWorkflowPayload.analysisResponse;
    const recordResponse = parsedWorkflowPayload.recordResponse;
    const parsed = aiPreviewSchema.parse(
      JSON.parse(extractJsonPayload(recordResponse))
    );

    const preview = aiPreviewSchema.parse({
      ...parsed,
      summary: `文件摘要：${trimArtifactContent(analysisResponse, 800)}\n\n记录草稿：${parsed.summary}`,
    });

    return createAiPreviewRunFromDraft(
      userId,
      "file-workflow",
      inputText,
      preview,
      provider,
      `${analysisResponse}\n\n---\n\n${recordResponse}`,
      [
        {
          title: "步骤 1 · 文件摘要",
          content: trimArtifactContent(analysisResponse, 4000),
        },
        {
          title: "步骤 2 · 记录草稿摘要",
          content: trimArtifactContent(parsed.summary, 4000),
        },
      ]
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "file-workflow", provider, inputText, error);
    throw error;
  }
}

export async function runAiWorkflow(
  userId: number,
  input: {
    objective: string;
    period: "week" | "month";
    horizon: "day" | "week";
  }
) {
  const inputText = `${input.period}:${input.horizon}:${input.objective}`;

  try {
    const dataContext = await buildUserDataContext(userId);
    const dataContextText = buildDataContextText(dataContext);
    const { provider, responseText: workflowResponseText } =
      await executeWithAiProviderFallback(
        userId,
        "workflow",
        async ({ profile, snapshot }) => {
        const reviewSummary = await callChatCompletion(profile, [
          {
            role: "system",
            content: buildWorkflowReviewPrompt(
              input.period,
              input.objective,
              dataContextText
            ),
          },
          {
            role: "user",
            content: input.objective,
          },
        ]);

        const planningResponse = await callChatCompletion(profile, [
          {
            role: "system",
            content: buildWorkflowPlanningPrompt(
              input.horizon,
              input.objective,
              reviewSummary,
              dataContextText
            ),
          },
          {
            role: "user",
            content: input.objective,
          },
        ]);

          return {
            provider: snapshot,
            responseText: JSON.stringify({
              reviewSummary,
              planningResponse,
            }),
          };
        }
      );
    const parsedWorkflowPayload = JSON.parse(workflowResponseText) as {
      reviewSummary: string;
      planningResponse: string;
    };
    const reviewSummary = parsedWorkflowPayload.reviewSummary;
    const planningResponse = parsedWorkflowPayload.planningResponse;
    const parsed = aiPreviewSchema.parse(
      JSON.parse(extractJsonPayload(planningResponse))
    );

    const preview = aiPreviewSchema.parse({
      ...parsed,
      summary: `复盘摘要：${trimStoredText(reviewSummary, 800) ?? ""}\n\n执行计划：${parsed.summary}`,
    });

    return createAiPreviewRunFromDraft(
      userId,
      "workflow",
      inputText,
      preview,
      provider,
      `${reviewSummary}\n\n---\n\n${planningResponse}`,
      [
        {
          title: "步骤 1 · 复盘摘要",
          content: trimArtifactContent(reviewSummary, 4000),
        },
        {
          title: "步骤 2 · 计划草稿摘要",
          content: trimArtifactContent(parsed.summary, 4000),
        },
      ]
    );
  } catch (error) {
    const provider = await getPrimaryProviderSnapshotForUser(userId);
    await createFailedRun(userId, "workflow", provider, inputText, error);
    throw error;
  }
}

function parseReviewPeriodTag(inputText: string) {
  return inputText.split(":")[0] === "month" ? "month" : "week";
}

function parsePlanningHorizonTag(inputText: string) {
  return inputText.split(":")[0] === "day" ? "day" : "week";
}

function mapRunFeatureToRecordType(
  run: Pick<AiRunRecord, "feature" | "inputText">
) {
  switch (run.feature) {
    case "review":
      return parseReviewPeriodTag(run.inputText) === "month"
        ? "ai-monthly-review"
        : "ai-weekly-review";
    case "planning":
      return parsePlanningHorizonTag(run.inputText) === "day"
        ? "ai-daily-plan"
        : "ai-weekly-plan";
    case "workflow":
      return "ai-workflow";
    case "memory-query":
      return "ai-memory";
    case "alerts":
      return "ai-alert";
    case "file-analysis":
      return "ai-file-analysis";
    case "file-query":
      return "ai-file-qa";
    case "file-workflow":
      return "ai-file-workflow";
    default:
      return "ai-note";
  }
}

function buildRunRecordTitle(run: Pick<AiRunRecord, "feature" | "inputText">) {
  const today = getTodayDateString();
  switch (run.feature) {
    case "review":
      return parseReviewPeriodTag(run.inputText) === "month"
        ? `AI 月复盘 ${today}`
        : `AI 周复盘 ${today}`;
    case "planning":
      return parsePlanningHorizonTag(run.inputText) === "day"
        ? `AI 日计划 ${today}`
        : `AI 周计划 ${today}`;
    case "workflow":
      return `AI 工作流 ${today}`;
    case "memory-query":
      return `AI 数据问答 ${today}`;
    case "alerts":
      return `AI Alerts ${today}`;
    case "file-analysis":
      return `AI 文件分析 ${today}`;
    case "file-query":
      return `AI 文件问答 ${today}`;
    case "file-workflow":
      return `AI 文件工作流 ${today}`;
    default:
      return `${mapRunFeatureToRecordType(run)} ${today}`;
  }
}

function buildRunRecordTags(
  run: Pick<AiRunRecord, "feature" | "inputText" | "artifacts">
) {
  const tags = ["ai", run.feature];

  if (run.feature === "review") {
    tags.push(parseReviewPeriodTag(run.inputText));
  }
  if (run.feature === "planning") {
    tags.push(parsePlanningHorizonTag(run.inputText));
  }
  if (run.feature === "workflow" || run.artifacts.length > 0) {
    tags.push("workflow");
  }

  return Array.from(new Set(tags));
}

function buildRunRecordNotes(run: AiRunRecord) {
  const sections: string[] = [];

  if (run.summary.trim()) {
    sections.push(`Summary\n${run.summary.trim()}`);
  }

  if (run.artifacts.length > 0) {
    sections.push(
      ...run.artifacts.map(
        artifact => `${artifact.title}\n${artifact.content.trim()}`
      )
    );
  } else if (run.responseText?.trim()) {
    sections.push(`Response\n${run.responseText.trim()}`);
  }

  if (run.operations.length > 0) {
    sections.push(
      `Pending operations\n${run.operations
        .map(
          (operation, index) => `${index + 1}. ${describeOperation(operation)}`
        )
        .join("\n")}`
    );
  }

  return trimStoredText(sections.join("\n\n"), 2000);
}

export async function saveAiRunAsMemoryCard(
  userId: number,
  input: {
    runId: string;
    title?: string;
    pinned?: boolean;
    archived?: boolean;
    extraTags?: string[];
  }
) {
  const runs = await getStoredAiRuns(userId);
  const run = runs.find(item => item.id === input.runId);
  if (!run) {
    throw new Error("AI run not found");
  }

  const content = buildRunMemoryContent(run);
  if (!content.trim()) {
    throw new Error("This AI run has no text output to save as memory");
  }

  const rawAssets = await db.getUserSetting(userId, AI_ASSISTANT_ASSETS_KEY);
  const parsedAssets = parseAiAssistantAssetsObject(rawAssets);
  const existingCards = parseAiMemoryCardsFromAssets(rawAssets);
  const existingCard =
    existingCards.find(card => card.sourceRunId === run.id) ?? null;
  const now = new Date().toISOString();

  const nextCard = aiMemoryCardSchema.parse({
    id: existingCard?.id ?? randomUUID(),
    title:
      input.title?.trim() || existingCard?.title || buildRunRecordTitle(run),
    summary: buildRunMemorySummary(run),
    content,
    tags: buildRunMemoryTags(run, input.extraTags ?? []),
    sourceFeature: run.feature,
    sourceRunId: run.id,
    sourceRecordId: null,
    createdAt: existingCard?.createdAt ?? now,
    updatedAt: now,
    pinned: input.pinned ?? existingCard?.pinned ?? false,
    archived: input.archived ?? existingCard?.archived ?? false,
  });

  const nextCards = upsertStoredAiMemoryCard(existingCards, nextCard);
  await db.setUserSetting(
    userId,
    AI_ASSISTANT_ASSETS_KEY,
    JSON.stringify({
      ...parsedAssets,
      memoryCards: nextCards,
    })
  );

  return nextCards.find(card => card.sourceRunId === run.id) ?? nextCard;
}

export async function saveAiRunAsRecord(
  userId: number,
  input: { runId: string; title?: string }
) {
  const runs = await getStoredAiRuns(userId);
  const run = runs.find(item => item.id === input.runId);
  if (!run) {
    throw new Error("AI run not found");
  }
  if (!run.responseText && !run.summary) {
    throw new Error("This AI run has no text output to save");
  }

  const recordTitle = input.title?.trim() || buildRunRecordTitle(run);

  const result = await db.addCustomRecord({
    userId,
    date: getTodayDateString(),
    recordType: mapRunFeatureToRecordType(run),
    title: recordTitle,
    value: null,
    unit: null,
    tags: JSON.stringify(buildRunRecordTags(run)),
    notes: buildRunRecordNotes(run),
  });

  return {
    id: result.id,
    title: recordTitle,
  };
}

export async function saveAiRunsAsRecordsBatch(
  userId: number,
  input: { runIds: string[] }
) {
  const uniqueRunIds = Array.from(
    new Set(input.runIds.map(runId => runId.trim()).filter(Boolean))
  );
  if (uniqueRunIds.length === 0) {
    throw new Error("No runs selected for batch save");
  }

  const runs = await getStoredAiRuns(userId);
  for (const runId of uniqueRunIds) {
    const run = runs.find(item => item.id === runId);
    if (!run) {
      throw new Error(`AI run not found: ${runId}`);
    }
    if (!run.responseText && !run.summary) {
      throw new Error(`AI run has no savable text output: ${runId}`);
    }
  }

  const savedRecords: Array<{ runId: string; id: number; title: string }> = [];

  for (const runId of uniqueRunIds) {
    const record = await saveAiRunAsRecord(userId, { runId });
    savedRecords.push({
      runId,
      ...record,
    });
  }

  return {
    savedCount: savedRecords.length,
    savedRecords,
  };
}

export async function confirmAiRun(
  userId: number,
  runId: string,
  selectedOperationIndexes?: number[]
) {
  const runs = await getStoredAiRuns(userId);
  const run = runs.find(item => item.id === runId);
  if (!run) {
    throw new Error("AI run not found");
  }
  if (run.status !== "preview_ready") {
    throw new Error("Only preview-ready runs can be confirmed");
  }

  const selectedIndexSet = selectedOperationIndexes?.length
    ? new Set(selectedOperationIndexes)
    : null;
  const operationsToApply = run.operations.filter(
    (_operation, index) =>
      selectedIndexSet == null || selectedIndexSet.has(index)
  );
  if (operationsToApply.length === 0) {
    throw new Error("No operations selected for confirmation");
  }

  const appliedOperations: AiAppliedOperation[] = [];
  for (const operation of operationsToApply) {
    const applied = await applyDraftOperation(userId, operation);
    appliedOperations.push(applied);
  }

  const partialArtifact =
    operationsToApply.length < run.operations.length
      ? [
          {
            title: "步骤 3 · 局部确认",
            content: `本次仅写入 ${operationsToApply.length}/${run.operations.length} 条操作。\n${appliedOperations
              .map((operation, index) => `${index + 1}. ${operation.label}`)
              .join("\n")}`,
          },
        ]
      : [];

  return updateAiRun(userId, runId, current =>
    aiRunRecordSchema.parse({
      ...current,
      status: "applied",
      updatedAt: new Date().toISOString(),
      confirmedAt: new Date().toISOString(),
      artifacts: [...current.artifacts, ...partialArtifact],
      appliedOperations,
    })
  );
}

export async function confirmAiRunsBatch(
  userId: number,
  input: { runIds: string[] }
) {
  const uniqueRunIds = Array.from(
    new Set(input.runIds.map(runId => runId.trim()).filter(Boolean))
  );
  if (uniqueRunIds.length === 0) {
    throw new Error("No runs selected for batch confirmation");
  }

  const runs = await getStoredAiRuns(userId);
  for (const runId of uniqueRunIds) {
    const run = runs.find(item => item.id === runId);
    if (!run) {
      throw new Error(`AI run not found: ${runId}`);
    }
    if (run.status !== "preview_ready") {
      throw new Error(`AI run is no longer preview-ready: ${runId}`);
    }
    if (run.operations.length === 0) {
      throw new Error(`AI run has no pending operations: ${runId}`);
    }
  }

  const confirmedRuns: Array<{
    runId: string;
    appliedOperations: number;
  }> = [];

  for (const runId of uniqueRunIds) {
    const appliedRun = await confirmAiRun(userId, runId);
    confirmedRuns.push({
      runId: appliedRun.id,
      appliedOperations: appliedRun.appliedOperations.length,
    });
  }

  return {
    confirmedCount: confirmedRuns.length,
    totalAppliedOperations: confirmedRuns.reduce(
      (sum, run) => sum + run.appliedOperations,
      0
    ),
    confirmedRuns,
  };
}

export async function undoAiRun(userId: number, runId: string) {
  const runs = await getStoredAiRuns(userId);
  const run = runs.find(item => item.id === runId);
  if (!run) {
    throw new Error("AI run not found");
  }
  if (run.status !== "applied") {
    throw new Error("Only applied runs can be undone");
  }

  for (const operation of [...run.appliedOperations].reverse()) {
    await undoAppliedOperation(userId, operation);
  }

  return updateAiRun(userId, runId, current =>
    aiRunRecordSchema.parse({
      ...current,
      status: "undone",
      updatedAt: new Date().toISOString(),
      undoneAt: new Date().toISOString(),
    })
  );
}
