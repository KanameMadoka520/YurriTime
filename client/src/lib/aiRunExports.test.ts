import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  buildAiApprovalQueueReviewHref,
  buildAiRunLogReviewHref,
  buildSingleAiRunReviewHref,
  formatAiApprovalQueueCsv,
  formatAiApprovalQueueMarkdown,
  formatAiRunLogCsv,
  formatAiRunLogMarkdown,
} from "./aiRunExports";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-responses",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  configFingerprint: "test",
};

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:01:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "复盘本周项目",
    summary: "项目推进稳定。",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider,
    ...overrides,
  };
}

describe("aiRunExports", () => {
  it("formats run log Markdown and CSV with run status, provider and operations", () => {
    const run = createRun({
      id: "run_preview_project",
      feature: "file-workflow",
      status: "preview_ready",
      inputText: "file-workflow:7:根据会议纪要生成推进工作流",
      warnings: ["需要人工确认新增记录"],
      followUpQuestions: ["是否同步到项目复盘？"],
      operations: [
        {
          kind: "addCustomRecord",
          data: {
            date: "2026-05-01",
            recordType: "project",
            title: "补齐执行证据",
            value: null,
            unit: "",
            tags: ["project"],
            notes: "把 AI 建议先落到待审批记录。",
          },
        },
      ],
      artifacts: [{ title: "推理步骤", content: "先确认数据，再写入。" }],
    });

    const markdown = formatAiRunLogMarkdown({
      runs: [run],
      scopeLabel: "待确认草稿",
      generatedAt: "2026-05-01T10:00:00.000Z",
      sourceFileNamesByRunId: new Map([
        ["run_preview_project", "meeting-note.md"],
      ]),
    });
    const csv = formatAiRunLogCsv({
      runs: [run],
      sourceFileNamesByRunId: {
        run_preview_project: "meeting-note.md",
      },
    });

    expect(markdown).toContain("# YurriTime AI 运行日志");
    expect(markdown).toContain("范围：待确认草稿");
    expect(markdown).toContain("文件工作流 · run_preview_project");
    expect(markdown).toContain("状态：待确认");
    expect(markdown).toContain(
      "来源文件：#7 · meeting-note.md · 根据会议纪要生成推进工作流"
    );
    expect(markdown).toContain("Provider：OpenAI / gpt-4.1-mini");
    expect(markdown).toContain("自定义记录:自定义记录 · 补齐执行证据");
    expect(markdown).toContain("需要人工确认新增记录");
    expect(csv.split("\n")[0]).toContain(
      "id,feature,featureLabel,status,statusLabel"
    );
    expect(csv.split("\n")[0]).toContain(
      "sourceFileId,sourceFileName,sourceFilePrompt"
    );
    expect(csv).toContain("run_preview_project");
    expect(csv).toContain("preview_ready");
    expect(csv).toContain("1,0,1,1,1");
    expect(csv).toContain("7,meeting-note.md,根据会议纪要生成推进工作流");
  });

  it("builds run log and single run AI review hrefs through the approval-first route", () => {
    const run = createRun({
      id: "run_failed_review",
      feature: "file-workflow",
      status: "failed",
      inputText: "file-workflow:7:生成失败上下文",
      summary: "",
      error: "模型返回 JSON 不完整",
      operations: [
        {
          kind: "addCustomRecord",
          data: {
            date: "2026-05-01",
            recordType: "debug",
            title: "记录失败样例",
            value: null,
            unit: "",
            tags: ["ai", "debug"],
            notes: "保留失败上下文。",
          },
        },
      ],
    });

    const logHref = new URL(
      buildAiRunLogReviewHref({
        runs: [run],
        scopeLabel: "失败记录",
        sourceFileNamesByRunId: {
          run_failed_review: "failure-context.md",
        },
      }),
      "https://example.test"
    );
    const singleHref = new URL(
      buildSingleAiRunReviewHref(run),
      "https://example.test"
    );

    expect(logHref.pathname).toBe("/ai");
    expect(logHref.searchParams.get("action")).toBe("inbox-preview");
    expect(logHref.searchParams.get("autoRun")).toBe("1");
    expect(logHref.searchParams.get("draftText")).toContain("失败记录");
    expect(logHref.searchParams.get("draftText")).toContain(
      "run_failed_review"
    );
    expect(logHref.searchParams.get("draftText")).toContain(
      "failure-context.md"
    );
    expect(singleHref.searchParams.get("action")).toBe("inbox-preview");
    expect(singleHref.searchParams.get("autoRun")).toBe("1");
    expect(singleHref.searchParams.get("draftText")).toContain(
      "run_failed_review"
    );
    expect(singleHref.searchParams.get("draftText")).toContain(
      "模型返回 JSON 不完整"
    );
    expect(singleHref.searchParams.get("draftText")).toContain("自定义记录");
  });

  it("exports only preview-ready approval drafts and supports selected draft review", () => {
    const selected = createRun({
      id: "run_selected",
      feature: "planning",
      status: "preview_ready",
      summary: "所选规划草稿",
    });
    const unselected = createRun({
      id: "run_unselected",
      feature: "workflow",
      status: "preview_ready",
      summary: "未选工作流草稿",
    });
    const completed = createRun({
      id: "run_completed",
      status: "completed",
      summary: "已经完成，不应进入审批队列。",
    });

    const markdown = formatAiApprovalQueueMarkdown({
      runs: [selected, unselected, completed],
      selectedRunIds: ["run_selected"],
      generatedAt: "2026-05-01T10:00:00.000Z",
    });
    const csv = formatAiApprovalQueueCsv({
      runs: [selected, unselected, completed],
      selectedRunIds: ["run_selected"],
    });
    const href = new URL(
      buildAiApprovalQueueReviewHref({
        runs: [selected, unselected, completed],
        selectedRunIds: ["run_selected"],
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime AI 待审批队列");
    expect(markdown).toContain("待审批总数：2");
    expect(markdown).toContain("当前导出：1");
    expect(markdown).toContain("run_selected");
    expect(markdown).not.toContain("run_unselected");
    expect(markdown).not.toContain("run_completed");
    expect(csv).toContain("run_selected");
    expect(csv).not.toContain("run_unselected");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("run_selected");
    expect(href.searchParams.get("draftText")).not.toContain("run_unselected");
  });

  it("keeps an explicitly empty selected approval export empty", () => {
    const markdown = formatAiApprovalQueueMarkdown({
      runs: [
        createRun({
          id: "run_pending",
          status: "preview_ready",
        }),
      ],
      selectedRunIds: [],
    });

    expect(markdown).toContain("当前导出：0");
    expect(markdown).toContain("当前没有可导出的待审批草稿");
    expect(markdown).not.toContain("run_pending");
  });
});
