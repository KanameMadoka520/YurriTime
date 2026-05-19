export const DASHBOARD_SIDEBAR_WIDTH_SETTING_KEY = "sidebar-width";
export const DASHBOARD_SIDEBAR_OPEN_SETTING_KEY = "sidebar-open";
export const DASHBOARD_SIDEBAR_DEFAULT_WIDTH = 280;
export const DASHBOARD_SIDEBAR_MIN_WIDTH = 200;
export const DASHBOARD_SIDEBAR_MAX_WIDTH = 480;

export function clampDashboardSidebarWidth(value: number) {
  return Math.min(
    DASHBOARD_SIDEBAR_MAX_WIDTH,
    Math.max(DASHBOARD_SIDEBAR_MIN_WIDTH, Math.round(value))
  );
}

export function parseDashboardSidebarWidthSetting(value: string | null | undefined) {
  if (!value) return DASHBOARD_SIDEBAR_DEFAULT_WIDTH;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return DASHBOARD_SIDEBAR_DEFAULT_WIDTH;
  }
  return clampDashboardSidebarWidth(parsed);
}

export function parseDashboardSidebarOpenSetting(
  value: string | null | undefined
) {
  if (value === "false" || value === "0") return false;
  if (value === "true" || value === "1") return true;
  return true;
}
