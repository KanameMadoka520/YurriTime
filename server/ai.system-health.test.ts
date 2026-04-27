import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-system-health-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai system health", () => {
  let userId = 0;

  beforeAll(async () => {
    const localDb = await localDbPromise;
    const { user } = await localDb.registerLocalAuthUser({
      username: "ai_system_health_user",
      name: "AI System Health User",
      password: "secret123",
    });
    userId = user.id;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it(
    "invalidates previous successful verification when auth-sensitive config changes",
    async () => {
      const ai = await aiPromise;

    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "READY from chat" } }],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await ai.testAiConnection(userId, {
      enabled: true,
      providerType: "openai-chat-completions",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "original-key",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
    });

    await ai.saveAiConfig(userId, {
      enabled: true,
      providerType: "openai-chat-completions",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "rotated-key",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
    });

      const health = await ai.getAiSystemHealth([userId]);

      expect(health).toEqual(
        expect.objectContaining({
          status: "unknown",
          enabledUsers: 1,
          validConfigUsers: 1,
          unverifiedUsers: 1,
          connectionVerifiedUsers: 0,
          workflowProvenUsers: 0,
        })
      );
    },
    20_000
  );
});
