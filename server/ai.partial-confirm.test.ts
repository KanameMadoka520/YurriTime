import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-partial-confirm-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai partial confirmation", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("applies only selected preview operations", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "partialagent",
      name: "Partial Agent",
      password: "secret123",
    });

    const previewRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "workflow",
      "partial confirm test",
      {
        summary: "包含番茄钟、自定义记录和每日目标三项草稿",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "addPomodoroSession",
            data: {
              date: "2026-04-10",
              startTime: "09:00:00",
              duration: 25,
              category: "algorithm",
              taskNote: "DP 练习",
              completed: true,
            },
          },
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-04-10",
              recordType: "note",
              title: "不应被写入",
              value: null,
              unit: "",
              tags: ["skip"],
              notes: "skip me",
            },
          },
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-04-10",
              targetProblems: 6,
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

    const appliedRun = await ai.confirmAiRun(user.id, previewRun.id, [0, 2]);
    expect(appliedRun.status).toBe("applied");
    expect(appliedRun.appliedOperations).toHaveLength(2);
    expect(appliedRun.artifacts.at(-1)?.title).toContain("局部确认");

    expect((await localDb.getPomodoroSessions(user.id)).length).toBe(1);
    expect((await localDb.getCustomRecords(user.id)).length).toBe(0);
    expect((await localDb.getDailyGoals(user.id)).find((item) => item.date === "2026-04-10")?.targetProblems).toBe(6);

    await ai.undoAiRun(user.id, previewRun.id);

    expect((await localDb.getPomodoroSessions(user.id)).length).toBe(0);
    expect((await localDb.getCustomRecords(user.id)).length).toBe(0);
    expect((await localDb.getDailyGoals(user.id)).length).toBe(0);
  }, 120000);
});
