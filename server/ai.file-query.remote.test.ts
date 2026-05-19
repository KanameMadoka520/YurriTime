import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-ai-file-query-remote-")
);
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");
process.env.STORAGE_DRIVER = "forge";
process.env.BUILT_IN_FORGE_API_URL = "https://forge-storage.example.com/";
process.env.BUILT_IN_FORGE_API_KEY = "forge-secret";

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai file query with remote storage", () => {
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

  it("downloads remote text attachments before answering file questions", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "remotefileqa",
      name: "Remote File QA",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "qwen2.5:14b-instruct",
      temperature: 0.2,
    });

    const fileKey = `${user.id}-files/research-notes-remote.txt`;
    const fileRecord = await localDb.addUserFile({
      userId: user.id,
      filename: "research-notes-remote.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: Buffer.from(
        [
          "2026-04-09 论文笔记：",
          "1. 晨跑 5km，31 分钟。",
          "2. 阅读 RLHF 综述 18 页。",
        ].join("\n")
      ).length,
      category: "notes",
      notes: "remote query source",
    });

    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const requestUrl = String(url);
      if (
        requestUrl.startsWith(
          "https://forge-storage.example.com/v1/storage/downloadUrl"
        )
      ) {
        return new Response(
          JSON.stringify({
            url: "https://remote-storage.example.com/research-notes-remote.txt",
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      if (
        requestUrl ===
        "https://remote-storage.example.com/research-notes-remote.txt"
      ) {
        return new Response(
          [
            "2026-04-09 论文笔记：",
            "1. 晨跑 5km，31 分钟。",
            "2. 阅读 RLHF 综述 18 页。",
          ].join("\n"),
          {
            status: 200,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          }
        );
      }

      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("RLHF");
      expect(body.messages[0].content).toContain("晨跑 5km");
      expect(body.messages[1].content).toContain("阅读信息");

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  "结论：这份文件明确提到阅读 RLHF 综述 18 页。依据：原文第二条。",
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

    const run = await ai.askAiFileQuestion(user.id, {
      fileId: fileRecord.id,
      question: "这份文件记录了什么阅读信息？",
    });

    expect(run.feature).toBe("file-query");
    expect(run.responseText).toContain("RLHF");
    expect(fetchMock).toHaveBeenCalled();
  }, 120000);
});
