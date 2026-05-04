import { describe, expect, it } from "vitest";
import {
  buildAiWorkspaceInventory,
  buildAiWorkspaceInventoryReviewHref,
  formatAiWorkspaceInventoryCsv,
  formatAiWorkspaceInventoryMarkdown,
} from "./aiWorkspaceInventory";
import {
  getDefaultAiWorkspaceAssets,
  type AiWorkspaceAssets,
} from "./aiWorkspace";

function createAssets(): AiWorkspaceAssets {
  const assets = getDefaultAiWorkspaceAssets();
  return {
    ...assets,
    promptPresets: [
      {
        id: "prompt_1",
        title: "周复盘提示词",
        target: "review-focus",
        content: "复盘本周",
        createdAt: "2026-04-01T08:00:00.000Z",
        sourceFeature: "review",
      },
      {
        id: "prompt_2",
        title: "周复盘提示词",
        target: "review-focus",
        content: "复盘本周项目",
        createdAt: "2026-04-02T08:00:00.000Z",
        sourceFeature: "review",
      },
    ],
    memoryCards: [
      {
        id: "memory_1",
        title: "睡眠风险",
        summary: "连续两周睡眠波动。",
        content: "晚间训练后睡眠更差。",
        tags: [],
        sourceFeature: "review",
        sourceRunId: "run_review_1",
        sourceRecordId: null,
        createdAt: "2026-03-01T08:00:00.000Z",
        updatedAt: "2026-03-01T08:00:00.000Z",
        lastReviewedAt: null,
        reviewCount: 0,
        timelineEvents: [],
        pinned: true,
        archived: false,
      },
      {
        id: "memory_2",
        title: "已归档记忆",
        summary: "旧记忆。",
        content: "不再使用。",
        tags: ["archive"],
        sourceFeature: "workflow",
        sourceRunId: null,
        sourceRecordId: null,
        createdAt: "2026-04-01T08:00:00.000Z",
        updatedAt: "2026-04-01T08:00:00.000Z",
        lastReviewedAt: "2026-04-01T08:00:00.000Z",
        reviewCount: 1,
        timelineEvents: [],
        pinned: false,
        archived: true,
      },
    ],
  };
}

describe("aiWorkspaceInventory", () => {
  it("builds asset inventory with duplicate, stale and tag recommendations", () => {
    const inventory = buildAiWorkspaceInventory({
      assets: createAssets(),
      now: "2026-05-04T08:00:00.000Z",
    });

    expect(inventory.total).toBe(4);
    expect(inventory.pinnedMemoryCount).toBe(1);
    expect(inventory.archivedMemoryCount).toBe(1);
    expect(inventory.duplicateTitleGroups).toEqual([
      {
        kind: "promptPresets",
        label: "提示词",
        title: "周复盘提示词",
        count: 2,
      },
    ]);
    expect(inventory.staleMemoryCards.map(card => card.id)).toEqual([
      "memory_1",
    ]);
    expect(inventory.untaggedMemoryCards.map(card => card.id)).toEqual([
      "memory_1",
    ]);
    expect(inventory.recommendations.join(" ")).toContain("重名资产");
    expect(inventory.recommendations.join(" ")).toContain("无标签");
  });

  it("formats inventory export and builds an approval-first AI review href", () => {
    const markdown = formatAiWorkspaceInventoryMarkdown({
      assets: createAssets(),
      generatedAt: "2026-05-04T08:00:00.000Z",
      now: "2026-05-04T08:00:00.000Z",
    });
    const csv = formatAiWorkspaceInventoryCsv({
      assets: createAssets(),
      now: "2026-05-04T08:00:00.000Z",
    });
    const href = new URL(
      buildAiWorkspaceInventoryReviewHref({
        assets: createAssets(),
        now: "2026-05-04T08:00:00.000Z",
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime AI 工作区资产体检");
    expect(markdown).toContain("周复盘提示词 × 2");
    expect(markdown).toContain("睡眠风险");
    expect(csv.split("\n")[0]).toBe(
      "category,key,label,count,capacity,usageRate"
    );
    expect(csv).toContain("duplicate,promptPresets");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("AI 工作区资产");
    expect(href.searchParams.get("draftText")).toContain("睡眠风险");
  });
});
