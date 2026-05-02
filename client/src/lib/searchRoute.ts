export type SearchCenterRouteIntent = {
  query: string;
};

function getSearchParams(search: string | null | undefined) {
  return new URLSearchParams(
    (search ?? "").startsWith("?") ? (search ?? "").slice(1) : (search ?? "")
  );
}

export function parseSearchCenterRoute(
  search: string | null | undefined
): SearchCenterRouteIntent {
  const params = getSearchParams(search);

  return {
    query: params.get("q")?.trim() || params.get("query")?.trim() || "",
  };
}

export function buildSearchCenterHref(input?: {
  query?: string | null | undefined;
}) {
  const params = new URLSearchParams();
  const query = input?.query?.trim();
  if (query) {
    params.set("q", query);
  }

  const search = params.toString();
  return search ? `/search?${search}` : "/search";
}
