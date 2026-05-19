import * as React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardLayout from "./DashboardLayout";

const mocks = vi.hoisted(() => ({
  user: {
    id: 1,
    name: "Alice",
    email: "alice@example.test",
  } as null | { id: number; name: string; email: string },
  sidebarWidthSetting: "320" as string | null,
  sidebarOpenSetting: "false" as string | null,
  invalidate: vi.fn(),
  saveSetting: vi.fn(),
  setLocation: vi.fn(),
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
        useQuery: (input: { key: string }) => ({
          data:
            input.key === "sidebar-width"
              ? mocks.sidebarWidthSetting
              : input.key === "sidebar-open"
                ? mocks.sidebarOpenSetting
                : null,
          isLoading: false,
        }),
      },
      set: {
        useMutation: () => ({
          mutate: mocks.saveSetting,
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/hooks/useMobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/", mocks.setLocation],
}));

vi.mock("./DashboardLayoutSkeleton", () => ({
  DashboardLayoutSkeleton: () => <div>layout-skeleton</div>,
}));

vi.mock("@/components/ui/sidebar", async () => {
  const React = await import("react");

  type SidebarState = "expanded" | "collapsed";
  const SidebarContext = React.createContext<{
    state: SidebarState;
    open: boolean;
    setOpen: (open: boolean) => void;
    openMobile: boolean;
    setOpenMobile: (open: boolean) => void;
    isMobile: boolean;
    toggleSidebar: () => void;
  } | null>(null);

  return {
    SidebarProvider: ({
      children,
      open = true,
      onOpenChange,
      style,
    }: {
      children: React.ReactNode;
      open?: boolean;
      onOpenChange?: (open: boolean) => void;
      style?: React.CSSProperties;
    }) => {
      const contextValue = {
        state: open ? ("expanded" as const) : ("collapsed" as const),
        open,
        setOpen: onOpenChange ?? vi.fn(),
        openMobile: false,
        setOpenMobile: vi.fn(),
        isMobile: false,
        toggleSidebar: () => onOpenChange?.(!open),
      };

      return (
        <SidebarContext.Provider value={contextValue}>
          <div
            data-testid="mock-sidebar-provider"
            data-open={String(open)}
            style={style}
          >
            {children}
          </div>
        </SidebarContext.Provider>
      );
    },
    Sidebar: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarHeader: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarContent: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarFooter: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarInset: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarMenu: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarMenuItem: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SidebarMenuButton: ({
      children,
      onClick,
    }: {
      children: React.ReactNode;
      onClick?: () => void;
    }) => (
      <button type="button" onClick={onClick}>
        {children}
      </button>
    ),
    SidebarTrigger: () => <button type="button">trigger</button>,
    useSidebar: () => {
      const value = React.useContext(SidebarContext);
      if (!value) {
        throw new Error("useSidebar must be used within a SidebarProvider.");
      }
      return value;
    },
  };
});

describe("DashboardLayout", () => {
  beforeEach(() => {
    mocks.user = {
      id: 1,
      name: "Alice",
      email: "alice@example.test",
    };
    mocks.sidebarWidthSetting = "320";
    mocks.sidebarOpenSetting = "false";
    mocks.invalidate.mockReset();
    mocks.saveSetting.mockReset();
    mocks.setLocation.mockReset();
  });

  it("hydrates sidebar width and open state from per-user settings", async () => {
    render(
      <DashboardLayout>
        <div>dashboard-content</div>
      </DashboardLayout>
    );

    const provider = await screen.findByTestId("mock-sidebar-provider");
    expect(provider.getAttribute("data-open")).toBe("false");
    expect(provider.getAttribute("style")).toContain("--sidebar-width: 320px");
    expect(mocks.saveSetting).not.toHaveBeenCalled();
  });

  it("persists default sidebar preferences when settings are missing", async () => {
    mocks.sidebarWidthSetting = null;
    mocks.sidebarOpenSetting = null;

    render(
      <DashboardLayout>
        <div>dashboard-content</div>
      </DashboardLayout>
    );

    await waitFor(() => {
      expect(mocks.saveSetting).toHaveBeenCalledTimes(2);
    });
    expect(mocks.saveSetting.mock.calls).toEqual(
      expect.arrayContaining([
        [
          {
            key: "sidebar-width",
            value: "280",
          },
        ],
        [
          {
            key: "sidebar-open",
            value: "true",
          },
        ],
      ])
    );
  });
});
