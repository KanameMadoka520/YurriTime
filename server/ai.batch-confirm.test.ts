import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-ai-batch-confirm-")
);
process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai batch confirmation", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("confirms multiple preview runs in one batch request", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "batchagent",
      name: "Batch Agent",
      password: "secret123",
    });

    const firstRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "inbox-preview",
      "批量确认一",
      {
        summary: "第一份草稿",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-04-12",
              recordType: "note",
              title: "批量记录 A",
              value: null,
              unit: "",
              tags: ["batch"],
              notes: "A",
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

    const secondRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "planning",
      "week:批量确认二",
      {
        summary: "第二份草稿",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-04-13",
              targetProblems: 5,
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

    const result = await ai.confirmAiRunsBatch(user.id, {
      runIds: [firstRun.id, secondRun.id],
    });

    expect(result.confirmedCount).toBe(2);
    expect(result.totalAppliedOperations).toBe(2);

    const runs = await ai.listAiRuns(user.id);
    expect(runs.find(run => run.id === firstRun.id)?.status).toBe("applied");
    expect(runs.find(run => run.id === secondRun.id)?.status).toBe("applied");
    expect((await localDb.getCustomRecords(user.id)).length).toBe(1);
    expect(
      (await localDb.getDailyGoals(user.id)).find(
        item => item.date === "2026-04-13"
      )?.targetProblems
    ).toBe(5);
  }, 120000);
});
