import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-ai-batch-records-")
);
process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai batch save records", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("saves multiple ai runs as custom records in one batch", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "batchsave",
      name: "Batch Save",
      password: "secret123",
    });

    const reviewRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "planning",
      "week:恢复节奏",
      {
        summary: "一份可保存的规划草稿",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-04-14",
              targetProblems: 3,
            },
          },
        ],
      },
      {
        providerType: "openai-compatible-chat",
        providerLabel: "Test Provider",
        baseUrl: "http://localhost:1234/v1",
        model: "fake-model",
      }
    );

    const workflowRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "workflow",
      "week:week:生成下周安排",
      {
        summary: "一份可保存的工作流草稿",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-04-14",
              recordType: "note",
              title: "工作流输出",
              value: null,
              unit: "",
              tags: ["workflow"],
              notes: "batch save",
            },
          },
        ],
      },
      {
        providerType: "openai-compatible-chat",
        providerLabel: "Test Provider",
        baseUrl: "http://localhost:1234/v1",
        model: "fake-model",
      }
    );

    const result = await ai.saveAiRunsAsRecordsBatch(user.id, {
      runIds: [reviewRun.id, workflowRun.id],
    });

    expect(result.savedCount).toBe(2);
    const records = await localDb.getCustomRecords(user.id);
    expect(records.length).toBe(2);
    expect(records.map(record => record.recordType).sort()).toEqual([
      "ai-weekly-plan",
      "ai-workflow",
    ]);
  }, 120000);
});
