import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useConsumeRouteQuery } from "./useConsumeRouteQuery";

describe("useConsumeRouteQuery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/test");
  });

  it("parses the current search and replaces the route when consume returns a target href", () => {
    const onConsume = vi.fn((_: URLSearchParams) => "/target");
    const replaceRoute = vi.fn();

    renderHook(() =>
      useConsumeRouteQuery({
        search: "?foo=bar&count=2",
        onConsume,
        replaceRoute,
      })
    );

    expect(onConsume).toHaveBeenCalledTimes(1);
    const params = onConsume.mock.calls[0]?.[0];
    expect(params?.get("foo")).toBe("bar");
    expect(params?.get("count")).toBe("2");
    expect(replaceRoute).toHaveBeenCalledWith("/target");
  });

  it("does not replace the route when consume returns null", () => {
    const replaceRoute = vi.fn();

    renderHook(() =>
      useConsumeRouteQuery({
        search: "?foo=bar",
        onConsume: () => null,
        replaceRoute,
      })
    );

    expect(replaceRoute).not.toHaveBeenCalled();
  });

  it("skips consuming when disabled", () => {
    const onConsume = vi.fn();

    renderHook(() =>
      useConsumeRouteQuery({
        search: "?foo=bar",
        enabled: false,
        onConsume,
      })
    );

    expect(onConsume).not.toHaveBeenCalled();
  });

  it("re-consumes when the search string changes", () => {
    const onConsume = vi.fn((_: URLSearchParams) => null);
    const { rerender } = renderHook(
      ({ search }) =>
        useConsumeRouteQuery({
          search,
          onConsume,
        }),
      {
        initialProps: {
          search: "?foo=bar",
        },
      }
    );

    rerender({
      search: "?foo=baz",
    });

    expect(onConsume).toHaveBeenCalledTimes(2);
    const latestParams = onConsume.mock.calls.at(-1)?.[0];
    expect(latestParams?.get("foo")).toBe("baz");
  });
});
