import { buildSearchCenterHref } from "./searchRoute";

export type DashboardAiGovernanceActionSearchStatus =
  | "active"
  | "dismissed"
  | "completed";

const ACTION_SEARCH_FIELDS = {
  active: "action_count",
  dismissed: "dismissed_action_count",
  completed: "completed_action_count",
} satisfies Record<DashboardAiGovernanceActionSearchStatus, string>;

export function getDashboardAiGovernanceActionSearchField(
  status: DashboardAiGovernanceActionSearchStatus
) {
  return ACTION_SEARCH_FIELDS[status];
}

export function buildDashboardAiGovernanceActionSearchQuery(
  status: DashboardAiGovernanceActionSearchStatus
) {
  return `AI 治理 ${getDashboardAiGovernanceActionSearchField(status)}`;
}

export function buildDashboardAiGovernanceActionSearchHref(
  status: DashboardAiGovernanceActionSearchStatus
) {
  return buildSearchCenterHref({
    query: buildDashboardAiGovernanceActionSearchQuery(status),
    section: "records",
  });
}
