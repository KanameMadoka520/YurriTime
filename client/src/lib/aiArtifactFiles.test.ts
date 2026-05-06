import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { buildAiArtifactFileUploadInput } from "./aiArtifactFiles";

function createRun(overrides: Partial<AiRunRecord> = {}): AiRunRecord {
  return {
    id: "run_file_artifact",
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

describe("buildAiArtifactFileUploadInput", () => {
  it("builds a stable markdown upload input with run and step metadata", () => {
    const result = buildAiArtifactFileUploadInput({
      run: createRun(),
      title: "执行计划",
      content: "第二段",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.input.filename).toContain("step-2");
    expect(result.input.filename).toContain("run_file_artifact");
    expect(result.input.mimeType).toBe("text/markdown");
    expect(result.input.category).toBe("ai-artifact");
    expect(result.input.notes).toContain("runId=run_file_artifact");
    expect(result.input.notes).toContain("step=2");
    expect(
      Buffer.from(result.input.base64Data, "base64").toString("utf-8")
    ).toContain("## 内容\n\n第二段");
  });

  it("rejects artifacts larger than the upload limit", () => {
    const result = buildAiArtifactFileUploadInput({
      run: createRun(),
      title: "超大产物",
      content: "x".repeat(31 * 1024 * 1024),
    });

    expect(result).toMatchObject({
      ok: false,
      error: "步骤内容过大：请保存 30MB 以内的 AI 产物文件",
    });
  });
});
