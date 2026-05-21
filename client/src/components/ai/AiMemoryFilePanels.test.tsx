import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { AiMemoryFilePanels } from "./AiMemoryFilePanels";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-chat-completions",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  configFingerprint: "test",
};

function createMemoryRun(overrides?: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_memory_followup",
    feature: "memory-query",
    status: "completed",
    createdAt: "2026-05-01T09:30:00.000Z",
    updatedAt: "2026-05-01T09:31:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: [
      "请复查我最近 AI 计划的执行证据，判断计划是否真的被推进，并给出下一步修正建议。",
      "计划：AI 周计划（2026-05-01）",
      "执行状态：active",
      "证据质量：partial，评分 70，对齐率 50%。",
      "后续记录：2 条，其中对齐 1 条，未匹配 1 条。",
      "计划信号：project、backend",
      "匹配信号：project",
      "请输出：1）哪些证据支持计划确实推进；2）哪些记录可能只是旁路活动；3）今天最小可执行修正动作；4）接下来应该补充哪些记录来提高证据质量。",
    ].join("\n"),
    summary: "计划执行证据部分对齐。",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: "今天先补一条后端验证记录。",
    error: null,
    provider,
    ...overrides,
  };
}

function renderPanel(
  overrides?: Partial<React.ComponentProps<typeof AiMemoryFilePanels>>
) {
  return render(
    <AiMemoryFilePanels
      memoryQuestion=""
      onMemoryQuestionChange={vi.fn()}
      onAskMemory={vi.fn()}
      memoryReviewTarget={null}
      onClearMemoryReviewTarget={vi.fn()}
      streamingMemory={false}
      streamingMemoryText=""
      latestMemoryRun={createMemoryRun()}
      capturedStructuredRunIds={new Set()}
      selectedFileId=""
      onSelectedFileIdChange={vi.fn()}
      files={[]}
      filePrompt=""
      onFilePromptChange={vi.fn()}
      onAnalyzeFile={vi.fn()}
      onPreviewFileRecords={vi.fn()}
      onRunFileWorkflow={vi.fn()}
      streamingFile={false}
      streamingFileText=""
      latestFileRun={null}
      fileQuestion=""
      onFileQuestionChange={vi.fn()}
      onAskFileQuestion={vi.fn()}
      streamingFileQuestion={false}
      streamingFileQuestionText=""
      latestFileQueryRun={null}
      isPreviewFilePending={false}
      isFileWorkflowPending={false}
      isSaveRunPending={false}
      isSaveMemoryCardPending={false}
      isSaveStructuredRecordPending={false}
      onSaveRun={vi.fn()}
      onSaveMemoryCard={vi.fn()}
      onSaveStructuredRecord={vi.fn()}
      {...overrides}
    />
  );
}

describe("AiMemoryFilePanels", () => {
  it("shows a structured save entry for AI plan follow-up memory runs", () => {
    const run = createMemoryRun();
    const onSaveStructuredRecord = vi.fn();

    renderPanel({
      latestMemoryRun: run,
      onSaveStructuredRecord,
    });

    fireEvent.click(screen.getByRole("button", { name: /保存为计划复查记录/ }));

    expect(onSaveStructuredRecord).toHaveBeenCalledWith(run);
  });

  it("does not show the structured save entry for normal memory questions", () => {
    renderPanel({
      latestMemoryRun: createMemoryRun({
        id: "run_normal_memory",
        inputText: "最近状态如何？",
        summary: "状态稳定。",
        responseText: "最近状态稳定，但需要继续记录。",
      }),
    });

    expect(
      screen.queryByRole("button", { name: /保存为计划复查记录/ })
    ).toBeNull();
  });

  it("supports native memory question form submission", () => {
    const onAskMemory = vi.fn();
    const onMemoryQuestionChange = vi.fn();

    renderPanel({
      onAskMemory,
      onMemoryQuestionChange,
      memoryQuestion: "最近哪些安排最容易打断深度工作？",
    });

    expect(
      (screen.getByLabelText("提问我的数据") as HTMLTextAreaElement).value
    ).toContain("最近哪些安排");

    fireEvent.submit(screen.getByTestId("ai-memory-question-form"));

    expect(onAskMemory).toHaveBeenCalledTimes(1);
  });

  it("supports native file question form submission", () => {
    const onAskFileQuestion = vi.fn();
    const onFileQuestionChange = vi.fn();

    renderPanel({
      selectedFileId: "12",
      files: [
        {
          id: 12,
          filename: "meeting-notes.md",
        } as React.ComponentProps<typeof AiMemoryFilePanels>["files"][number],
      ],
      onAskFileQuestion,
      onFileQuestionChange,
      fileQuestion: "这份纪要里最值得转成记录的 3 个动作是什么？",
    });

    expect(
      (screen.getByLabelText("针对文件提问") as HTMLTextAreaElement).value
    ).toContain("这份纪要里");

    fireEvent.submit(screen.getByTestId("ai-file-question-form"));

    expect(onAskFileQuestion).toHaveBeenCalledTimes(1);
  });
});
