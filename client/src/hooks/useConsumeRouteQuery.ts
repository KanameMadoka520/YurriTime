import { useEffect } from "react";
import { usePersistFn } from "./usePersistFn";

type ReplaceRouteFn = (href: string) => void;

function normalizeSearch(search: string) {
  return search.startsWith("?") ? search.slice(1) : search;
}

export function useConsumeRouteQuery(input: {
  search: string;
  enabled?: boolean;
  onConsume: (params: URLSearchParams) => string | null;
  replaceRoute?: ReplaceRouteFn;
}) {
  const {
    search,
    enabled = true,
    onConsume,
    replaceRoute = href => {
      window.history.replaceState({}, "", href);
    },
  } = input;
  const handleConsume = usePersistFn(onConsume);
  const handleReplaceRoute = usePersistFn(replaceRoute);

  useEffect(() => {
    if (typeof window === "undefined" || !enabled) return;

    const replaceHref = handleConsume(new URLSearchParams(normalizeSearch(search)));
    if (!replaceHref) return;

    handleReplaceRoute(replaceHref);
  }, [enabled, handleConsume, handleReplaceRoute, search]);
}
