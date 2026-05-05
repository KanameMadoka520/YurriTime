import { describe, expect, it } from "vitest";
import { buildReviewHref, parseReviewRoute } from "./reviewRoute";

describe("reviewRoute", () => {
  it("parses canonical review route params", () => {
    expect(
      parseReviewRoute(
        "?period=month&recordType=mood&fieldTrend=template_mood%3A%3Amood"
      )
    ).toEqual({
      period: "month",
      recordType: "mood",
      fieldTrend: "template_mood::mood",
    });
  });

  it("keeps legacy type and templateField aliases readable", () => {
    expect(
      parseReviewRoute(
        "?period=week&type=project&templateField=tpl%3A%3Astatus"
      )
    ).toEqual({
      period: "week",
      recordType: "project",
      fieldTrend: "tpl::status",
    });
  });

  it("builds a canonical review href with encoded field trends", () => {
    expect(
      buildReviewHref({
        period: "month",
        recordType: "mood",
        fieldTrend: "template_mood::mood",
      })
    ).toBe(
      "/review?period=month&recordType=mood&fieldTrend=template_mood%3A%3Amood"
    );
  });

  it("omits default record type and empty field trend", () => {
    expect(
      buildReviewHref({
        period: "week",
        recordType: "all",
        fieldTrend: "",
      })
    ).toBe("/review?period=week");
  });
});
