import * as React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  serializeUserFilePackage,
  serializeUserFilesPackage,
} from "@/lib/filePackages";
import FileManager from "./FileManager";

const mocks = vi.hoisted(() => ({
  files: [] as unknown[],
  invalidateFiles: vi.fn(),
  invalidateRuns: vi.fn(),
  uploadMutateAsync: vi.fn(),
  deleteMutate: vi.fn(),
  runFileWorkflowMutate: vi.fn(),
  runs: [] as unknown[],
  setLocation: vi.fn(),
  scrollIntoView: vi.fn(),
  scrolledElementIds: [] as string[],
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

function installDataUrlFileReader() {
  const originalFileReader = globalThis.FileReader;

  class MockFileReader {
    result: string | ArrayBuffer | null = null;
    error: DOMException | null = null;
    onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null =
      null;
    onerror: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null =
      null;

    readAsDataURL(file: Blob) {
      void file
        .arrayBuffer()
        .then(buffer => {
          const mimeType =
            "type" in file && typeof file.type === "string" && file.type
              ? file.type
              : "application/octet-stream";
          this.result = `data:${mimeType};base64,${Buffer.from(buffer).toString("base64")}`;
          this.onload?.call(
            this as unknown as FileReader,
            {} as ProgressEvent<FileReader>
          );
        })
        .catch(error => {
          this.error = error instanceof DOMException ? error : null;
          this.onerror?.call(
            this as unknown as FileReader,
            {} as ProgressEvent<FileReader>
          );
        });
    }
  }

  vi.stubGlobal("FileReader", MockFileReader as unknown as typeof FileReader);
  return () => {
    vi.stubGlobal("FileReader", originalFileReader);
  };
}

function installDeferredDataUrlFileReader() {
  const originalFileReader = globalThis.FileReader;
  const readers: MockFileReader[] = [];

  class MockFileReader {
    result: string | ArrayBuffer | null = null;
    error: DOMException | null = null;
    onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null =
      null;
    onerror: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null =
      null;

    readAsDataURL() {
      readers.push(this);
    }
  }

  vi.stubGlobal("FileReader", MockFileReader as unknown as typeof FileReader);

  return {
    resolveNext(dataUrl: string) {
      const reader = readers.shift();
      if (!reader) {
        throw new Error("No pending FileReader");
      }
      reader.result = dataUrl;
      reader.onload?.call(
        reader as unknown as FileReader,
        {} as ProgressEvent<FileReader>
      );
    },
    restore() {
      vi.stubGlobal("FileReader", originalFileReader);
    },
  };
}

function getImportPackageInput() {
  return screen.getByLabelText("选择备份包文件") as HTMLInputElement;
}

function getUploadFileInput() {
  return screen.getByLabelText("选择上传文件") as HTMLInputElement;
}

function encodeTextBase64(value: string) {
  return Buffer.from(value).toString("base64");
}

function encodeRepeatedBase64(length: number, char = "x") {
  return Buffer.from(char.repeat(length)).toString("base64");
}

function createDeferredText() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>(innerResolve => {
    resolve = innerResolve;
  });

  return { promise, resolve };
}

function installDownloadCapture() {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  const createObjectURLSpy = vi.fn((blob: Blob) => {
    void blob;
    return `blob:download-${createObjectURLSpy.mock.calls.length}`;
  });
  const revokeObjectURLSpy = vi.fn<(url: string) => void>();

  URL.createObjectURL = createObjectURLSpy as typeof URL.createObjectURL;
  URL.revokeObjectURL = revokeObjectURLSpy as typeof URL.revokeObjectURL;

  return {
    clickSpy,
    createObjectURLSpy,
    revokeObjectURLSpy,
    restore() {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      clickSpy.mockRestore();
    },
  };
}

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) =>
          React.createElement("div", props, children),
    }
  ),
}));

vi.mock("wouter", () => ({
  useLocation: () => [window.location.pathname, mocks.setLocation] as const,
  useSearch: () => window.location.search,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      file: {
        list: {
          invalidate: mocks.invalidateFiles,
        },
      },
      ai: {
        listRuns: {
          invalidate: mocks.invalidateRuns,
        },
      },
    }),
    file: {
      list: {
        useQuery: () => ({ data: mocks.files }),
      },
      upload: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.uploadMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutate: mocks.deleteMutate,
        }),
      },
    },
    ai: {
      listRuns: {
        useQuery: () => ({ data: mocks.runs }),
      },
      runFileWorkflow: {
        useMutation: (options: {
          onSuccess?: (run: { id: string }, input: { fileId: number }) => void;
          onError?: (error: Error) => void;
        }) => ({
          isPending: false,
          mutate: (input: { fileId: number; prompt?: string }) => {
            mocks.runFileWorkflowMutate(input);
            options.onSuccess?.({ id: "run_file_1" }, input);
          },
        }),
      },
    },
  },
}));

describe("FileManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/files");
    mocks.scrolledElementIds = [];
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
        mocks.scrollIntoView();
      },
    });
    mocks.files = [
      {
        id: 7,
        filename: "review-notes.md",
        mimeType: "text/markdown",
        category: "notes",
        notes: "weekly review",
        size: 2048,
        createdAt: "2026-04-18T09:00:00.000Z",
        url: "https://example.test/review-notes.md",
      },
      {
        id: 8,
        filename: "plan.png",
        mimeType: "image/png",
        category: "image",
        notes: "project board",
        size: 4096,
        createdAt: "2026-04-18T10:00:00.000Z",
        url: "https://example.test/plan.png",
      },
    ];
    mocks.runs = [];
    mocks.uploadMutateAsync.mockImplementation(async input => ({
      id: 99,
      url: `https://example.test/${input.filename}`,
      fileKey: `1-files/${input.filename}`,
    }));
  });

  it("hydrates file focus from the route, clears the query, and scrolls to the file", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/files?fileId=7");

      render(<FileManager />);

      expect(window.location.search).toBe("");
      const fileElement = screen.getByTestId("file-row-7");
      expect(fileElement?.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("user-file-7");

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(fileElement?.getAttribute("data-highlighted")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-consumes same-page fileId query changes", () => {
    vi.useFakeTimers();

    try {
      const view = render(<FileManager />);

      window.history.replaceState({}, "", "/files?fileId=8");
      view.rerender(<FileManager />);

      const fileElement = screen.getByTestId("file-row-8");
      expect(fileElement?.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("user-file-8");
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts a file workflow and navigates to the ai handoff url", async () => {
    render(<FileManager />);

    fireEvent.click(screen.getByTestId("file-ai-workflow-button-7"));

    expect(mocks.runFileWorkflowMutate).toHaveBeenCalledWith({
      fileId: 7,
      prompt: "weekly review",
    });

    await waitFor(() => {
      expect(mocks.setLocation).toHaveBeenCalled();
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "文件工作流草稿已生成，正在打开草稿"
    );

    const href = new URL(
      mocks.setLocation.mock.calls.at(-1)?.[0] ?? "/ai",
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("runId")).toBe("run_file_1");
    expect(href.searchParams.get("fileId")).toBe("7");
  });

  it("shows the latest AI run for each source file and links to the run log", () => {
    mocks.runs = [
      {
        id: "run_old_file_7",
        feature: "file-analysis",
        status: "completed",
        inputText: "file:7:旧分析",
        updatedAt: "2026-04-18T11:00:00.000Z",
        createdAt: "2026-04-18T11:00:00.000Z",
      },
      {
        id: "run_new_file_7",
        feature: "file-workflow",
        status: "preview_ready",
        inputText: "file-workflow:7:生成工作流",
        updatedAt: "2026-04-18T12:00:00.000Z",
        createdAt: "2026-04-18T12:00:00.000Z",
      },
    ];

    render(<FileManager />);

    const row = screen.getByTestId("file-row-7");
    expect(row.textContent).toContain("最近 AI：文件工作流 · 待确认");
    const href = new URL(
      within(row)
        .getByRole("link", { name: "查看运行" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("section")).toBe("ai-run-log");
    expect(href.searchParams.get("runId")).toBe("run_new_file_7");
    expect(href.searchParams.get("fileId")).toBe("7");
  });

  it("links AI artifact files back to the source run", () => {
    mocks.files = [
      {
        id: 9,
        filename: "artifact.md",
        mimeType: "text/markdown",
        category: "ai-artifact",
        notes:
          "AI 运行产物：runId=run_artifact_1，feature=file-workflow，step=2，title=执行摘要",
        size: 512,
        createdAt: "2026-04-18T12:30:00.000Z",
        url: "https://example.test/artifact.md",
      },
    ];

    render(<FileManager />);

    const row = screen.getByTestId("file-row-9");
    expect(row.textContent).toContain("AI 产物来源：执行摘要 · 步骤 2");
    const href = new URL(
      within(row)
        .getByRole("link", { name: "回到运行" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("section")).toBe("ai-run-log");
    expect(href.searchParams.get("runId")).toBe("run_artifact_1");
  });

  it("filters files by AI processing state and AI artifact source", () => {
    mocks.files = [
      ...mocks.files,
      {
        id: 9,
        filename: "artifact.md",
        mimeType: "text/markdown",
        category: "ai-artifact",
        notes:
          "AI 运行产物：runId=run_artifact_1，feature=file-workflow，step=1，title=摘要",
        size: 512,
        createdAt: "2026-04-18T12:30:00.000Z",
        url: "https://example.test/artifact.md",
      },
    ];
    mocks.runs = [
      {
        id: "run_file_7",
        feature: "file-analysis",
        status: "completed",
        inputText: "file:7:分析",
        updatedAt: "2026-04-18T11:00:00.000Z",
        createdAt: "2026-04-18T11:00:00.000Z",
      },
    ];

    render(<FileManager />);

    expect(screen.getByText("当前显示 3 / 3 个文件")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "未 AI 处理 · 1" }));
    expect(screen.queryByTestId("file-row-7")).toBeNull();
    expect(screen.getByTestId("file-row-8")).toBeTruthy();
    expect(screen.queryByTestId("file-row-9")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "全选当前" }));
    expect(screen.getByText("已选 1 个")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "已 AI 处理 · 1" }));
    expect(screen.getByTestId("file-row-7")).toBeTruthy();
    expect(screen.queryByTestId("file-row-8")).toBeNull();
    expect(screen.queryByTestId("file-row-9")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "AI 产物 · 1" }));
    expect(screen.queryByTestId("file-row-7")).toBeNull();
    expect(screen.queryByTestId("file-row-8")).toBeNull();
    expect(screen.getByTestId("file-row-9")).toBeTruthy();
  });

  it("searches files by metadata and AI source while keeping current-scope actions aligned", () => {
    mocks.files = [
      ...mocks.files,
      {
        id: 9,
        filename: "artifact.md",
        mimeType: "text/markdown",
        category: "ai-artifact",
        notes:
          "AI 运行产物：runId=run_artifact_1，feature=file-workflow，step=2，title=执行摘要",
        size: 512,
        createdAt: "2026-04-18T12:30:00.000Z",
        url: "https://example.test/artifact.md",
      },
    ];

    render(<FileManager />);

    fireEvent.change(screen.getByLabelText("搜索文件"), {
      target: { value: "project board" },
    });
    expect(screen.queryByTestId("file-row-7")).toBeNull();
    expect(screen.getByTestId("file-row-8")).toBeTruthy();
    expect(screen.queryByTestId("file-row-9")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "全选当前" }));
    expect(screen.getByText("已选 1 个")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "清空搜索" }));
    fireEvent.change(screen.getByLabelText("搜索文件"), {
      target: { value: "run_artifact_1" },
    });
    expect(screen.queryByTestId("file-row-7")).toBeNull();
    expect(screen.queryByTestId("file-row-8")).toBeNull();
    expect(screen.getByTestId("file-row-9")).toBeTruthy();
  });

  it("turns the empty filtered state into clear next actions", async () => {
    render(<FileManager />);

    fireEvent.change(screen.getByLabelText("搜索文件"), {
      target: { value: "not-found-query" },
    });

    const emptyState = await screen.findByTestId("file-manager-empty-filter-state");
    expect(emptyState.textContent).toContain("没有匹配文件");
    expect(
      within(emptyState).getByRole("button", { name: "清空筛选" })
    ).toBeTruthy();
    expect(
      within(emptyState).getByRole("button", { name: "上传文件" })
    ).toBeTruthy();

    fireEvent.click(within(emptyState).getByRole("button", { name: "清空筛选" }));
    expect(screen.getByTestId("file-row-7")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("搜索文件"), {
      target: { value: "still-not-found" },
    });
    const reopenedEmptyState = await screen.findByTestId(
      "file-manager-empty-filter-state"
    );
    fireEvent.click(
      within(reopenedEmptyState).getByRole("button", { name: "上传文件" })
    );
    expect(screen.getByRole("button", { name: "上传" })).toBeTruthy();
  });

  it("exports the current filtered attachment inventory and links it to AI planning", async () => {
    mocks.files = [
      ...mocks.files,
      {
        id: 9,
        filename: "artifact.md",
        mimeType: "text/markdown",
        category: "ai-artifact",
        notes:
          "AI 运行产物：runId=run_artifact_1，feature=file-workflow，step=2，title=执行摘要",
        size: 512,
        createdAt: "2026-04-18T12:30:00.000Z",
        url: "https://example.test/artifact.md",
      },
    ];
    const downloadCapture = installDownloadCapture();

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByRole("button", { name: "AI 产物 · 1" }));
      expect(screen.getByText("当前清单 1 个")).toBeTruthy();

      const aiPlanHref = new URL(
        screen
          .getByRole("link", { name: "AI 整理清单" })
          .getAttribute("href") ?? "/ai",
        "https://example.test"
      );
      expect(aiPlanHref.pathname).toBe("/ai");
      expect(aiPlanHref.searchParams.get("action")).toBe("inbox-preview");
      expect(aiPlanHref.searchParams.get("autoRun")).toBe("1");
      expect(aiPlanHref.searchParams.get("draftText")).toContain(
        "附件备份与整理计划"
      );
      expect(aiPlanHref.searchParams.get("draftText")).toContain(
        "artifact.md"
      );

      fireEvent.click(screen.getByRole("button", { name: "清单 JSON" }));
      const jsonBlob = downloadCapture.createObjectURLSpy.mock.calls.at(-1)
        ?.[0] as Blob;
      const exportedJson = JSON.parse(await jsonBlob.text());
      expect(exportedJson.schema).toBe("yurritime.userFileInventory.v1");
      expect(exportedJson.summary.totalCount).toBe(1);
      expect(exportedJson.summary.aiSourceCount).toBe(1);
      expect(exportedJson.files[0].filename).toBe("artifact.md");
      expect(exportedJson.files[0].source).toMatchObject({
        kind: "ai-artifact",
        runId: "run_artifact_1",
        feature: "file-workflow",
        step: 2,
        title: "执行摘要",
      });

      fireEvent.click(screen.getByRole("button", { name: "清单 CSV" }));
      const csvBlob = downloadCapture.createObjectURLSpy.mock.calls.at(-1)
        ?.[0] as Blob;
      const exportedCsv = await csvBlob.text();
      expect(exportedCsv).toContain('"sourceKind","sourceRunId"');
      expect(exportedCsv).toContain('"ai-artifact","run_artifact_1"');

      fireEvent.click(screen.getByRole("button", { name: "清单 MD" }));
      const markdownBlob = downloadCapture.createObjectURLSpy.mock.calls.at(-1)
        ?.[0] as Blob;
      const exportedMarkdown = await markdownBlob.text();
      expect(exportedMarkdown).toContain("AI 来源附件：1 个");
      expect(exportedMarkdown).toContain(
        "来源：ai-artifact / run_artifact_1 / file-workflow / step-2 / 执行摘要"
      );

      expect(downloadCapture.clickSpy).toHaveBeenCalledTimes(3);
      expect(downloadCapture.revokeObjectURLSpy).toHaveBeenCalledTimes(3);
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "附件清单 JSON 已导出"
      );
      expect(mocks.toast.success).toHaveBeenCalledWith("附件清单 CSV 已导出");
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "附件清单 Markdown 已导出"
      );
    } finally {
      downloadCapture.restore();
    }
  });

  it("hydrates upload route params and uploads the selected file with the prefilled metadata", async () => {
    const file = new File(["hello world"], "weekly-note.txt", {
      type: "text/plain",
    });
    const restoreFileReader = installDataUrlFileReader();

    try {
      window.history.replaceState(
        {},
        "",
        "/files?upload=1&category=notes&notes=weekly+review"
      );

      const view = render(<FileManager />);

      expect(window.location.search).toBe("");
      expect(screen.getByRole("button", { name: "上传" })).toBeTruthy();
      expect(
        (screen.getByLabelText("分类（可选）") as HTMLInputElement).value
      ).toBe("notes");
      expect(
        (screen.getByLabelText("备注（可选）") as HTMLTextAreaElement).value
      ).toBe("weekly review");

      const fileInput = getUploadFileInput();
      fireEvent.change(fileInput, {
        target: { files: [file] },
      });

      fireEvent.click(screen.getByRole("button", { name: "上传" }));

      await waitFor(() => {
        expect(mocks.uploadMutateAsync).toHaveBeenCalledWith({
          filename: "weekly-note.txt",
          base64Data: "aGVsbG8gd29ybGQ=",
          mimeType: "text/plain",
          size: file.size,
          category: "notes",
          notes: "weekly review",
        });
      });
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "上传成功，已定位到新文件"
      );
    } finally {
      restoreFileReader();
    }
  });

  it("cancels a pending upload file read when the upload dialog closes", async () => {
    const file = new File(["should not upload"], "slow-note.txt", {
      type: "text/plain",
    });
    const fileReader = installDeferredDataUrlFileReader();

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByRole("button", { name: "上传文件" }));

      const dialog = screen.getByRole("dialog");
      fireEvent.change(within(dialog).getByLabelText("选择上传文件"), {
        target: { files: [file] },
      });
      fireEvent.click(within(dialog).getByRole("button", { name: "上传" }));
      fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));

      await act(async () => {
        fileReader.resolveNext(
          "data:text/plain;base64,c2hvdWxkIG5vdCB1cGxvYWQ="
        );
        await Promise.resolve();
      });

      expect(mocks.uploadMutateAsync).not.toHaveBeenCalled();
      expect(mocks.toast.success).not.toHaveBeenCalledWith(
        "上传成功，已定位到新文件"
      );
    } finally {
      fileReader.restore();
    }
  });

  it("clears active filters after upload so the new file is visible and highlighted", async () => {
    const file = new File(["hello world"], "uploaded-from-filter.txt", {
      type: "text/plain",
    });
    const restoreFileReader = installDataUrlFileReader();
    mocks.uploadMutateAsync.mockImplementationOnce(async input => {
      mocks.files = [
        ...mocks.files,
        {
          id: 99,
          filename: input.filename,
          mimeType: input.mimeType,
          category: input.category ?? "notes",
          notes: input.notes ?? "",
          size: input.size,
          createdAt: "2026-04-18T11:00:00.000Z",
          url: "https://example.test/uploaded-from-filter.txt",
        },
      ];
      return {
        id: 99,
        url: "https://example.test/uploaded-from-filter.txt",
        fileKey: "1-files/uploaded-from-filter.txt",
      };
    });

    try {
      render(<FileManager />);

      fireEvent.change(screen.getByLabelText("搜索文件"), {
        target: { value: "no-match-before-upload" },
      });
      expect(
        await screen.findByTestId("file-manager-empty-filter-state")
      ).toBeTruthy();

      fireEvent.click(
        within(
          screen.getByTestId("file-manager-empty-filter-state")
        ).getByRole("button", { name: "上传文件" })
      );
      const dialog = screen.getByRole("dialog");
      fireEvent.change(within(dialog).getByLabelText("选择上传文件"), {
        target: { files: [file] },
      });
      fireEvent.click(within(dialog).getByRole("button", { name: "上传" }));

      await waitFor(() => {
        expect(screen.queryByTestId("file-manager-empty-filter-state")).toBeNull();
        expect(screen.getByTestId("file-row-99")).toBeTruthy();
        expect(screen.getByTestId("file-row-99").getAttribute("data-highlighted")).toBe(
          "true"
        );
      });
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "上传成功，已清空当前筛选并定位到新文件"
      );
    } finally {
      restoreFileReader();
    }
  });

  it("imports a backup package and restores the selected attachment entries", async () => {
    const packageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "imported-note.md",
          mimeType: "text/markdown",
          size: 12,
          category: "notes",
          notes: "from backup",
          createdAt: "2026-04-18T12:00:00.000Z",
          contentBase64: encodeRepeatedBase64(12, "i"),
        },
      ],
      exportedAt: "2026-04-20T10:00:00.000Z",
    });
    const packageFile = new File([packageJson], "backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });
    mocks.uploadMutateAsync.mockImplementationOnce(async input => {
      mocks.files = [
        ...mocks.files,
        {
          id: 99,
          filename: input.filename,
          mimeType: input.mimeType,
          category: input.category ?? "notes",
          notes: input.notes ?? "",
          size: input.size,
          createdAt: "2026-04-20T10:00:00.000Z",
          url: "https://example.test/imported-note.md",
        },
      ];
      return {
        id: 99,
        url: "https://example.test/imported-note.md",
        fileKey: "1-files/imported-note.md",
      };
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("计划恢复：1 个")).toBeTruthy();
      expect(screen.getByText("当前已勾选 1 个文件。")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "恢复附件" }));

    await waitFor(() => {
      expect(mocks.uploadMutateAsync).toHaveBeenCalledWith({
        filename: "imported-note.md",
        base64Data: encodeRepeatedBase64(12, "i"),
        mimeType: "text/markdown",
        size: 12,
        category: "notes",
        notes: "from backup",
      });
    });
    expect(
      screen.getByTestId("file-row-99").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已恢复 1 个文件，已定位到恢复的文件"
    );
  });

  it("ignores stale package reads after a newer backup package is selected", async () => {
    const slowPackageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "slow-note.md",
          mimeType: "text/markdown",
          size: 8,
          category: "notes",
          notes: "old package",
          createdAt: "2026-04-18T12:00:00.000Z",
          contentBase64: encodeRepeatedBase64(8, "s"),
        },
      ],
      exportedAt: "2026-04-20T10:00:00.000Z",
    });
    const fastPackageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "fast-note.md",
          mimeType: "text/markdown",
          size: 9,
          category: "notes",
          notes: "new package",
          createdAt: "2026-04-18T12:05:00.000Z",
          contentBase64: encodeRepeatedBase64(9, "f"),
        },
      ],
      exportedAt: "2026-04-20T10:05:00.000Z",
    });
    const slowRead = createDeferredText();
    const fastRead = createDeferredText();
    const slowFile = new File([""], "slow-backup.json", {
      type: "application/json",
    });
    const fastFile = new File([""], "fast-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(slowFile, "text", {
      configurable: true,
      value: vi.fn(() => slowRead.promise),
    });
    Object.defineProperty(fastFile, "text", {
      configurable: true,
      value: vi.fn(() => fastRead.promise),
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [slowFile] },
    });
    fireEvent.change(fileInput, {
      target: { files: [fastFile] },
    });

    fastRead.resolve(fastPackageJson);

    await waitFor(() => {
      expect(screen.getByText("计划恢复：1 个")).toBeTruthy();
      expect(document.body.textContent).toContain("fast-note.md");
    });

    slowRead.resolve(slowPackageJson);
    await slowRead.promise;
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("当前文件：fast-backup.json")).toBeTruthy();
    expect(document.body.textContent).toContain("fast-note.md");
    expect(document.body.textContent).not.toContain("slow-note.md");
  });

  it("shows an error and keeps import disabled when the backup package cannot be parsed", async () => {
    const packageFile = new File(["{"], "broken-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => "{",
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalled();
    });

    expect(screen.queryByText(/计划恢复：/)).toBeNull();
    expect(
      (screen.getByRole("button", { name: "恢复附件" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(mocks.uploadMutateAsync).not.toHaveBeenCalled();
  });

  it("shows a read error and keeps import disabled when the backup file cannot be read", async () => {
    const packageFile = new File(["unreadable"], "locked-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => {
        throw new Error("读取备份包失败");
      },
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith("读取备份包失败");
    });

    expect(screen.queryByText(/计划恢复：/)).toBeNull();
    expect(
      (screen.getByRole("button", { name: "恢复附件" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(mocks.uploadMutateAsync).not.toHaveBeenCalled();
  });

  it("blocks restore when the backup package fails attachment content integrity checks", async () => {
    const packageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "tampered.bin",
          mimeType: "application/octet-stream",
          size: 99,
          category: "archive",
          notes: "tampered content",
          createdAt: "2026-04-20T12:00:00.000Z",
          contentBase64: "dGVzdA==",
        },
      ],
      exportedAt: "2026-04-20T13:00:00.000Z",
    });
    const packageFile = new File([packageJson], "tampered-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(screen.getByText(/附件内容自检/)).toBeTruthy();
      expect(screen.getByText(/内容异常/)).toBeTruthy();
      expect(screen.getByText(/大小不符：1/)).toBeTruthy();
    });

    expect(
      (screen.getByRole("button", { name: "恢复附件" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(mocks.uploadMutateAsync).not.toHaveBeenCalled();
  });

  it("imports a single-file backup package through the shared restore flow", async () => {
    const packageJson = serializeUserFilePackage({
      filename: "single-note.md",
      mimeType: "text/markdown",
      size: 24,
      category: "notes",
      notes: "single backup",
      createdAt: "2026-04-20T12:00:00.000Z",
      contentBase64: encodeRepeatedBase64(24, "s"),
      exportedAt: "2026-04-20T13:00:00.000Z",
    });
    const packageFile = new File([packageJson], "single-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });
    mocks.uploadMutateAsync.mockImplementationOnce(async input => {
      mocks.files = [
        ...mocks.files,
        {
          id: 99,
          filename: input.filename,
          mimeType: input.mimeType,
          category: input.category ?? "notes",
          notes: input.notes ?? "",
          size: input.size,
          createdAt: "2026-04-20T13:00:00.000Z",
          url: "https://example.test/single-note.md",
        },
      ];
      return {
        id: 99,
        url: "https://example.test/single-note.md",
        fileKey: "1-files/single-note.md",
      };
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(screen.getAllByText("single-note.md").length).toBeGreaterThan(0);
      expect(screen.getByText("包类型：单文件备份包")).toBeTruthy();
      expect(screen.getByText("计划恢复：1 个")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "恢复附件" }));

    await waitFor(() => {
      expect(mocks.uploadMutateAsync).toHaveBeenCalledWith({
        filename: "single-note.md",
        base64Data: encodeRepeatedBase64(24, "s"),
        mimeType: "text/markdown",
        size: 24,
        category: "notes",
        notes: "single backup",
      });
    });
    expect(
      screen.getByTestId("file-row-99").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已恢复 1 个文件，已定位到恢复的文件"
    );
  });

  it("skips duplicate attachments during import and reports both restored and skipped counts", async () => {
    const packageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "review-notes.md",
          mimeType: "text/markdown",
          size: 2048,
          category: "notes",
          notes: "weekly review",
          createdAt: "2026-04-20T10:00:00.000Z",
          contentBase64: encodeRepeatedBase64(2048, "d"),
        },
        {
          filename: "imported-plan.md",
          mimeType: "text/markdown",
          size: 18,
          category: "notes",
          notes: "fresh import",
          createdAt: "2026-04-20T10:05:00.000Z",
          contentBase64: encodeTextBase64("imported plan file"),
        },
      ],
      exportedAt: "2026-04-20T10:30:00.000Z",
    });
    const packageFile = new File([packageJson], "backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });
    mocks.uploadMutateAsync.mockImplementationOnce(async input => {
      mocks.files = [
        ...mocks.files,
        {
          id: 99,
          filename: input.filename,
          mimeType: input.mimeType,
          category: input.category ?? "notes",
          notes: input.notes ?? "",
          size: input.size,
          createdAt: "2026-04-20T10:05:00.000Z",
          url: "https://example.test/imported-plan.md",
        },
      ];
      return {
        id: 99,
        url: "https://example.test/imported-plan.md",
        fileKey: "1-files/imported-plan.md",
      };
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("计划恢复：1 个")).toBeTruthy();
      expect(screen.getByText("重复跳过：1 个")).toBeTruthy();
      expect(screen.getByText("当前已勾选 1 个文件。")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "恢复附件" }));

    await waitFor(() => {
      expect(mocks.uploadMutateAsync).toHaveBeenCalledTimes(1);
      expect(mocks.uploadMutateAsync).toHaveBeenCalledWith({
        filename: "imported-plan.md",
        base64Data: encodeTextBase64("imported plan file"),
        mimeType: "text/markdown",
        size: 18,
        category: "notes",
        notes: "fresh import",
      });
    });
    expect(
      screen.getByTestId("file-row-99").getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已恢复 1 个文件，跳过 1 个重复项；已定位到恢复的文件"
    );
  });

  it("keeps the import dialog open and reports partial progress when a later attachment restore fails", async () => {
    const packageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "first-note.md",
          mimeType: "text/markdown",
          size: 12,
          category: "notes",
          notes: "first import",
          createdAt: "2026-04-20T09:00:00.000Z",
          contentBase64: encodeTextBase64("first import"),
        },
        {
          filename: "second-note.md",
          mimeType: "text/markdown",
          size: 14,
          category: "notes",
          notes: "second import",
          createdAt: "2026-04-20T09:05:00.000Z",
          contentBase64: encodeTextBase64("second import!"),
        },
      ],
      exportedAt: "2026-04-20T10:00:00.000Z",
    });
    const packageFile = new File([packageJson], "backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });
    mocks.uploadMutateAsync
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("磁盘空间不足"));

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("计划恢复：2 个")).toBeTruthy();
      expect(screen.getByText("当前已勾选 2 个文件。")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "恢复附件" }));

    await waitFor(() => {
      expect(mocks.uploadMutateAsync).toHaveBeenCalledTimes(2);
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "已恢复 1 个文件，但后续恢复失败：磁盘空间不足"
      );
    });

    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "恢复附件" })).toBeTruthy();
    expect(screen.getByText("计划恢复：2 个")).toBeTruthy();
  });

  it("re-selects all importable files when filters are recomputed after clearing the current selection", async () => {
    const packageJson = serializeUserFilesPackage({
      files: [
        {
          filename: "notes-entry.md",
          mimeType: "text/markdown",
          size: 10,
          category: "notes",
          notes: "notes item",
          createdAt: "2026-04-20T08:00:00.000Z",
          contentBase64: encodeTextBase64("notes item"),
        },
        {
          filename: "archive-entry.zip",
          mimeType: "application/zip",
          size: 16,
          category: "archive",
          notes: "archive item",
          createdAt: "2026-04-20T08:05:00.000Z",
          contentBase64: encodeTextBase64("archive package!"),
        },
      ],
      exportedAt: "2026-04-20T09:00:00.000Z",
    });
    const packageFile = new File([packageJson], "backup.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });

    render(<FileManager />);

    fireEvent.click(screen.getByRole("button", { name: "导入备份包" }));

    const fileInput = getImportPackageInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("计划恢复：2 个")).toBeTruthy();
      expect(screen.getByText("当前已勾选 2 个文件。")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "清空勾选" }));

    await waitFor(() => {
      expect(screen.getByText("当前已勾选 0 个文件。")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "清空过滤" }));

    await waitFor(() => {
      expect(screen.getByText("当前已勾选 2 个文件。")).toBeTruthy();
    });
  });

  it("exports a single file backup package with the fetched attachment payload", async () => {
    const restoreFileReader = installDataUrlFileReader();
    const originalFetch = globalThis.fetch;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const createObjectURLSpy = vi
      .fn<(blob: Blob) => string>()
      .mockReturnValue("blob:single-export");
    const revokeObjectURLSpy = vi.fn<(url: string) => void>();

    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      blob: async () => new Blob(["weekly review"], { type: "text/markdown" }),
    })) as unknown as typeof fetch;
    URL.createObjectURL = createObjectURLSpy as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectURLSpy as typeof URL.revokeObjectURL;

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByTestId("file-export-button-7"));

      await waitFor(async () => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          "https://example.test/review-notes.md",
          expect.objectContaining({
            method: "GET",
            credentials: "include",
          })
        );
        expect(createObjectURLSpy).toHaveBeenCalled();
        const exportedBlob = createObjectURLSpy.mock.calls.at(-1)?.[0];
        expect(exportedBlob).toBeInstanceOf(Blob);
        const exportedJson = JSON.parse(await exportedBlob!.text());
        expect(exportedJson.type).toBe("yurritime-user-file");
        expect(exportedJson.file.filename).toBe("review-notes.md");
        expect(exportedJson.file.category).toBe("notes");
        expect(exportedJson.attachment.sha256).toBe(
          "7e21d648bdb9738580681af505f0cc262527971d5df564f3e710312597e8684b"
        );
        expect(exportedJson.attachment.contentBase64).toBe(
          "d2Vla2x5IHJldmlldw=="
        );
      });

      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:single-export");
      expect(mocks.toast.success).toHaveBeenCalledWith("文件备份包已导出");
    } finally {
      restoreFileReader();
      globalThis.fetch = originalFetch;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      clickSpy.mockRestore();
    }
  });

  it("exports AI artifact source metadata in single-file backup packages", async () => {
    const restoreFileReader = installDataUrlFileReader();
    const originalFetch = globalThis.fetch;
    const downloadCapture = installDownloadCapture();
    mocks.files = [
      {
        id: 9,
        filename: "artifact.md",
        mimeType: "text/markdown",
        category: "ai-artifact",
        notes:
          "AI 运行产物：runId=run_artifact_1，feature=file-workflow，step=2，title=执行摘要",
        size: 512,
        createdAt: "2026-04-18T12:30:00.000Z",
        url: "https://example.test/artifact.md",
      },
    ];

    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      blob: async () => new Blob(["artifact"], { type: "text/markdown" }),
    })) as unknown as typeof fetch;

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByTestId("file-export-button-9"));

      await waitFor(async () => {
        expect(downloadCapture.createObjectURLSpy).toHaveBeenCalled();
        const exportedBlob = downloadCapture.createObjectURLSpy.mock.calls.at(
          -1
        )?.[0] as Blob;
        const exportedJson = JSON.parse(await exportedBlob.text());
        expect(exportedJson.file.source).toMatchObject({
          kind: "ai-artifact",
          runId: "run_artifact_1",
          feature: "file-workflow",
          step: 2,
          title: "执行摘要",
        });
        expect(exportedJson.attachment.sha256).toBe(
          "c7c5c1d70c5dec4416ab6158afd0b223ef40c29b1dc1f97ed9428b94d4cadb1c"
        );
      });
    } finally {
      restoreFileReader();
      globalThis.fetch = originalFetch;
      downloadCapture.restore();
    }
  });

  it("shows an error toast when single-file export cannot download the attachment", async () => {
    const originalFetch = globalThis.fetch;
    const createObjectURLSpy = vi.spyOn(URL, "createObjectURL");
    const revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL");

    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      blob: async () => new Blob(),
    })) as unknown as typeof fetch;

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByTestId("file-export-button-7"));

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          "https://example.test/review-notes.md",
          expect.objectContaining({
            method: "GET",
            credentials: "include",
          })
        );
        expect(mocks.toast.error).toHaveBeenCalledWith("下载原文件失败");
      });

      expect(mocks.toast.success).not.toHaveBeenCalledWith("文件备份包已导出");
      expect(createObjectURLSpy).not.toHaveBeenCalled();
      expect(revokeObjectURLSpy).not.toHaveBeenCalled();
      expect(screen.getByTestId("file-export-button-7")).toBeTruthy();
    } finally {
      globalThis.fetch = originalFetch;
      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
    }
  });

  it("blocks single-file export before fetch when the attachment is oversized", () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    mocks.files = [
      {
        id: 7,
        filename: "review-notes.md",
        mimeType: "text/markdown",
        category: "notes",
        notes: "weekly review",
        size: 31 * 1024 * 1024,
        createdAt: "2026-04-18T09:00:00.000Z",
        url: "https://example.test/review-notes.md",
      },
      ...mocks.files.slice(1),
    ];

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByTestId("file-export-button-7"));

      expect(mocks.toast.error).toHaveBeenCalledWith(
        "文件过大：请改用整库备份或直接保留原文件"
      );
      expect(mocks.toast.success).not.toHaveBeenCalled();
      expect(globalThis.fetch).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("exports the selected file bundle with every selected attachment", async () => {
    const restoreFileReader = installDataUrlFileReader();
    const originalFetch = globalThis.fetch;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const createObjectURLSpy = vi
      .fn<(blob: Blob) => string>()
      .mockReturnValue("blob:multi-export");
    const revokeObjectURLSpy = vi.fn<(url: string) => void>();

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body =
        url === "https://example.test/review-notes.md"
          ? "weekly review"
          : "project board";
      const type =
        url === "https://example.test/review-notes.md"
          ? "text/markdown"
          : "image/png";
      return {
        ok: true,
        blob: async () => new Blob([body], { type }),
      };
    }) as unknown as typeof fetch;
    URL.createObjectURL = createObjectURLSpy as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectURLSpy as typeof URL.revokeObjectURL;

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByRole("button", { name: "全选当前" }));
      fireEvent.click(screen.getByRole("button", { name: "导出选中包" }));

      await waitFor(async () => {
        expect(globalThis.fetch).toHaveBeenCalledTimes(2);
        expect(createObjectURLSpy).toHaveBeenCalled();
        const exportedBlob = createObjectURLSpy.mock.calls.at(-1)?.[0];
        expect(exportedBlob).toBeInstanceOf(Blob);
        const exportedJson = JSON.parse(await exportedBlob!.text());
        expect(exportedJson.type).toBe("yurritime-user-files");
        expect(exportedJson.files).toHaveLength(2);
        expect(
          exportedJson.files.map((file: { filename: string }) => file.filename)
        ).toEqual(["review-notes.md", "plan.png"]);
        expect(
          exportedJson.files.map((file: { sha256: string }) => file.sha256)
        ).toEqual([
          "7e21d648bdb9738580681af505f0cc262527971d5df564f3e710312597e8684b",
          "6ad0c1762c740ada24beb7b04bf6b24c769fdbf087c6b5f6589a6b2d6d067f55",
        ]);
        expect(exportedJson.files[0].source).toBeNull();
      });

      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:multi-export");
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "已导出 2 个文件的备份包"
      );
    } finally {
      restoreFileReader();
      globalThis.fetch = originalFetch;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      clickSpy.mockRestore();
    }
  });

  it("shows an error toast and skips bundle download when a selected file fails during multi-file export", async () => {
    const originalFetch = globalThis.fetch;
    const createObjectURLSpy = vi.spyOn(URL, "createObjectURL");
    const revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL");

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "https://example.test/review-notes.md") {
        return {
          ok: true,
          blob: async () =>
            new Blob(["weekly review"], { type: "text/markdown" }),
        };
      }

      return {
        ok: false,
        blob: async () => new Blob(),
      };
    }) as unknown as typeof fetch;

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByRole("button", { name: "全选当前" }));
      fireEvent.click(screen.getByRole("button", { name: "导出选中包" }));

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledTimes(2);
        expect(mocks.toast.error).toHaveBeenCalledWith(
          "下载文件失败：plan.png"
        );
      });

      expect(mocks.toast.success).not.toHaveBeenCalledWith(
        "已导出 2 个文件的备份包"
      );
      expect(createObjectURLSpy).not.toHaveBeenCalled();
      expect(revokeObjectURLSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
    }
  });

  it("blocks multi-file export before fetch when one selected file is oversized", () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    mocks.files = [
      ...mocks.files,
      {
        id: 9,
        filename: "archive.zip",
        mimeType: "application/zip",
        category: "attachment",
        notes: "too large for bundle export",
        size: 31 * 1024 * 1024,
        createdAt: "2026-04-18T11:00:00.000Z",
        url: "https://example.test/archive.zip",
      },
    ];

    try {
      render(<FileManager />);

      fireEvent.click(screen.getByRole("button", { name: "全选当前" }));
      fireEvent.click(screen.getByRole("button", { name: "导出选中包" }));

      expect(mocks.toast.error).toHaveBeenCalledWith(
        "文件过大，暂不支持打包：archive.zip"
      );
      expect(mocks.toast.success).not.toHaveBeenCalled();
      expect(globalThis.fetch).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
