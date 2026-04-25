import { describe, expect, it } from "vitest";
import {
  buildAlgorithmTrainingHref,
  parseAlgorithmTrainingRoute,
  parseAlgorithmTrainingRouteId,
  parseAlgorithmTrainingTab,
} from "./algorithmRoute";

describe("algorithmRoute", () => {
  it("builds clean algorithm training hrefs", () => {
    expect(buildAlgorithmTrainingHref()).toBe("/algorithm");
    expect(
      buildAlgorithmTrainingHref({
        tab: "overview",
      })
    ).toBe("/algorithm?tab=overview");
    expect(
      buildAlgorithmTrainingHref({
        contestId: 21,
      })
    ).toBe("/algorithm?tab=contests&contestId=21");
    expect(
      buildAlgorithmTrainingHref({
        problemId: 34,
      })
    ).toBe("/algorithm?tab=problems&problemId=34");
  });

  it("parses algorithm training route state", () => {
    expect(parseAlgorithmTrainingRouteId("7")).toBe(7);
    expect(parseAlgorithmTrainingRouteId("0")).toBeNull();
    expect(parseAlgorithmTrainingTab("problems")).toBe("problems");
    expect(parseAlgorithmTrainingTab("invalid")).toBeNull();
    expect(
      parseAlgorithmTrainingRoute("?tab=contests&contestId=21&problemId=34")
    ).toMatchObject({
      tab: "contests",
      contestId: 21,
      problemId: 34,
    });
  });
});
