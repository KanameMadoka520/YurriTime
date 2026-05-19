import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-ai-file-workflow-remote-")
);
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");
process.env.STORAGE_DRIVER = "forge";
process.env.BUILT_IN_FORGE_API_URL = "https://forge-storage.example.com/";
process.env.BUILT_IN_FORGE_API_KEY = "forge-secret";

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai file workflow with remote storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    delete process.env.STORAGE_DRIVER;
    delete process.env.BUILT_IN_FORGE_API_URL;
    delete process.env.BUILT_IN_FORGE_API_KEY;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("downloads remote text attachments before creating a file workflow", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "remotefileflow",
      name: "Remote File Flow",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "LM Studio",
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model",
      temperature: 0.2,
    });

    const fileKey = `${user.id}-files/weekly-notes-remote.txt`;
    const fileRecord = await localDb.addUserFile({
      userId: user.id,
      filename: "weekly-notes-remote.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: Buffer.from(
        [
          "周报：",
          "- 晨跑 5km，用时 31 分钟",
          "- 阅读 RLHF 综述 18 页",
        ].join("\n")
      ).length,
      category: "notes",
      notes: "remote workflow source",
    });

    let callIndex = 0;
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const requestUrl = String(url);
      if (
        requestUrl.startsWith(
          "https://forge-storage.example.com/v1/storage/downloadUrl"
        )
      ) {
        return new Response(
          JSON.stringify({
            url: "https://remote-storage.example.com/weekly-notes-remote.txt",
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      if (
        requestUrl ===
        "https://remote-storage.example.com/weekly-notes-remote.txt"
      ) {
        return new Response(
          [
            "周报：",
            "- 晨跑 5km，用时 31 分钟",
            "- 阅读 RLHF 综述 18 页",
          ].join("\n"),
          {
            status: 200,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          }
        );
      }

      callIndex += 1;
      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("weekly-notes-remote.txt");
      expect(body.messages[0].content).toContain("晨跑 5km");
      expect(body.messages[0].content).toContain("RLHF");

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
    expect(run.operations).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalled();
  }, 120000);
});
