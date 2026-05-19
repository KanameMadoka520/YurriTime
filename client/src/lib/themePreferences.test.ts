import { describe, expect, it } from "vitest";
import { parseThemeSetting } from "./themePreferences";

describe("themePreferences", () => {
  it("parses supported theme values and falls back safely", () => {
    expect(parseThemeSetting("dark", "light")).toBe("dark");
    expect(parseThemeSetting("light", "dark")).toBe("light");
    expect(parseThemeSetting("system", "light")).toBe("light");
    expect(parseThemeSetting(null, "dark")).toBe("dark");
  });
});
