import { useCallback, useRef, type RefCallback } from "react";

type ScrollTargetKey = string | number;

function pickScrollTarget<Element extends HTMLElement>(
  targets: Element[]
): Element | null {
  const visibleTarget = targets.find(target => {
    if (typeof target.getClientRects !== "function") return false;
    return target.getClientRects().length > 0;
  });

  return visibleTarget ?? targets[0] ?? null;
}

export function useScrollTargetRegistry<
  Key extends ScrollTargetKey,
  Element extends HTMLElement = HTMLElement,
>() {
  const targetsRef = useRef(new Map<Key, Element>());
  const callbacksRef = useRef(new Map<Key, RefCallback<Element>>());

  const registerScrollTarget = useCallback((key: Key): RefCallback<Element> => {
    const existingCallback = callbacksRef.current.get(key);
    if (existingCallback) return existingCallback;

    const callback: RefCallback<Element> = node => {
      if (node) {
        targetsRef.current.set(key, node);
        return;
      }

      targetsRef.current.delete(key);
      callbacksRef.current.delete(key);
    };

    callbacksRef.current.set(key, callback);
    return callback;
  }, []);

  const scrollToTarget = useCallback(
    (keyOrKeys: Key | readonly Key[], options?: ScrollIntoViewOptions) => {
      const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys];
      const targets = keys
        .map(key => targetsRef.current.get(key))
        .filter((target): target is Element => target != null);
      const target = pickScrollTarget(targets);

      if (!target) return false;

      target.scrollIntoView(options);
      return true;
    },
    []
  );

  return {
    registerScrollTarget,
    scrollToTarget,
  };
}
