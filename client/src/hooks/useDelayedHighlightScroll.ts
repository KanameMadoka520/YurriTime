import { useEffect } from "react";
import { usePersistFn } from "./usePersistFn";

type HighlightId = string | number;

export function useDelayedHighlightScroll<Id extends HighlightId>(input: {
  highlightId: Id | null | undefined;
  targetExists: boolean;
  onScroll: (highlightId: Id) => void;
  onClear: (highlightId: Id) => void;
  onMissingTarget?: (highlightId: Id) => void;
  scrollDelayMs?: number;
  clearDelayMs?: number;
}) {
  const {
    highlightId,
    targetExists,
    onScroll,
    onClear,
    onMissingTarget,
    scrollDelayMs = 120,
    clearDelayMs = 4_000,
  } = input;
  const handleScroll = usePersistFn(onScroll);
  const handleClear = usePersistFn(onClear);
  const handleMissingTarget = usePersistFn(onMissingTarget ?? (() => {}));

  useEffect(() => {
    if (highlightId == null || highlightId === "") return;

    if (!targetExists) {
      handleMissingTarget(highlightId);
      return;
    }

    const scrollTimerId = window.setTimeout(() => {
      handleScroll(highlightId);
    }, scrollDelayMs);

    const clearTimerId = window.setTimeout(() => {
      handleClear(highlightId);
    }, clearDelayMs);

    return () => {
      window.clearTimeout(scrollTimerId);
      window.clearTimeout(clearTimerId);
    };
  }, [
    clearDelayMs,
    handleClear,
    handleMissingTarget,
    handleScroll,
    highlightId,
    scrollDelayMs,
    targetExists,
  ]);
}
