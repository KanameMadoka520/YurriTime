import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-ai-routing-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");

describe("ai provider routing", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("clones provider profiles and preserves routing preferences", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "routing",
      name: "Routing User",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      action: "upsert",
      enabled: true,
      providerType: "ollama-chat",
      providerLabel: "Ollama",
      baseUrl: "http://127.0.0.1:11434",
      model: "qwen2.5:14b-instruct",
      temperature: 0.2,
      systemPrompt: "",
      extraHeadersJson: "",
    });

    const initialState = await ai.getAiConfigState(user.id);
    const sourceProfile = initialState.profiles[0];
    expect(sourceProfile?.providerLabel).toBe("Ollama");

    await ai.saveAiConfig(user.id, {
      action: "clone-profile",
      profileId: sourceProfile?.id ?? "",
    });

    const clonedState = await ai.getAiConfigState(user.id);
    expect(clonedState.profiles).toHaveLength(2);
    expect(clonedState.activeProfileId).toBe(clonedState.profiles[0]?.id ?? null);
    expect(clonedState.profiles[0]?.providerLabel).toBe("Ollama");
    expect(clonedState.profiles[0]?.id).not.toBe(clonedState.profiles[1]?.id);

    await ai.saveAiConfig(user.id, {
      action: "set-routing",
      routingPreferences: {
        configTest: clonedState.profiles[0]?.id ?? null,
        preview: clonedState.profiles[0]?.id ?? null,
        records: clonedState.profiles[0]?.id ?? null,
        analysis: clonedState.profiles[0]?.id ?? null,
        review: clonedState.profiles[0]?.id ?? null,
        planning: clonedState.profiles[0]?.id ?? null,
        memory: clonedState.profiles[0]?.id ?? null,
        alerts: clonedState.profiles[0]?.id ?? null,
        workflow: clonedState.profiles[0]?.id ?? null,
      },
    });

    const routedState = await ai.getAiConfigState(user.id);
    expect(routedState.routingPreferences.preview).toBe(
      routedState.profiles[0]?.id ?? null
    );
    expect(routedState.routingPreferences.workflow).toBe(
      routedState.profiles[0]?.id ?? null
    );
  }, 120000);
});
