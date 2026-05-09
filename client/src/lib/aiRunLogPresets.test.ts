import { describe, expect, it } from "vitest";
import {
  buildAiRunLogPresetLabel,
  buildAiRunLogPresetDraftForIssueCluster,
  buildAiRunLogPresetDraftForRouteScope,
  buildAiRunLogPresetCleanupResult,
  buildAiRunLogPresetMaintenanceSignals,
  buildAiRunLogPresetMaintenancePreview,
  buildAiRunLogPresetMergeResult,
  createAiRunLogPreset,
  findMatchingAiRunLogPreset,
  formatAiRunLogPresetUsageSummary,
  markAiRunLogPresetOpened,
  mergeAiRunLogPresetDuplicateGroups,
  normalizeAiRunLogPresetFilters,
  parseAiRunLogPresets,
  removeAiRunLogPreset,
  removeStaleAiRunLogPresets,
  recommendAiRunLogPresetForIssueClusters,
  recommendAiRunLogPresetForProviderHealth,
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
      usageCount: 0,
      lastOpenedAt: null,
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

  it("tracks usage count and last opened time", () => {
    const preset = createAiRunLogPreset({
      label: "复盘失败",
      state: {},
      now: "2026-05-09T00:00:00.000Z",
    });
    const opened = markAiRunLogPresetOpened(
      [preset],
      preset.id,
      "2026-05-09T01:23:00.000Z"
    );

    expect(opened[0]).toMatchObject({
      usageCount: 1,
      lastOpenedAt: "2026-05-09T01:23:00.000Z",
    });
    expect(formatAiRunLogPresetUsageSummary(opened[0])).toContain("已开 1 次");
    expect(formatAiRunLogPresetUsageSummary(opened[0])).toContain(
      "2026-05-09 01:23"
    );
  });

  it("surfaces stale and duplicate presets for maintenance", () => {
    const presets = [
      createAiRunLogPreset({
        label: "旧规划失败",
        sourceType: "route-scope",
        sourceLabel: "计划生成",
        state: {
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          routeScope: "planning",
          scope: "has-error",
        },
        usageCount: 1,
        lastOpenedAt: "2026-04-01T00:00:00.000Z",
        now: "2026-04-01T00:00:00.000Z",
      }),
      createAiRunLogPreset({
        label: "Provider 失败 · OpenAI",
        sourceType: "provider-health",
        sourceLabel: "OpenAI",
        pinned: true,
        state: {
          searchText: "供应商超时",
          status: "failed",
          providerType: "openai-responses",
        },
        usageCount: 4,
        lastOpenedAt: "2026-05-08T00:00:00.000Z",
        now: "2026-05-01T00:00:00.000Z",
      }),
      createAiRunLogPreset({
        label: "OpenAI 失败副本",
        sourceType: "manual",
        sourceLabel: null,
        state: {
          searchText: "供应商超时",
          status: "failed",
          providerType: "openai-responses",
        },
        usageCount: 0,
        lastOpenedAt: null,
        now: "2026-05-02T00:00:00.000Z",
      }),
    ];

    const signals = buildAiRunLogPresetMaintenanceSignals(presets, {
      now: "2026-05-09T00:00:00.000Z",
    });

    expect(signals.totalIssues).toBe(2);
    expect(signals.stalePresets.map(preset => preset.label)).toEqual([
      "旧规划失败",
    ]);
    expect(signals.duplicateGroups).toHaveLength(1);
    expect(signals.duplicateGroups[0]?.presets.map(preset => preset.label)).toEqual([
      "Provider 失败 · OpenAI",
      "OpenAI 失败副本",
    ]);
  });

  it("can remove stale presets and merge duplicate preset groups", () => {
    const stalePreset = createAiRunLogPreset({
      label: "旧规划失败",
      sourceType: "route-scope",
      sourceLabel: "计划生成",
      state: {
        searchText: "timeout",
        feature: "planning",
        status: "failed",
        routeScope: "planning",
        scope: "has-error",
      },
      usageCount: 1,
      lastOpenedAt: "2026-04-01T00:00:00.000Z",
      now: "2026-04-01T00:00:00.000Z",
    });
    const providerPreset = createAiRunLogPreset({
      label: "Provider 失败 · OpenAI",
      sourceType: "provider-health",
      sourceLabel: "OpenAI",
      pinned: true,
      state: {
        searchText: "供应商超时",
        status: "failed",
        providerType: "openai-responses",
      },
      usageCount: 4,
      lastOpenedAt: "2026-05-08T00:00:00.000Z",
      now: "2026-05-01T00:00:00.000Z",
    });
    const providerCopyPreset = createAiRunLogPreset({
      label: "OpenAI 失败副本",
      sourceType: "manual",
      sourceLabel: null,
      state: {
        searchText: "供应商超时",
        status: "failed",
        providerType: "openai-responses",
      },
      usageCount: 2,
      lastOpenedAt: "2026-05-06T00:00:00.000Z",
      now: "2026-05-02T00:00:00.000Z",
    });

    const withoutStale = removeStaleAiRunLogPresets(
      [stalePreset, providerPreset, providerCopyPreset],
      { now: "2026-05-09T00:00:00.000Z" }
    );
    expect(withoutStale.map(preset => preset.label)).not.toContain("旧规划失败");

    const merged = mergeAiRunLogPresetDuplicateGroups(
      [providerPreset, providerCopyPreset],
      "2026-05-09T00:00:00.000Z"
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      label: "Provider 失败 · OpenAI",
      usageCount: 6,
      pinned: true,
      sourceType: "provider-health",
      sourceLabel: "OpenAI",
      lastOpenedAt: "2026-05-08T00:00:00.000Z",
      updatedAt: "2026-05-09T00:00:00.000Z",
    });
  });

  it("builds actionable maintenance previews before cleanup and merge", () => {
    const stalePreset = createAiRunLogPreset({
      label: "旧规划失败",
      sourceType: "route-scope",
      sourceLabel: "计划生成",
      state: {
        searchText: "timeout",
        feature: "planning",
        status: "failed",
        routeScope: "planning",
        scope: "has-error",
      },
      usageCount: 1,
      lastOpenedAt: "2026-04-01T00:00:00.000Z",
      now: "2026-04-01T00:00:00.000Z",
    });
    const providerPreset = createAiRunLogPreset({
      label: "Provider 失败 · OpenAI",
      sourceType: "provider-health",
      sourceLabel: "OpenAI",
      pinned: true,
      state: {
        searchText: "供应商超时",
        status: "failed",
        providerType: "openai-responses",
      },
      usageCount: 4,
      lastOpenedAt: "2026-05-08T00:00:00.000Z",
      now: "2026-05-01T00:00:00.000Z",
    });
    const providerCopyPreset = createAiRunLogPreset({
      label: "OpenAI 失败副本",
      sourceType: "manual",
      sourceLabel: null,
      state: {
        searchText: "供应商超时",
        status: "failed",
        providerType: "openai-responses",
      },
      usageCount: 2,
      lastOpenedAt: "2026-05-06T00:00:00.000Z",
      now: "2026-05-02T00:00:00.000Z",
    });

    const preview = buildAiRunLogPresetMaintenancePreview(
      [stalePreset, providerPreset, providerCopyPreset],
      { now: "2026-05-09T00:00:00.000Z" }
    );

    expect(preview.removedByCleanupCount).toBe(1);
    expect(preview.removedByMergeCount).toBe(1);
    expect(preview.stalePresets.map(preset => preset.label)).toEqual([
      "旧规划失败",
    ]);
    expect(preview.duplicateMergePreviews).toHaveLength(1);
    expect(preview.duplicateMergePreviews[0]).toMatchObject({
      keptPreset: expect.objectContaining({
        label: "Provider 失败 · OpenAI",
      }),
      removedPresets: [expect.objectContaining({ label: "OpenAI 失败副本" })],
      mergedUsageCount: 6,
      mergedLastOpenedAt: "2026-05-08T00:00:00.000Z",
      mergedPinned: true,
    });

    expect(buildAiRunLogPresetCleanupResult(preview)).toMatchObject({
      action: "cleanup-stale",
      removedCount: 1,
      removedPresets: [expect.objectContaining({ label: "旧规划失败" })],
    });
    expect(buildAiRunLogPresetMergeResult(preview)).toMatchObject({
      action: "merge-duplicates",
      keptPresets: [
        expect.objectContaining({ label: "Provider 失败 · OpenAI" }),
      ],
      removedPresets: [expect.objectContaining({ label: "OpenAI 失败副本" })],
      removedCount: 1,
      mergedUsageCount: 6,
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

  it("recommends pinned presets for recent issue clusters and provider health", () => {
    const presets = [
      createAiRunLogPreset({
        label: "问题簇 · 供应商超时",
        pinned: true,
        state: {
          searchText: "timeout|超时",
          feature: "planning",
          providerType: "openai-responses",
          scope: "has-error",
        },
        now: "2026-05-09T00:00:00.000Z",
      }),
      createAiRunLogPreset({
        label: "Provider 失败 · OpenAI",
        pinned: true,
        state: {
          searchText: "供应商超时",
          status: "failed",
          providerType: "openai-responses",
        },
        now: "2026-05-09T00:01:00.000Z",
      }),
    ];

    expect(
      recommendAiRunLogPresetForIssueClusters(presets, [
        {
          key: "provider-timeout",
          label: "供应商超时",
          searchText: "timeout|超时",
          features: ["AI 规划"],
          providers: ["OpenAI / gpt-4o-mini"],
          failedCount: 2,
        },
      ])
    ).toMatchObject({
      preset: expect.objectContaining({
        label: "问题簇 · 供应商超时",
      }),
      source: "issue-cluster",
    });

    expect(
      recommendAiRunLogPresetForProviderHealth(presets, [
        {
          label: "OpenAI",
          providerType: "openai-responses",
          latestError: "供应商超时",
        },
      ])
    ).toMatchObject({
      preset: expect.objectContaining({
        label: "Provider 失败 · OpenAI",
      }),
      source: "provider-health",
    });
  });
});
