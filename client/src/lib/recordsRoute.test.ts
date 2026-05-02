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
        value: 70,
        unit: "score",
        tags: ["ai", "plan-evidence"],
        notes: "补充执行证据",
      })
    ).toBe(
      "/records?new=1&type=project&title=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5&value=70&unit=score&tags=ai%2C+plan-evidence&notes=%E8%A1%A5%E5%85%85%E6%89%A7%E8%A1%8C%E8%AF%81%E6%8D%AE"
    );
  });

  it("parses custom records route state", () => {
    expect(parseCustomRecordRouteId("21")).toBe(21);
    expect(parseCustomRecordRouteId("0")).toBeNull();
    expect(
      parseCustomRecordsRoute(
        "?new=1&type=project&title=%E9%A1%B9%E7%9B%AE&value=88&unit=score&tags=ai%2Cplan-evidence&notes=%E8%AF%81%E6%8D%AE&recordId=21"
      )
    ).toMatchObject({
      createNew: true,
      type: "project",
      title: "项目",
      value: "88",
      unit: "score",
      tags: "ai,plan-evidence",
      notes: "证据",
      recordId: 21,
    });
  });
});
