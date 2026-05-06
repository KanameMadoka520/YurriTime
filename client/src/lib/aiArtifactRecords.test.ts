import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  buildAiArtifactRecordPayload,
  parseAiArtifactRecordSource,
  stripAiArtifactRecordSourceLine,
} from "./aiArtifactRecords";

function createRun(overrides: Partial<AiRunRecord> = {}): AiRunRecord {
  return {
    id: "run_record_artifact",
    feature: "file-workflow",
    status: "completed",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:01:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "file-workflow:7:推进文件",
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [
      { title: "摘要", content: "第一段" },
      { title: "执行计划", content: "第二段" },
    ],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4.1-mini",
      configFingerprint: "test",
    },
    ...overrides,
  };
}

describe("buildAiArtifactRecordPayload", () => {
  it("keeps artifact content while adding traceable source metadata", () => {
    const payload = buildAiArtifactRecordPayload({
      run: createRun(),
      title: "执行计划",
      content: "第二段",
    });

    expect(payload.recordType).toBe("ai-artifact");
    expect(payload.title).toContain("执行计划");
    expect(payload.tags).toContain("file-workflow");
    expect(payload.tags).toContain("run:run_record_artifact");
    expect(payload.notes).toContain("runId=run_record_artifact");
    expect(payload.notes).toContain("step=2");
    expect(payload.notes).toContain("\n\n第二段");
    expect(parseAiArtifactRecordSource(payload.notes)).toEqual({
      runId: "run_record_artifact",
      feature: "file-workflow",
      step: 2,
      title: "执行计划",
    });
    expect(stripAiArtifactRecordSourceLine(payload.notes)).toBe("第二段");
  });

  it("leaves normal notes untouched when no artifact source exists", () => {
    expect(stripAiArtifactRecordSourceLine("普通记录\n第二行")).toBe(
      "普通记录\n第二行"
    );
  });
});
