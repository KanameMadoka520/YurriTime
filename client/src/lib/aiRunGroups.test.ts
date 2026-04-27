import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { groupAiRunsByDate } from "./aiRunGroups";

function createRun(id: string, createdAt: string): AiRunRecord {
  return {
    id,
    feature: "review",
    status: "completed",
    createdAt,
    updatedAt: createdAt,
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

describe("groupAiRunsByDate", () => {
  it("groups runs by local date and sorts groups descending", () => {
    const groups = groupAiRunsByDate([
      createRun("run_1", "2026-04-10T08:00:00.000Z"),
      createRun("run_2", "2026-04-11T09:00:00.000Z"),
      createRun("run_3", "2026-04-11T12:00:00.000Z"),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]?.runs.map(run => run.id)).toEqual(["run_3", "run_2"]);
    expect(groups[1]?.runs.map(run => run.id)).toEqual(["run_1"]);
  });
});
