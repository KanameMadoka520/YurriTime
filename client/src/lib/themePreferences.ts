export type AppTheme = "light" | "dark";
export type AppThemeMode = "system" | "light" | "dark";

export const APP_THEME_SETTING_KEY = "theme";

export function parseThemeSetting(
  value: string | null | undefined,
  fallback: AppTheme
): AppTheme {
  return value === "dark" || value === "light" ? value : fallback;
}

export function parseThemeModeSetting(
  value: string | null | undefined
): AppThemeMode {
  if (value === "system" || value === "light" || value === "dark") return value;
  return "system";
}

export function resolveSystemTheme(): AppTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}
