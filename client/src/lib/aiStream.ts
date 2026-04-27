type StreamRequest =
  | {
      feature: "review";
      period: "week" | "month";
      focus?: string;
    }
  | {
      feature: "memory-query";
      question: string;
    }
  | {
      feature: "alerts";
    }
  | {
      feature: "file-analysis";
      fileId: number;
      prompt?: string;
    }
  | {
      feature: "file-query";
      fileId: number;
      question: string;
    };

type StreamCallbacks = {
  onDelta?: (text: string) => void;
  onDone?: (payload: { runId: string; summary: string }) => void;
  onError?: (message: string) => void;
};

export async function streamAiText(
  input: StreamRequest,
  callbacks: StreamCallbacks = {}
) {
  const response = await fetch("/api/ai/stream", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(input),
  });

  if (!response.ok || !response.body) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(message || `Streaming request failed with ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const rawChunk of chunks) {
      const lines = rawChunk
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length === 0) continue;

      const event = lines.find((line) => line.startsWith("event:"))?.slice(6).trim();
      const dataLine = lines.find((line) => line.startsWith("data:"))?.slice(5).trim();
      if (!event || !dataLine) continue;

      const payload = JSON.parse(dataLine);
      if (event === "delta") {
        callbacks.onDelta?.(String(payload.text ?? ""));
      } else if (event === "done") {
        callbacks.onDone?.({
          runId: String(payload.runId ?? ""),
          summary: String(payload.summary ?? ""),
        });
      } else if (event === "error") {
        callbacks.onError?.(String(payload.message ?? "Unknown streaming error"));
      }
    }
  }
}
