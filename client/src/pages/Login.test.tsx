import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Login from "./Login";

const mocks = vi.hoisted(() => ({
  authUser: null as null | { id: number; username: string },
  authMode: { localServerMode: true } as { localServerMode: boolean },
  localUsers: [] as Array<{ username: string; name: string }>,
  invalidateAuthMe: vi.fn(async () => undefined),
  invalidateAuthLocalUsers: vi.fn(async () => undefined),
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.authUser,
    loading: false,
  }),
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) =>
          React.createElement("div", props, children),
    }
  ),
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: {
        me: { invalidate: mocks.invalidateAuthMe },
        localUsers: { invalidate: mocks.invalidateAuthLocalUsers },
      },
    }),
    auth: {
      mode: {
        useQuery: () => ({
          data: mocks.authMode,
        }),
      },
      localUsers: {
        useQuery: () => ({
          data: mocks.localUsers,
          isLoading: false,
        }),
      },
      localLogin: {
        useMutation: () => ({
          mutateAsync: vi.fn(async () => undefined),
          isPending: false,
        }),
      },
      localRegister: {
        useMutation: () => ({
          mutateAsync: vi.fn(async () => undefined),
          isPending: false,
        }),
      },
    },
  },
}));

describe("Login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authUser = null;
    mocks.authMode = { localServerMode: true };
    mocks.localUsers = [];
  });

  it("shows a first-run local guidance card when no local accounts exist", () => {
    render(<Login />);

    const guidance = screen.getByTestId("local-mode-guidance");
    expect(guidance.textContent).toContain("首次使用建议");
    expect(guidance.textContent).toContain("还没有本地账户");
    expect(guidance.textContent).toContain("自动成为管理员");
    expect(guidance.textContent).toContain("本地安全基线");
    expect(guidance.textContent).toContain("创建第一次完整快照");
  });

  it("switches the local guidance once accounts already exist", () => {
    mocks.localUsers = [{ username: "alice", name: "Alice" }];

    render(<Login />);

    const guidance = screen.getByTestId("local-mode-guidance");
    expect(guidance.textContent).toContain("登录后建议");
    expect(guidance.textContent).toContain("当前已经存在 1 个本地账户");
    expect(guidance.textContent).toContain("检查本地路径与快照状态");
  });

  it("explains service-mode login requirements when local mode is disabled", () => {
    mocks.authMode = { localServerMode: false };

    render(<Login />);

    const guidance = screen.getByTestId("server-mode-guidance");
    expect(guidance.textContent).toContain("服务端模式说明");
    expect(guidance.textContent).toContain("优先通过 OAuth 登录");
    expect(guidance.textContent).toContain("本地开发登录");
    expect(
      screen.getByRole("button", { name: "OAuth 登录" }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByText(/未检测到 `VITE_OAUTH_PORTAL_URL` \/ `VITE_APP_ID`/)
    ).toBeTruthy();
  });
});
