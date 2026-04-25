import { describe, expect, it } from "vitest";
import {
  buildCustomRecordsHref,
  parseCustomRecordRouteId,
  parseCustomRecordsRoute,
} from "./recordsRoute";

describe("recordsRoute", () => {
  it("builds clean custom records hrefs", () => {
    expect(buildCustomRecordsHref()).toBe("/records");
    expect(
      buildCustomRecordsHref({
        recordId: 21,
      })
    ).toBe("/records?recordId=21");
    expect(
      buildCustomRecordsHref({
        createNew: true,
        type: "project",
        title: "项目目标页",
        unit: "score",
      })
    ).toBe(
      "/records?new=1&type=project&title=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5&unit=score"
    );
  });

  it("parses custom records route state", () => {
    expect(parseCustomRecordRouteId("21")).toBe(21);
    expect(parseCustomRecordRouteId("0")).toBeNull();
    expect(
      parseCustomRecordsRoute(
        "?new=1&type=project&title=%E9%A1%B9%E7%9B%AE&unit=score&recordId=21"
      )
    ).toMatchObject({
      createNew: true,
      type: "project",
      title: "项目",
      unit: "score",
      recordId: 21,
    });
  });
});
