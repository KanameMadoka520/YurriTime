import { describe, expect, it } from "vitest";
import {
  applyAiWorkspaceImport,
  createAiMemoryCardFromRun,
  createAiMemoryCardFromCustomRecord,
  createDraftInboxItem,
  deleteAiWorkspaceImportProfile,
  applyAiMemoryBulkAction,
  appendAiMemoryFollowUpEvent,
  appendAiWorkspaceImportHistory,
  clearAiWorkspaceImportHistory,
  applyAiMemoryManagementSuggestions,
  applyAiMemoryReviewResult,
  listAiMemoryFollowUpSuggestions,
  listAiMemoryReviewSuggestions,
  listAiMemoryTimelineEvents,
  markAiMemoryCardReviewed,
  parseAiMemoryTags,
  listAiMemoryManagementSuggestions,
  listAiMemorySuggestions,
  getAiWorkspaceImportHistoryReplaySelection,
  formatAiWorkspaceImportProfileScope,
  formatAiWorkspaceImportHistorySummary,
  createPreviewTemplateFromRun,
  createPromptPresetFromRun,
  createRunRecipeFromRun,
  compareAiWorkspaceAssets,
  compareAiWorkspaceImport,
  listNonEmptyAiWorkspaceAssetKinds,
  mergeAiWorkspaceAssets,
  parseAiAssistantDrafts,
  parseAiWorkspaceImportPayload,
  parseAiWorkspaceImportProfiles,
  parseAiWorkspaceImportHistory,
  pickAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
  serializeAiMemoryCardForExport,
  serializeAiWorkspaceExportBundle,
  serializeAiWorkspaceImportProfiles,
  serializeAiWorkspaceImportHistory,
  parseAiWorkspaceAssets,
  summarizeAiWorkspaceAssets,
  trimAiWorkspaceImportHistory,
  upsertAiWorkspaceImportProfile,
  updateAiMemoryCardTags,
  upsertDraftInboxItem,
  getDefaultAiWorkspaceAssets,
  upsertAiMemoryCard,
  upsertPromptPreset,
  upsertRunRecipe,
  formatAiMemoryCardAsMarkdown,
} from "./aiWorkspace";

describe("aiWorkspace", () => {
  it("parses draft settings with defaults", () => {
    expect(parseAiAssistantDrafts(null)).toMatchObject({
      draftText: "",
      reviewPeriod: "week",
      planHorizon: "week",
      workflowHorizon: "week",
    });
  });

  it("decodes a reusable prompt preset from workflow-style input", () => {
    const preset = createPromptPresetFromRun({
      feature: "workflow",
      inputText: "week:day:根据最近状态生成恢复型计划",
    });

    expect(preset).toMatchObject({
      target: "workflow-objective",
      content: "根据最近状态生成恢复型计划",
      sourceFeature: "workflow",
    });
  });

  it("creates a preview template from selected operations only", () => {
    const template = createPreviewTemplateFromRun(
      {
        feature: "inbox-preview",
        summary: "summary",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-04-12",
              recordType: "note",
              title: "A",
              value: null,
              unit: undefined,
              tags: [],
              notes: "n1",
            },
          },
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-04-12",
              targetProblems: 3,
            },
          },
        ],
      },
      [1]
    );

    expect(template?.preview.operations).toHaveLength(1);
    expect(template?.preview.operations[0]?.kind).toBe("setDailyGoal");
  });

  it("stores draft inbox items in workspace assets", () => {
    const assets = upsertDraftInboxItem(
      getDefaultAiWorkspaceAssets(),
      createDraftInboxItem("今晚先补 2 个番茄和 1 次睡眠记录")
    );

    expect(assets.draftInboxItems).toHaveLength(1);
    expect(assets.draftInboxItems[0]?.content).toContain("今晚先补");
  });

  it("stores executable run recipes in workspace assets", () => {
    const recipe = createRunRecipeFromRun({
      feature: "workflow",
      inputText: "week:week:根据最近状态生成下一周安排",
    });

    const assets = upsertRunRecipe(getDefaultAiWorkspaceAssets(), recipe!);

    expect(recipe).toMatchObject({
      feature: "workflow",
    });
    expect(assets.runRecipes).toHaveLength(1);
    expect(assets.runRecipes[0]?.inputText).toContain(
      "根据最近状态生成下一周安排"
    );
  });

  it("creates and stores ai memory cards from completed runs", () => {
    const card = createAiMemoryCardFromRun({
      id: "run_memory_1",
      feature: "memory-query",
      summary: "最近两周睡眠波动和晚间训练相关",
      responseText:
        "结论：最近两周睡眠波动和晚间训练负荷偏高有关。\n依据：周三和周五睡眠时长偏低。",
      createdAt: "2026-04-13T08:00:00.000Z",
    });

    const assets = upsertAiMemoryCard(getDefaultAiWorkspaceAssets(), card!);

    expect(card).toMatchObject({
      sourceFeature: "memory-query",
      sourceRunId: "run_memory_1",
      lastReviewedAt: null,
      reviewCount: 0,
    });
    expect(assets.memoryCards).toHaveLength(1);
    expect(assets.memoryCards[0]?.summary).toContain("睡眠波动");
  });

  it("creates ai memory cards from custom records", () => {
    const card = createAiMemoryCardFromCustomRecord({
      id: 12,
      date: "2026-04-13",
      title: "项目节点",
      recordType: "project",
      value: null,
      unit: "",
      tags: ["milestone", "backend"],
      plainNotes: "完成了本地多用户和 AI 深链的整合。",
      templateName: "项目节点",
      structuredFields: [
        { key: "status", label: "状态", text: "done" },
        { key: "next_step", label: "下一步", text: "补齐复盘联动" },
      ],
      createdAt: "2026-04-13T09:00:00.000Z",
    });

    expect(card).toMatchObject({
      sourceFeature: "custom-record",
      sourceRecordId: 12,
    });
    expect(card.summary).toContain("project");
    expect(card.summary).toContain("模板 项目节点");
    expect(card.content).toContain("结构化字段");
    expect(card.content).toContain("下一步：补齐复盘联动");
    expect(card.tags).toContain("template");
    expect(card.content).toContain("完成了本地多用户");
  });

  it("dedupes memory cards by source record id", () => {
    const first = createAiMemoryCardFromCustomRecord({
      id: 7,
      date: "2026-04-13",
      title: "阅读记录",
      recordType: "reading",
      value: 28,
      unit: "pages",
      tags: ["book"],
      plainNotes: "第一版记忆",
      createdAt: "2026-04-13T09:00:00.000Z",
    });
    const second = createAiMemoryCardFromCustomRecord({
      id: 7,
      date: "2026-04-13",
      title: "阅读记录",
      recordType: "reading",
      value: 28,
      unit: "pages",
      tags: ["book"],
      plainNotes: "第二版记忆",
      createdAt: "2026-04-13T09:05:00.000Z",
    });

    const assets = upsertAiMemoryCard(
      upsertAiMemoryCard(getDefaultAiWorkspaceAssets(), first),
      second
    );

    expect(assets.memoryCards).toHaveLength(1);
    expect(assets.memoryCards[0]?.content).toContain("第二版记忆");
  });

  it("lists memory suggestions from unsaved runs and records", () => {
    const savedRunCard = createAiMemoryCardFromRun({
      id: "run_saved",
      feature: "memory-query",
      summary: "已保存的运行",
      responseText: "saved",
      createdAt: "2026-04-13T08:00:00.000Z",
    })!;

    const savedRecordCard = createAiMemoryCardFromCustomRecord({
      id: 9,
      date: "2026-04-13",
      title: "已保存记录",
      recordType: "reading",
      value: 20,
      unit: "pages",
      tags: [],
      plainNotes: "saved record",
      createdAt: "2026-04-13T08:00:00.000Z",
    });

    const suggestions = listAiMemorySuggestions({
      runs: [
        {
          id: "run_saved",
          feature: "memory-query",
          summary: "已保存的运行",
          responseText: "saved",
          createdAt: "2026-04-13T08:00:00.000Z",
        },
        {
          id: "run_new",
          feature: "review",
          summary: "新的运行建议",
          responseText: "这条运行还没保存",
          createdAt: "2026-04-13T09:00:00.000Z",
        },
      ],
      records: [
        {
          id: 9,
          title: "已保存记录",
          recordType: "reading",
          plainNotes: "saved record",
          value: 20,
          unit: "pages",
          createdAt: "2026-04-13T08:00:00.000Z",
        },
        {
          id: 10,
          title: "项目节点",
          recordType: "project",
          plainNotes: "完成了新的功能闭环。",
          value: null,
          unit: "",
          templateName: "项目节点",
          structuredFields: [{ key: "status", label: "状态", text: "done" }],
          createdAt: "2026-04-13T10:00:00.000Z",
        },
      ],
      memoryCards: [savedRunCard, savedRecordCard],
    });

    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]?.sourceType).toBe("record");
    expect(suggestions[0]?.featureLabel).toBe("模板记录 · 项目节点");
    expect(suggestions[0]?.summary).toContain("状态：done");
    expect(suggestions[1]?.sourceType).toBe("run");
  });

  it("normalizes editable memory tags", () => {
    expect(parseAiMemoryTags(" Sleep, insight ,sleep, Workflow ")).toEqual([
      "sleep",
      "insight",
      "workflow",
    ]);
  });

  it("parses old memory cards with review defaults", () => {
    const parsed = parseAiWorkspaceAssets(
      JSON.stringify({
        memoryCards: [
          {
            id: "legacy_memory",
            title: "旧记忆",
            summary: "旧摘要",
            content: "旧内容",
            tags: ["ai"],
            sourceFeature: "alerts",
            sourceRunId: "run_legacy",
            sourceRecordId: null,
            createdAt: "2026-04-01T08:00:00.000Z",
            updatedAt: "2026-04-01T08:00:00.000Z",
            pinned: false,
            archived: false,
          },
        ],
      })
    );

    expect(parsed.memoryCards[0]).toMatchObject({
      lastReviewedAt: null,
      reviewCount: 0,
    });
  });

  it("suggests pinning high-value memories and archiving stale low-signal memories", () => {
    const pinCard = {
      ...createAiMemoryCardFromRun({
        id: "run_review_1",
        feature: "review",
        summary: "最近睡眠恢复与训练负荷之间存在明显关联，值得持续跟踪。",
        responseText:
          "最近几次恢复不足都和晚间高强度训练重叠，建议后续继续关注睡眠与训练负荷联动。",
        createdAt: "2026-04-10T08:00:00.000Z",
      })!,
      id: "card_pin_1",
      updatedAt: "2026-04-10T08:00:00.000Z",
      tags: ["ai", "sleep", "insight"],
    };
    const archiveCard = {
      ...createAiMemoryCardFromCustomRecord({
        id: 42,
        date: "2026-03-01",
        title: "临时记录",
        recordType: "note",
        value: null,
        unit: "",
        tags: [],
        plainNotes: "短备注",
        createdAt: "2026-03-01T08:00:00.000Z",
      }),
      id: "card_archive_1",
      summary: "短备注",
      content: "短备注",
      tags: ["record"],
      updatedAt: "2026-03-01T08:00:00.000Z",
    };

    const suggestions = listAiMemoryManagementSuggestions({
      memoryCards: [pinCard, archiveCard],
      now: new Date("2026-04-13T00:00:00.000Z"),
    });

    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]).toMatchObject({
      action: "pin",
      cardId: "card_pin_1",
    });
    expect(suggestions[1]).toMatchObject({
      action: "archive",
      cardId: "card_archive_1",
    });
  });

  it("updates memory card tags and supports bulk organization actions", () => {
    const baseAssets = upsertAiMemoryCard(
      upsertAiMemoryCard(
        getDefaultAiWorkspaceAssets(),
        createAiMemoryCardFromRun({
          id: "run_memory_a",
          feature: "review",
          summary: "一",
          responseText: "内容一",
          createdAt: "2026-04-13T08:00:00.000Z",
        })!
      ),
      createAiMemoryCardFromRun({
        id: "run_memory_b",
        feature: "workflow",
        summary: "二",
        responseText: "内容二",
        createdAt: "2026-04-13T09:00:00.000Z",
      })!
    );
    const firstCardId = baseAssets.memoryCards[0]!.id;
    const secondCardId = baseAssets.memoryCards[1]!.id;

    const withTags = updateAiMemoryCardTags(baseAssets, {
      cardId: firstCardId,
      tags: ["Sleep", "insight", "sleep"],
    });
    expect(withTags.memoryCards[0]?.tags).toEqual(["sleep", "insight"]);

    const bulkPinned = applyAiMemoryBulkAction(withTags, {
      cardIds: [firstCardId, secondCardId],
      action: "pin",
    });
    expect(bulkPinned.memoryCards.every(card => card.pinned)).toBe(true);

    const suggested = applyAiMemoryManagementSuggestions(bulkPinned, [
      {
        id: `archive:${secondCardId}`,
        cardId: secondCardId,
        action: "archive",
        cardTitle: "二",
        summary: "二",
        reason: "测试",
        createdAt: "2026-04-13T10:00:00.000Z",
      },
    ]);
    expect(
      suggested.memoryCards.find(card => card.id === secondCardId)?.archived
    ).toBe(true);
  });

  it("lists review suggestions and marks memory cards as reviewed", () => {
    const baseAssets = upsertAiMemoryCard(getDefaultAiWorkspaceAssets(), {
      ...createAiMemoryCardFromRun({
        id: "run_review_due",
        feature: "alerts",
        summary: "需要持续复查的自动化提醒",
        responseText: "自动化提醒内容",
        createdAt: "2026-03-20T08:00:00.000Z",
      })!,
      id: "memory_review_due",
      tags: ["ai", "automation", "alert"],
      updatedAt: "2026-03-20T08:00:00.000Z",
    });

    const reviewSuggestions = listAiMemoryReviewSuggestions({
      memoryCards: baseAssets.memoryCards,
      now: new Date("2026-04-13T00:00:00.000Z"),
    });

    expect(reviewSuggestions).toHaveLength(1);
    expect(reviewSuggestions[0]).toMatchObject({
      cardId: "memory_review_due",
      reviewCount: 0,
    });

    const reviewedAssets = markAiMemoryCardReviewed(baseAssets, {
      cardId: "memory_review_due",
      reviewedAt: "2026-04-13T09:00:00.000Z",
    });

    expect(reviewedAssets.memoryCards[0]).toMatchObject({
      lastReviewedAt: "2026-04-13T09:00:00.000Z",
      reviewCount: 1,
    });
    expect(
      listAiMemoryReviewSuggestions({
        memoryCards: reviewedAssets.memoryCards,
        now: new Date("2026-04-20T00:00:00.000Z"),
      })
    ).toHaveLength(0);
  });

  it("applies review results back to the original memory card summary", () => {
    const baseAssets = upsertAiMemoryCard(
      getDefaultAiWorkspaceAssets(),
      createAiMemoryCardFromRun({
        id: "run_memory_refresh",
        feature: "memory-query",
        summary: "旧结论",
        responseText: "旧内容",
        createdAt: "2026-04-01T08:00:00.000Z",
      })!
    );
    const cardId = baseAssets.memoryCards[0]!.id;

    const refreshed = applyAiMemoryReviewResult(baseAssets, {
      cardId,
      reviewedAt: "2026-04-13T10:00:00.000Z",
      summary: "新结论：睡眠波动已经明显缓解，但晚间训练后仍需观察。",
    });

    expect(refreshed.memoryCards[0]).toMatchObject({
      summary: "新结论：睡眠波动已经明显缓解，但晚间训练后仍需观察。",
      lastReviewedAt: "2026-04-13T10:00:00.000Z",
      reviewCount: 1,
    });
  });

  it("suggests follow-up actions for recently reviewed memories", () => {
    const reviewedAssets = upsertAiMemoryCard(getDefaultAiWorkspaceAssets(), {
      ...createAiMemoryCardFromRun({
        id: "run_followup_1",
        feature: "review",
        summary: "最新复查显示接下来应继续关注睡眠与训练负荷。",
        responseText: "followup",
        createdAt: "2026-04-10T08:00:00.000Z",
      })!,
      id: "memory_followup_1",
      tags: ["automation", "sleep", "insight"],
      lastReviewedAt: "2026-04-13T09:00:00.000Z",
      reviewCount: 1,
      updatedAt: "2026-04-13T09:00:00.000Z",
    });

    const suggestions = listAiMemoryFollowUpSuggestions({
      memoryCards: reviewedAssets.memoryCards,
      now: new Date("2026-04-13T12:00:00.000Z"),
    });

    expect(suggestions.map(item => item.action)).toEqual([
      "planning",
      "workflow",
      "automation",
      "record-preview",
    ]);
  });

  it("builds timeline items from memory lifecycle events", () => {
    const baseAssets = upsertAiMemoryCard(
      getDefaultAiWorkspaceAssets(),
      createAiMemoryCardFromRun({
        id: "run_timeline_1",
        feature: "review",
        summary: "时间线测试",
        responseText: "timeline",
        createdAt: "2026-04-10T08:00:00.000Z",
      })!
    );
    const cardId = baseAssets.memoryCards[0]!.id;

    const nextAssets = appendAiMemoryFollowUpEvent(
      markAiMemoryCardReviewed(baseAssets, {
        cardId,
        reviewedAt: "2026-04-13T09:00:00.000Z",
      }),
      {
        cardId,
        action: "follow-up-planning",
        label: "已转成规划目标",
        detail: "围绕最新复查结论生成周计划",
        createdAt: "2026-04-13T09:10:00.000Z",
      }
    );

    const timeline = listAiMemoryTimelineEvents({
      memoryCards: nextAssets.memoryCards,
    });

    expect(timeline[0]).toMatchObject({
      cardId,
      eventType: "follow-up-planning",
      label: "已转成规划目标",
    });
    expect(timeline.some(item => item.eventType === "reviewed")).toBe(true);
    expect(timeline.some(item => item.eventType === "created")).toBe(true);
  });

  it("round-trips workspace assets with edited memory tags", () => {
    const assets = upsertAiMemoryCard(
      getDefaultAiWorkspaceAssets(),
      createAiMemoryCardFromRun({
        id: "run_roundtrip",
        feature: "memory-query",
        summary: "需要持续关注",
        responseText: "roundtrip",
        createdAt: "2026-04-13T08:00:00.000Z",
      })!
    );

    const updated = updateAiMemoryCardTags(assets, {
      cardId: assets.memoryCards[0]!.id,
      tags: ["sleep", "workflow"],
    });

    expect(parseAiWorkspaceAssets(serializeAiWorkspaceAssets(updated))).toEqual(
      updated
    );
  });

  it("serializes a memory card into export json with metadata", () => {
    const card = createAiMemoryCardFromRun({
      id: "run_export_1",
      feature: "memory-query",
      summary: "需要保留的导出摘要",
      responseText: "导出正文",
      createdAt: "2026-04-13T08:00:00.000Z",
    })!;

    const serialized = serializeAiMemoryCardForExport(card, {
      exportedAt: "2026-04-13T12:00:00.000Z",
    });
    const parsed = JSON.parse(serialized);

    expect(parsed).toMatchObject({
      type: "yurritime-ai-memory-card",
      version: 1,
      exportedAt: "2026-04-13T12:00:00.000Z",
    });
    expect(parsed.card.title).toBe(card.title);
    expect(parsed.card.timelineEvents).toHaveLength(1);
  });

  it("formats a memory card as markdown for copy or download", () => {
    const card = {
      ...createAiMemoryCardFromCustomRecord({
        id: 88,
        date: "2026-04-13",
        title: "项目纪要",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["milestone", "backend"],
        plainNotes: "完成多用户 AI 工作区能力。",
        createdAt: "2026-04-13T08:30:00.000Z",
      }),
      pinned: true,
    };

    const markdown = formatAiMemoryCardAsMarkdown(card, {
      exportedAt: "2026-04-13T12:00:00.000Z",
    });

    expect(markdown).toContain("# 项目纪要 · 2026-04-13");
    expect(markdown).toContain("- 来源模块：自定义记录");
    expect(markdown).toContain("## 标签");
    expect(markdown).toContain("- milestone");
    expect(markdown).toContain("## 时间线");
    expect(markdown).toContain("来源记录：project");
  });

  it("serializes and parses an ai workspace export bundle", () => {
    const assets = upsertAiMemoryCard(
      upsertRunRecipe(
        getDefaultAiWorkspaceAssets(),
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:day:整理今天的执行动作",
        })!
      ),
      createAiMemoryCardFromRun({
        id: "run_export_bundle",
        feature: "review",
        summary: "导出工作区摘要",
        responseText: "导出工作区正文",
        createdAt: "2026-04-13T08:00:00.000Z",
      })!
    );

    const payload = parseAiWorkspaceImportPayload(
      serializeAiWorkspaceExportBundle(assets, {
        exportedAt: "2026-04-13T12:00:00.000Z",
      })
    );

    expect(payload).toMatchObject({
      source: "workspace-bundle",
      exportedAt: "2026-04-13T12:00:00.000Z",
      availableKinds: [
        "draftInboxItems",
        "promptPresets",
        "previewTemplates",
        "runRecipes",
        "memoryCards",
      ],
    });
    expect(payload.assets.runRecipes).toHaveLength(1);
    expect(payload.assets.memoryCards).toHaveLength(1);
  });

  it("extracts ai workspace assets from a full data safety export", () => {
    const assets = upsertAiMemoryCard(
      getDefaultAiWorkspaceAssets(),
      createAiMemoryCardFromRun({
        id: "run_data_safety_workspace",
        feature: "memory-query",
        summary: "从整库备份恢复 AI 工作区",
        responseText: "workspace",
        createdAt: "2026-04-13T08:00:00.000Z",
      })!
    );

    const payload = parseAiWorkspaceImportPayload({
      version: 2,
      exportedAt: "2026-04-13T12:00:00.000Z",
      data: {
        userSettings: [
          {
            key: "ai-assistant-assets-v1",
            value: serializeAiWorkspaceAssets(assets),
          },
        ],
      },
    });

    expect(payload).toMatchObject({
      source: "data-safety-export",
      exportedAt: "2026-04-13T12:00:00.000Z",
      availableKinds: [
        "draftInboxItems",
        "promptPresets",
        "previewTemplates",
        "runRecipes",
        "memoryCards",
      ],
    });
    expect(payload.assets.memoryCards[0]?.summary).toContain("整库备份");
  });

  it("tracks declared import kinds even when the imported arrays are empty", () => {
    const payload = parseAiWorkspaceImportPayload({
      promptPresets: [],
      memoryCards: [],
    });

    expect(payload).toMatchObject({
      source: "workspace-assets",
      availableKinds: ["promptPresets", "memoryCards"],
    });
    expect(payload.assets.promptPresets).toEqual([]);
    expect(payload.assets.memoryCards).toEqual([]);
  });

  it("supports replace import that clears a declared asset kind with empty items", () => {
    const current = upsertPromptPreset(getDefaultAiWorkspaceAssets(), {
      id: "prompt_existing",
      title: "现有提示词",
      target: "memory-question",
      content: "current",
      createdAt: "2026-04-10T09:00:00.000Z",
      sourceFeature: "memory-query",
    });
    const payload = parseAiWorkspaceImportPayload({
      promptPresets: [],
    });

    const replaced = applyAiWorkspaceImport(
      current,
      payload.assets,
      payload.availableKinds,
      "replace"
    );

    expect(payload.availableKinds).toEqual(["promptPresets"]);
    expect(replaced.promptPresets).toEqual([]);
  });

  it("merges ai workspace assets by semantic identity", () => {
    const current = upsertAiMemoryCard(
      upsertRunRecipe(
        getDefaultAiWorkspaceAssets(),
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:week:延续当前工作流",
        })!
      ),
      {
        ...createAiMemoryCardFromRun({
          id: "run_merge_card",
          feature: "review",
          summary: "旧摘要",
          responseText: "旧内容",
          createdAt: "2026-04-10T08:00:00.000Z",
        })!,
        updatedAt: "2026-04-10T08:00:00.000Z",
      }
    );
    const imported = {
      ...getDefaultAiWorkspaceAssets(),
      runRecipes: [
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:week:延续当前工作流",
        })!,
      ],
      memoryCards: [
        {
          ...createAiMemoryCardFromRun({
            id: "run_merge_card",
            feature: "review",
            summary: "新摘要",
            responseText: "新内容",
            createdAt: "2026-04-10T08:00:00.000Z",
          })!,
          updatedAt: "2026-04-13T08:00:00.000Z",
        },
      ],
    };

    const merged = mergeAiWorkspaceAssets(current, imported);

    expect(merged.runRecipes).toHaveLength(1);
    expect(merged.memoryCards).toHaveLength(1);
    expect(merged.memoryCards[0]?.summary).toBe("新摘要");
  });

  it("builds workspace import diff preview for merge and replace", () => {
    const current = {
      ...getDefaultAiWorkspaceAssets(),
      runRecipes: [
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:week:延续当前工作流",
        })!,
      ],
      memoryCards: [
        {
          ...createAiMemoryCardFromRun({
            id: "run_diff_existing",
            feature: "review",
            summary: "当前摘要",
            responseText: "当前内容",
            createdAt: "2026-04-10T08:00:00.000Z",
          })!,
          updatedAt: "2026-04-10T08:00:00.000Z",
        },
      ],
    };
    const imported = {
      ...getDefaultAiWorkspaceAssets(),
      runRecipes: [
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:week:延续当前工作流",
        })!,
        createRunRecipeFromRun({
          feature: "review",
          inputText: "week:围绕最近状态复盘",
        })!,
      ],
      memoryCards: [
        {
          ...createAiMemoryCardFromRun({
            id: "run_diff_existing",
            feature: "review",
            summary: "导入摘要",
            responseText: "导入内容",
            createdAt: "2026-04-10T08:00:00.000Z",
          })!,
          updatedAt: "2026-04-13T08:00:00.000Z",
        },
      ],
    };

    const mergeDiff = compareAiWorkspaceAssets(current, imported, "merge");
    const replaceDiff = compareAiWorkspaceAssets(current, imported, "replace");

    expect(mergeDiff.find(item => item.key === "runRecipes")).toMatchObject({
      addedCount: 1,
      overlapCount: 1,
      removedCount: 0,
    });
    expect(mergeDiff.find(item => item.key === "memoryCards")).toMatchObject({
      addedCount: 0,
      overlapCount: 1,
      removedCount: 0,
    });
    expect(replaceDiff.find(item => item.key === "memoryCards")).toMatchObject({
      overlapCount: 1,
      removedCount: 0,
    });
  });

  it("applies selective workspace import without affecting unselected kinds", () => {
    const current = {
      ...getDefaultAiWorkspaceAssets(),
      draftInboxItems: [createDraftInboxItem("保留当前 Inbox")],
      runRecipes: [
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:week:当前配方",
        })!,
      ],
    };
    const imported = {
      ...getDefaultAiWorkspaceAssets(),
      runRecipes: [
        createRunRecipeFromRun({
          feature: "review",
          inputText: "week:围绕恢复状态复盘",
        })!,
      ],
    };

    const result = applyAiWorkspaceImport(
      current,
      imported,
      ["runRecipes"],
      "replace"
    );
    const diff = compareAiWorkspaceImport(
      current,
      imported,
      ["runRecipes"],
      "replace"
    );

    expect(result.draftInboxItems).toHaveLength(1);
    expect(result.runRecipes).toHaveLength(1);
    expect(result.runRecipes[0]?.feature).toBe("review");
    expect(diff.find(item => item.key === "draftInboxItems")).toMatchObject({
      hasChanges: false,
      removedCount: 0,
      importedWinCount: 0,
    });
    expect(diff.find(item => item.key === "runRecipes")).toMatchObject({
      hasChanges: true,
      addedCount: 1,
      removedCount: 1,
    });
  });

  it("summarizes ai workspace asset counts", () => {
    const assets = upsertAiMemoryCard(
      upsertRunRecipe(
        upsertDraftInboxItem(
          getDefaultAiWorkspaceAssets(),
          createDraftInboxItem("记录一个新的 AI 想法")
        ),
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:day:生成今天的动作",
        })!
      ),
      createAiMemoryCardFromRun({
        id: "run_summary_counts",
        feature: "alerts",
        summary: "统计摘要",
        responseText: "统计内容",
        createdAt: "2026-04-13T08:00:00.000Z",
      })!
    );

    expect(summarizeAiWorkspaceAssets(assets)).toMatchObject({
      draftInboxItems: 1,
      runRecipes: 1,
      memoryCards: 1,
      total: 3,
    });
  });

  it("picks selected workspace asset kinds for partial import", () => {
    const assets = upsertAiMemoryCard(
      upsertRunRecipe(
        upsertDraftInboxItem(
          getDefaultAiWorkspaceAssets(),
          createDraftInboxItem("记录一个新的 AI 想法")
        ),
        createRunRecipeFromRun({
          feature: "workflow",
          inputText: "week:day:生成今天的动作",
        })!
      ),
      createAiMemoryCardFromRun({
        id: "run_partial_import",
        feature: "alerts",
        summary: "统计摘要",
        responseText: "统计内容",
        createdAt: "2026-04-13T08:00:00.000Z",
      })!
    );

    const picked = pickAiWorkspaceAssets(assets, ["runRecipes", "memoryCards"]);

    expect(picked.draftInboxItems).toHaveLength(0);
    expect(picked.runRecipes).toHaveLength(1);
    expect(picked.memoryCards).toHaveLength(1);
    expect(listNonEmptyAiWorkspaceAssetKinds(picked)).toEqual([
      "runRecipes",
      "memoryCards",
    ]);
  });

  it("applies partial workspace import without clearing unselected asset kinds", () => {
    const current = upsertPromptPreset(
      upsertAiMemoryCard(
        getDefaultAiWorkspaceAssets(),
        createAiMemoryCardFromRun({
          id: "run_current_memory",
          feature: "review",
          summary: "当前记忆",
          responseText: "current",
          createdAt: "2026-04-10T08:00:00.000Z",
        })!
      ),
      {
        id: "prompt_current",
        title: "当前提示词",
        target: "memory-question",
        content: "当前内容",
        createdAt: "2026-04-10T09:00:00.000Z",
        sourceFeature: "memory-query",
      }
    );
    const imported = upsertAiMemoryCard(
      getDefaultAiWorkspaceAssets(),
      createAiMemoryCardFromRun({
        id: "run_imported_memory",
        feature: "alerts",
        summary: "导入记忆",
        responseText: "imported",
        createdAt: "2026-04-13T08:00:00.000Z",
      })!
    );

    const replaced = applyAiWorkspaceImport(
      current,
      imported,
      ["memoryCards"],
      "replace"
    );

    expect(replaced.memoryCards).toHaveLength(1);
    expect(replaced.memoryCards[0]?.summary).toContain("导入记忆");
    expect(replaced.promptPresets).toHaveLength(1);
    expect(replaced.promptPresets[0]?.title).toBe("当前提示词");
  });

  it("stores and formats reusable workspace import profiles", () => {
    const profiles = upsertAiWorkspaceImportProfile([], {
      title: "只导入记忆卡",
      selectedKinds: ["memoryCards"],
      mode: "merge",
    });

    expect(profiles).toHaveLength(1);
    expect(formatAiWorkspaceImportProfileScope(profiles[0]!)).toBe(
      "合并 · 记忆卡片"
    );
    expect(
      parseAiWorkspaceImportProfiles(
        serializeAiWorkspaceImportProfiles(profiles)
      )
    ).toEqual(profiles);
  });

  it("deletes stored workspace import profiles", () => {
    const profiles = upsertAiWorkspaceImportProfile([], {
      title: "替换模板",
      selectedKinds: ["previewTemplates"],
      mode: "replace",
    });

    expect(deleteAiWorkspaceImportProfile(profiles, profiles[0]!.id)).toEqual(
      []
    );
  });

  it("stores and formats workspace import history", () => {
    const history = appendAiWorkspaceImportHistory([], {
      fileName: "workspace.json",
      source: "workspace-bundle",
      mode: "merge",
      selectedKinds: ["memoryCards", "runRecipes"],
      importedTotal: 3,
      resultTotal: 8,
      createdAt: "2026-04-14T08:00:00.000Z",
    });

    expect(
      parseAiWorkspaceImportHistory(serializeAiWorkspaceImportHistory(history))
    ).toEqual(history);
    expect(formatAiWorkspaceImportHistorySummary(history[0]!)).toBe(
      "合并 · 记忆卡片 / 运行配方 · 导入 3 项 · 当前共 8 项"
    );
  });

  it("extracts replay selection from workspace import history", () => {
    const history = appendAiWorkspaceImportHistory([], {
      fileName: "workspace.json",
      source: "workspace-bundle",
      mode: "replace",
      selectedKinds: ["memoryCards", "promptPresets"],
      importedTotal: 2,
      resultTotal: 4,
      createdAt: "2026-04-14T08:00:00.000Z",
    });

    expect(getAiWorkspaceImportHistoryReplaySelection(history[0]!)).toEqual({
      mode: "replace",
      selectedKinds: ["memoryCards", "promptPresets"],
    });
    expect(
      getAiWorkspaceImportHistoryReplaySelection(history[0]!, ["memoryCards"])
    ).toEqual({
      mode: "replace",
      selectedKinds: ["memoryCards"],
    });
  });

  it("caps workspace import history to the maximum length", () => {
    let history = clearAiWorkspaceImportHistory();

    for (let index = 0; index < 20; index += 1) {
      history = appendAiWorkspaceImportHistory(history, {
        fileName: `workspace-${index}.json`,
        source: "workspace-bundle",
        mode: "merge",
        selectedKinds: ["memoryCards"],
        importedTotal: 1,
        resultTotal: index + 1,
        createdAt: `2026-04-14T08:${String(index).padStart(2, "0")}:00.000Z`,
      });
    }

    expect(history).toHaveLength(16);
    expect(history[0]?.fileName).toBe("workspace-19.json");
    expect(trimAiWorkspaceImportHistory(history, 5)).toHaveLength(5);
  });
});
