import { describe, expect, it } from "vitest";
import {
  buildOperationsHealthHref,
  parseOperationsProjectId,
  parseOperationsProjectsSection,
} from "./operationsRoute";

describe("operationsRoute", () => {
  it("builds clean operations links with optional project return context", () => {
    expect(buildOperationsHealthHref()).toBe("/operations");
    expect(
      buildOperationsHealthHref({
        projectsSection: "automation",
      })
    ).toBe("/operations?projectsSection=automation");
    expect(
      buildOperationsHealthHref({
        projectId: 21,
        projectsSection: "automation",
      })
    ).toBe("/operations?projectId=21&projectsSection=automation");
  });

  it("parses supported project return context", () => {
    expect(parseOperationsProjectId("21")).toBe(21);
    expect(parseOperationsProjectId("0")).toBeNull();
    expect(parseOperationsProjectsSection("automation")).toBe("automation");
    expect(parseOperationsProjectsSection("other")).toBeNull();
  });
});
