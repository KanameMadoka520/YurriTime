import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  APP_THEME_SETTING_KEY,
  parseThemeModeSetting,
  resolveSystemTheme,
  type AppTheme,
  type AppThemeMode,
} from "@/lib/themePreferences";
import { trpc } from "@/lib/trpc";

type Theme = AppTheme;

interface ThemeContextType {
  /** Resolved theme actually applied to <html>; one of "light" | "dark". */
  theme: Theme;
  /** Selected mode the user picked; "system" follows the OS preference. */
  mode: AppThemeMode;
  /** Toggle between light and dark; switches mode away from "system". */
  toggleTheme?: () => void;
  /** Explicitly choose a mode (system | light | dark). */
  setMode?: (mode: AppThemeMode) => void;
  switchable: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  switchable?: boolean;
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  switchable = false,
}: ThemeProviderProps) {
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const themeSettingQuery = trpc.settings.get.useQuery(
    { key: APP_THEME_SETTING_KEY },
    {
      enabled: switchable && Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const saveThemeSettingMutation = trpc.settings.set.useMutation({
    onSuccess: async () => {
      await utils.settings.get.invalidate({ key: APP_THEME_SETTING_KEY });
    },
  });

  const [mode, setModeState] = useState<AppThemeMode>(defaultTheme);
  const [systemTheme, setSystemTheme] = useState<AppTheme>(() => resolveSystemTheme());
  const [hydrated, setHydrated] = useState(false);
  const [persistedValue, setPersistedValue] = useState<string | null>(null);

  /* Listen to OS-level color scheme changes when the user picked "system". */
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  /* Hydrate the user's persisted preference from settings. */
  useEffect(() => {
    if (!switchable) {
      setModeState(defaultTheme);
      setHydrated(true);
      return;
    }
    if (!user) {
      setModeState(defaultTheme);
      setHydrated(true);
      setPersistedValue(null);
      return;
    }
    if (themeSettingQuery.isLoading) return;
    setPersistedValue(themeSettingQuery.data ?? null);
    setModeState(parseThemeModeSetting(themeSettingQuery.data));
    setHydrated(true);
  }, [
    defaultTheme,
    switchable,
    themeSettingQuery.data,
    themeSettingQuery.isLoading,
    user,
  ]);

  const resolvedTheme: AppTheme = mode === "system" ? systemTheme : mode;

  /* Apply resolved theme to <html>. */
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.dataset.theme = resolvedTheme;
    root.dataset.themeMode = mode;
  }, [mode, resolvedTheme]);

  /* Persist whenever the user changes mode (after hydration). */
  useEffect(() => {
    if (!switchable || !user || !hydrated) return;
    if (persistedValue === mode) return;
    setPersistedValue(mode);
    saveThemeSettingMutation.mutate({
      key: APP_THEME_SETTING_KEY,
      value: mode,
    });
  }, [hydrated, mode, persistedValue, saveThemeSettingMutation, switchable, user]);

  const setMode = useCallback(
    (next: AppThemeMode) => setModeState(next),
    []
  );

  const toggleTheme = useMemo(
    () =>
      switchable
        ? () => {
            setModeState(prev => {
              const current: AppTheme =
                prev === "system" ? systemTheme : prev;
              return current === "light" ? "dark" : "light";
            });
          }
        : undefined,
    [switchable, systemTheme]
  );

  const value = useMemo<ThemeContextType>(
    () => ({
      theme: resolvedTheme,
      mode,
      toggleTheme,
      setMode: switchable ? setMode : undefined,
      switchable,
    }),
    [mode, resolvedTheme, setMode, switchable, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
