import { describe, expect, it } from "vitest";
import {
  listFavoriteAiPlaybookActions,
  parseAiPlaybookFavoriteIds,
  serializeAiPlaybookFavoriteIds,
  toggleAiPlaybookFavoriteId,
} from "./aiPlaybookFavorites";
import type { AiPlaybookAction } from "./aiActionRegistry";

const validIds = [
  "quick-ai-review",
  "quick-project-plan",
  "quick-ai-memory",
] as const;

function createAction(id: string, label: string): AiPlaybookAction {
  return {
    id,
    label,
    description: label,
    href: "/ai",
    groupId: "review-planning",
    iconKey: "review",
    autoRun: true,
  };
}

describe("aiPlaybookFavorites", () => {
  it("parses unique valid favorite ids and drops unknown values", () => {
    expect(
      parseAiPlaybookFavoriteIds(
        JSON.stringify([
          "quick-ai-review",
          "missing",
          "quick-ai-review",
          42,
          " quick-project-plan ",
        ]),
        validIds
      )
    ).toEqual(["quick-ai-review", "quick-project-plan"]);
  });

  it("serializes normalized favorite ids", () => {
    expect(
      serializeAiPlaybookFavoriteIds(
        ["quick-ai-memory", "missing", "quick-ai-memory"],
        validIds
      )
    ).toBe(JSON.stringify(["quick-ai-memory"]));
  });

  it("toggles favorites with newest favorites first", () => {
    expect(
      toggleAiPlaybookFavoriteId(
        ["quick-ai-review"],
        "quick-project-plan",
        validIds
      )
    ).toEqual(["quick-project-plan", "quick-ai-review"]);

    expect(
      toggleAiPlaybookFavoriteId(
        ["quick-project-plan", "quick-ai-review"],
        "quick-project-plan",
        validIds
      )
    ).toEqual(["quick-ai-review"]);
  });

  it("lists favorite actions in saved order", () => {
    const actions = [
      createAction("quick-ai-review", "复盘"),
      createAction("quick-project-plan", "规划"),
      createAction("quick-ai-memory", "问答"),
    ];

    expect(
      listFavoriteAiPlaybookActions(actions, [
        "quick-ai-memory",
        "missing",
        "quick-ai-review",
      ]).map(action => action.id)
    ).toEqual(["quick-ai-memory", "quick-ai-review"]);
  });
});
