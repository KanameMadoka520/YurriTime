import { describe, expect, it } from "vitest";
import {
  buildAiRunLogPresetLabel,
  buildAiRunLogPresetDraftForIssueCluster,
  buildAiRunLogPresetDraftForRouteScope,
  createAiRunLogPreset,
  findMatchingAiRunLogPreset,
  normalizeAiRunLogPresetFilters,
  parseAiRunLogPresets,
  removeAiRunLogPreset,
  serializeAiRunLogPresets,
  sortAiRunLogPresets,
  toggleAiRunLogPresetPinned,
  upsertAiRunLogPreset,
} from "./aiRunLogPresets";

describe("aiRunLogPresets", () => {
  it("builds readable labels from current filter state", () => {
    expect(
      buildAiRunLogPresetLabel({
        status: "failed",
        feature: "planning",
        routeScope: "planning",
        scope: "has-error",
      })
    ).toContain("计划生成");
    expect(buildAiRunLogPresetLabel({ searchText: "timeout" })).toContain(
      "搜索 timeout"
    );
  });

  it("parses and serializes saved presets safely", () => {
    const serialized = serializeAiRunLogPresets([
      createAiRunLogPreset({
        label: "规划失败",
        state: {
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "planning",
          scope: "has-error",
        },
        now: "2026-05-09T00:00:00.000Z",
      }),
    ]);
    const parsed = parseAiRunLogPresets(serialized);

    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      label: "规划失败",
      pinned: false,
      feature: "planning",
      status: "failed",
      providerType: "openai-responses",
      routeScope: "planning",
      scope: "has-error",
      searchText: "timeout",
    });
  });

  it("matches, updates and removes presets", () => {
    const preset = createAiRunLogPreset({
      label: "复盘失败",
      state: {
        feature: "review",
        status: "failed",
        scope: "has-error",
      },
      now: "2026-05-09T00:00:00.000Z",
    });
    const updated = createAiRunLogPreset({
      label: "复盘失败更新",
      state: {
        feature: "review",
        status: "failed",
        scope: "has-error",
      },
      existingId: preset.id,
      now: "2026-05-09T00:05:00.000Z",
    });

    const upserted = upsertAiRunLogPreset([preset], updated);
    expect(findMatchingAiRunLogPreset(upserted, updated)).toMatchObject({
      id: preset.id,
      label: "复盘失败更新",
    });
    expect(removeAiRunLogPreset(upserted, preset.id)).toEqual([]);
  });

  it("sorts pinned presets first and can toggle pin state", () => {
    const olderPinned = createAiRunLogPreset({
      label: "旧固定",
      state: {},
      pinned: true,
      now: "2026-05-09T00:00:00.000Z",
    });
    const newerNormal = createAiRunLogPreset({
      label: "新普通",
      state: {},
      now: "2026-05-09T01:00:00.000Z",
    });
    const sorted = sortAiRunLogPresets([newerNormal, olderPinned]);

    expect(sorted.map(preset => preset.label)).toEqual(["旧固定", "新普通"]);

    const toggled = toggleAiRunLogPresetPinned(
      [newerNormal, olderPinned],
      newerNormal.id,
      "2026-05-09T02:00:00.000Z"
    );
    expect(toggled[0]).toMatchObject({
      id: newerNormal.id,
      pinned: true,
    });
  });

  it("builds normalized preset drafts for issue clusters", () => {
    expect(
      buildAiRunLogPresetDraftForIssueCluster({
        key: "provider-timeout",
        label: "供应商超时",
        searchText: "timeout|超时",
        features: ["AI 规划"],
        providers: ["OpenAI / gpt-4o-mini"],
        failedCount: 2,
      })
    ).toMatchObject({
      label: "问题簇 · 供应商超时",
      state: normalizeAiRunLogPresetFilters({
        searchText: "timeout|超时",
        feature: "planning",
        providerType: "openai-responses",
        scope: "has-error",
      }),
    });
  });

  it("builds route-scope preset drafts for diagnostics", () => {
    expect(
      buildAiRunLogPresetDraftForRouteScope({
        scope: "planning",
        label: "计划生成",
        failedOnly: true,
      })
    ).toMatchObject({
      label: "能力域 · 计划生成",
      state: normalizeAiRunLogPresetFilters({
        routeScope: "planning",
        status: "failed",
        scope: "has-error",
      }),
    });
  });
});
