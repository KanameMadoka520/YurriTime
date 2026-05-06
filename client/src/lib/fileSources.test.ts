import { describe, expect, it } from "vitest";
import {
  formatAiArtifactSourceNote,
  parseAiArtifactFileSource,
  parseAiArtifactSource,
} from "./fileSources";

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

  it("does not classify normal notes that happen to contain source-like fields", () => {
    expect(
      parseAiArtifactFileSource("人工排查记录\nrunId=run_manual，step=1")
    ).toBeNull();
    expect(
      parseAiArtifactFileSource(
        "普通备注：runId=run_manual，feature=file-workflow，step=1，title=误判"
      )
    ).toBeNull();
  });

  it("formats source metadata so parser can recover values with separators", () => {
    const note = formatAiArtifactSourceNote({
      runId: "run_123",
      feature: "workflow",
      step: 1,
      title: "摘要，复盘\n下一步",
    });

    expect(parseAiArtifactSource(note)).toEqual({
      runId: "run_123",
      feature: "workflow",
      step: 1,
      title: "摘要 复盘 下一步",
    });
  });
});
