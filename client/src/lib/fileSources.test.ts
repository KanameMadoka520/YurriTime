import { describe, expect, it } from "vitest";
import { parseAiArtifactFileSource } from "./fileSources";

describe("parseAiArtifactFileSource", () => {
  it("extracts AI artifact source metadata from upload notes", () => {
    expect(
      parseAiArtifactFileSource(
        "AI 运行产物：runId=run_123，feature=file-workflow，step=2，title=执行摘要"
      )
    ).toEqual({
      runId: "run_123",
      feature: "file-workflow",
      step: 2,
      title: "执行摘要",
    });
  });

  it("returns null when no run id is present", () => {
    expect(parseAiArtifactFileSource("普通附件备注")).toBeNull();
    expect(parseAiArtifactFileSource(null)).toBeNull();
  });
});
