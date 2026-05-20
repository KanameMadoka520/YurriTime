import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-file-preview-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");
process.env.LOCAL_UPLOAD_DIR = path.join(tempDir, "uploads");
process.env.STORAGE_DRIVER = "local";

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai file record preview", () => {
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

  it("turns a local text attachment into a previewable record draft", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "fileagent",
      name: "File Agent",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "LM Studio",
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model",
      temperature: 0.2,
    });

    const fileKey = `${user.id}-files/notes.txt`;
    const absPath = path.join(process.env.LOCAL_UPLOAD_DIR!, fileKey);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(
      absPath,
      [
        "2026-04-09 晨跑 5km，用时 31 分钟。",
        "晚上阅读论文 18 页，主题是 RLHF。",
      ].join("\n"),
      "utf-8"
    );

    const fileRecord = await localDb.addUserFile({
      userId: user.id,
      filename: "notes.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: fs.statSync(absPath).size,
      category: "notes",
      notes: "AI preview source",
    });

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("文件名：notes.txt");
      expect(body.messages[1].content).toContain("提取可保存的记录草稿");

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: "提取了跑步和阅读两条记录",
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
                        title: "论文阅读",
                        value: 18,
                        unit: "pages",
                        tags: ["paper", "rlhf"],
                        notes: "来自附件解析",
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

    const previewRun = await ai.createAiPreviewFromFile(user.id, {
      fileId: fileRecord.id,
      prompt: "请提取可保存的记录草稿",
    });

    expect(previewRun.feature).toBe("file-record-preview");
    expect(previewRun.status).toBe("preview_ready");
    expect(previewRun.summary).toContain("跑步");
    expect(previewRun.operations).toHaveLength(2);

    const appliedRun = await ai.confirmAiRun(user.id, previewRun.id);
    expect(appliedRun.status).toBe("applied");
    expect(appliedRun.appliedOperations).toHaveLength(2);

    const customRecords = await localDb.getCustomRecords(user.id);
    expect(customRecords).toHaveLength(2);
    expect(customRecords.map((item) => item.recordType).sort()).toEqual([
      "reading",
      "running",
    ]);
  }, 120000);
});
