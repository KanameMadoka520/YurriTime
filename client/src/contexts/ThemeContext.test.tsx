import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./ThemeContext";

const mocks = vi.hoisted(() => ({
  user: { id: 1, name: "Alice" } as null | { id: number; name: string },
  themeValue: "dark" as string | null,
  invalidate: vi.fn(),
  saveTheme: vi.fn(),
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.user,
    loading: false,
    error: null,
    isAuthenticated: Boolean(mocks.user),
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      settings: {
        get: {
          invalidate: mocks.invalidate,
        },
      },
    }),
    settings: {
      get: {
        useQuery: () => ({
          data: mocks.themeValue,
          isLoading: false,
        }),
      },
      set: {
        useMutation: () => ({
          mutate: mocks.saveTheme,
          isPending: false,
        }),
      },
    },
  },
}));

function ThemeConsumer() {
  const { theme, toggleTheme } = useTheme();
  return (
    <div>
      <div data-testid="theme-value">{theme}</div>
      <button type="button" onClick={() => toggleTheme?.()}>
        toggle-theme
      </button>
    </div>
  );
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    mocks.user = { id: 1, name: "Alice" };
    mocks.themeValue = "dark";
    mocks.invalidate.mockReset();
    mocks.saveTheme.mockReset();
    document.documentElement.className = "";
  });

  it("hydrates theme from per-user settings and persists toggle changes", async () => {
    render(
      <ThemeProvider defaultTheme="light" switchable>
        <ThemeConsumer />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("theme-value").textContent).toBe("dark");
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "toggle-theme" }));

    await waitFor(() => {
      expect(screen.getByTestId("theme-value").textContent).toBe("light");
    });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(mocks.saveTheme).toHaveBeenCalledWith({
      key: "theme",
      value: "light",
    });
  });
});
