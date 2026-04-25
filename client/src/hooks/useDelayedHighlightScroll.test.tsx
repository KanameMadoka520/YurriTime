import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDelayedHighlightScroll } from "./useDelayedHighlightScroll";

describe("useDelayedHighlightScroll", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("runs delayed scroll and clear when the highlighted target exists", () => {
    vi.useFakeTimers();

    try {
      const onScroll = vi.fn();
      const onClear = vi.fn();

      renderHook(() =>
        useDelayedHighlightScroll({
          highlightId: 21,
          targetExists: true,
          onScroll,
          onClear,
        })
      );

      act(() => {
        vi.advanceTimersByTime(119);
      });
      expect(onScroll).not.toHaveBeenCalled();
      expect(onClear).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(onScroll).toHaveBeenCalledWith(21);
      expect(onClear).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(4_000);
      });
      expect(onClear).toHaveBeenCalledWith(21);
    } finally {
      vi.useRealTimers();
    }
  });

  it("calls onMissingTarget immediately when the target is not available", () => {
    const onMissingTarget = vi.fn();
    const onScroll = vi.fn();
    const onClear = vi.fn();

    renderHook(() =>
      useDelayedHighlightScroll({
        highlightId: "late-id",
        targetExists: false,
        onScroll,
        onClear,
        onMissingTarget,
      })
    );

    expect(onMissingTarget).toHaveBeenCalledWith("late-id");
    expect(onScroll).not.toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
  });

  it("does nothing for empty highlight ids", () => {
    const onScroll = vi.fn();
    const onClear = vi.fn();
    const onMissingTarget = vi.fn();

    renderHook(() =>
      useDelayedHighlightScroll({
        highlightId: "" as string,
        targetExists: true,
        onScroll,
        onClear,
        onMissingTarget,
      })
    );

    expect(onScroll).not.toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
    expect(onMissingTarget).not.toHaveBeenCalled();
  });

  it("cleans up pending timers when the highlighted id changes", () => {
    vi.useFakeTimers();

    try {
      const onScroll = vi.fn();
      const onClear = vi.fn();
      const { rerender } = renderHook(
        ({ highlightId }) =>
          useDelayedHighlightScroll({
            highlightId,
            targetExists: true,
            onScroll,
            onClear,
          }),
        {
          initialProps: {
            highlightId: 1,
          },
        }
      );

      rerender({
        highlightId: 2,
      });

      act(() => {
        vi.runAllTimers();
      });

      expect(onScroll).toHaveBeenCalledTimes(1);
      expect(onScroll).toHaveBeenCalledWith(2);
      expect(onClear).toHaveBeenCalledTimes(1);
      expect(onClear).toHaveBeenCalledWith(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
