import { describe, expect, it } from "vitest";
import { buildSearchCenterHref, parseSearchCenterRoute } from "./searchRoute";

describe("searchRoute", () => {
  it("parses q and legacy query route params", () => {
    expect(parseSearchCenterRoute("?q=%E7%BC%BA%E4%BA%A7%E7%89%A9")).toEqual({
      query: "缺产物",
      section: null,
      view: "all",
    });
    expect(parseSearchCenterRoute("query=%E8%AF%81%E6%8D%AE")).toEqual({
      query: "证据",
      section: null,
      view: "all",
    });
    expect(parseSearchCenterRoute("?q=run&section=runs")).toEqual({
      query: "run",
      section: "runs",
      view: "section",
    });
    expect(
      parseSearchCenterRoute(
        "?q=%E7%BC%BA%E9%AA%8C%E8%AF%81&section=evidence-gaps"
      )
    ).toEqual({
      query: "缺验证",
      section: "evidence-gaps",
      view: "section",
    });
    expect(parseSearchCenterRoute("?section=recent-files")).toEqual({
      query: "",
      section: "recent-files",
      view: "section",
    });
    expect(parseSearchCenterRoute("?q=run&section=unsafe")).toEqual({
      query: "run",
      section: null,
      view: "all",
    });
  });

  it("builds stable search center hrefs", () => {
    expect(buildSearchCenterHref()).toBe("/search");
    expect(buildSearchCenterHref({ query: "  " })).toBe("/search");
    expect(buildSearchCenterHref({ query: "证据缺口" })).toBe(
      "/search?q=%E8%AF%81%E6%8D%AE%E7%BC%BA%E5%8F%A3"
    );
    expect(buildSearchCenterHref({ query: "AI", section: "runs" })).toBe(
      "/search?q=AI&section=runs"
    );
    expect(buildSearchCenterHref({ section: "recent-files" })).toBe(
      "/search?section=recent-files"
    );
    expect(
      buildSearchCenterHref({ query: "缺验证", section: "evidence-gaps" })
    ).toBe("/search?q=%E7%BC%BA%E9%AA%8C%E8%AF%81&section=evidence-gaps");
  });
});
