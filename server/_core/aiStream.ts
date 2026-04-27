import type { Express, Request, Response } from "express";
import { z } from "zod";
import { authenticateIncomingRequest } from "./context";
import * as ai from "../ai";

const requestSchema = z.discriminatedUnion("feature", [
  z.object({
    feature: z.literal("review"),
    period: z.enum(["week", "month"]),
    focus: z.string().trim().max(500).optional(),
  }),
  z.object({
    feature: z.literal("memory-query"),
    question: z.string().trim().min(1).max(2000),
  }),
  z.object({
    feature: z.literal("alerts"),
  }),
  z.object({
    feature: z.literal("file-analysis"),
    fileId: z.number().int().positive(),
    prompt: z.string().trim().max(1000).optional(),
  }),
  z.object({
    feature: z.literal("file-query"),
    fileId: z.number().int().positive(),
    question: z.string().trim().min(1).max(2000),
  }),
]);

function writeSse(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

async function parseBody(req: Request) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf-8");
  return raw ? JSON.parse(raw) : {};
}

export function registerAiStreamRoutes(app: Express) {
  app.post("/api/ai/stream", async (req, res) => {
    const user = await authenticateIncomingRequest(req);
    if (!user) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    let input: z.infer<typeof requestSchema>;
    try {
      input = requestSchema.parse(await parseBody(req));
    } catch (error) {
      res.status(400).json({
        message: error instanceof Error ? error.message : "Invalid request",
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const onDelta = async (delta: string) => {
      writeSse(res, "delta", { text: delta });
    };

    try {
      switch (input.feature) {
        case "review": {
          const result = await ai.streamAiReview(
            user.id,
            { period: input.period, focus: input.focus },
            onDelta
          );
          writeSse(res, "done", {
            runId: result.run.id,
            summary: result.run.summary,
          });
          break;
        }
        case "memory-query": {
          const result = await ai.streamAiMemoryQuestion(
            user.id,
            input.question,
            onDelta
          );
          writeSse(res, "done", {
            runId: result.run.id,
            summary: result.run.summary,
          });
          break;
        }
        case "alerts": {
          const result = await ai.streamAiAlerts(user.id, onDelta);
          writeSse(res, "done", {
            runId: result.run.id,
            summary: result.run.summary,
          });
          break;
        }
        case "file-analysis": {
          const result = await ai.streamAiFileAnalysis(
            user.id,
            { fileId: input.fileId, prompt: input.prompt },
            onDelta
          );
          writeSse(res, "done", {
            runId: result.run.id,
            summary: result.run.summary,
          });
          break;
        }
        case "file-query": {
          const result = await ai.streamAiFileQuestion(
            user.id,
            { fileId: input.fileId, question: input.question },
            onDelta
          );
          writeSse(res, "done", {
            runId: result.run.id,
            summary: result.run.summary,
          });
          break;
        }
      }
    } catch (error) {
      writeSse(res, "error", {
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      res.end();
    }
  });
}
