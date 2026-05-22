import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AttachmentRestoreHistorySection } from "./AttachmentRestoreHistorySection";
import type { DataSafetyAttachmentRestoreRecord } from "@/lib/dataSafety";

function createHistoryItem(): DataSafetyAttachmentRestoreRecord {
  return {
    id: "attachment_restore_1",
    sourceFileName: "bundle.json",
    packageSource: "bundle",
    restoredCount: 2,
    skippedCount: 1,
    failedCount: 0,
    selectedCategories: ["notes"],
    restoredFiles: ["a.txt", "b.txt"],
    restoredFingerprints: [
      "a.txt::text/plain::1::notes::::1111111111111111",
      "b.txt::text/plain::1::notes::::2222222222222222",
    ],
    restoredAiArtifactSources: [
      {
        filename: "a.txt",
        runId: "run_artifact_1",
        step: 2,
        title: "执行摘要",
      },
    ],
    createdAt: "2026-04-15T08:00:00.000Z",
  };
}

describe("AttachmentRestoreHistorySection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders history actions and dispatches callbacks", () => {
    const onTrimHistory = vi.fn();
    const onClearHistory = vi.fn();
    const onReplayCategories = vi.fn();
    const onReplaySelection = vi.fn();
    const item = createHistoryItem();

    render(
      React.createElement(AttachmentRestoreHistorySection, {
        history: [item],
        canReplay: true,
        isSaving: false,
        onTrimHistory,
        onClearHistory,
        onReplayCategories,
        onReplaySelection,
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "仅保留最近 5 条" }));
    fireEvent.click(screen.getByRole("button", { name: "清空历史" }));
    fireEvent.click(screen.getByRole("button", { name: "回填筛选" }));
    fireEvent.click(screen.getByRole("button", { name: "回填选择" }));

    expect(onTrimHistory).toHaveBeenCalledWith(5);
    expect(onClearHistory).toHaveBeenCalledTimes(1);
    expect(onReplayCategories).toHaveBeenCalledWith(item);
    expect(onReplaySelection).toHaveBeenCalledWith(item);
    expect(screen.getByText("最近附件恢复")).toBeTruthy();
    expect(screen.getByText(/bundle\.json/)).toBeTruthy();
    expect(screen.getByText(/部分跳过/)).toBeTruthy();
    expect(screen.getAllByText(/内容指纹回放/).length).toBeGreaterThan(0);
    expect(screen.getByText(/已保存 2 个内容指纹/)).toBeTruthy();
    expect(screen.getByText(/AI 产物来源/)).toBeTruthy();
    expect(screen.getByText(/执行摘要 · run_artifact_1 · 步骤 2/)).toBeTruthy();
    expect(screen.getByText(/回放风险：需复核/)).toBeTruthy();
    expect(screen.getByText(/降低重名文件误选风险/)).toBeTruthy();
  });

  it("disables replay buttons when no package is loaded", () => {
    const item = createHistoryItem();

    render(
      React.createElement(AttachmentRestoreHistorySection, {
        history: [item],
        canReplay: false,
        isSaving: false,
        onTrimHistory: vi.fn(),
        onClearHistory: vi.fn(),
        onReplayCategories: vi.fn(),
        onReplaySelection: vi.fn(),
      })
    );

    expect(
      screen.getByRole("button", { name: "回填筛选" }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "回填选择" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("surfaces legacy filename replay risk for old restore history", () => {
    render(
      React.createElement(AttachmentRestoreHistorySection, {
        history: [
          {
            ...createHistoryItem(),
            restoredFingerprints: [],
          },
        ],
        canReplay: true,
        isSaving: false,
        onTrimHistory: vi.fn(),
        onClearHistory: vi.fn(),
        onReplayCategories: vi.fn(),
        onReplaySelection: vi.fn(),
      })
    );

    expect(screen.getAllByText(/文件名回放/).length).toBeGreaterThan(0);
    expect(screen.getByText(/重名文件需要人工复核/)).toBeTruthy();
    expect(screen.getByText(/回放风险：需复核/)).toBeTruthy();
    expect(screen.getByText(/只能按文件名回放/)).toBeTruthy();
  });

  it("scrolls the highlighted history item into view", () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const item = createHistoryItem();

    render(
      React.createElement(AttachmentRestoreHistorySection, {
        history: [item],
        highlightedHistoryId: item.id,
        canReplay: true,
        isSaving: false,
        onTrimHistory: vi.fn(),
        onClearHistory: vi.fn(),
        onReplayCategories: vi.fn(),
        onReplaySelection: vi.fn(),
      })
    );

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
    expect(
      screen
        .getByText("bundle.json")
        .closest('[data-highlighted-history="true"]')
    ).toBeTruthy();
  });
});
