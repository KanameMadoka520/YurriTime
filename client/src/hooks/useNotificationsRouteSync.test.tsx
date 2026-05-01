import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let currentLocation = "/notifications";

vi.mock("wouter", () => ({
  useLocation: () => [currentLocation, vi.fn()] as const,
}));

import { useNotificationsRouteSync } from "./useNotificationsRouteSync";

describe("useNotificationsRouteSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentLocation = "/notifications";
    window.history.replaceState({}, "", "/notifications");
  });

  it("hydrates scope, project filter, and highlight id from the url and consumes notificationId", async () => {
    window.history.replaceState(
      {},
      "",
      "/notifications?scope=failed&projectId=21&notificationId=automation-failed%3Ajob_1"
    );

    const { result } = renderHook(() => useNotificationsRouteSync());

    await waitFor(() => {
      expect(result.current.scope).toBe("failed");
    });

    expect(result.current.projectFilterId).toBe(21);
    expect(result.current.highlightNotificationId).toBe(
      "automation-failed:job_1"
    );
    expect(window.location.search).toBe("?scope=failed&projectId=21");
  });

  it("writes the canonical notifications href when scope or project filter changes after hydration", async () => {
    const { result } = renderHook(() => useNotificationsRouteSync());

    await waitFor(() => {
      expect(result.current.scope).toBe("all");
    });

    act(() => {
      result.current.setScope("skipped");
      result.current.setProjectFilterId(22);
    });

    await waitFor(() => {
      expect(window.location.search).toBe("?scope=skipped&projectId=22");
    });
  });

  it("re-hydrates state when browser history changes via popstate", async () => {
    const { result } = renderHook(() => useNotificationsRouteSync());

    await waitFor(() => {
      expect(result.current.scope).toBe("all");
    });

    act(() => {
      window.history.pushState(
        {},
        "",
        "/notifications?scope=completed&projectId=8"
      );
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    await waitFor(() => {
      expect(result.current.scope).toBe("completed");
    });

    expect(result.current.projectFilterId).toBe(8);
    expect(result.current.highlightNotificationId).toBeNull();
  });

  it("does not clear the canonical search on first hydration when notificationId is absent", async () => {
    window.history.replaceState(
      {},
      "",
      "/notifications?scope=skipped&projectId=21"
    );

    const { result } = renderHook(() => useNotificationsRouteSync());

    await waitFor(() => {
      expect(result.current.scope).toBe("skipped");
    });

    expect(result.current.projectFilterId).toBe(21);
    expect(window.location.search).toBe("?scope=skipped&projectId=21");
  });
});
