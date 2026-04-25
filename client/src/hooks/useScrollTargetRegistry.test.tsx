import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollTargetRegistry } from "./useScrollTargetRegistry";

function createScrollTarget(id: string, visible: boolean) {
  const element = document.createElement("div");
  element.id = id;
  element.scrollIntoView = vi.fn();
  Object.defineProperty(element, "getClientRects", {
    configurable: true,
    value: () => ({
      length: visible ? 1 : 0,
      item: () => null,
      [Symbol.iterator]: function* iterator() {},
    }),
  });
  return element;
}

describe("useScrollTargetRegistry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers a target and scrolls to it by key", () => {
    const { result } = renderHook(() =>
      useScrollTargetRegistry<string, HTMLDivElement>()
    );
    const target = createScrollTarget("record-21", true);

    result.current.registerScrollTarget("record-21")(target);
    const didScroll = result.current.scrollToTarget("record-21", {
      behavior: "smooth",
      block: "center",
    });

    expect(didScroll).toBe(true);
    expect(target.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
  });

  it("returns false when no target is registered for the requested key", () => {
    const { result } = renderHook(() =>
      useScrollTargetRegistry<string, HTMLDivElement>()
    );

    expect(result.current.scrollToTarget("missing")).toBe(false);
  });

  it("prefers a visible target when multiple keys are provided", () => {
    const { result } = renderHook(() =>
      useScrollTargetRegistry<string, HTMLDivElement>()
    );
    const hiddenTarget = createScrollTarget("mobile-21", false);
    const visibleTarget = createScrollTarget("desktop-21", true);

    result.current.registerScrollTarget("mobile-21")(hiddenTarget);
    result.current.registerScrollTarget("desktop-21")(visibleTarget);

    const didScroll = result.current.scrollToTarget(
      ["mobile-21", "desktop-21"],
      {
        behavior: "smooth",
      }
    );

    expect(didScroll).toBe(true);
    expect(hiddenTarget.scrollIntoView).not.toHaveBeenCalled();
    expect(visibleTarget.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
    });
  });

  it("falls back to the first registered target when none are visible", () => {
    const { result } = renderHook(() =>
      useScrollTargetRegistry<string, HTMLDivElement>()
    );
    const firstTarget = createScrollTarget("first", false);
    const secondTarget = createScrollTarget("second", false);

    result.current.registerScrollTarget("first")(firstTarget);
    result.current.registerScrollTarget("second")(secondTarget);

    const didScroll = result.current.scrollToTarget(["first", "second"]);

    expect(didScroll).toBe(true);
    expect(firstTarget.scrollIntoView).toHaveBeenCalledWith(undefined);
    expect(secondTarget.scrollIntoView).not.toHaveBeenCalled();
  });

  it("reuses the same ref callback for the same key and unregisters on null", () => {
    const { result } = renderHook(() =>
      useScrollTargetRegistry<string, HTMLDivElement>()
    );
    const callbackA = result.current.registerScrollTarget("same-key");
    const callbackB = result.current.registerScrollTarget("same-key");
    const target = createScrollTarget("same-key", true);

    expect(callbackA).toBe(callbackB);

    callbackA(target);
    expect(result.current.scrollToTarget("same-key")).toBe(true);

    callbackA(null);
    expect(result.current.scrollToTarget("same-key")).toBe(false);
  });
});
