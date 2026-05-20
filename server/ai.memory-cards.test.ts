import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-memory-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);

const aiPromise = import("./ai");
const dbPromise = import("./db");

function buildStructuredCustomRecordNotes(input: {
  templateId: string;
  templateName: string;
  fieldValues: Record<string, unknown>;
  plainNotes?: string;
}) {
  return `[[YURRITIME_CUSTOM_RECORD_META]]${JSON.stringify({
    version: 1,
    templateId: input.templateId,
    templateName: input.templateName,
    fieldValues: input.fieldValues,
  })}[[/YURRITIME_CUSTOM_RECORD_META]]${
    input.plainNotes ? `\n${input.plainNotes}` : ""
  }`;
}

describe("ai memory cards", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("includes active memory cards in memory-question context", async () => {
    const ai = await aiPromise;
    const db = await dbPromise;

    let lastBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        lastBody = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        return new Response(
          JSON.stringify({ output_text: "结论：当前最值得关注的是睡眠波动。" }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      })
    );

    const { user } = await db.registerLocalAuthUser({
      username: "memory_cards_user",
      name: "Memory Cards User",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      temperature: 0.2,
    });

    await db.setUserSetting(
      user.id,
      "ai-assistant-assets-v1",
      JSON.stringify({
        memoryCards: [
          {
            id: "memory_active_1",
            title: "睡眠波动记忆",
            summary: "最近两周睡眠波动和晚间训练负荷有关",
            content:
              "连续几次低睡眠日都出现在晚间训练偏重的前后，需要继续观察恢复节奏。",
            tags: ["ai", "sleep"],
            sourceFeature: "memory-query",
            sourceRunId: "run_memory_1",
            sourceRecordId: null,
            createdAt: "2026-04-13T08:00:00.000Z",
            updatedAt: "2026-04-13T08:00:00.000Z",
            pinned: true,
            archived: false,
          },
          {
            id: "memory_archived_1",
            title: "旧的归档记忆",
            summary: "这条记忆不应进入当前上下文",
            content: "archived",
            tags: ["old"],
            sourceFeature: "review",
            sourceRunId: "run_memory_2",
            sourceRecordId: null,
            createdAt: "2026-04-10T08:00:00.000Z",
            updatedAt: "2026-04-10T08:00:00.000Z",
            pinned: false,
            archived: true,
          },
        ],
      })
    );

    await ai.askAiMemoryQuestion(user.id, "我最近最值得关注的变化是什么？");

    const instructions = String(lastBody?.instructions ?? "");
    expect(instructions).toContain("memoryCards");
    expect(instructions).toContain("睡眠波动记忆");
    expect(instructions).not.toContain("旧的归档记忆");
  }, 120000);

  it("can save an ai run as a memory card and dedupe by source run id", async () => {
    const ai = await aiPromise;
    const db = await dbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              output_text: "提醒：今天最值得关注的是睡眠恢复和训练负荷。",
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );

    const { user } = await db.registerLocalAuthUser({
      username: "memory_card_save_user",
      name: "Memory Save User",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      temperature: 0.2,
    });

    const run = await ai.generateAiAlerts(user.id);
    const firstCard = await ai.saveAiRunAsMemoryCard(user.id, {
      runId: run.id,
      title: "自动化 · 每日提醒",
      extraTags: ["automation"],
    });
    const secondCard = await ai.saveAiRunAsMemoryCard(user.id, {
      runId: run.id,
      title: "自动化 · 每日提醒",
      extraTags: ["automation"],
    });

    const rawAssets = await db.getUserSetting(
      user.id,
      "ai-assistant-assets-v1"
    );
    const parsedAssets = JSON.parse(String(rawAssets ?? "{}")) as {
      memoryCards?: Array<Record<string, unknown>>;
    };

    expect(firstCard.id).toBe(secondCard.id);
    expect(parsedAssets.memoryCards).toHaveLength(1);
    expect(parsedAssets.memoryCards?.[0]).toMatchObject({
      title: "自动化 · 每日提醒",
      sourceRunId: run.id,
      sourceFeature: "alerts",
    });
    expect(parsedAssets.memoryCards?.[0]?.tags).toEqual(
      expect.arrayContaining(["automation", "alert", "ai"])
    );
  }, 120000);

  it("includes structured custom record template context in review prompts", async () => {
    const ai = await aiPromise;
    const db = await dbPromise;

    let lastBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        lastBody = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        return new Response(
          JSON.stringify({ output_text: "总体判断：阅读记录值得继续沉淀。" }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      })
    );

    const { user } = await db.registerLocalAuthUser({
      username: "structured_review_user",
      name: "Structured Review User",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      temperature: 0.2,
    });

    await db.addCustomRecord({
      userId: user.id,
      date: "2026-05-01",
      recordType: "reading",
      title: "数据库论文",
      value: 18,
      unit: "pages",
      tags: JSON.stringify(["reading", "database"]),
      notes: buildStructuredCustomRecordNotes({
        templateId: "starter_reading_note",
        templateName: "阅读笔记",
        fieldValues: {
          title: "数据库论文",
          pages: 18,
          topic: "database",
          excerpt: "索引策略值得复盘",
        },
        plainNotes: "重点看查询规划。",
      }),
    });

    await ai.generateAiReview(user.id, { period: "week", focus: "阅读" });

    const instructions = String(lastBody?.instructions ?? "");
    expect(instructions).toContain("customRecordTemplateStats");
    expect(instructions).toContain("structuredCustomRecords");
    expect(instructions).toContain("阅读笔记");
    expect(instructions).toContain("starter_reading_note");
    expect(instructions).toContain("structuredFields");
    expect(instructions).toContain("索引策略值得复盘");
  }, 120000);
});
