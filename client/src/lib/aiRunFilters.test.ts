import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { filterAiRuns, type AiRunFilterState } from "./aiRunFilters";

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-04-11T10:00:00.000Z",
    updatedAt: "2026-04-11T10:00:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "sleep trend",
    summary: "weekly review summary",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: "review response",
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
    ...overrides,
  };
}

function createFilters(
  overrides: Partial<AiRunFilterState> = {}
): AiRunFilterState {
  return {
    searchText: "",
    feature: "all",
    status: "all",
    providerType: "all",
    routeScope: "all",
    scope: "all",
    ...overrides,
  };
}

describe("filterAiRuns", () => {
  const runs = [
    createRun({
      id: "run_review",
      feature: "review",
      status: "completed",
      summary: "本周睡眠恢复不错",
      provider: {
        providerType: "openai-responses",
        providerLabel: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
      },
    }),
    createRun({
      id: "run_preview",
      feature: "inbox-preview",
      status: "preview_ready",
      inputText: "preview natural language draft",
      summary: "预览草稿待确认",
      provider: {
        providerType: "ollama-chat",
        providerLabel: "Ollama",
        baseUrl: "http://127.0.0.1:11434",
        model: "qwen2.5:14b-instruct",
      },
    }),
    createRun({
      id: "run_workflow",
      feature: "workflow",
      status: "preview_ready",
      inputText: "generate agent workflow",
      artifacts: [{ title: "plan", content: "step trace content" }],
      provider: {
        providerType: "ollama-chat",
        providerLabel: "Ollama",
        baseUrl: "http://127.0.0.1:11434",
        model: "qwen2.5:14b-instruct",
      },
    }),
    createRun({
      id: "run_failed",
      feature: "file-analysis",
      status: "failed",
      error: "model timeout",
      summary: "",
      responseText: null,
      provider: {
        providerType: "anthropic-messages",
        providerLabel: "Anthropic",
        baseUrl: "https://api.anthropic.com",
        model: "claude-3-5-haiku-latest",
      },
    }),
  ];

  it("filters by search text across localized labels and provider fields", () => {
    expect(
      filterAiRuns(runs, createFilters({ searchText: "复盘" })).map(
        run => run.id
      )
    ).toEqual(["run_review"]);

    expect(
      filterAiRuns(runs, createFilters({ searchText: "ollama" })).map(
        run => run.id
      )
    ).toEqual(["run_preview", "run_workflow"]);
  });

  it("matches multiple search terms and supports pipe-separated alternatives", () => {
    expect(
      filterAiRuns(
        runs,
        createFilters({ searchText: "anthropic timeout" })
      ).map(run => run.id)
    ).toEqual(["run_failed"]);

    expect(
      filterAiRuns(runs, createFilters({ searchText: "超时|timeout" })).map(
        run => run.id
      )
    ).toEqual(["run_failed"]);

    expect(
      filterAiRuns(runs, createFilters({ searchText: "ollama timeout" })).map(
        run => run.id
      )
    ).toEqual([]);
  });

  it("combines status, feature and provider filters", () => {
    expect(
      filterAiRuns(
        runs,
        createFilters({
          status: "preview_ready",
          feature: "inbox-preview",
          providerType: "ollama-chat",
        })
      ).map(run => run.id)
    ).toEqual(["run_preview"]);
  });

  it("supports scope filters for artifacts and errors", () => {
    expect(
      filterAiRuns(runs, createFilters({ scope: "has-artifacts" })).map(
        run => run.id
      )
    ).toEqual(["run_workflow"]);

    expect(
      filterAiRuns(runs, createFilters({ scope: "has-error" })).map(
        run => run.id
      )
    ).toEqual(["run_failed"]);
  });

  it("supports provider route scope filters across multiple features", () => {
    expect(
      filterAiRuns(runs, createFilters({ routeScope: "review" })).map(
        run => run.id
      )
    ).toEqual(["run_review"]);

    expect(
      filterAiRuns(runs, createFilters({ routeScope: "workflow" })).map(
        run => run.id
      )
    ).toEqual(["run_workflow"]);

    expect(
      filterAiRuns(runs, createFilters({ routeScope: "preview" })).map(
        run => run.id
      )
    ).toEqual(["run_preview"]);
  });

  it("can search external source file names when provided by the caller", () => {
    expect(
      filterAiRuns(
        runs,
        createFilters({ searchText: "research-notes" }),
        {
          sourceFileNamesByRunId: new Map([
            ["run_failed", "research-notes.txt"],
          ]),
        }
      ).map(run => run.id)
    ).toEqual(["run_failed"]);
  });
});
