import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-file-workflow-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");
process.env.LOCAL_UPLOAD_DIR = path.join(tempDir, "uploads");
process.env.STORAGE_DRIVER = "local";

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai file workflow", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    delete process.env.LOCAL_UPLOAD_DIR;
    delete process.env.STORAGE_DRIVER;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("creates a preview-ready file workflow with step artifacts", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "fileflow",
      name: "File Flow",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "LM Studio",
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model",
      temperature: 0.2,
    });

    const fileKey = `${user.id}-files/weekly-notes.txt`;
    const absPath = path.join(process.env.LOCAL_UPLOAD_DIR!, fileKey);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(
      absPath,
      [
        "周报：",
        "- 晨跑 5km，用时 31 分钟",
        "- 阅读 RLHF 综述 18 页",
      ].join("\n"),
      "utf-8"
    );

    const fileRecord = await localDb.addUserFile({
      userId: user.id,
      filename: "weekly-notes.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: fs.statSync(absPath).size,
      category: "notes",
      notes: "workflow source",
    });

    let callIndex = 0;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      callIndex += 1;
      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("weekly-notes.txt");

      if (callIndex === 1) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    "这份文件主要记录了晨跑和论文阅读，适合转成运动与阅读类自定义记录。",
                },
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: "提取了运动和阅读两条记录草稿",
                  warnings: [],
                  followUpQuestions: [],
                  operations: [
                    {
                      kind: "addCustomRecord",
                      data: {
                        date: "2026-04-09",
                        recordType: "running",
                        title: "晨跑",
                        value: 5,
                        unit: "km",
                        tags: ["exercise"],
                        notes: "31 分钟",
                      },
                    },
                    {
                      kind: "addCustomRecord",
                      data: {
                        date: "2026-04-09",
                        recordType: "reading",
                        title: "RLHF 阅读",
                        value: 18,
                        unit: "pages",
                        tags: ["paper", "rlhf"],
                        notes: "来自文件工作流",
                      },
                    },
                  ],
                }),
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const run = await ai.runAiFileWorkflow(user.id, {
      fileId: fileRecord.id,
      prompt: "请整理成可确认的记录",
    });

    expect(run.feature).toBe("file-workflow");
    expect(run.status).toBe("preview_ready");
    expect(run.artifacts).toHaveLength(2);
    expect(run.artifacts[0]?.title).toContain("文件摘要");
    expect(run.artifacts[1]?.title).toContain("记录草稿");
    expect(run.operations).toHaveLength(2);

    const saved = await ai.saveAiRunAsRecord(user.id, {
      runId: run.id,
      title: "文件工作流归档",
    });
    expect(saved.title).toBe("文件工作流归档");

    const applied = await ai.confirmAiRun(user.id, run.id);
    expect(applied.status).toBe("applied");
    expect(applied.appliedOperations).toHaveLength(2);

    const customRecords = await localDb.getCustomRecords(user.id);
    expect(customRecords).toHaveLength(3);
    expect(customRecords.find((item) => item.title === "文件工作流归档")?.notes).toContain(
      "步骤 1 · 文件摘要"
    );
  }, 120000);
});
