import * as React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { Toaster } from "./sonner";

const mocks = vi.hoisted(() => ({
  user: { id: 1, name: "Alice" } as null | { id: number; name: string },
  themeValue: "dark" as string | null,
  invalidate: vi.fn(),
  saveTheme: vi.fn(),
  renderedTheme: null as null | string,
}));

vi.mock("sonner", () => ({
  Toaster: ({ theme }: { theme?: string }) => {
    mocks.renderedTheme = theme ?? null;
    return <div data-testid="sonner-theme">{theme ?? "missing"}</div>;
  },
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

describe("Toaster", () => {
  beforeEach(() => {
    mocks.user = { id: 1, name: "Alice" };
    mocks.themeValue = "dark";
    mocks.renderedTheme = null;
    mocks.invalidate.mockReset();
    mocks.saveTheme.mockReset();
    document.documentElement.className = "";
  });

  it("uses the app theme context instead of next-themes", async () => {
    render(
      <ThemeProvider defaultTheme="light" switchable>
        <Toaster />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("sonner-theme").textContent).toBe("dark");
    });

    expect(mocks.renderedTheme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
