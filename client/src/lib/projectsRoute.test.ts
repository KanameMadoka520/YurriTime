import { describe, expect, it } from "vitest";
import {
  buildProjectsHubHref,
  parseProjectHubProjectId,
  parseProjectsHubSection,
} from "./projectsRoute";

describe("projectsRoute", () => {
  it("parses valid project ids", () => {
    expect(parseProjectHubProjectId("21")).toBe(21);
    expect(parseProjectHubProjectId(" 34 ")).toBe(34);
  });

  it("rejects invalid project ids", () => {
    expect(parseProjectHubProjectId(null)).toBeNull();
    expect(parseProjectHubProjectId("")).toBeNull();
    expect(parseProjectHubProjectId("0")).toBeNull();
    expect(parseProjectHubProjectId("-1")).toBeNull();
    expect(parseProjectHubProjectId("abc")).toBeNull();
  });

  it("parses valid projects hub sections", () => {
    expect(parseProjectsHubSection("automation")).toBe("automation");
    expect(parseProjectsHubSection(" automation ")).toBe("automation");
  });

  it("rejects invalid projects hub sections", () => {
    expect(parseProjectsHubSection(null)).toBeNull();
    expect(parseProjectsHubSection("")).toBeNull();
    expect(parseProjectsHubSection("board")).toBeNull();
  });

  it("builds clean projects hub hrefs", () => {
    expect(buildProjectsHubHref()).toBe("/projects");
    expect(buildProjectsHubHref({ projectId: null })).toBe("/projects");
    expect(buildProjectsHubHref({ section: "automation" })).toBe(
      "/projects?section=automation"
    );
    expect(buildProjectsHubHref({ projectId: 21 })).toBe(
      "/projects?projectId=21"
    );
    expect(
      buildProjectsHubHref({
        projectId: 21,
        section: "automation",
      })
    ).toBe("/projects?projectId=21&section=automation");
  });
});
