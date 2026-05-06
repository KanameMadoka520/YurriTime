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
      preset: "",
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
      preset: "",
    });
  });

  it("parses preset ids while keeping canonical route params", () => {
    expect(
      parseReviewRoute(
        "?period=month&recordType=mood&fieldTrend=template_mood%3A%3Amood&preset=weekly-mood"
      )
    ).toEqual({
      period: "month",
      recordType: "mood",
      fieldTrend: "template_mood::mood",
      preset: "weekly-mood",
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

  it("builds preset-aware review hrefs", () => {
    expect(
      buildReviewHref({
        period: "week",
        recordType: "all",
        fieldTrend: "",
        preset: "weekly-overview",
      })
    ).toBe("/review?period=week&preset=weekly-overview");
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
