export type AppTheme = "light" | "dark";

export const APP_THEME_SETTING_KEY = "theme";

export function parseThemeSetting(
  value: string | null | undefined,
  fallback: AppTheme
): AppTheme {
  return value === "dark" || value === "light" ? value : fallback;
}
