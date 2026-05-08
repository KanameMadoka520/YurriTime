import { describe, expect, it } from "vitest";
import { buildAiProviderRoutingDiagnostics } from "./aiProviderRoutingDiagnostics";

describe("aiProviderRoutingDiagnostics", () => {
  it("marks unassigned scopes and high-failure scopes with suggestions", () => {
    const diagnostics = buildAiProviderRoutingDiagnostics({
      profiles: [
        {
          id: "local",
          baseUrl: "http://127.0.0.1:11434/v1",
          providerLabel: "Local",
        },
        {
          id: "cloud",
          baseUrl: "https://api.openai.com/v1",
          providerLabel: "Cloud",
        },
      ],
      routingPreferences: {
        configTest: null,
        preview: "local",
        records: null,
        analysis: null,
        review: "cloud",
        planning: "cloud",
        memory: null,
        alerts: null,
        workflow: "cloud",
      },
      runs: [
        {
          id: "run-review-1",
          feature: "review",
          status: "failed",
          createdAt: "2026-05-08T08:00:00.000Z",
          updatedAt: "2026-05-08T08:00:00.000Z",
          confirmedAt: null,
          undoneAt: null,
          inputText: "",
          summary: "",
          warnings: [],
          followUpQuestions: [],
          artifacts: [],
          operations: [],
          appliedOperations: [],
          responseText: null,
          error: "timeout",
          provider: {
            providerType: "openai-responses",
            providerLabel: "Cloud",
            baseUrl: "https://api.openai.com/v1",
            model: "gpt-4o-mini",
            configFingerprint: "fp1",
          },
        },
        {
          id: "run-review-2",
          feature: "review",
          status: "failed",
          createdAt: "2026-05-08T09:00:00.000Z",
          updatedAt: "2026-05-08T09:00:00.000Z",
          confirmedAt: null,
          undoneAt: null,
          inputText: "",
          summary: "",
          warnings: [],
          followUpQuestions: [],
          artifacts: [],
          operations: [],
          appliedOperations: [],
          responseText: null,
          error: "timeout",
          provider: {
            providerType: "openai-responses",
            providerLabel: "Cloud",
            baseUrl: "https://api.openai.com/v1",
            model: "gpt-4o-mini",
            configFingerprint: "fp1",
          },
        },
      ],
    });

    const recordsScope = diagnostics.find(item => item.scope === "records");
    const reviewScope = diagnostics.find(item => item.scope === "review");

    expect(recordsScope?.isUnassigned).toBe(true);
    expect(recordsScope?.suggestedProfileLabel).toBe("Local");
    expect(reviewScope?.hasHighFailureRatio).toBe(true);
    expect(reviewScope?.suggestedProfileLabel).toBe("Local");
  });
});
