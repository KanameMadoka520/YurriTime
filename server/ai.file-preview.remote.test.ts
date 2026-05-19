import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-ai-file-preview-remote-")
);
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");
process.env.STORAGE_DRIVER = "forge";
process.env.BUILT_IN_FORGE_API_URL = "https://forge-storage.example.com/";
process.env.BUILT_IN_FORGE_API_KEY = "forge-secret";

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai file record preview with remote storage", () => {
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

  it("downloads remote text attachments before generating a preview record draft", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "remotefileagent",
      name: "Remote File Agent",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "LM Studio",
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model",
      temperature: 0.2,
    });

    const fileKey = `${user.id}-files/remote-notes.txt`;
    const fileRecord = await localDb.addUserFile({
      userId: user.id,
      filename: "remote-notes.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: Buffer.from(
        [
          "2026-04-09 晨跑 5km，用时 31 分钟。",
          "晚上阅读论文 18 页，主题是 RLHF。",
        ].join("\n")
      ).length,
      category: "notes",
      notes: "AI preview remote source",
    });

    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const requestUrl = String(url);
      if (
        requestUrl.startsWith(
          "https://forge-storage.example.com/v1/storage/downloadUrl"
        )
      ) {
        expect(
          (init?.headers as Record<string, string> | undefined)?.Authorization
        ).toBe("Bearer forge-secret");
        return new Response(
          JSON.stringify({
            url: "https://remote-storage.example.com/remote-notes.txt",
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      if (requestUrl === "https://remote-storage.example.com/remote-notes.txt") {
        return new Response(
          [
            "2026-04-09 晨跑 5km，用时 31 分钟。",
            "晚上阅读论文 18 页，主题是 RLHF。",
          ].join("\n"),
          {
            status: 200,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          }
        );
      }

      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("文件名：remote-notes.txt");
      expect(body.messages[0].content).toContain("RLHF");
      expect(body.messages[0].content).toContain("晨跑 5km");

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
    expect(previewRun.operations).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalled();
  }, 120000);
});
