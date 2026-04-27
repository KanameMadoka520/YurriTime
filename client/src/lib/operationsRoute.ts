import {
  type ProjectsHubSection,
  parseProjectHubProjectId,
  parseProjectsHubSection,
} from "./projectsRoute";

export function parseOperationsProjectId(
  value: string | null | undefined
) {
  return parseProjectHubProjectId(value);
}

export function parseOperationsProjectsSection(
  value: string | null | undefined
): ProjectsHubSection | null {
  return parseProjectsHubSection(value);
}

export function buildOperationsHealthHref(input?: {
  projectId?: number | null;
  projectsSection?: ProjectsHubSection | null;
}) {
  const params = new URLSearchParams();
  if (Number.isInteger(input?.projectId) && (input?.projectId ?? 0) > 0) {
    params.set("projectId", String(input!.projectId));
  }
  if (input?.projectsSection) {
    params.set("projectsSection", input.projectsSection);
  }
  const search = params.toString();
  return search ? `/operations?${search}` : "/operations";
}
