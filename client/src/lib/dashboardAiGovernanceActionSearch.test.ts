import { describe, expect, it } from "vitest";
import {
  buildDashboardAiGovernanceActionSearchHref,
  buildDashboardAiGovernanceActionSearchQuery,
  getDashboardAiGovernanceActionSearchField,
} from "./dashboardAiGovernanceActionSearch";

describe("dashboardAiGovernanceActionSearch", () => {
  it("builds stable governance action search metadata", () => {
    expect(getDashboardAiGovernanceActionSearchField("active")).toBe(
      "action_count"
    );
    expect(getDashboardAiGovernanceActionSearchField("dismissed")).toBe(
      "dismissed_action_count"
    );
    expect(getDashboardAiGovernanceActionSearchField("completed")).toBe(
      "completed_action_count"
    );

    expect(buildDashboardAiGovernanceActionSearchQuery("active")).toBe(
      "AI 治理 action_count"
    );
    expect(buildDashboardAiGovernanceActionSearchQuery("dismissed")).toBe(
      "AI 治理 dismissed_action_count"
    );
    expect(buildDashboardAiGovernanceActionSearchQuery("completed")).toBe(
      "AI 治理 completed_action_count"
    );

    expect(buildDashboardAiGovernanceActionSearchHref("active")).toBe(
      "/search?q=AI+%E6%B2%BB%E7%90%86+action_count&section=records"
    );
    expect(buildDashboardAiGovernanceActionSearchHref("dismissed")).toBe(
      "/search?q=AI+%E6%B2%BB%E7%90%86+dismissed_action_count&section=records"
    );
    expect(buildDashboardAiGovernanceActionSearchHref("completed")).toBe(
      "/search?q=AI+%E6%B2%BB%E7%90%86+completed_action_count&section=records"
    );
  });
});
