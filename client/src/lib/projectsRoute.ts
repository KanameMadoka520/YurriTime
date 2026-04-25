const PROJECTS_HUB_SECTIONS = ["automation"] as const;

export type ProjectsHubSection = (typeof PROJECTS_HUB_SECTIONS)[number];

export function parseProjectHubProjectId(
  value: string | null | undefined
) {
  const normalized = value?.trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseProjectsHubSection(
  value: string | null | undefined
): ProjectsHubSection | null {
  const normalized = value?.trim();
  if (!normalized) return null;
  return (PROJECTS_HUB_SECTIONS as readonly string[]).includes(normalized)
    ? (normalized as ProjectsHubSection)
    : null;
}

export function buildProjectsHubHref(input?: {
  projectId?: number | null;
  section?: ProjectsHubSection | null;
}) {
  const params = new URLSearchParams();
  if (Number.isInteger(input?.projectId) && (input?.projectId ?? 0) > 0) {
    params.set("projectId", String(input!.projectId));
  }
  if (input?.section) {
    params.set("section", input.section);
  }
  const search = params.toString();
  return search ? `/projects?${search}` : "/projects";
}
