import { describe, expect, it } from "vitest";
import type { DashboardAiGovernanceActionItem } from "./dashboardAiGovernance";
import {
  completeDashboardAiGovernanceAction,
  filterCompletedDashboardAiGovernanceActionQueue,
  listCompletedDashboardAiGovernanceActions,
  parseDashboardAiGovernanceActionCompletions,
  restoreDashboardAiGovernanceActionCompletion,
  serializeDashboardAiGovernanceActionCompletions,
} from "./dashboardAiGovernanceActionCompletions";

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

describe("dashboardAiGovernanceActionCompletions", () => {
  it("completes and restores governance actions", () => {
    const completions = completeDashboardAiGovernanceAction(
      [],
      actions[0]!.id,
      {
        action: actions[0],
        actions,
        now: "2026-05-10T00:00:00.000Z",
      }
    );

    expect(completions).toHaveLength(1);
    expect(completions[0]?.actionId).toBe(actions[0]!.id);

    const serialized = serializeDashboardAiGovernanceActionCompletions(
      completions,
      { actions }
    );
    const parsed = parseDashboardAiGovernanceActionCompletions(serialized, {
      actions,
    });

    expect(parsed).toEqual(completions);
    expect(
      filterCompletedDashboardAiGovernanceActionQueue(actions, parsed).map(
        item => item.id
      )
    ).toEqual(["action-workspace-assets"]);
    expect(
      listCompletedDashboardAiGovernanceActions(actions, parsed)[0]?.action.id
    ).toBe("action-approvals-high-risk");
    expect(
      restoreDashboardAiGovernanceActionCompletion(parsed, actions[0]!.id, {
        actions,
      })
    ).toEqual([]);
  });

  it("drops stale completions when the action content changes", () => {
    const completions = completeDashboardAiGovernanceAction(
      [],
      actions[0]!.id,
      {
        action: actions[0],
        actions,
        now: "2026-05-10T00:00:00.000Z",
      }
    );
    const updatedActions: DashboardAiGovernanceActionItem[] = [
      {
        ...actions[0]!,
        title: "审批 3 个高风险草稿",
      },
      actions[1]!,
    ];

    expect(
      parseDashboardAiGovernanceActionCompletions(
        serializeDashboardAiGovernanceActionCompletions(completions, {
          actions,
        }),
        {
          actions: updatedActions,
        }
      )
    ).toEqual([]);
    expect(
      filterCompletedDashboardAiGovernanceActionQueue(
        updatedActions,
        completions
      ).map(item => item.id)
    ).toEqual(updatedActions.map(item => item.id));
  });
});
