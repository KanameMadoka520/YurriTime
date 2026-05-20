import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-daily-goal-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai daily goal operations", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("applies and undoes daily goal operations for both new and existing goals", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "goalagent",
      name: "Goal Agent",
      password: "secret123",
    });

    await localDb.upsertDailyGoal(user.id, "2026-04-10", 3);
    await localDb.incrementDailyGoalCompleted(user.id, "2026-04-10");

    const previewRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "planning",
      "daily goal test",
      {
        summary: "调整并新增了每日目标",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-04-10",
              targetProblems: 5,
            },
          },
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-04-11",
              targetProblems: 4,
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

    const appliedRun = await ai.confirmAiRun(user.id, previewRun.id);
    expect(appliedRun.appliedOperations).toHaveLength(2);

    const afterApply = await localDb.getDailyGoals(user.id);
    expect(afterApply.find((item) => item.date === "2026-04-10")?.targetProblems).toBe(5);
    expect(afterApply.find((item) => item.date === "2026-04-10")?.completedProblems).toBe(1);
    expect(afterApply.find((item) => item.date === "2026-04-11")?.targetProblems).toBe(4);

    await ai.undoAiRun(user.id, previewRun.id);

    const afterUndo = await localDb.getDailyGoals(user.id);
    expect(afterUndo.find((item) => item.date === "2026-04-10")?.targetProblems).toBe(3);
    expect(afterUndo.find((item) => item.date === "2026-04-10")?.completedProblems).toBe(1);
    expect(afterUndo.some((item) => item.date === "2026-04-11")).toBe(false);
  }, 120000);
});
