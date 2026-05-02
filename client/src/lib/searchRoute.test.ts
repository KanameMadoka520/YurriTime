import { describe, expect, it } from "vitest";
import { buildSearchCenterHref, parseSearchCenterRoute } from "./searchRoute";

describe("searchRoute", () => {
  it("parses q and legacy query route params", () => {
    expect(parseSearchCenterRoute("?q=%E7%BC%BA%E4%BA%A7%E7%89%A9")).toEqual({
      query: "缺产物",
    });
    expect(parseSearchCenterRoute("query=%E8%AF%81%E6%8D%AE")).toEqual({
      query: "证据",
    });
  });

  it("builds stable search center hrefs", () => {
    expect(buildSearchCenterHref()).toBe("/search");
    expect(buildSearchCenterHref({ query: "  " })).toBe("/search");
    expect(buildSearchCenterHref({ query: "证据缺口" })).toBe(
      "/search?q=%E8%AF%81%E6%8D%AE%E7%BC%BA%E5%8F%A3"
    );
  });
});
