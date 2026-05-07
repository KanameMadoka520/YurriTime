export type SearchCenterRouteIntent = {
  query: string;
  section: SearchCenterSectionKey | null;
  view: "all" | "section";
};

export const SEARCH_CENTER_SECTION_KEYS = [
  "pages",
  "records",
  "templates",
  "files",
  "runs",
  "ai-routines",
  "ai-actions",
  "algorithm",
  "pomodoro",
  "sleep",
  "schedule",
  "notifications",
  "evidence-gaps",
  "recent-runs",
  "recent-records",
  "recent-files",
  "recent-notifications",
] as const;

export type SearchCenterSectionKey =
  (typeof SEARCH_CENTER_SECTION_KEYS)[number];

function getSearchParams(search: string | null | undefined) {
  return new URLSearchParams(
    (search ?? "").startsWith("?") ? (search ?? "").slice(1) : (search ?? "")
  );
}

function parseSearchCenterSection(value: string | null) {
  const normalized = value?.trim();
  return (
    SEARCH_CENTER_SECTION_KEYS.find(section => section === normalized) ?? null
  );
}

export function parseSearchCenterRoute(
  search: string | null | undefined
): SearchCenterRouteIntent {
  const params = getSearchParams(search);
  const section = parseSearchCenterSection(params.get("section"));

  return {
    query: params.get("q")?.trim() || params.get("query")?.trim() || "",
    section,
    view: section ? "section" : "all",
  };
}

export function buildSearchCenterHref(input?: {
  query?: string | null | undefined;
  section?: SearchCenterSectionKey | null | undefined;
}) {
  const params = new URLSearchParams();
  const query = input?.query?.trim();
  if (query) {
    params.set("q", query);
  }
  if (input?.section) {
    params.set("section", input.section);
  }

  const search = params.toString();
  return search ? `/search?${search}` : "/search";
}
