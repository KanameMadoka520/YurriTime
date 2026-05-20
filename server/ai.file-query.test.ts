import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-file-query-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");
process.env.LOCAL_UPLOAD_DIR = path.join(tempDir, "uploads");
process.env.STORAGE_DRIVER = "local";

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai file query cache", () => {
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

  it("caches extracted file text for repeated file questions", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "fileqa",
      name: "File QA",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "qwen2.5:14b-instruct",
      temperature: 0.2,
    });

    const fileKey = `${user.id}-files/research-notes.txt`;
    const absPath = path.join(process.env.LOCAL_UPLOAD_DIR!, fileKey);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(
      absPath,
      [
        "2026-04-09 论文笔记：",
        "1. 晨跑 5km，31 分钟。",
        "2. 阅读 RLHF 综述 18 页。",
      ].join("\n"),
      "utf-8"
    );

    const fileRecord = await localDb.addUserFile({
      userId: user.id,
      filename: "research-notes.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: fs.statSync(absPath).size,
      category: "notes",
      notes: "cache test",
    });

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("RLHF");
      expect(body.messages[0].content).toContain("晨跑 5km");

      const question = String(body.messages[1]?.content ?? "");
      const content =
        question.startsWith("这份文件记录了什么阅读信息")
          ? "结论：这份文件明确提到阅读 RLHF 综述 18 页。依据：原文第二条。"
          : "结论：文件里还记录了晨跑 5km，用时 31 分钟。依据：原文第一条。";

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content,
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

    const firstRun = await ai.askAiFileQuestion(user.id, {
      fileId: fileRecord.id,
      question: "这份文件记录了什么阅读信息？",
    });

    expect(firstRun.feature).toBe("file-query");
    expect(firstRun.responseText).toContain("18 页");

    const cacheRaw = await localDb.getUserSetting(user.id, "ai-file-cache-v1");
    expect(cacheRaw).toContain("research-notes.txt");
    expect(cacheRaw).toContain("晨跑 5km");

    fs.rmSync(absPath, { force: true });

    const secondRun = await ai.askAiFileQuestion(user.id, {
      fileId: fileRecord.id,
      question: "除了阅读，这份文件还记录了什么？",
    });

    expect(secondRun.feature).toBe("file-query");
    expect(secondRun.responseText).toContain("晨跑 5km");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  }, 120000);
});
