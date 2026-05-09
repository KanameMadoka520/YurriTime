import type { AiConfig } from "../shared/ai";
import {
  buildProviderRequest,
  extractProviderStreamDelta,
} from "./aiProviderTransport";

type ProviderMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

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

export async function streamChatCompletion(
  config: AiConfig,
  messages: ProviderMessage[],
  onDelta: (delta: string) => Promise<void> | void,
  trimErrorText: (value: string, max?: number) => string | null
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
      `AI 流式请求失败 (${response.status} ${response.statusText}): ${trimErrorText(errorText, 1000)}`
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
