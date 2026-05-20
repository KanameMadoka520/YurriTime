import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-foundation-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai foundation", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("stores config and supports preview confirm undo workflows", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "agent",
      name: "Agent User",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "qwen2.5:14b-instruct",
      temperature: 0.1,
    });

    const configState = await ai.getAiConfigState(user.id);
    expect(configState.config.enabled).toBe(true);
    expect(configState.config.providerLabel).toBe("Ollama");
    expect(configState.config.apiKey).toBe("");
    expect(configState.hasApiKey).toBe(false);

    const previewRun = await ai.createAiPreviewRunFromDraft(
      user.id,
      "inbox-preview",
      "昨天做了一个 25 分钟番茄，再记一个阅读记录",
      {
        summary: "提取了番茄钟和阅读记录",
        warnings: [],
        followUpQuestions: [],
        operations: [
          {
            kind: "addPomodoroSession",
            data: {
              date: "2026-04-09",
              startTime: "20:00:00",
              duration: 25,
              category: "reading",
              taskNote: "论文阅读",
              completed: true,
            },
          },
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-04-09",
              recordType: "reading",
              title: "阅读记录",
              value: 18,
              unit: "pages",
              tags: ["paper"],
              notes: "AI inbox test",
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

    expect(previewRun.status).toBe("preview_ready");
    expect(previewRun.operations).toHaveLength(2);
    expect((await ai.listAiRuns(user.id))[0]?.id).toBe(previewRun.id);

    const editedRun = await ai.updateAiPreviewRun(user.id, previewRun.id, {
      summary: "只保留番茄钟记录",
      warnings: [],
      followUpQuestions: [],
      operations: [previewRun.operations[0]!],
    });

    expect(editedRun.summary).toBe("只保留番茄钟记录");
    expect(editedRun.operations).toHaveLength(1);

    const appliedRun = await ai.confirmAiRun(user.id, previewRun.id);
    expect(appliedRun.status).toBe("applied");
    expect(appliedRun.appliedOperations).toHaveLength(1);
    expect((await localDb.getPomodoroSessions(user.id)).length).toBe(1);
    expect((await localDb.getCustomRecords(user.id)).length).toBe(0);

    const undoneRun = await ai.undoAiRun(user.id, previewRun.id);
    expect(undoneRun.status).toBe("undone");
    expect((await localDb.getPomodoroSessions(user.id)).length).toBe(0);
    expect((await localDb.getCustomRecords(user.id)).length).toBe(0);
  }, 120000);
});
