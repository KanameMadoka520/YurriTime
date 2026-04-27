import { describe, expect, it } from "vitest";
import type { AiRunRecord, AiRunStatus } from "@shared/ai";
import { getAiPreviewQueueState } from "./aiPreviewQueue";

function createRun(id: string, status: AiRunStatus): AiRunRecord {
  return {
    id,
    feature: "review",
    status,
    createdAt: `2026-04-12T00:00:${id.slice(-1)}.000Z`,
    updatedAt: `2026-04-12T00:00:${id.slice(-1)}.000Z`,
    confirmedAt: null,
    undoneAt: null,
    inputText: "",
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
  };
}

describe("getAiPreviewQueueState", () => {
  it("falls back to the first pending preview when no active run is selected", () => {
    const queue = getAiPreviewQueueState(
      [
        createRun("run_1", "preview_ready"),
        createRun("run_2", "completed"),
        createRun("run_3", "preview_ready"),
      ],
      null
    );

    expect(queue.activePreview?.id).toBe("run_1");
    expect(queue.position).toBe(1);
    expect(queue.total).toBe(2);
    expect(queue.remainingCount).toBe(1);
    expect(queue.nextPreview?.id).toBe("run_3");
  });

  it("keeps the selected preview position and computes the next preview after it", () => {
    const queue = getAiPreviewQueueState(
      [
        createRun("run_1", "preview_ready"),
        createRun("run_2", "preview_ready"),
        createRun("run_3", "preview_ready"),
      ],
      "run_2"
    );

    expect(queue.activePreview?.id).toBe("run_2");
    expect(queue.position).toBe(2);
    expect(queue.total).toBe(3);
    expect(queue.remainingCount).toBe(1);
    expect(queue.nextPreview?.id).toBe("run_3");
  });

  it("falls back to the queue head when the selected run is no longer pending approval", () => {
    const queue = getAiPreviewQueueState(
      [
        createRun("run_1", "preview_ready"),
        createRun("run_2", "applied"),
        createRun("run_3", "preview_ready"),
      ],
      "run_2"
    );

    expect(queue.activePreview?.id).toBe("run_1");
    expect(queue.position).toBe(1);
    expect(queue.total).toBe(2);
    expect(queue.remainingCount).toBe(1);
    expect(queue.nextPreview?.id).toBe("run_3");
  });
});
