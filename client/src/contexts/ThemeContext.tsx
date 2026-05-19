import React, { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { APP_THEME_SETTING_KEY, parseThemeSetting, type AppTheme } from "@/lib/themePreferences";
import { trpc } from "@/lib/trpc";

type Theme = AppTheme;

interface ThemeContextType {
  theme: Theme;
  toggleTheme?: () => void;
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
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [themeSettingValue, setThemeSettingValue] = useState<string | null>(null);

  useEffect(() => {
    if (!switchable) {
      setTheme(defaultTheme);
      setThemeHydrated(true);
      return;
    }

    if (!user) {
      setTheme(defaultTheme);
      setThemeHydrated(true);
      setThemeSettingValue(null);
      return;
    }

    if (themeSettingQuery.isLoading) return;
    setThemeSettingValue(themeSettingQuery.data ?? null);
    setTheme(parseThemeSetting(themeSettingQuery.data, defaultTheme));
    setThemeHydrated(true);
  }, [
    defaultTheme,
    switchable,
    themeSettingQuery.data,
    themeSettingQuery.isLoading,
    user,
  ]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }

  }, [theme]);

  useEffect(() => {
    if (!switchable || !user || !themeHydrated) return;
    if (themeSettingValue === theme) return;
    setThemeSettingValue(theme);
    saveThemeSettingMutation.mutate({
      key: APP_THEME_SETTING_KEY,
      value: theme,
    });
  }, [
    saveThemeSettingMutation,
    switchable,
    theme,
    themeHydrated,
    themeSettingValue,
    user,
  ]);

  const toggleTheme = switchable
    ? () => {
        setTheme(prev => (prev === "light" ? "dark" : "light"));
      }
    : undefined;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, switchable }}>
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
