import { describe, expect, it } from "vitest";
import {
  DASHBOARD_SIDEBAR_DEFAULT_WIDTH,
  DASHBOARD_SIDEBAR_MAX_WIDTH,
  DASHBOARD_SIDEBAR_MIN_WIDTH,
  clampDashboardSidebarWidth,
  parseDashboardSidebarOpenSetting,
  parseDashboardSidebarWidthSetting,
} from "./dashboardLayoutPreferences";

describe("dashboardLayoutPreferences", () => {
  it("clamps sidebar width into the supported range", () => {
    expect(clampDashboardSidebarWidth(100)).toBe(DASHBOARD_SIDEBAR_MIN_WIDTH);
    expect(clampDashboardSidebarWidth(999)).toBe(DASHBOARD_SIDEBAR_MAX_WIDTH);
    expect(clampDashboardSidebarWidth(321.6)).toBe(322);
  });

  it("parses persisted sidebar width safely", () => {
    expect(parseDashboardSidebarWidthSetting(null)).toBe(
      DASHBOARD_SIDEBAR_DEFAULT_WIDTH
    );
    expect(parseDashboardSidebarWidthSetting("not-a-number")).toBe(
      DASHBOARD_SIDEBAR_DEFAULT_WIDTH
    );
    expect(parseDashboardSidebarWidthSetting("120")).toBe(
      DASHBOARD_SIDEBAR_MIN_WIDTH
    );
    expect(parseDashboardSidebarWidthSetting("600")).toBe(
      DASHBOARD_SIDEBAR_MAX_WIDTH
    );
    expect(parseDashboardSidebarWidthSetting("320")).toBe(320);
  });

  it("parses persisted sidebar open state safely", () => {
    expect(parseDashboardSidebarOpenSetting("false")).toBe(false);
    expect(parseDashboardSidebarOpenSetting("0")).toBe(false);
    expect(parseDashboardSidebarOpenSetting("true")).toBe(true);
    expect(parseDashboardSidebarOpenSetting("1")).toBe(true);
    expect(parseDashboardSidebarOpenSetting(null)).toBe(true);
    expect(parseDashboardSidebarOpenSetting("unexpected")).toBe(true);
  });
});
