import { afterEach, describe, expect, it, vi } from "vitest";
import { streamAiText } from "./aiStream";

describe("streamAiText", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("parses SSE delta and done events across chunk boundaries", async () => {
    const encoder = new TextEncoder();
    const chunks = [
      'event: delta\ndata: {"text":"Hel',
      'lo"}\n\n',
      'event: delta\ndata: {"text":" world"}\n\n',
      'event: done\ndata: {"runId":"run_1","summary":"all done"}\n\n',
    ];

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(stream, { status: 200 }))
    );

    const deltas: string[] = [];
    let donePayload: { runId: string; summary: string } | null = null;

    await streamAiText(
      { feature: "alerts" },
      {
        onDelta: (text) => deltas.push(text),
        onDone: (payload) => {
          donePayload = payload;
        },
      }
    );

    expect(deltas.join("")).toBe("Hello world");
    expect(donePayload).toEqual({
      runId: "run_1",
      summary: "all done",
    });
  });

  it("throws on non-ok responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("bad request", { status: 400 }))
    );

    await expect(streamAiText({ feature: "alerts" })).rejects.toThrow(
      "bad request"
    );
  });
});
