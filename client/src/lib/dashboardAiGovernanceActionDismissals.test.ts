import { describe, expect, it } from "vitest";
import {
  buildDashboardAiGovernanceActionDismissalSignature,
  dismissDashboardAiGovernanceAction,
  filterDashboardAiGovernanceActionQueue,
  getDashboardAiGovernanceActionDismissedUntil,
  listDismissedDashboardAiGovernanceActions,
  parseDashboardAiGovernanceActionDismissals,
  serializeDashboardAiGovernanceActionDismissals,
} from "./dashboardAiGovernanceActionDismissals";
import type { DashboardAiGovernanceActionItem } from "./dashboardAiGovernance";

const actions: DashboardAiGovernanceActionItem[] = [
  {
    id: "action-approvals-high-risk",
    severity: "critical",
    title: "审批 1 个高风险草稿",
    body: "逐条人工确认后再应用。",
    href: "/ai?section=ai-approval-inbox",
    track: "approval",
    mode: "manual-review",
    effort: "standard",
    dismissible: true,
  },
  {
    id: "action-workspace-assets",
    severity: "info",
    title: "整理 AI 工作区资产",
    body: "重名 1 组，待复查记忆 1 张。",
    href: "/ai?action=inbox-preview",
    track: "asset",
    mode: "guided-ai",
    effort: "standard",
    dismissible: true,
  },
];

describe("dashboardAiGovernanceActionDismissals", () => {
  it("dismisses and filters governance actions by expiry", () => {
    const dismissals = dismissDashboardAiGovernanceAction([], actions[0].id, {
      action: actions[0],
      actions,
      now: "2026-05-10T00:00:00.000Z",
      preset: "week",
    });

    expect(dismissals).toHaveLength(1);
    expect(dismissals[0]?.actionId).toBe(actions[0].id);
    expect(dismissals[0]?.actionSignature).toBe(
      buildDashboardAiGovernanceActionDismissalSignature(actions[0]!)
    );
    expect(getDashboardAiGovernanceActionDismissedUntil(
      "2026-05-10T00:00:00.000Z",
      "day"
    )).toContain("2026-05-11");

    const serialized = serializeDashboardAiGovernanceActionDismissals(
      dismissals,
      {
        actions,
        now: "2026-05-10T00:00:00.000Z",
      }
    );
    const parsed = parseDashboardAiGovernanceActionDismissals(serialized, {
      actions,
      now: "2026-05-10T00:00:00.000Z",
    });

    expect(parsed).toEqual(dismissals);
    expect(
      filterDashboardAiGovernanceActionQueue(actions, parsed, {
        now: "2026-05-10T00:00:00.000Z",
      }).map(item => item.id)
    ).toEqual(["action-workspace-assets"]);
  });

  it("drops stale dismissals when the action content changes", () => {
    const dismissals = dismissDashboardAiGovernanceAction([], actions[0].id, {
      action: actions[0],
      actions,
      now: "2026-05-10T00:00:00.000Z",
      preset: "week",
    });
    const updatedActions: DashboardAiGovernanceActionItem[] = [
      {
        ...actions[0],
        title: "审批 3 个高风险草稿",
        body: "新增两条高风险草稿，需要重新人工确认。",
      },
      actions[1]!,
    ];

    expect(
      parseDashboardAiGovernanceActionDismissals(
        serializeDashboardAiGovernanceActionDismissals(dismissals, {
          actions,
          now: "2026-05-10T00:00:00.000Z",
        }),
        {
          actions: updatedActions,
          now: "2026-05-10T00:00:00.000Z",
        }
      )
    ).toEqual([]);
    expect(
      filterDashboardAiGovernanceActionQueue(updatedActions, dismissals, {
        now: "2026-05-10T00:00:00.000Z",
      }).map(item => item.id)
    ).toEqual(updatedActions.map(item => item.id));
    expect(
      listDismissedDashboardAiGovernanceActions(updatedActions, dismissals, {
        now: "2026-05-10T00:00:00.000Z",
      })
    ).toEqual([]);
  });
});
