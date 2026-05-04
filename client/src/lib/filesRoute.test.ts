import { describe, expect, it } from "vitest";
import {
  buildFileManagerHref,
  parseFileManagerRoute,
  parseFileManagerRouteId,
} from "./filesRoute";

describe("filesRoute", () => {
  it("builds clean file manager hrefs", () => {
    expect(buildFileManagerHref()).toBe("/files");
    expect(
      buildFileManagerHref({
        fileId: 7,
      })
    ).toBe("/files?fileId=7");
    expect(
      buildFileManagerHref({
        openUpload: true,
        category: "notes",
        notes: "weekly review",
      })
    ).toBe("/files?upload=1&category=notes&notes=weekly+review");
    expect(
      buildFileManagerHref({
        fileId: 7,
        intent: "analysis",
        prompt: "请总结文件内容",
      })
    ).toBe(
      "/files?fileId=7&intent=analysis&prompt=%E8%AF%B7%E6%80%BB%E7%BB%93%E6%96%87%E4%BB%B6%E5%86%85%E5%AE%B9"
    );
  });

  it("parses file manager route state", () => {
    expect(parseFileManagerRouteId("7")).toBe(7);
    expect(parseFileManagerRouteId("0")).toBeNull();
    expect(
      parseFileManagerRoute(
        "?upload=1&category=notes&notes=weekly+review&fileId=7"
      )
    ).toMatchObject({
      openUpload: true,
      category: "notes",
      notes: "weekly review",
      fileId: 7,
    });
    expect(
      parseFileManagerRoute(
        "?fileId=7&intent=workflow&prompt=%E6%A0%B9%E6%8D%AE%E8%AF%A5%E6%96%87%E4%BB%B6%E7%94%9F%E6%88%90%E6%8E%A8%E8%BF%9B%E7%9A%84%E5%B7%A5%E4%BD%9C%E6%B5%81"
      )
    ).toMatchObject({
      fileId: 7,
      intent: "workflow",
      prompt: "根据该文件生成推进的工作流",
    });
  });
});
