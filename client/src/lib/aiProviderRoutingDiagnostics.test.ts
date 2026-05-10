import { describe, expect, it } from "vitest";
import {
  applyAiProviderRoutingPatchSuggestions,
  buildAiProviderRoutingDiagnostics,
  buildAiProviderRoutingPatchSuggestions,
} from "./aiProviderRoutingDiagnostics";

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
          id: "run-preview-1",
          feature: "inbox-preview",
          status: "preview_ready",
          createdAt: "2026-05-08T07:30:00.000Z",
          updatedAt: "2026-05-08T07:30:00.000Z",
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
          error: null,
          provider: {
            providerType: "ollama-chat",
            providerLabel: "Local",
            baseUrl: "http://127.0.0.1:11434",
            model: "qwen2.5:14b-instruct",
            configFingerprint: "fp0",
          },
        },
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
    const previewScope = diagnostics.find(item => item.scope === "preview");
    const reviewScope = diagnostics.find(item => item.scope === "review");

    expect(recordsScope?.isUnassigned).toBe(true);
    expect(recordsScope?.suggestedProfileLabel).toBe("Local");
    expect(recordsScope?.runLogHref).toContain("runLogRouteScope=records");
    expect(previewScope?.recentRunCount).toBe(1);
    expect(previewScope?.runLogHref).toContain("runLogRouteScope=preview");
    expect(reviewScope?.hasHighFailureRatio).toBe(true);
    expect(reviewScope?.suggestedProfileLabel).toBe("Local");
    expect(reviewScope?.failedRunLogHref).toContain("runLogRouteScope=review");
    expect(reviewScope?.failedRunLogHref).toContain("runLogStatus=failed");

    const suggestions = buildAiProviderRoutingPatchSuggestions(diagnostics);
    expect(suggestions.length).toBeGreaterThanOrEqual(2);
    expect(suggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: "records",
          mode: "assign",
          nextProfileLabel: "Local",
        }),
        expect.objectContaining({
          scope: "review",
          mode: "reassign",
          currentProfileLabel: "Cloud",
          nextProfileLabel: "Local",
        }),
      ])
    );

    expect(
      applyAiProviderRoutingPatchSuggestions(
        {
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
        suggestions
      )
    ).toMatchObject({
      records: "local",
      review: "local",
      preview: "local",
      planning: "cloud",
    });
  });
});
