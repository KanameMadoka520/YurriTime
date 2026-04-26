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
  });

  it("parses file manager route state", () => {
    expect(parseFileManagerRouteId("7")).toBe(7);
    expect(parseFileManagerRouteId("0")).toBeNull();
    expect(
      parseFileManagerRoute("?upload=1&category=notes&notes=weekly+review&fileId=7")
    ).toMatchObject({
      openUpload: true,
      category: "notes",
      notes: "weekly review",
      fileId: 7,
    });
  });
});
