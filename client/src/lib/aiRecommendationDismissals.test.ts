import { describe, expect, it } from "vitest";
import {
  filterAiPlaybookRecommendationsByDismissals,
  getNextAiPlaybookRecommendationDismissalExpiry,
  getAiPlaybookRecommendationSnoozeUntil,
  parseAiPlaybookRecommendationDismissals,
  pruneAiPlaybookRecommendationDismissals,
  serializeAiPlaybookRecommendationDismissals,
  snoozeAiPlaybookRecommendation,
} from "./aiRecommendationDismissals";
import {
  buildAiPlaybookActions,
  listRecommendedAiPlaybookActions,
} from "./aiActionRegistry";

const NOW = "2026-04-21T10:00:00.000Z";

function buildRecommendations() {
  const latestFile = {
    id: 12,
    filename: "latest-brief.pdf",
    createdAt: "2026-04-21T09:30:00.000Z",
  };
  const firstPendingRun = {
    id: "run_preview_1",
    status: "preview_ready",
    createdAt: "2026-04-21T08:00:00.000Z",
  };
  const actions = buildAiPlaybookActions({ latestFile, firstPendingRun });

  return listRecommendedAiPlaybookActions(actions, {
    latestFile,
    firstPendingRun,
    now: NOW,
    limit: 10,
  });
}

describe("aiRecommendationDismissals", () => {
  it("parses only active valid recommendation dismissals", () => {
    const raw = JSON.stringify([
      {
        actionId: "quick-ai-file",
        dismissedUntil: "2026-04-22T10:00:00.000Z",
        dismissedAt: "2026-04-21T10:00:00.000Z",
      },
      {
        actionId: "quick-ai-review",
        dismissedUntil: "2026-04-20T10:00:00.000Z",
      },
      {
        actionId: "missing-action",
        dismissedUntil: "2026-04-22T10:00:00.000Z",
      },
      {
        actionId: "quick-ai-file",
        dismissedUntil: "2026-04-23T10:00:00.000Z",
      },
    ]);

    expect(
      parseAiPlaybookRecommendationDismissals(raw, {
        validIds: ["quick-ai-file", "quick-ai-review"],
        now: NOW,
      })
    ).toEqual([
      {
        actionId: "quick-ai-file",
        dismissedUntil: "2026-04-22T10:00:00.000Z",
        dismissedAt: "2026-04-21T10:00:00.000Z",
      },
    ]);
  });

  it("snoozes a recommendation for 1 day by default and keeps serialized data normalized", () => {
    expect(getAiPlaybookRecommendationSnoozeUntil(NOW, "day")).toBe(
      "2026-04-22T10:00:00.000Z"
    );

    const dismissals = snoozeAiPlaybookRecommendation([], "quick-ai-file", {
      validIds: ["quick-ai-file"],
      now: NOW,
    });

    expect(dismissals).toEqual([
      {
        actionId: "quick-ai-file",
        dismissedUntil: "2026-04-22T10:00:00.000Z",
        dismissedAt: NOW,
      },
    ]);
    expect(
      serializeAiPlaybookRecommendationDismissals(dismissals, {
        validIds: ["quick-ai-file"],
        now: NOW,
      })
    ).toBe(JSON.stringify(dismissals));
  });

  it("supports week and forever snooze presets", () => {
    expect(getAiPlaybookRecommendationSnoozeUntil(NOW, "week")).toBe(
      "2026-04-28T10:00:00.000Z"
    );
    expect(getAiPlaybookRecommendationSnoozeUntil(NOW, "forever")).toBe(
      "9999-12-31T23:59:59.999Z"
    );

    expect(
      snoozeAiPlaybookRecommendation([], "quick-ai-file", {
        validIds: ["quick-ai-file"],
        now: NOW,
        preset: "week",
      })
    ).toEqual([
      {
        actionId: "quick-ai-file",
        dismissedUntil: "2026-04-28T10:00:00.000Z",
        dismissedAt: NOW,
      },
    ]);

    expect(
      snoozeAiPlaybookRecommendation([], "quick-ai-memory", {
        validIds: ["quick-ai-memory"],
        now: NOW,
        preset: "forever",
      })
    ).toEqual([
      {
        actionId: "quick-ai-memory",
        dismissedUntil: "9999-12-31T23:59:59.999Z",
        dismissedAt: NOW,
      },
    ]);
  });

  it("filters active dismissed recommendations without changing action hrefs", () => {
    const recommendations = buildRecommendations();
    const fileRecommendation = recommendations.find(
      item => item.action.id === "quick-ai-file"
    );

    const visible = filterAiPlaybookRecommendationsByDismissals(
      recommendations,
      [
        {
          actionId: "quick-ai-file",
          dismissedUntil: "2026-04-22T10:00:00.000Z",
          dismissedAt: NOW,
        },
      ],
      { now: NOW }
    );

    expect(fileRecommendation?.action.href).toContain("action=file-analysis");
    expect(visible.map(item => item.action.id)).not.toContain("quick-ai-file");
    expect(recommendations.map(item => item.action.id)).toContain(
      "quick-ai-file"
    );
  });

  it("finds the next expiry and prunes expired dismissals", () => {
    const dismissals = [
      {
        actionId: "quick-ai-file",
        dismissedUntil: "2026-04-21T10:30:00.000Z",
        dismissedAt: NOW,
      },
      {
        actionId: "quick-ai-memory",
        dismissedUntil: "2026-04-21T11:00:00.000Z",
        dismissedAt: NOW,
      },
    ];

    expect(
      getNextAiPlaybookRecommendationDismissalExpiry(dismissals, {
        validIds: ["quick-ai-file", "quick-ai-memory"],
        now: NOW,
      })
    ).toBe(new Date("2026-04-21T10:30:00.000Z").getTime());

    expect(
      pruneAiPlaybookRecommendationDismissals(dismissals, {
        validIds: ["quick-ai-file", "quick-ai-memory"],
        now: "2026-04-21T10:45:00.000Z",
      })
    ).toEqual([
      {
        actionId: "quick-ai-memory",
        dismissedUntil: "2026-04-21T11:00:00.000Z",
        dismissedAt: NOW,
      },
    ]);
  });
});
