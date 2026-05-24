import * as React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_ASSISTANT_ASSETS_KEY,
  getDefaultAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  buildCustomRecordTemplatePackage,
  getStarterCustomRecordTemplates,
  parseCustomRecordTemplates,
  serializeCustomRecordTemplates,
} from "@/lib/customRecordTemplates";
import {
  REVIEW_TRENDS_PRESETS_KEY,
  serializeReviewPresets,
} from "@/lib/reviewPresets";
import CustomRecords from "./CustomRecords";

const mocks = vi.hoisted(() => ({
  customRecords: [] as unknown[],
  templateSettingsRaw: null as string | null,
  reviewPresetsRaw: null as string | null,
  invalidateCustomRecords: vi.fn(),
  settingsSetData: vi.fn(),
  settingsSetMutateAsync: vi.fn(),
  customRecordAddMutateAsync: vi.fn(),
  customRecordUpdateMutateAsync: vi.fn(),
  customRecordDeleteMutateAsync: vi.fn(),
  scrollIntoView: vi.fn(),
  scrolledElementIds: [] as string[],
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

function getTemplateImportInput() {
  return screen.getByTestId(
    "custom-record-template-import-input"
  ) as HTMLInputElement;
}

function createDeferredText() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>(innerResolve => {
    resolve = innerResolve;
  });

  return { promise, resolve };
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
  useSearch: () => window.location.search,
  useLocation: () => [window.location.pathname, vi.fn()] as const,
}));

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/CustomRecordsCharts", () => ({
  default: () => <div>charts</div>,
}));

vi.mock("@/components/charts/CustomRecordFieldAnalytics", () => ({
  default: (props: {
    onEditTemplateField?: (templateId: string, fieldKey: string) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        props.onEditTemplateField?.("starter_project", "milestone")
      }
    >
      field analytics edit
    </button>
  ),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      customRecord: {
        list: {
          invalidate: mocks.invalidateCustomRecords,
        },
      },
      settings: {
        get: {
          setData: mocks.settingsSetData,
        },
      },
    }),
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordAddMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordUpdateMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordDeleteMutateAsync,
        }),
      },
    },
    settings: {
      get: {
        useQuery: ({ key }: { key: string }) => ({
          isSuccess: true,
          data:
            key === CUSTOM_RECORD_TEMPLATES_KEY
              ? (mocks.templateSettingsRaw ??
                serializeCustomRecordTemplates(
                  getStarterCustomRecordTemplates()
                ))
              : key === REVIEW_TRENDS_PRESETS_KEY
                ? mocks.reviewPresetsRaw
                : key === AI_ASSISTANT_ASSETS_KEY
                  ? serializeAiWorkspaceAssets(getDefaultAiWorkspaceAssets())
                  : null,
        }),
      },
      set: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.settingsSetMutateAsync,
        }),
      },
    },
  },
}));

describe("CustomRecords", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/records");
    mocks.scrolledElementIds = [];
    mocks.templateSettingsRaw = null;
    mocks.reviewPresetsRaw = null;
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(this.id);
        mocks.scrollIntoView();
      },
    });
    mocks.customRecords = [
      {
        id: 21,
        date: "2026-04-17",
        createdAt: "2026-04-17T09:00:00.000Z",
        title: "项目目标页",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project"],
        notes: "",
      },
      {
        id: 22,
        date: "2026-04-18",
        createdAt: "2026-04-18T09:00:00.000Z",
        title: "睡眠守护项目",
        recordType: "project",
        value: null,
        unit: "",
        tags: ["project"],
        notes: "",
      },
    ];
  });

  it("hydrates record focus from the route, clears the query, scrolls, and removes highlight after timeout", () => {
    vi.useFakeTimers();

    try {
      window.history.replaceState({}, "", "/records?recordId=21");

      render(<CustomRecords />);

      expect(window.location.search).toBe("");
      const recordElement = screen.getByTestId("custom-record-item-21");
      expect(recordElement?.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("custom-record-21");

      act(() => {
        vi.advanceTimersByTime(4_100);
      });

      expect(recordElement?.getAttribute("data-highlighted")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-consumes same-page recordId query changes", () => {
    vi.useFakeTimers();

    try {
      const view = render(<CustomRecords />);

      window.history.replaceState({}, "", "/records?recordId=22");
      view.rerender(<CustomRecords />);

      const recordElement = screen.getByTestId("custom-record-item-22");
      expect(recordElement?.getAttribute("data-highlighted")).toBe("true");

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mocks.scrolledElementIds).toContain("custom-record-22");
    } finally {
      vi.useRealTimers();
    }
  });

  it("hydrates create-new route params into the record dialog and submits the prefilled record", async () => {
    window.history.replaceState(
      {},
      "",
      "/records?new=1&type=reading&title=%E8%AF%BB%E4%B9%A6%E5%A4%8D%E7%9B%98&value=12&unit=pages&tags=reading%2Cdeep-work&notes=%E8%BF%99%E5%91%A8%E6%8A%8A%E9%80%9A%E7%9F%A5%E9%97%AD%E7%8E%AF%E8%A1%A5%E9%BD%90%E3%80%82"
    );

    render(<CustomRecords />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("添加自定义记录")).toBeTruthy();
    expect((screen.getByLabelText("记录类型") as HTMLInputElement).value).toBe(
      "reading"
    );
    expect((screen.getByLabelText("标题") as HTMLInputElement).value).toBe(
      "读书复盘"
    );
    expect(
      (screen.getByLabelText("单位（可选）") as HTMLInputElement).value
    ).toBe("pages");
    expect(
      (screen.getByLabelText("数值（可选）") as HTMLInputElement).value
    ).toBe("12");
    expect(
      (screen.getByLabelText("标签（可选）") as HTMLInputElement).value
    ).toBe("reading,deep-work");
    expect(
      (screen.getByLabelText("备注（可选）") as HTMLTextAreaElement).value
    ).toBe("这周把通知闭环补齐。");

    fireEvent.submit(screen.getByTestId("custom-record-form"));

    await waitFor(() => {
      expect(mocks.customRecordAddMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "reading",
          title: "读书复盘",
          value: 12,
          unit: "pages",
          tags: ["reading", "deep-work"],
          notes: "这周把通知闭环补齐。",
        })
      );
    });
    expect(mocks.toast.success).toHaveBeenCalledWith("自定义记录已添加");
  });

  it("hydrates a template route into the template entry dialog and submits a template-backed record", async () => {
    window.history.replaceState({}, "", "/records?templateId=starter_project");

    render(<CustomRecords />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("模板快速录入")).toBeTruthy();
    expect(screen.getByRole("button", { name: "保存模板记录" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("节点标题"), {
      target: { value: "完成通知回流测试" },
    });
    fireEvent.change(screen.getByLabelText("影响说明"), {
      target: { value: "通知与记录页回流都串起来了。" },
    });
    fireEvent.change(screen.getByLabelText("下一步"), {
      target: { value: "继续补文件导入与导出测试。" },
    });

    fireEvent.submit(screen.getByTestId("custom-record-template-entry-form"));

    await waitFor(() => {
      expect(mocks.customRecordAddMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "project",
          title: "完成通知回流测试",
          value: null,
          tags: expect.arrayContaining(["project", "doing"]),
          notes: expect.stringContaining("starter_project"),
        })
      );
    });
    expect(mocks.toast.success).toHaveBeenCalledWith("模板记录已添加");
  });

  it("clears active filters and highlights a newly added manual record when the current view would hide it", async () => {
    mocks.customRecordAddMutateAsync.mockImplementationOnce(async payload => {
      mocks.customRecords = [
        ...mocks.customRecords,
        {
          id: 77,
          date: payload.date,
          createdAt: "2026-05-21T09:00:00.000Z",
          title: payload.title,
          recordType: payload.recordType,
          value: payload.value ?? null,
          unit: payload.unit ?? "",
          tags: payload.tags ?? [],
          notes: payload.notes ?? "",
        },
      ];
      return { id: 77 };
    });

    render(<CustomRecords />);

    fireEvent.change(
      screen.getByPlaceholderText(/搜索记录标题、类型、标签、备注/),
      {
        target: { value: "目标页" },
      }
    );
    fireEvent.click(screen.getByRole("button", { name: "project" }));

    expect(screen.getByTestId("custom-record-item-21")).toBeTruthy();
    expect(screen.queryByTestId("custom-record-item-22")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "新建记录" }));
    fireEvent.change(screen.getByLabelText("记录类型"), {
      target: { value: "reading" },
    });
    fireEvent.change(screen.getByLabelText("标题"), {
      target: { value: "晨间复盘" },
    });

    fireEvent.click(screen.getByRole("button", { name: "保存记录" }));

    await waitFor(() => {
      expect(screen.getByTestId("custom-record-item-77")).toBeTruthy();
    });

    expect(
      (
        screen.getByPlaceholderText(
          /搜索记录标题、类型、标签、备注/
        ) as HTMLInputElement
      ).value
    ).toBe("");
    expect(screen.getByTestId("custom-record-item-22")).toBeTruthy();
    expect(
      screen
        .getByTestId("custom-record-item-77")
        .getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "自定义记录已添加，已清空当前筛选并定位到新记录"
    );
  });

  it("clears active filters and highlights a newly added template record when search would hide it", async () => {
    mocks.customRecordAddMutateAsync.mockImplementationOnce(async payload => {
      mocks.customRecords = [
        ...mocks.customRecords,
        {
          id: 78,
          date: payload.date,
          createdAt: "2026-05-21T10:00:00.000Z",
          title: payload.title,
          recordType: payload.recordType,
          value: payload.value ?? null,
          unit: payload.unit ?? "",
          tags: payload.tags ?? [],
          notes: payload.notes ?? "",
        },
      ];
      return { id: 78 };
    });

    render(<CustomRecords />);

    fireEvent.change(
      screen.getByPlaceholderText(/搜索记录标题、类型、标签、备注/),
      {
        target: { value: "睡眠" },
      }
    );

    expect(screen.queryByTestId("custom-record-item-21")).toBeNull();
    expect(screen.getByTestId("custom-record-item-22")).toBeTruthy();

    fireEvent.click(
      screen.getByTestId("custom-record-template-entry-button-starter_project")
    );
    fireEvent.change(screen.getByLabelText("节点标题"), {
      target: { value: "完成通知回流测试" },
    });
    fireEvent.change(screen.getByLabelText("影响说明"), {
      target: { value: "通知与记录页回流都串起来了。" },
    });
    fireEvent.change(screen.getByLabelText("下一步"), {
      target: { value: "继续补文件导入与导出测试。" },
    });

    fireEvent.click(screen.getByRole("button", { name: "保存模板记录" }));

    await waitFor(() => {
      expect(screen.getByTestId("custom-record-item-78")).toBeTruthy();
    });

    expect(
      (
        screen.getByPlaceholderText(
          /搜索记录标题、类型、标签、备注/
        ) as HTMLInputElement
      ).value
    ).toBe("");
    expect(screen.getByTestId("custom-record-item-21")).toBeTruthy();
    expect(
      screen
        .getByTestId("custom-record-item-78")
        .getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "模板记录已添加，已清空当前筛选并定位到新记录"
    );
  });

  it("clears active filters and highlights an updated manual record when edits would hide it", async () => {
    mocks.customRecordUpdateMutateAsync.mockImplementationOnce(async input => {
      mocks.customRecords = mocks.customRecords.map(record =>
        (record as { id: number }).id === input.id
          ? {
              ...(record as Record<string, unknown>),
              date: input.date,
              title: input.title,
              recordType: input.recordType,
              value: input.value ?? null,
              unit: input.unit ?? "",
              tags: input.tags ?? [],
              notes: input.notes ?? "",
            }
          : record
      );
      return {};
    });

    render(<CustomRecords />);

    const recordSearchInput = screen.getByPlaceholderText(
      /搜索记录标题、类型、标签、备注/
    ) as HTMLInputElement;
    fireEvent.change(recordSearchInput, {
      target: { value: "目标页" },
    });
    fireEvent.click(screen.getByRole("button", { name: "project" }));

    const recordItem = screen.getByTestId("custom-record-item-21");
    fireEvent.click(within(recordItem).getAllByRole("button")[1]!);

    fireEvent.change(screen.getByLabelText("记录类型"), {
      target: { value: "reading" },
    });
    fireEvent.change(screen.getByLabelText("标题"), {
      target: { value: "晨间复盘" },
    });

    fireEvent.click(screen.getByRole("button", { name: "更新记录" }));

    await waitFor(() => {
      expect(mocks.customRecordUpdateMutateAsync).toHaveBeenCalledWith({
        id: 21,
        date: "2026-04-17",
        recordType: "reading",
        title: "晨间复盘",
        value: null,
        unit: undefined,
        tags: ["project"],
        notes: undefined,
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId("custom-record-item-21").textContent).toContain(
        "晨间复盘"
      );
    });

    expect(recordSearchInput.value).toBe("");
    expect(screen.getByTestId("custom-record-item-22")).toBeTruthy();
    expect(
      screen
        .getByTestId("custom-record-item-21")
        .getAttribute("data-highlighted")
    ).toBe("true");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "自定义记录已更新，已清空当前筛选并定位到记录"
    );
  });

  it("shows required template progress and locates missing fields before saving", async () => {
    window.history.replaceState({}, "", "/records?templateId=starter_project");

    render(<CustomRecords />);

    const progress = screen.getByTestId("template-entry-required-progress");
    expect(progress.textContent).toContain("必填完成 1/2");
    expect(progress.textContent).toContain("缺少 节点标题");

    fireEvent.click(screen.getByRole("button", { name: "保存模板记录" }));

    expect(mocks.customRecordAddMutateAsync).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalledWith("请先填写：节点标题");
    const titleField = screen
      .getByLabelText("节点标题")
      .closest("[data-highlighted-field]") as HTMLElement;
    expect(titleField.getAttribute("data-highlighted-field")).toBe("true");
    expect(titleField.getAttribute("data-missing-required-field")).toBe("true");

    fireEvent.change(screen.getByLabelText("节点标题"), {
      target: { value: "补齐必填定位" },
    });

    expect(titleField.getAttribute("data-highlighted-field")).toBe("false");
    expect(progress.textContent).toContain("必填完成 2/2");
    expect(progress.textContent).toContain("可以保存");

    fireEvent.click(screen.getByRole("button", { name: "保存模板记录" }));

    await waitFor(() => {
      expect(mocks.customRecordAddMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "project",
          title: "补齐必填定位",
        })
      );
    });
  });

  it("surfaces an AI draft link on template cards without writing records", () => {
    render(<CustomRecords />);

    const aiDraftLink = screen.getByTestId(
      "custom-record-template-ai-draft-link-starter_project"
    ) as HTMLAnchorElement;
    const href = new URL(aiDraftLink.href);

    expect(aiDraftLink.textContent).toContain("AI 草稿");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("项目节点");
    expect(mocks.customRecordAddMutateAsync).not.toHaveBeenCalled();
  });

  it("links template quality findings to AI optimization drafts", () => {
    render(<CustomRecords />);

    const optimizeLink = screen.getByTestId(
      "custom-record-template-ai-optimize-link-starter_project"
    ) as HTMLAnchorElement;
    const href = new URL(optimizeLink.href);

    expect(optimizeLink.textContent).toContain("AI 优化");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("draftText")).toContain("优化 YurriTime");
    expect(href.searchParams.get("draftText")).toContain("项目节点");
    expect(href.searchParams.get("draftText")).toContain("当前质量评分");
  });

  it("opens the template editor from field analytics and highlights the field", () => {
    render(<CustomRecords />);

    fireEvent.click(
      screen.getByRole("button", { name: "field analytics edit" })
    );

    expect(screen.getByText("编辑记录模板")).toBeTruthy();
    const highlightedField = document.querySelector(
      '[data-highlighted-template-editor-field="true"]'
    ) as HTMLElement;
    const highlightedLabelInput = highlightedField.querySelector(
      'input[id^="template-field-label-"]'
    ) as HTMLInputElement;
    expect(highlightedLabelInput.value).toBe("节点标题");
    expect(highlightedField?.textContent).toContain("已定位到此字段");
  });

  it("quick fixes weak templates and opens the editor for review", async () => {
    const weakTemplate = {
      id: "weak_template",
      name: "空白模板",
      description: "",
      recordType: "weak",
      defaultTitle: "",
      defaultUnit: "",
      defaultTags: [],
      fields: [],
    };
    mocks.templateSettingsRaw = serializeCustomRecordTemplates([
      ...getStarterCustomRecordTemplates(),
      weakTemplate,
    ]);

    render(<CustomRecords />);

    const weakCard = screen.getByTestId(
      "custom-record-template-card-weak_template"
    );
    expect(weakCard.textContent).toContain("没有结构化字段");

    fireEvent.click(
      screen.getByTestId(
        "custom-record-template-quick-fix-button-weak_template"
      )
    );

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    const fixedTemplate = savedTemplates.find(
      template => template.id === "weak_template"
    );
    expect(fixedTemplate?.defaultTags).toEqual(["weak"]);
    expect(fixedTemplate?.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "title",
          slot: "title",
          required: true,
        }),
        expect.objectContaining({
          key: "notes",
          slot: "notes",
        }),
      ])
    );
    expect(screen.getByText("编辑记录模板")).toBeTruthy();
    const highlightedField = document.querySelector(
      '[data-highlighted-template-editor-field="true"]'
    ) as HTMLElement;
    expect(highlightedField?.textContent).toContain("已定位到此字段");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已应用模板快速修复，请复核后继续调整"
    );
  });

  it("shows template quality scoring in the template library", () => {
    render(<CustomRecords />);

    const starterProjectCard = screen.getByTestId(
      "custom-record-template-card-starter_project"
    );
    expect(starterProjectCard.textContent).toContain("质量");
    expect(starterProjectCard.textContent).toContain("稳健");
    expect(
      screen.getByTestId("custom-record-template-insights").textContent
    ).toContain("模板质量");
  });

  it("filters the record list by free text and keeps an AI review link for current results", () => {
    render(<CustomRecords />);

    fireEvent.change(
      screen.getByPlaceholderText(/搜索记录标题、类型、标签、备注/),
      {
        target: { value: "睡眠" },
      }
    );

    expect(screen.getByTestId("custom-record-item-22")).toBeTruthy();
    expect(screen.queryByTestId("custom-record-item-21")).toBeNull();
    const aiReviewLink = screen.getByTestId(
      "custom-record-filtered-ai-review-link"
    ) as HTMLAnchorElement;
    const href = new URL(aiReviewLink.href);

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("memory-query");
    expect(href.searchParams.get("draftText")).toBeNull();
    expect(href.searchParams.get("memoryQuestion")).toContain("睡眠守护项目");
    expect(href.searchParams.get("memoryQuestion")).toContain("关键词：睡眠");

    const reviewLink = screen.getByTestId(
      "custom-record-filtered-review-link"
    ) as HTMLAnchorElement;
    const reviewHref = new URL(reviewLink.href);
    expect(reviewHref.pathname).toBe("/review");
    expect(reviewHref.searchParams.get("period")).toBe("month");
    expect(reviewHref.searchParams.get("recordType")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "project" }));
    const projectReviewLink = screen.getByTestId(
      "custom-record-filtered-review-link"
    ) as HTMLAnchorElement;
    const projectReviewHref = new URL(projectReviewLink.href);
    expect(projectReviewHref.pathname).toBe("/review");
    expect(projectReviewHref.searchParams.get("period")).toBe("month");
    expect(projectReviewHref.searchParams.get("recordType")).toBe("project");
  });

  it("shows saved review presets that match the current filter type", () => {
    mocks.reviewPresetsRaw = serializeReviewPresets([
      {
        id: "preset-all",
        label: "周复盘 · 全部记录",
        period: "week",
        recordType: "all",
        fieldTrend: "",
        createdAt: "2026-05-06T10:00:00.000Z",
        updatedAt: "2026-05-06T10:00:00.000Z",
      },
      {
        id: "preset-project",
        label: "月复盘 · project",
        period: "month",
        recordType: "project",
        fieldTrend: "",
        createdAt: "2026-05-06T10:05:00.000Z",
        updatedAt: "2026-05-06T10:05:00.000Z",
      },
    ]);

    render(<CustomRecords />);

    const presetPanel = screen.getByTestId("custom-record-review-presets");
    expect(presetPanel.textContent).toContain("周复盘 · 全部记录");
    expect(presetPanel.textContent).toContain("月复盘 · project");

    fireEvent.click(screen.getByRole("button", { name: "project" }));

    const projectPresetLink = screen.getByTestId(
      "custom-record-review-preset-preset-project"
    ) as HTMLAnchorElement;
    const projectPresetHref = new URL(projectPresetLink.href);
    expect(projectPresetHref.pathname).toBe("/review");
    expect(projectPresetHref.searchParams.get("preset")).toBe("preset-project");
    expect(projectPresetHref.searchParams.get("recordType")).toBeNull();
  });

  it("shows AI artifact source links on custom records without exposing metadata notes", () => {
    mocks.customRecords = [
      {
        id: 31,
        date: "2026-05-01",
        createdAt: "2026-05-01T09:00:00.000Z",
        title: "文件工作流 · 执行计划",
        recordType: "ai-artifact",
        value: null,
        unit: "",
        tags: ["ai", "artifact", "file-workflow", "run:run_artifact_source"],
        notes:
          "AI 运行产物：runId=run_artifact_source，feature=file-workflow，step=2，title=执行计划\n\n第二段内容",
      },
    ];

    render(<CustomRecords />);

    const record = screen.getByTestId("custom-record-item-31");
    expect(record.textContent).toContain("AI 产物来源");
    expect(record.textContent).toContain("文件工作流");
    expect(record.textContent).toContain("步骤 2");
    expect(record.textContent).toContain("第二段内容");
    expect(record.textContent).not.toContain("runId=run_artifact_source");

    const sourceLink = within(record).getByRole("link", {
      name: "打开来源运行",
    }) as HTMLAnchorElement;
    const href = new URL(sourceLink.href);
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("section")).toBe("ai-run-log");
    expect(href.searchParams.get("runId")).toBe("run_artifact_source");
  });

  it("hydrates template route field params into a template-backed record", async () => {
    window.history.replaceState(
      {},
      "",
      "/records?templateId=starter_ai_plan_evidence&field.evidence_title=%E6%89%A7%E8%A1%8C%E8%AF%81%E6%8D%AE%EF%BC%9AAI+%E6%97%A5%E8%AE%A1%E5%88%92&field.source_plan=AI+%E6%97%A5%E8%AE%A1%E5%88%92%EF%BC%882026-04-27%EF%BC%89&field.evidence_status=partial&field.evidence_score=80&field.plan_signals=%E7%AE%97%E6%B3%95%2Cproject&field.evidence_result=%E5%AE%8C%E6%88%90%E4%B8%A4%E9%A1%B9%E8%AE%A1%E5%88%92%E4%BB%BB%E5%8A%A1&field.next_gap=%E8%BF%98%E7%BC%BA%E9%AA%8C%E6%94%B6%E8%AE%B0%E5%BD%95&notes=%E8%AF%B7%E5%A4%8D%E6%A0%B8%E9%A2%84%E5%A1%AB%E8%AF%81%E6%8D%AE%E3%80%82"
    );

    render(<CustomRecords />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("模板快速录入")).toBeTruthy();
    expect((screen.getByLabelText("证据标题") as HTMLInputElement).value).toBe(
      "执行证据：AI 日计划"
    );
    expect((screen.getByLabelText("来源计划") as HTMLInputElement).value).toBe(
      "AI 日计划（2026-04-27）"
    );
    expect(screen.getAllByText("partial").length).toBeGreaterThan(0);
    expect((screen.getByLabelText("证据强度") as HTMLInputElement).value).toBe(
      "80"
    );
    expect(
      (screen.getByLabelText("匹配计划信号") as HTMLInputElement).value
    ).toBe("算法, project");
    expect(
      (screen.getByLabelText("实际完成") as HTMLTextAreaElement).value
    ).toBe("完成两项计划任务");
    expect(
      (screen.getByLabelText("剩余缺口") as HTMLTextAreaElement).value
    ).toBe("还缺验收记录");
    expect(
      (screen.getByLabelText("额外备注（可选）") as HTMLTextAreaElement).value
    ).toBe("请复核预填证据。");

    fireEvent.click(screen.getByRole("button", { name: "保存模板记录" }));

    await waitFor(() => {
      expect(mocks.customRecordAddMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "ai-plan-evidence",
          title: "执行证据：AI 日计划",
          value: 80,
          unit: "%",
          tags: expect.arrayContaining([
            "ai",
            "plan-evidence",
            "evidence",
            "partial",
            "算法",
            "project",
          ]),
          notes: expect.stringContaining("starter_ai_plan_evidence"),
        })
      );
    });
    expect(mocks.toast.success).toHaveBeenCalledWith("模板记录已添加");
  });

  it("exports the current template package with a downloadable json file", async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const createObjectURLSpy = vi
      .fn<(blob: Blob) => string>()
      .mockReturnValue("blob:template-export");
    const revokeObjectURLSpy = vi.fn<(url: string) => void>();

    URL.createObjectURL = createObjectURLSpy as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectURLSpy as typeof URL.revokeObjectURL;

    try {
      render(<CustomRecords />);

      fireEvent.click(screen.getByRole("button", { name: "导出模板包" }));

      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      const exportedBlob = createObjectURLSpy.mock.calls.at(-1)?.[0];
      expect(exportedBlob).toBeInstanceOf(Blob);
      const exportedJson = JSON.parse(await exportedBlob!.text());
      expect(exportedJson.source).toBe("YurriTime");
      expect(exportedJson.templates).toHaveLength(
        getStarterCustomRecordTemplates().length
      );

      const clickedLink = clickSpy.mock.instances.at(-1) as
        | HTMLAnchorElement
        | undefined;
      expect(clickedLink?.download).toMatch(
        /^yurritime-custom-record-templates-\d{4}-\d{2}-\d{2}\.json$/
      );
      expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:template-export");
      expect(mocks.toast.success).toHaveBeenCalledWith(
        `已导出 ${getStarterCustomRecordTemplates().length} 个模板`
      );
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      clickSpy.mockRestore();
    }
  });

  it("does not persist template changes when replace import is cancelled", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const packageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "imported_only_template",
            name: "导入模板",
            description: "replace 导入候选",
            recordType: "project",
            defaultTitle: "导入模板",
            defaultUnit: "",
            defaultTags: ["project"],
            fields: [],
          },
        ],
        "2026-04-20T10:00:00.000Z"
      )
    );
    const packageFile = new File([packageJson], "templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });

    try {
      render(<CustomRecords />);

      fireEvent.click(screen.getByRole("button", { name: "替换导入" }));

      const fileInput = getTemplateImportInput();
      fireEvent.change(fileInput, {
        target: { files: [packageFile] },
      });

      await waitFor(() => {
        expect(confirmSpy).toHaveBeenCalledWith(
          "替换导入会用模板包中的 1 个模板覆盖当前模板集合，仅保留导入内容和系统 starter 模板。确定继续吗？"
        );
      });

      expect(mocks.settingsSetData).not.toHaveBeenCalled();
      expect(mocks.settingsSetMutateAsync).not.toHaveBeenCalled();
      expect(mocks.toast.success).not.toHaveBeenCalledWith(
        "已替换导入 1 个模板"
      );
      expect(mocks.toast.error).not.toHaveBeenCalled();
    } finally {
      confirmSpy.mockRestore();
    }
  });

  it("ignores a stale template import read after a new import action is started", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const packageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "stale_import_template",
            name: "旧导入模板",
            description: "旧读取不应落库",
            recordType: "project",
            defaultTitle: "旧导入模板",
            defaultUnit: "",
            defaultTags: ["project"],
            fields: [],
          },
        ],
        "2026-04-20T10:30:00.000Z"
      )
    );
    const slowRead = createDeferredText();
    const packageFile = new File([""], "slow-templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: vi.fn(() => slowRead.promise),
    });

    try {
      render(<CustomRecords />);

      fireEvent.click(screen.getByRole("button", { name: "合并导入" }));

      const fileInput = getTemplateImportInput();
      fireEvent.change(fileInput, {
        target: { files: [packageFile] },
      });
      fireEvent.click(screen.getByRole("button", { name: "替换导入" }));

      await act(async () => {
        slowRead.resolve(packageJson);
        await slowRead.promise;
        await Promise.resolve();
      });

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(mocks.settingsSetData).not.toHaveBeenCalled();
      expect(mocks.settingsSetMutateAsync).not.toHaveBeenCalled();
      expect(mocks.toast.success).not.toHaveBeenCalled();
      expect(mocks.toast.error).not.toHaveBeenCalled();
    } finally {
      confirmSpy.mockRestore();
    }
  });

  it("merges an imported template package, reveals the imported template, and persists the combined template set", async () => {
    const packageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "imported_only_template",
            name: "导入模板",
            description: "merge 导入候选",
            recordType: "reading",
            defaultTitle: "导入阅读模板",
            defaultUnit: "pages",
            defaultTags: ["reading", "notes"],
            fields: [],
          },
        ],
        "2026-04-20T11:00:00.000Z"
      )
    );
    const packageFile = new File([packageJson], "templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });

    render(<CustomRecords />);

    const templateFilterPanel = screen.getByTestId(
      "custom-record-template-library-filters"
    );
    const templateSearchInput = within(
      templateFilterPanel
    ).getByPlaceholderText(
      "搜索模板、记录类型、字段、标签，例如：阅读 摘录 / 健康 恢复 / AI 证据"
    ) as HTMLInputElement;
    fireEvent.change(templateSearchInput, {
      target: { value: "不会命中的模板查询" },
    });

    fireEvent.click(screen.getByRole("button", { name: "合并导入" }));

    const fileInput = getTemplateImportInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    expect(
      savedTemplates.some(template => template.id === "imported_only_template")
    ).toBe(true);
    expect(savedTemplates).toHaveLength(
      getStarterCustomRecordTemplates().length + 1
    );
    expect(mocks.settingsSetData).toHaveBeenCalledWith(
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      expect.any(String)
    );
    expect(mocks.toast.success).toHaveBeenCalledWith("已合并导入 1 个模板");
    await waitFor(() => {
      expect(templateSearchInput.value).toBe("");
    });
    await waitFor(() => {
      expect(
        screen
          .getByTestId("custom-record-template-card-imported_only_template")
          .getAttribute("data-highlighted-template-card")
      ).toBe("true");
    });
    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalled();
    });
    expect(mocks.scrolledElementIds).toContain(
      "custom-record-template-card-imported_only_template"
    );
  });

  it("ignores stale template package reads after a newer package is selected", async () => {
    const slowPackageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "slow_imported_template",
            name: "慢速模板",
            description: "old import",
            recordType: "slow",
            defaultTitle: "慢速模板",
            defaultUnit: "",
            defaultTags: ["slow"],
            fields: [],
          },
        ],
        "2026-04-20T11:00:00.000Z"
      )
    );
    const fastPackageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "fast_imported_template",
            name: "快速模板",
            description: "new import",
            recordType: "fast",
            defaultTitle: "快速模板",
            defaultUnit: "",
            defaultTags: ["fast"],
            fields: [],
          },
        ],
        "2026-04-20T11:05:00.000Z"
      )
    );
    const slowRead = createDeferredText();
    const fastRead = createDeferredText();
    const slowFile = new File([""], "slow-templates.json", {
      type: "application/json",
    });
    const fastFile = new File([""], "fast-templates.json", {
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

    render(<CustomRecords />);

    fireEvent.click(screen.getByRole("button", { name: "合并导入" }));
    const fileInput = getTemplateImportInput();
    fireEvent.change(fileInput, { target: { files: [slowFile] } });
    fireEvent.change(fileInput, { target: { files: [fastFile] } });

    fastRead.resolve(fastPackageJson);

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    slowRead.resolve(slowPackageJson);
    await slowRead.promise;
    await Promise.resolve();
    await Promise.resolve();

    expect(mocks.settingsSetMutateAsync).toHaveBeenCalledTimes(1);
    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    expect(
      savedTemplates.some(template => template.id === "fast_imported_template")
    ).toBe(true);
    expect(
      savedTemplates.some(template => template.id === "slow_imported_template")
    ).toBe(false);
    expect(mocks.toast.success).toHaveBeenCalledWith("已合并导入 1 个模板");
  });

  it("shows a toast and skips persistence when the imported template package is invalid json", async () => {
    const packageFile = new File(["{"], "broken-templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => "{",
    });

    render(<CustomRecords />);

    fireEvent.click(screen.getByRole("button", { name: "合并导入" }));

    const fileInput = getTemplateImportInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith("模板包不是合法 JSON");
    });

    expect(mocks.settingsSetData).not.toHaveBeenCalled();
    expect(mocks.settingsSetMutateAsync).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("shows a validation toast and skips persistence when the imported package contains duplicate template ids", async () => {
    const packageJson = JSON.stringify({
      version: 1,
      source: "YurriTime",
      exportedAt: "2026-04-20T12:00:00.000Z",
      templates: [
        {
          id: "duplicate_template",
          name: "模板 A",
          description: "",
          recordType: "project",
          defaultTitle: "模板 A",
          defaultUnit: "",
          defaultTags: [],
          fields: [],
        },
        {
          id: "duplicate_template",
          name: "模板 B",
          description: "",
          recordType: "reading",
          defaultTitle: "模板 B",
          defaultUnit: "",
          defaultTags: [],
          fields: [],
        },
      ],
    });
    const packageFile = new File([packageJson], "duplicate-templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });

    render(<CustomRecords />);

    fireEvent.click(screen.getByRole("button", { name: "合并导入" }));

    const fileInput = getTemplateImportInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith(
        expect.stringContaining("重复模板 ID")
      );
    });

    expect(mocks.settingsSetData).not.toHaveBeenCalled();
    expect(mocks.settingsSetMutateAsync).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("rolls back optimistic template state when merge import persistence fails", async () => {
    const previousSerialized = serializeCustomRecordTemplates(
      getStarterCustomRecordTemplates()
    );
    const packageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "imported_only_template",
            name: "导入模板",
            description: "merge 导入候选",
            recordType: "reading",
            defaultTitle: "导入阅读模板",
            defaultUnit: "pages",
            defaultTags: ["reading"],
            fields: [],
          },
        ],
        "2026-04-20T13:00:00.000Z"
      )
    );
    const packageFile = new File([packageJson], "templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });
    mocks.settingsSetMutateAsync.mockRejectedValueOnce(
      new Error("模板保存失败")
    );

    render(<CustomRecords />);

    fireEvent.click(screen.getByRole("button", { name: "合并导入" }));

    const fileInput = getTemplateImportInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith("模板保存失败");
    });

    expect(mocks.toast.error).toHaveBeenCalledTimes(1);
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(mocks.settingsSetMutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.settingsSetData).toHaveBeenCalledTimes(2);
    expect(mocks.settingsSetData).toHaveBeenNthCalledWith(
      1,
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      expect.any(String)
    );
    expect(mocks.settingsSetData).toHaveBeenNthCalledWith(
      2,
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      previousSerialized
    );

    const optimisticSerialized = mocks.settingsSetData.mock
      .calls[0]?.[1] as string;
    const optimisticTemplates =
      parseCustomRecordTemplates(optimisticSerialized);
    expect(
      optimisticTemplates.some(
        template => template.id === "imported_only_template"
      )
    ).toBe(true);
  });

  it("rolls back optimistic state when replace import is confirmed but persistence fails", async () => {
    const previousSerialized = serializeCustomRecordTemplates(
      getStarterCustomRecordTemplates()
    );
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const packageJson = JSON.stringify(
      buildCustomRecordTemplatePackage(
        [
          {
            id: "replace_only_template",
            name: "替换模板",
            description: "replace 导入候选",
            recordType: "project",
            defaultTitle: "替换模板",
            defaultUnit: "",
            defaultTags: ["project"],
            fields: [],
          },
        ],
        "2026-04-20T14:00:00.000Z"
      )
    );
    const packageFile = new File([packageJson], "replace-templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => packageJson,
    });
    mocks.settingsSetMutateAsync.mockRejectedValueOnce(
      new Error("替换保存失败")
    );

    try {
      render(<CustomRecords />);

      fireEvent.click(screen.getByRole("button", { name: "替换导入" }));

      const fileInput = getTemplateImportInput();
      fireEvent.change(fileInput, {
        target: { files: [packageFile] },
      });

      await waitFor(() => {
        expect(confirmSpy).toHaveBeenCalledWith(
          "替换导入会用模板包中的 1 个模板覆盖当前模板集合，仅保留导入内容和系统 starter 模板。确定继续吗？"
        );
        expect(mocks.toast.error).toHaveBeenCalledWith("替换保存失败");
      });

      expect(mocks.toast.error).toHaveBeenCalledTimes(1);
      expect(mocks.toast.success).not.toHaveBeenCalled();
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledTimes(1);
      expect(mocks.settingsSetData).toHaveBeenCalledTimes(2);
      expect(mocks.settingsSetData).toHaveBeenNthCalledWith(
        2,
        { key: CUSTOM_RECORD_TEMPLATES_KEY },
        previousSerialized
      );

      const optimisticSerialized = mocks.settingsSetData.mock
        .calls[0]?.[1] as string;
      const optimisticTemplates =
        parseCustomRecordTemplates(optimisticSerialized);
      expect(
        optimisticTemplates.some(
          template => template.id === "replace_only_template"
        )
      ).toBe(true);
    } finally {
      confirmSpy.mockRestore();
    }
  });

  it("shows a read error and skips persistence when the template package file cannot be read", async () => {
    const packageFile = new File(["unreadable"], "locked-templates.json", {
      type: "application/json",
    });
    Object.defineProperty(packageFile, "text", {
      configurable: true,
      value: async () => {
        throw new Error("读取模板包失败");
      },
    });

    render(<CustomRecords />);

    fireEvent.click(screen.getByRole("button", { name: "合并导入" }));

    const fileInput = getTemplateImportInput();
    fireEvent.change(fileInput, {
      target: { files: [packageFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith("读取模板包失败");
    });

    expect(mocks.settingsSetData).not.toHaveBeenCalled();
    expect(mocks.settingsSetMutateAsync).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("creates a new template from the template editor and persists it", async () => {
    render(<CustomRecords />);

    const templateFilterPanel = screen.getByTestId(
      "custom-record-template-library-filters"
    );
    const templateSearchInput = within(
      templateFilterPanel
    ).getByPlaceholderText(
      "搜索模板、记录类型、字段、标签，例如：阅读 摘录 / 健康 恢复 / AI 证据"
    ) as HTMLInputElement;
    fireEvent.change(templateSearchInput, {
      target: { value: "隐藏新模板的查询" },
    });

    fireEvent.click(screen.getByRole("button", { name: "新建模板" }));

    fireEvent.change(screen.getByLabelText("模板名称"), {
      target: { value: "睡眠记录" },
    });
    fireEvent.change(screen.getByLabelText("记录类型"), {
      target: { value: "sleep" },
    });
    fireEvent.change(screen.getByLabelText("描述（可选）"), {
      target: { value: "记录睡眠时长和睡前状态。" },
    });
    fireEvent.change(screen.getByLabelText("默认标题"), {
      target: { value: "睡眠记录" },
    });
    fireEvent.change(screen.getByLabelText("默认单位"), {
      target: { value: "hours" },
    });
    fireEvent.change(screen.getByLabelText("默认标签"), {
      target: { value: "sleep, health" },
    });

    fireEvent.click(screen.getByRole("button", { name: "保存模板" }));

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    const createdTemplate = savedTemplates.find(
      template => template.name === "睡眠记录"
    );
    expect(createdTemplate).toMatchObject({
      recordType: "sleep",
      description: "记录睡眠时长和睡前状态。",
      defaultTitle: "睡眠记录",
      defaultUnit: "hours",
      defaultTags: ["sleep", "health"],
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "模板已创建，已清空当前筛选并定位到模板"
    );
    await waitFor(() => {
      expect(templateSearchInput.value).toBe("");
    });
    await waitFor(() => {
      expect(
        screen
          .getByTestId(`custom-record-template-card-${createdTemplate?.id}`)
          .getAttribute("data-highlighted-template-card")
      ).toBe("true");
    });
    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalled();
    });
    expect(mocks.scrolledElementIds).toContain(
      `custom-record-template-card-${createdTemplate?.id}`
    );
  });

  it("adds preset template fields with unique keys from the editor", async () => {
    render(<CustomRecords />);

    fireEvent.click(screen.getByRole("button", { name: "新建模板" }));

    fireEvent.change(screen.getByLabelText("模板名称"), {
      target: { value: "快捷字段模板" },
    });
    fireEvent.change(screen.getByLabelText("记录类型"), {
      target: { value: "preset" },
    });

    fireEvent.click(screen.getByRole("button", { name: "标题字段" }));
    fireEvent.click(screen.getByRole("button", { name: "状态字段" }));
    fireEvent.click(screen.getByRole("button", { name: "状态字段" }));
    fireEvent.click(screen.getByRole("button", { name: "说明字段" }));

    expect(screen.getAllByDisplayValue("标题").length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue("状态").length).toBeGreaterThan(1);
    expect(screen.getAllByDisplayValue("说明").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "保存模板" }));

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    const createdTemplate = savedTemplates.find(
      template => template.name === "快捷字段模板"
    );

    expect(createdTemplate?.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "title",
          label: "标题",
          type: "text",
          slot: "title",
          required: true,
        }),
        expect.objectContaining({
          key: "status",
          label: "状态",
          type: "select",
          slot: "tags",
          options: ["todo", "doing", "done", "blocked"],
        }),
        expect.objectContaining({
          key: "status_2",
          label: "状态",
          type: "select",
          slot: "tags",
        }),
        expect.objectContaining({
          key: "notes",
          label: "说明",
          type: "textarea",
          slot: "notes",
        }),
      ])
    );
  });

  it("edits an existing starter template and persists the updated values", async () => {
    render(<CustomRecords />);

    fireEvent.click(
      screen.getByTestId("custom-record-template-edit-button-starter_project")
    );

    const templateFilterPanel = screen.getByTestId(
      "custom-record-template-library-filters"
    );
    const templateSearchInput = within(
      templateFilterPanel
    ).getByPlaceholderText(
      "搜索模板、记录类型、字段、标签，例如：阅读 摘录 / 健康 恢复 / AI 证据"
    ) as HTMLInputElement;
    fireEvent.change(templateSearchInput, {
      target: { value: "隐藏已编辑模板的查询" },
    });

    expect((screen.getByLabelText("模板名称") as HTMLInputElement).value).toBe(
      "项目节点"
    );
    expect((screen.getByLabelText("记录类型") as HTMLInputElement).value).toBe(
      "project"
    );

    fireEvent.change(screen.getByLabelText("描述（可选）"), {
      target: { value: "更新后的项目节点描述" },
    });
    fireEvent.change(screen.getByLabelText("默认单位"), {
      target: { value: "step" },
    });
    fireEvent.change(screen.getByLabelText("默认标签"), {
      target: { value: "project, focus" },
    });

    fireEvent.click(screen.getByRole("button", { name: "更新模板" }));

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    expect(
      savedTemplates.find(template => template.id === "starter_project")
    ).toMatchObject({
      name: "项目节点",
      recordType: "project",
      description: "更新后的项目节点描述",
      defaultUnit: "step",
      defaultTags: ["project", "focus"],
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "模板已更新，已清空当前筛选并定位到模板"
    );
    await waitFor(() => {
      expect(templateSearchInput.value).toBe("");
    });
    await waitFor(() => {
      expect(
        screen
          .getByTestId("custom-record-template-card-starter_project")
          .getAttribute("data-highlighted-template-card")
      ).toBe("true");
    });
    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalled();
    });
    expect(mocks.scrolledElementIds).toContain(
      "custom-record-template-card-starter_project"
    );
  });

  it("restores a starter template to its default definition instead of deleting it", async () => {
    render(<CustomRecords />);

    fireEvent.click(
      screen.getByTestId("custom-record-template-edit-button-starter_project")
    );
    fireEvent.change(screen.getByLabelText("描述（可选）"), {
      target: { value: "临时改过的 starter 描述" },
    });
    fireEvent.change(screen.getByLabelText("默认单位"), {
      target: { value: "step" },
    });
    fireEvent.change(screen.getByLabelText("默认标签"), {
      target: { value: "project, temp" },
    });
    fireEvent.click(screen.getByRole("button", { name: "更新模板" }));

    await waitFor(() => {
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "模板已更新，已定位到模板"
      );
    });

    mocks.settingsSetMutateAsync.mockClear();
    mocks.settingsSetData.mockClear();
    mocks.toast.success.mockClear();

    const starterTemplateCard = screen.getByTestId(
      "custom-record-template-card-starter_project"
    );
    expect(starterTemplateCard.textContent).toContain("系统 starter");

    fireEvent.click(
      screen.getByTestId("custom-record-template-delete-button-starter_project")
    );

    await waitFor(() => {
      expect(mocks.settingsSetMutateAsync).toHaveBeenCalledWith({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: expect.any(String),
      });
    });

    const savedValue = mocks.settingsSetMutateAsync.mock.calls.at(-1)?.[0]
      ?.value as string;
    const savedTemplates = parseCustomRecordTemplates(savedValue);
    const restoredStarterTemplate = savedTemplates.find(
      template => template.id === "starter_project"
    );
    const defaultStarterTemplate = getStarterCustomRecordTemplates().find(
      template => template.id === "starter_project"
    );

    expect(restoredStarterTemplate).toMatchObject({
      name: defaultStarterTemplate?.name,
      description: defaultStarterTemplate?.description,
      defaultUnit: defaultStarterTemplate?.defaultUnit,
      defaultTags: defaultStarterTemplate?.defaultTags,
    });
    expect(mocks.toast.success).toHaveBeenCalledWith("系统模板已恢复默认");
  });
});
