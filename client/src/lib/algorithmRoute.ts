export type AlgorithmTrainingTab = "overview" | "contests" | "problems";

export type AlgorithmTrainingRouteIntent = {
  tab: AlgorithmTrainingTab | null;
  contestId: number | null;
  problemId: number | null;
};

export function parseAlgorithmTrainingRouteId(
  value: string | null | undefined
) {
  const normalized = value?.trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseAlgorithmTrainingTab(
  value: string | null | undefined
): AlgorithmTrainingTab | null {
  const normalized = value?.trim();

  switch (normalized) {
    case "overview":
    case "contests":
    case "problems":
      return normalized;
    default:
      return null;
  }
}

export function parseAlgorithmTrainingRoute(
  search: string | null | undefined
): AlgorithmTrainingRouteIntent {
  const params = new URLSearchParams(
    (search ?? "").startsWith("?") ? (search ?? "").slice(1) : search ?? ""
  );

  return {
    tab: parseAlgorithmTrainingTab(params.get("tab")),
    contestId: parseAlgorithmTrainingRouteId(params.get("contestId")),
    problemId: parseAlgorithmTrainingRouteId(params.get("problemId")),
  };
}

export function buildAlgorithmTrainingHref(input?: {
  tab?: AlgorithmTrainingTab | null;
  contestId?: number | null;
  problemId?: number | null;
}) {
  const params = new URLSearchParams();
  const nextTab =
    Number.isInteger(input?.problemId) && (input?.problemId ?? 0) > 0
      ? "problems"
      : Number.isInteger(input?.contestId) && (input?.contestId ?? 0) > 0
        ? "contests"
        : input?.tab ?? null;

  if (nextTab) {
    params.set("tab", nextTab);
  }
  if (Number.isInteger(input?.contestId) && (input?.contestId ?? 0) > 0) {
    params.set("contestId", String(input!.contestId));
  }
  if (Number.isInteger(input?.problemId) && (input?.problemId ?? 0) > 0) {
    params.set("problemId", String(input!.problemId));
  }

  const search = params.toString();
  return search ? `/algorithm?${search}` : "/algorithm";
}
