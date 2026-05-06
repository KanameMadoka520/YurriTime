import { describe, expect, it } from "vitest";
import { parseAiRunSourceFile } from "./aiRunSources";

describe("parseAiRunSourceFile", () => {
  it("extracts source file ids from all file-based run inputs", () => {
    expect(
      parseAiRunSourceFile({
        feature: "file-analysis",
        inputText: "file:12:总结文件",
      })
    ).toEqual({ fileId: 12, prompt: "总结文件", inputPrefix: "file" });
    expect(
      parseAiRunSourceFile({
        feature: "file-query",
        inputText: "file-query:12:这份 PDF 值得转成什么记录？",
      })
    ).toEqual({
      fileId: 12,
      prompt: "这份 PDF 值得转成什么记录？",
      inputPrefix: "file-query",
    });
    expect(
      parseAiRunSourceFile({
        feature: "file-record-preview",
        inputText: "file-record-preview:12:生成结构化记录",
      })
    ).toEqual({
      fileId: 12,
      prompt: "生成结构化记录",
      inputPrefix: "file-record-preview",
    });
    expect(
      parseAiRunSourceFile({
        feature: "file-workflow",
        inputText: "file-workflow:12:推进项目:保留冒号",
      })
    ).toEqual({
      fileId: 12,
      prompt: "推进项目:保留冒号",
      inputPrefix: "file-workflow",
    });
  });

  it("rejects malformed or non-file runs", () => {
    expect(
      parseAiRunSourceFile({
        feature: "file-analysis",
        inputText: "file:0:bad",
      })
    ).toBeNull();
    expect(
      parseAiRunSourceFile({
        feature: "file-analysis",
        inputText: "file: 12:bad",
      })
    ).toBeNull();
    expect(
      parseAiRunSourceFile({
        feature: "file-analysis",
        inputText: "file:12.5:bad",
      })
    ).toBeNull();
    expect(
      parseAiRunSourceFile({
        feature: "file-analysis",
        inputText: "file:9007199254740993:bad",
      })
    ).toBeNull();
    expect(
      parseAiRunSourceFile({
        feature: "file-analysis",
        inputText: "file-query:12:prefix mismatch",
      })
    ).toBeNull();
    expect(
      parseAiRunSourceFile({
        feature: "review",
        inputText: "week:复盘",
      })
    ).toBeNull();
  });
});
