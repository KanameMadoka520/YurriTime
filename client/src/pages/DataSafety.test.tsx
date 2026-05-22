import * as React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DataSafety from "./DataSafety";

const mocks = vi.hoisted(() => {
  const backupFilename = "2026-04-26T15-00-00-000Z-manual.json";
  const importedBackupFilename = "2026-04-26T16-30-00-000Z-nightly-copy.json";
  const backupState = {
    includeImportedBackup: false,
  };

  const createMutation = () => ({
    isPending: false,
    mutateAsync: vi.fn(async () => undefined),
  });
  const createMutationWithSuccess = <TInput, TResult>(
    mutateAsync: (input: TInput) => Promise<TResult>,
    options?: { onSuccess?: (result: TResult) => Promise<void> | void }
  ) => ({
    isPending: false,
    mutateAsync: vi.fn(async (input: TInput) => {
      const result = await mutateAsync(input);
      await options?.onSuccess?.(result);
      return result;
    }),
  });

  const currentCountSummary = {
    users: 1,
    contests: 0,
    problems: 0,
    customRecords: 0,
    dailyGoals: 0,
    scheduleBlocks: 0,
    pomodoroSessions: 0,
    sleepRecords: 0,
    userSettings: 1,
    userFiles: 1,
    totalStructuredRecords: 2,
  };
  const backupCountSummary = {
    ...currentCountSummary,
    users: 2,
    userFiles: 3,
    totalStructuredRecords: 4,
  };
  const userImportCounts = {
    contests: 2,
    problems: 10,
    customRecords: 4,
    dailyGoals: 3,
    scheduleBlocks: 5,
    pomodoroSessions: 8,
    sleepRecords: 6,
    userSettings: 2,
    settingKeys: ["locale", "theme"],
    userFiles: 3,
    totalStructuredRecords: 38,
  };
  const createImportMineResult = (mode: "merge" | "replace" = "replace") => ({
    mode,
    importedAt: "2026-05-05T10:00:00.000Z",
    preImportBackup: {
      filename: "2026-05-05T09-59-59-000Z-pre-import.json",
      createdAt: "2026-05-05T09:59:59.000Z",
      size: 4096,
    },
    imported: {
      contests: 1,
      problems: 1,
      customRecords: 1,
      dailyGoals: 0,
      scheduleBlocks: 0,
      pomodoroSessions: 1,
      sleepRecords: 0,
      userSettings: 1,
      userFiles: 1,
    },
    warnings: ["服务端导入提醒"],
  });

  return {
    backupFilename,
    importedBackupFilename,
    backupState,
    createMutation,
    createMutationWithSuccess,
    createImportMineResult,
    userImportCounts,
    exportMineMutateAsync: vi.fn(async () => ({
      version: 2,
      exportedAt: "2026-04-26T08:00:00.000Z",
      user: {
        openId: "local:admin",
        name: "admin",
        email: null,
        role: "admin",
      },
      data: {
        contests: [],
        problems: [],
        customRecords: [],
        dailyGoals: [],
        scheduleBlocks: [],
        pomodoroSessions: [],
        sleepRecords: [],
        userSettings: [],
        userFiles: [],
      },
      attachments: {
        mode: "embedded",
        totalFiles: 0,
        totalBytes: 0,
        files: [],
      },
      warnings: [],
    })),
    backupsList: [] as Array<{
      filename: string;
      createdAt: string;
      size: number;
    }>,
    listBackupsRefetch: vi.fn(async () => undefined),
    inspectBackupUseQuery: vi.fn(),
    createBackupMutateAsync: vi.fn(async () => ({ filename: backupFilename })),
    exportBackupMutateAsync: vi.fn(async () => ({
      filename: backupFilename,
      exportedAt: "2026-04-26T15:00:00.000Z",
      store: { users: [] },
      attachments: { mode: "embedded", files: [] },
    })),
    importBackupMutateAsync: vi.fn(async () => {
      backupState.includeImportedBackup = true;
      return { filename: importedBackupFilename };
    }),
    deleteBackupMutateAsync: vi.fn(async () => undefined),
    restoreBackupMutateAsync: vi.fn(async () => undefined),
    auditBackupsMutateAsync: vi.fn(async () => ({
      generatedAt: "2026-05-05T10:00:00.000Z",
      total: 1,
      okCount: 1,
      warningCount: 0,
      failedCount: 0,
      items: [
        {
          filename: backupFilename,
          createdAt: "2026-04-26T15:00:00.000Z",
          size: 4096,
          status: "ok",
          statusLabel: "通过",
          archiveType: "archive",
          storeVersion: 2,
          structuredRecords: 4,
          userFiles: 3,
          attachmentMode: "embedded",
          warningCount: 0,
          error: null,
        },
      ],
    })),
    importMineMutateAsync: vi.fn(async () => createImportMineResult()),
    files: [] as unknown[],
    invalidateContestList: vi.fn(),
    invalidateProblemList: vi.fn(),
    invalidateCustomRecordList: vi.fn(),
    invalidateDailyGoalList: vi.fn(),
    invalidateScheduleList: vi.fn(),
    invalidatePomodoroList: vi.fn(),
    invalidateSleepList: vi.fn(),
    invalidateFileList: vi.fn(),
    invalidateSettingsGet: vi.fn(),
    invalidateCurrentUserImportCounts: vi.fn(),
    invalidateAuthMe: vi.fn(),
    invalidateAuthLocalUsers: vi.fn(),
    settingsGetSetData: vi.fn(),
    toast: {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
    createObjectURL: vi.fn(() => "blob:yurritime-backup"),
    revokeObjectURL: vi.fn(),
    clipboardWriteText: vi.fn(async () => undefined),
    localRuntimeData: null as null | {
      localServerMode: boolean;
      storageDriver: "local" | "forge" | "s3";
      dataFile: string | null;
      backupDir: string | null;
      uploadsDir: string | null;
      notes: string[];
    },
    backupInspection: {
      filename: backupFilename,
      archiveType: "archive",
      createdAt: "2026-04-26T15:00:00.000Z",
      size: 4096,
      storeVersion: 2,
      counts: backupCountSummary,
      currentCounts: currentCountSummary,
      countDeltas: {
        users: 1,
        contests: 0,
        problems: 0,
        customRecords: 0,
        dailyGoals: 0,
        scheduleBlocks: 0,
        pomodoroSessions: 0,
        sleepRecords: 0,
        userSettings: 0,
        userFiles: 2,
        totalStructuredRecords: 2,
      },
      recordDiff: {
        totals: {
          addedInBackup: 0,
          missingFromBackup: 0,
          changed: 0,
          common: 2,
        },
        modules: [],
        exampleLimit: 3,
        truncated: false,
      },
      attachmentDiff: {
        supported: true,
        reason: null,
        totals: {
          addedInBackup: 1,
          missingFromBackup: 0,
          changed: 0,
          unchanged: 0,
          missingInBackupBundle: 0,
          missingOnCurrentDisk: 0,
        },
        examples: {
          addedInBackup: [
            {
              fileKey: "uploads/imported-note.md",
              filename: "imported-note.md",
              backupSize: 2048,
              backupSha256:
                "aaaaaaaaaaaabbbbbbbbbbbbccccccccccccddddddddddddeeeeeeeeeeeeffff",
            },
          ],
          missingFromBackup: [],
          changed: [],
          missingInBackupBundle: [],
          missingOnCurrentDisk: [],
        },
        exampleLimit: 3,
        truncated: false,
      },
      attachments: {
        supported: true,
        mode: "embedded",
        totalFiles: 1,
        totalBytes: 2048,
        embeddedFiles: 1,
        missingFiles: 0,
      },
      warnings: [],
    },
  };
});

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    loading: false,
    user: {
      id: 1,
      openId: "local:admin",
      username: "admin",
      role: "admin",
    },
  }),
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

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: mocks.invalidateContestList } },
      problem: { list: { invalidate: mocks.invalidateProblemList } },
      customRecord: {
        list: { invalidate: mocks.invalidateCustomRecordList },
      },
      dailyGoal: { list: { invalidate: mocks.invalidateDailyGoalList } },
      schedule: { list: { invalidate: mocks.invalidateScheduleList } },
      pomodoro: { list: { invalidate: mocks.invalidatePomodoroList } },
      sleep: { list: { invalidate: mocks.invalidateSleepList } },
      file: { list: { invalidate: mocks.invalidateFileList } },
      dataSafety: {
        currentUserImportCounts: {
          invalidate: mocks.invalidateCurrentUserImportCounts,
        },
      },
      auth: {
        me: { invalidate: mocks.invalidateAuthMe },
        localUsers: { invalidate: mocks.invalidateAuthLocalUsers },
      },
      settings: {
        get: {
          invalidate: mocks.invalidateSettingsGet,
          setData: mocks.settingsGetSetData,
        },
      },
    }),
    auth: {
      mode: {
        useQuery: () => ({
          data: {
            localServerMode: true,
          },
        }),
      },
    },
    system: {
      localRuntime: {
        useQuery: () => ({
          data: mocks.localRuntimeData,
          isPending: false,
          isFetching: false,
        }),
      },
      localAccess: {
        useQuery: () => ({
          data: null,
          isPending: false,
          isFetching: false,
        }),
      },
      health: {
        useQuery: () => ({
          data: null,
          isPending: false,
          isFetching: false,
        }),
      },
    },
    file: {
      list: {
        useQuery: () => ({
          data: mocks.files,
        }),
      },
      upload: {
        useMutation: () => mocks.createMutation(),
      },
    },
    settings: {
      get: {
        useQuery: () => ({
          data: null,
          isSuccess: true,
          isPending: false,
          isFetching: false,
        }),
      },
      set: {
        useMutation: () => mocks.createMutation(),
      },
    },
    dataSafety: {
      currentUserImportCounts: {
        useQuery: () => ({
          data: mocks.userImportCounts,
          isPending: false,
          isFetching: false,
        }),
      },
      listBackups: {
        useQuery: () => ({
          data: mocks.backupsList,
          isPending: false,
          isFetching: false,
          refetch: mocks.listBackupsRefetch,
        }),
      },
      inspectBackup: {
        useQuery: (input: { filename: string }) => {
          mocks.inspectBackupUseQuery(input);
          return {
            data:
              input.filename === mocks.backupFilename
                ? mocks.backupInspection
                : input.filename === mocks.importedBackupFilename
                  ? {
                      ...mocks.backupInspection,
                      filename: mocks.importedBackupFilename,
                      createdAt: "2026-04-26T16:30:00.000Z",
                      size: 8192,
                    }
                  : undefined,
            isPending: false,
            isFetching: false,
            error: null,
          };
        },
      },
      exportMine: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.exportMineMutateAsync,
        }),
      },
      importMine: {
        useMutation: (options?: {
          onSuccess?: (
            result: ReturnType<typeof mocks.createImportMineResult>
          ) => Promise<void> | void;
        }) =>
          mocks.createMutationWithSuccess(mocks.importMineMutateAsync, options),
      },
      auditBackups: {
        useMutation: (options?: {
          onSuccess?: (
            result: Awaited<ReturnType<typeof mocks.auditBackupsMutateAsync>>
          ) => Promise<void> | void;
        }) =>
          mocks.createMutationWithSuccess(
            mocks.auditBackupsMutateAsync,
            options
          ),
      },
      createBackup: {
        useMutation: (options?: {
          onSuccess?: (result: { filename: string }) => Promise<void> | void;
        }) =>
          mocks.createMutationWithSuccess(
            mocks.createBackupMutateAsync,
            options
          ),
      },
      exportBackup: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.exportBackupMutateAsync,
        }),
      },
      importBackup: {
        useMutation: (options?: {
          onSuccess?: (result: { filename: string }) => Promise<void> | void;
        }) =>
          mocks.createMutationWithSuccess(
            mocks.importBackupMutateAsync,
            options
          ),
      },
      deleteBackup: {
        useMutation: (options?: { onSuccess?: () => Promise<void> | void }) =>
          mocks.createMutationWithSuccess(
            mocks.deleteBackupMutateAsync,
            options
          ),
      },
      restoreBackup: {
        useMutation: (options?: { onSuccess?: () => Promise<void> | void }) =>
          mocks.createMutationWithSuccess(
            mocks.restoreBackupMutateAsync,
            options
          ),
      },
    },
  },
}));

Object.defineProperty(URL, "createObjectURL", {
  configurable: true,
  value: mocks.createObjectURL,
});
Object.defineProperty(URL, "revokeObjectURL", {
  configurable: true,
  value: mocks.revokeObjectURL,
});
Object.defineProperty(navigator, "clipboard", {
  configurable: true,
  value: {
    writeText: mocks.clipboardWriteText,
  },
});

afterEach(() => {
  vi.restoreAllMocks();
});

function expectNoUserImportMutation() {
  expect(mocks.importMineMutateAsync).not.toHaveBeenCalled();
  expect(mocks.invalidateContestList).not.toHaveBeenCalled();
  expect(mocks.invalidateProblemList).not.toHaveBeenCalled();
  expect(mocks.invalidateCustomRecordList).not.toHaveBeenCalled();
  expect(mocks.invalidateDailyGoalList).not.toHaveBeenCalled();
  expect(mocks.invalidateScheduleList).not.toHaveBeenCalled();
  expect(mocks.invalidatePomodoroList).not.toHaveBeenCalled();
  expect(mocks.invalidateSleepList).not.toHaveBeenCalled();
  expect(mocks.invalidateFileList).not.toHaveBeenCalled();
  expect(mocks.invalidateSettingsGet).not.toHaveBeenCalled();
  expect(mocks.invalidateCurrentUserImportCounts).not.toHaveBeenCalled();
}

function resetBackupMocks() {
  mocks.backupState.includeImportedBackup = false;
  mocks.files = [];
  mocks.backupsList = [
    {
      filename: mocks.backupFilename,
      createdAt: "2026-04-26T15:00:00.000Z",
      size: 4096,
    },
  ];
  Object.assign(mocks.backupInspection, {
    filename: mocks.backupFilename,
    archiveType: "archive",
    createdAt: "2026-04-26T15:00:00.000Z",
    size: 4096,
    storeVersion: 2,
    countDeltas: {
      users: 1,
      contests: 0,
      problems: 0,
      customRecords: 0,
      dailyGoals: 0,
      scheduleBlocks: 0,
      pomodoroSessions: 0,
      sleepRecords: 0,
      userSettings: 0,
      userFiles: 2,
      totalStructuredRecords: 2,
    },
    recordDiff: {
      totals: {
        addedInBackup: 0,
        missingFromBackup: 0,
        changed: 0,
        common: 2,
      },
      modules: [],
      exampleLimit: 3,
      truncated: false,
    },
    attachmentDiff: {
      supported: true,
      reason: null,
      totals: {
        addedInBackup: 1,
        missingFromBackup: 0,
        changed: 0,
        unchanged: 0,
        missingInBackupBundle: 0,
        missingOnCurrentDisk: 0,
      },
      examples: {
        addedInBackup: [
          {
            fileKey: "uploads/imported-note.md",
            filename: "imported-note.md",
            backupSize: 2048,
            backupSha256:
              "aaaaaaaaaaaabbbbbbbbbbbbccccccccccccddddddddddddeeeeeeeeeeeeffff",
          },
        ],
        missingFromBackup: [],
        changed: [],
        missingInBackupBundle: [],
        missingOnCurrentDisk: [],
      },
      exampleLimit: 3,
      truncated: false,
    },
    attachments: {
      supported: true,
      mode: "embedded",
      totalFiles: 1,
      totalBytes: 2048,
      embeddedFiles: 1,
      missingFiles: 0,
    },
    warnings: [],
  });
  mocks.createBackupMutateAsync.mockResolvedValue({
    filename: mocks.backupFilename,
  });
  mocks.exportBackupMutateAsync.mockResolvedValue({
    filename: mocks.backupFilename,
    exportedAt: "2026-04-26T15:00:00.000Z",
    store: { users: [] },
    attachments: { mode: "embedded", files: [] },
  });
  mocks.importBackupMutateAsync.mockImplementation(async () => {
    mocks.backupState.includeImportedBackup = true;
    if (
      !mocks.backupsList.some(
        item => item.filename === mocks.importedBackupFilename
      )
    ) {
      mocks.backupsList = [
        ...mocks.backupsList,
        {
          filename: mocks.importedBackupFilename,
          createdAt: "2026-04-26T16:30:00.000Z",
          size: 8192,
        },
      ];
    }
    return {
      filename: mocks.importedBackupFilename,
    };
  });
  mocks.deleteBackupMutateAsync.mockResolvedValue(undefined);
  mocks.restoreBackupMutateAsync.mockResolvedValue(undefined);
  mocks.auditBackupsMutateAsync.mockResolvedValue({
    generatedAt: "2026-05-05T10:00:00.000Z",
    total: 1,
    okCount: 1,
    warningCount: 0,
    failedCount: 0,
    items: [
      {
        filename: mocks.backupFilename,
        createdAt: "2026-04-26T15:00:00.000Z",
        size: 4096,
        status: "ok",
        statusLabel: "通过",
        archiveType: "archive",
        storeVersion: 2,
        structuredRecords: 4,
        userFiles: 3,
        attachmentMode: "embedded",
        warningCount: 0,
        error: null,
      },
    ],
  });
  mocks.createObjectURL.mockReturnValue("blob:yurritime-backup");
  mocks.clipboardWriteText.mockResolvedValue(undefined);
}

function expectNoBackupActionMutation() {
  expect(mocks.exportBackupMutateAsync).not.toHaveBeenCalled();
  expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
  expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
  expect(mocks.listBackupsRefetch).not.toHaveBeenCalled();
}

function expectNoBackupRestoreInvalidation() {
  expect(mocks.invalidateContestList).not.toHaveBeenCalled();
  expect(mocks.invalidateProblemList).not.toHaveBeenCalled();
  expect(mocks.invalidateCustomRecordList).not.toHaveBeenCalled();
  expect(mocks.invalidateDailyGoalList).not.toHaveBeenCalled();
  expect(mocks.invalidateScheduleList).not.toHaveBeenCalled();
  expect(mocks.invalidatePomodoroList).not.toHaveBeenCalled();
  expect(mocks.invalidateSleepList).not.toHaveBeenCalled();
  expect(mocks.invalidateFileList).not.toHaveBeenCalled();
  expect(mocks.invalidateSettingsGet).not.toHaveBeenCalled();
  expect(mocks.invalidateCurrentUserImportCounts).not.toHaveBeenCalled();
  expect(mocks.invalidateAuthMe).not.toHaveBeenCalled();
  expect(mocks.invalidateAuthLocalUsers).not.toHaveBeenCalled();
}

function createDeferredText() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>(innerResolve => {
    resolve = innerResolve;
  });

  return { promise, resolve };
}

function createUserExportPayload(name: string) {
  return {
    version: 2,
    exportedAt: "2026-04-26T08:00:00.000Z",
    user: {
      openId: `local:${name.toLowerCase()}`,
      name,
      email: `${name.toLowerCase()}@example.test`,
      role: "user",
    },
    data: {
      contests: [],
      problems: [],
      customRecords: [],
      dailyGoals: [],
      scheduleBlocks: [],
      pomodoroSessions: [],
      sleepRecords: [],
      userSettings: [],
      userFiles: [],
    },
    attachments: {
      mode: "embedded",
      totalFiles: 0,
      totalBytes: 0,
      files: [],
    },
    warnings: [],
  };
}

function createAttachmentPackagePayload(filename: string) {
  return {
    type: "yurritime-user-file",
    version: 1,
    exportedAt: "2026-05-05T10:00:00.000Z",
    file: {
      filename,
      mimeType: "text/plain",
      size: 4,
      category: null,
      notes: null,
      createdAt: "2026-05-05T09:00:00.000Z",
    },
    attachment: {
      contentBase64: "dGVzdA==",
    },
  };
}

function expectBackupRestoreInvalidation() {
  expect(mocks.invalidateContestList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateProblemList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateCustomRecordList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateDailyGoalList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateScheduleList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidatePomodoroList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateSleepList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateFileList).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateSettingsGet).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateCurrentUserImportCounts).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateAuthMe).toHaveBeenCalledTimes(1);
  expect(mocks.invalidateAuthLocalUsers).toHaveBeenCalledTimes(1);
}

async function previewBackup() {
  fireEvent.click(screen.getByRole("button", { name: "预览" }));

  await waitFor(() => {
    expect(screen.getByText("附件二进制指纹差异")).toBeTruthy();
  });
}

function primeFileInputValue(input: HTMLInputElement, value: string) {
  let currentValue = value;
  Object.defineProperty(input, "value", {
    configurable: true,
    get: () => currentValue,
    set: nextValue => {
      currentValue = nextValue;
    },
  });
}

describe("DataSafety backup preview integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetBackupMocks();
    mocks.localRuntimeData = null;
    mocks.importMineMutateAsync.mockResolvedValue(
      mocks.createImportMineResult()
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined
    );
  });

  it("exports attachment inventory metadata and links an AI backup plan", () => {
    mocks.files = [
      {
        id: 7,
        filename: "review-notes.md",
        mimeType: "text/markdown",
        size: 2048,
        category: "notes",
        notes: "weekly review",
        createdAt: "2026-05-04T08:00:00.000Z",
      },
    ];

    render(<DataSafety />);

    const inventoryCard = screen.getByTestId("attachment-inventory-card");
    expect(inventoryCard.textContent).toContain("1 个");
    expect(inventoryCard.textContent).toContain("2.0 KB");

    const aiPlanLink = screen.getByRole("link", {
      name: /AI 生成附件备份计划/,
    }) as HTMLAnchorElement;
    const href = new URL(aiPlanLink.href);
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("draftText")).toContain("review-notes.md");

    fireEvent.click(screen.getByRole("button", { name: /导出附件 CSV/ }));

    expect(mocks.createObjectURL).toHaveBeenCalledTimes(1);
    expect(mocks.toast.success).toHaveBeenCalledWith("已导出附件清单 CSV");
  });

  it("surfaces local runtime paths and lets the user copy them", async () => {
    mocks.localRuntimeData = {
      localServerMode: true,
      storageDriver: "local",
      dataFile: "D:/YurriTime/data/local-server-data.json",
      backupDir: "D:/YurriTime/data/backups",
      uploadsDir: "D:/YurriTime/data/uploads",
      notes: ["当前使用本地 server 模式，结构化数据会直接写入本机文件。"],
    };

    render(<DataSafety />);

    const runtimeCard = screen.getByTestId("local-runtime-card");
    expect(runtimeCard.textContent).toContain(
      "D:/YurriTime/data/local-server-data.json"
    );
    expect(runtimeCard.textContent).toContain("D:/YurriTime/data/backups");
    expect(runtimeCard.textContent).toContain("D:/YurriTime/data/uploads");
    expect(runtimeCard.textContent).toContain("当前模式：本地 server");

    fireEvent.click(screen.getAllByRole("button", { name: "复制路径" })[0]!);

    await waitFor(() => {
      expect(mocks.clipboardWriteText).toHaveBeenCalledWith(
        "D:/YurriTime/data/local-server-data.json"
      );
    });
    expect(mocks.toast.success).toHaveBeenCalledWith("已复制数据文件");
  });

  it("keeps backup actions preview-gated and renders the attachment diff after preview", async () => {
    const { container } = render(<DataSafety />);

    expect(screen.getByText(mocks.backupFilename)).toBeTruthy();
    const gatedButtons = screen.getAllByRole("button", { name: "先预览" });
    expect(gatedButtons).toHaveLength(3);
    for (const button of gatedButtons) {
      expect(button.hasAttribute("disabled")).toBe(true);
    }
    expect(screen.queryByText("附件二进制指纹差异")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "预览" }));

    await waitFor(() => {
      expect(screen.getByText("附件二进制指纹差异")).toBeTruthy();
    });

    expect(screen.getByText("记录级差异摘要")).toBeTruthy();
    expect(
      screen.getByText("记录级对比未发现新增、移除或内容覆盖风险。")
    ).toBeTruthy();
    expect(screen.getByText("完整快照包")).toBeTruthy();
    expect(screen.getByText("store v2")).toBeTruthy();
    expect(screen.getByText("已嵌入附件")).toBeTruthy();
    expect(container.textContent).toContain("结构化记录：4");
    expect(container.textContent).toContain("每日目标：0");
    expect(container.textContent).toContain("附件：1 / 1，约 2.0 KB");
    expect(screen.getByText("恢复影响预估")).toBeTruthy();
    expect(container.textContent).toContain("用户：1 -> 2 (+1)");
    expect(container.textContent).toContain("文件记录：1 -> 3 (+2)");
    expect(screen.getByText("恢复会从快照带回：")).toBeTruthy();
    expect(screen.getByText(/imported-note\.md/)).toBeTruthy();
    expect(screen.getByText(/快照 2\.0 KB\/aaaaaaaaaaaa/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "恢复" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "下载" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "删除" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "先预览" })).toBeNull();
    expect(mocks.inspectBackupUseQuery).toHaveBeenCalledWith({
      filename: mocks.backupFilename,
    });
  });

  it("renders legacy backup warnings and missing attachment risk before restore", async () => {
    Object.assign(mocks.backupInspection, {
      archiveType: "legacy-json",
      storeVersion: 1,
      attachments: {
        supported: false,
        mode: "legacy",
        totalFiles: 2,
        totalBytes: 0,
        embeddedFiles: 0,
        missingFiles: 2,
      },
      attachmentDiff: {
        supported: false,
        reason: "Legacy JSON-only backups do not include attachment binaries.",
        totals: {
          addedInBackup: 0,
          missingFromBackup: 0,
          changed: 0,
          unchanged: 0,
          missingInBackupBundle: 0,
          missingOnCurrentDisk: 0,
        },
        examples: {
          addedInBackup: [],
          missingFromBackup: [],
          changed: [],
          missingInBackupBundle: [],
          missingOnCurrentDisk: [],
        },
        exampleLimit: 3,
        truncated: false,
      },
      warnings: [
        "Legacy JSON-only backup: uploaded attachment binaries are not embedded in this file.",
        "Attachment missing on disk: note-a.txt (1-files/note-a.txt)",
        "Attachment missing on disk: note-b.txt (1-files/note-b.txt)",
        "warning 4",
        "warning 5",
        "warning 6",
      ],
    });
    const { container } = render(<DataSafety />);
    await previewBackup();

    expect(screen.getByText("旧版 JSON 快照")).toBeTruthy();
    expect(screen.getByText("旧版无附件包")).toBeTruthy();
    expect(
      screen.getByText("有 2 个附件在创建快照时缺失二进制内容。")
    ).toBeTruthy();
    expect(container.textContent).toContain(
      "- Legacy JSON-only backup: uploaded attachment binaries are not embedded in this file."
    );
    expect(container.textContent).toContain(
      "- Attachment missing on disk: note-a.txt (1-files/note-a.txt)"
    );
    expect(container.textContent).toContain("- warning 5");
    expect(container.textContent).not.toContain("warning 6");
    expect(screen.getByText("另有 1 条警告未显示。")).toBeTruthy();
    expect(screen.getByText("不可用")).toBeTruthy();
    expect(
      screen.getByText(
        "Legacy JSON-only backups do not include attachment binaries."
      )
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "恢复" })).toBeTruthy();
    expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();
  });

  it("renders omitted attachment archive risk before restore", async () => {
    Object.assign(mocks.backupInspection, {
      attachments: {
        supported: true,
        mode: "omitted",
        totalFiles: 3,
        totalBytes: 4096,
        embeddedFiles: 0,
        missingFiles: 0,
      },
      attachmentDiff: {
        supported: false,
        reason:
          "Backup archive omitted attachment binaries, so binary fingerprint diff is unavailable.",
        totals: {
          addedInBackup: 0,
          missingFromBackup: 0,
          changed: 0,
          unchanged: 0,
          missingInBackupBundle: 0,
          missingOnCurrentDisk: 0,
        },
        examples: {
          addedInBackup: [],
          missingFromBackup: [],
          changed: [],
          missingInBackupBundle: [],
          missingOnCurrentDisk: [],
        },
        exampleLimit: 3,
        truncated: false,
      },
      warnings: [
        "Attachment binaries were not embedded because the current storage driver is not local.",
      ],
    });
    const { container } = render(<DataSafety />);
    await previewBackup();

    expect(screen.getByText("完整快照包")).toBeTruthy();
    expect(screen.getByText("未嵌入附件")).toBeTruthy();
    expect(container.textContent).toContain("附件：0 / 3，约 4.0 KB");
    expect(container.textContent).toContain(
      "- Attachment binaries were not embedded because the current storage driver is not local."
    );
    expect(
      screen.getByText(
        "Backup archive omitted attachment binaries, so binary fingerprint diff is unavailable."
      )
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "恢复" })).toBeTruthy();
    expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();
  });

  it("keeps restore, download, and delete inert before matching preview", () => {
    render(<DataSafety />);

    const gatedButtons = screen.getAllByRole("button", { name: "先预览" });
    expect(gatedButtons).toHaveLength(3);
    for (const button of gatedButtons) {
      expect(button.hasAttribute("disabled")).toBe(true);
      fireEvent.click(button);
    }

    expectNoBackupActionMutation();
    expectNoBackupRestoreInvalidation();
  });

  it("blocks forced restore, download, and delete calls when inspection data does not match the backup", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const cases = [
      {
        buttonName: "恢复",
        error: "请先查看该快照的恢复预览，再执行恢复",
      },
      {
        buttonName: "下载",
        error: "请先查看该快照预览，再下载完整备份包",
      },
      {
        buttonName: "删除",
        error: "请先查看该快照预览，再执行删除",
      },
    ];

    for (const testCase of cases) {
      vi.clearAllMocks();
      resetBackupMocks();
      const { unmount } = render(<DataSafety />);
      await previewBackup();

      mocks.backupInspection.filename = `${testCase.buttonName}-mismatched.json`;
      fireEvent.click(
        screen.getByRole("button", { name: testCase.buttonName })
      );

      expect(mocks.toast.error).toHaveBeenCalledWith(testCase.error);
      expect(confirmSpy).not.toHaveBeenCalled();
      expectNoBackupActionMutation();
      expectNoBackupRestoreInvalidation();
      unmount();
    }

    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("downloads only after matching backup preview and does not mutate current data", async () => {
    render(<DataSafety />);
    await previewBackup();

    fireEvent.click(screen.getByRole("button", { name: "下载" }));

    await waitFor(() => {
      expect(mocks.exportBackupMutateAsync).toHaveBeenCalledWith({
        filename: mocks.backupFilename,
      });
    });

    expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.listBackupsRefetch).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();
    expect(mocks.createObjectURL).toHaveBeenCalledTimes(1);
    expect(mocks.revokeObjectURL).toHaveBeenCalledWith("blob:yurritime-backup");
    expect(mocks.toast.success).toHaveBeenCalledWith("已下载备份包");
  });

  it("exports batch backup audit reports without unlocking backup actions", async () => {
    render(<DataSafety />);

    fireEvent.click(screen.getByRole("button", { name: "批量审计快照" }));

    await waitFor(() => {
      expect(mocks.auditBackupsMutateAsync).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText("批量审计结果")).toBeTruthy();
    expect(screen.getByText("总计 1")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "复制审计报告" }));

    await waitFor(() => {
      expect(mocks.clipboardWriteText).toHaveBeenCalledWith(
        expect.stringContaining("YurriTime 本地快照批量审计报告")
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "下载审计 Markdown" }));
    fireEvent.click(screen.getByRole("button", { name: "下载审计 JSON" }));

    expect(mocks.createObjectURL).toHaveBeenCalledTimes(2);
    const createObjectURLCalls = mocks.createObjectURL.mock
      .calls as unknown as Array<[Blob]>;
    const markdownBlob = createObjectURLCalls[0][0];
    const jsonBlob = createObjectURLCalls[1][0];
    await expect(markdownBlob.text()).resolves.toContain("批量审计是只读摘要");
    await expect(jsonBlob.text()).resolves.toContain(
      "yurritime.localBackupAudit.v1"
    );
    expectNoBackupActionMutation();
    expectNoBackupRestoreInvalidation();
    expect(mocks.toast.success).toHaveBeenCalledWith("已复制批量审计报告");
    expect(mocks.toast.success).toHaveBeenCalledWith("已下载批量审计 Markdown");
    expect(mocks.toast.success).toHaveBeenCalledWith("已下载批量审计 JSON");
  });

  it("celebrates the first created backup as the initial recovery baseline", async () => {
    mocks.backupsList = [];
    mocks.createBackupMutateAsync.mockImplementation(async () => {
      mocks.backupsList = [
        {
          filename: mocks.backupFilename,
          createdAt: "2026-04-26T15:00:00.000Z",
          size: 4096,
        },
      ];
      return { filename: mocks.backupFilename };
    });

    render(<DataSafety />);

    fireEvent.click(screen.getByRole("button", { name: "创建快照" }));

    await waitFor(() => {
      expect(mocks.createBackupMutateAsync).toHaveBeenCalledWith({
        label: undefined,
      });
    });

    const milestone = await screen.findByTestId("backup-milestone-callout");
    expect(milestone.textContent).toContain("首个本地安全基线已建立");
    expect(milestone.textContent).toContain("最小安全基线");
    expect(milestone.textContent).toContain("本地快照 + 用户导出");
    expect(milestone.textContent).toContain(mocks.backupFilename);
    expect(
      within(milestone).getByRole("button", { name: "预览当前快照" })
    ).toBeTruthy();
    fireEvent.click(
      within(milestone).getByRole("button", { name: "继续：导出我的数据" })
    );

    await waitFor(() => {
      expect(mocks.exportMineMutateAsync).toHaveBeenCalledTimes(1);
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已创建首个本地快照，本地安全基线已建立"
    );
    expect(mocks.listBackupsRefetch).toHaveBeenCalledTimes(1);
  });

  it("does not restore when the previewed backup confirmation is cancelled", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<DataSafety />);
    await previewBackup();

    fireEvent.click(screen.getByRole("button", { name: "恢复" }));

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("pre-restore 快照")
    );
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining(mocks.backupFilename)
    );
    expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.listBackupsRefetch).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();
  });

  it("restores a previewed backup after confirmation and invalidates dependent caches", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<DataSafety />);
    await previewBackup();

    fireEvent.click(screen.getByRole("button", { name: "恢复" }));

    await waitFor(() => {
      expect(mocks.restoreBackupMutateAsync).toHaveBeenCalledWith({
        filename: mocks.backupFilename,
      });
    });

    expect(mocks.listBackupsRefetch).toHaveBeenCalledTimes(1);
    expectBackupRestoreInvalidation();
    expect(mocks.exportBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "备份已恢复。建议刷新页面并重新确认数据状态。"
    );
  });

  it("does not delete when the previewed backup confirmation is cancelled", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<DataSafety />);
    await previewBackup();

    fireEvent.click(screen.getByRole("button", { name: "删除" }));

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("这只会删除备份文件，不会删除当前数据或上传附件")
    );
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining(mocks.backupFilename)
    );
    expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.listBackupsRefetch).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();
  });

  it("deletes only the previewed backup file after confirmation and clears the selected preview", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<DataSafety />);
    await previewBackup();

    fireEvent.click(screen.getByRole("button", { name: "删除" }));

    await waitFor(() => {
      expect(mocks.deleteBackupMutateAsync).toHaveBeenCalledWith({
        filename: mocks.backupFilename,
      });
    });

    expect(mocks.listBackupsRefetch).toHaveBeenCalledTimes(1);
    expect(mocks.exportBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: "先预览" })).toHaveLength(3);
    });
    expect(screen.queryByText("附件二进制指纹差异")).toBeNull();
    expect(mocks.toast.success).toHaveBeenCalledWith("已删除本地快照");
  });

  it("imports a valid portable backup package as a staged preview and clears the file input", async () => {
    const portableBackupPayload = {
      filename: "external-backup.json",
      exportedAt: "2026-04-26T16:00:00.000Z",
      store: {
        version: 2,
        users: [],
        contests: [],
        problems: [],
      },
      attachments: {
        mode: "embedded",
        files: [],
      },
    };
    render(<DataSafety />);
    const fileInput = screen.getByLabelText(
      "导入便携备份包"
    ) as HTMLInputElement;
    const file = new File(
      [JSON.stringify(portableBackupPayload)],
      "nightly-copy.json",
      { type: "application/json" }
    );
    primeFileInputValue(fileInput, "C:\\fakepath\\nightly-copy.json");
    expect(fileInput.value).toBe("C:\\fakepath\\nightly-copy.json");

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(mocks.importBackupMutateAsync).toHaveBeenCalledWith({
        payload: portableBackupPayload,
        label: "nightly-copy",
      });
    });

    expect(fileInput.value).toBe("");
    expect(mocks.listBackupsRefetch).toHaveBeenCalledTimes(1);
    expect(mocks.toast.success).toHaveBeenCalledWith(
      `已导入为待预览快照 ${mocks.importedBackupFilename}。请先预览，再决定是否恢复。`
    );
    await waitFor(() => {
      expect(screen.getByText("附件二进制指纹差异")).toBeTruthy();
    });
    expect(mocks.inspectBackupUseQuery).toHaveBeenCalledWith({
      filename: mocks.importedBackupFilename,
    });
    expect(screen.getByText(mocks.importedBackupFilename)).toBeTruthy();
    expect(mocks.restoreBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.deleteBackupMutateAsync).not.toHaveBeenCalled();
    expectNoBackupRestoreInvalidation();
  });

  it("ignores stale portable backup package reads after a newer package is selected", async () => {
    const slowPayload = {
      filename: "slow-backup.json",
      exportedAt: "2026-04-26T16:00:00.000Z",
      store: { version: 2, users: [] },
      attachments: { mode: "embedded", files: [] },
    };
    const fastPayload = {
      filename: "fast-backup.json",
      exportedAt: "2026-04-26T16:05:00.000Z",
      store: { version: 2, users: [] },
      attachments: { mode: "embedded", files: [] },
    };
    render(<DataSafety />);
    const fileInput = screen.getByLabelText(
      "导入便携备份包"
    ) as HTMLInputElement;
    const slowRead = createDeferredText();
    const fastRead = createDeferredText();
    const slowFile = new File([""], "slow-backup.json", {
      type: "application/json",
    });
    const fastFile = new File([""], "fast-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(slowFile, "text", {
      value: vi.fn(() => slowRead.promise),
    });
    Object.defineProperty(fastFile, "text", {
      value: vi.fn(() => fastRead.promise),
    });

    fireEvent.change(fileInput, { target: { files: [slowFile] } });
    fireEvent.change(fileInput, { target: { files: [fastFile] } });

    fastRead.resolve(JSON.stringify(fastPayload));

    await waitFor(() => {
      expect(mocks.importBackupMutateAsync).toHaveBeenCalledWith({
        payload: fastPayload,
        label: "fast-backup",
      });
    });

    slowRead.resolve(JSON.stringify(slowPayload));
    await slowRead.promise;
    await Promise.resolve();
    await Promise.resolve();

    expect(mocks.importBackupMutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.importBackupMutateAsync).not.toHaveBeenCalledWith({
      payload: slowPayload,
      label: "slow-backup",
    });
  });

  it("rejects malformed portable backup JSON before import mutation", async () => {
    render(<DataSafety />);
    const fileInput = screen.getByLabelText(
      "导入便携备份包"
    ) as HTMLInputElement;
    const file = new File(["{not-json"], "broken-backup.json", {
      type: "application/json",
    });
    primeFileInputValue(fileInput, "C:\\fakepath\\broken-backup.json");
    expect(fileInput.value).toBe("C:\\fakepath\\broken-backup.json");

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalled();
    });

    expect(fileInput.value).toBe("");
    expect(mocks.importBackupMutateAsync).not.toHaveBeenCalled();
    expect(mocks.listBackupsRefetch).not.toHaveBeenCalled();
    expect(screen.queryByText("附件二进制指纹差异")).toBeNull();
    expectNoBackupRestoreInvalidation();
  });

  it("surfaces portable backup import server rejection without selecting a preview", async () => {
    mocks.importBackupMutateAsync.mockRejectedValueOnce(
      new Error("备份包结构无效")
    );
    const unsupportedPayload = {
      hello: "world",
    };
    render(<DataSafety />);
    const fileInput = screen.getByLabelText(
      "导入便携备份包"
    ) as HTMLInputElement;
    const file = new File(
      [JSON.stringify(unsupportedPayload)],
      "unsupported-backup.json",
      { type: "application/json" }
    );
    primeFileInputValue(fileInput, "C:\\fakepath\\unsupported-backup.json");
    expect(fileInput.value).toBe("C:\\fakepath\\unsupported-backup.json");

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(mocks.importBackupMutateAsync).toHaveBeenCalledWith({
        payload: unsupportedPayload,
        label: "unsupported-backup",
      });
    });

    expect(fileInput.value).toBe("");
    expect(mocks.listBackupsRefetch).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalledWith("备份包结构无效");
    expect(screen.queryByText("附件二进制指纹差异")).toBeNull();
    expectNoBackupRestoreInvalidation();
  });

  it("ignores stale attachment package reads after a newer package is selected", async () => {
    render(<DataSafety />);
    const slowRead = createDeferredText();
    const fastRead = createDeferredText();
    const slowFile = new File([""], "slow-attachments.json", {
      type: "application/json",
    });
    const fastFile = new File([""], "fast-attachments.json", {
      type: "application/json",
    });
    Object.defineProperty(slowFile, "text", {
      value: vi.fn(() => slowRead.promise),
    });
    Object.defineProperty(fastFile, "text", {
      value: vi.fn(() => fastRead.promise),
    });
    const attachmentInput = screen.getByLabelText("选择附件备份包");

    fireEvent.change(attachmentInput, { target: { files: [slowFile] } });
    fireEvent.change(attachmentInput, { target: { files: [fastFile] } });

    fastRead.resolve(
      JSON.stringify(createAttachmentPackagePayload("fast-note.txt"))
    );

    await waitFor(() => {
      expect(screen.getByText("当前文件：fast-attachments.json")).toBeTruthy();
      expect(document.body.textContent).toContain("fast-note.txt");
    });

    slowRead.resolve(
      JSON.stringify(createAttachmentPackagePayload("slow-note.txt"))
    );
    await slowRead.promise;
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("当前文件：fast-attachments.json")).toBeTruthy();
    expect(document.body.textContent).toContain("fast-note.txt");
    expect(document.body.textContent).not.toContain("slow-note.txt");
  });

  it("supports duplicate import strategies for attachment package restore", async () => {
    mocks.files = [
      {
        id: 99,
        filename: "dup-note.txt",
        mimeType: "text/plain",
        size: 4,
        category: null,
        notes: null,
      },
    ];

    render(<DataSafety />);
    const attachmentFile = new File(
      [JSON.stringify(createAttachmentPackagePayload("dup-note.txt"))],
      "dup-attachments.json",
      { type: "application/json" }
    );

    fireEvent.change(screen.getByLabelText("选择附件备份包"), {
      target: { files: [attachmentFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("当前文件：dup-attachments.json")).toBeTruthy();
    });

    expect(screen.getByText("检测到重复：1 个")).toBeTruthy();
    expect(screen.getByText("重复跳过")).toBeTruthy();
    expect(screen.getByText(/当前勾选大小 0 B，含重复 0 个/)).toBeTruthy();
    expect(
      screen.getByText(/以下建议基于整包计划；“当前执行摘要”仅反映你当前勾选的恢复子集。/)
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "全部导入" }));
    await waitFor(() => {
      expect(screen.getByText("重复但导入")).toBeTruthy();
    });
    expect(screen.getByText(/会连同 1 个重复附件一起导入/)).toBeTruthy();
    expect(screen.getByText(/当前勾选大小 4 B，含重复 1 个/)).toBeTruthy();
    expect(
      screen.getByText(/本次如果立即恢复，将写入 1 个附件，约 4 B，重复项 1 个。/)
    ).toBeTruthy();
    expect(screen.getByText(/预计耗时 约 1 秒。/)).toBeTruthy();
    expect(
      screen.getByText(/- 当前勾选中包含重复附件，恢复前建议再次确认是否需要保留重复内容。/)
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "发现冲突即阻断" }));
    await waitFor(() => {
      expect(screen.getByText("冲突阻断")).toBeTruthy();
    });
    expect(
      screen.getByRole("button", { name: "恢复选中附件" }).hasAttribute("disabled")
    ).toBe(true);
    expect(screen.getByText("发现冲突")).toBeTruthy();
    expect(
      screen.getByText(/阻断项 0 个。/)
    ).toBeTruthy();
  });

  it("celebrates user export as a dual recovery path when a local snapshot already exists", async () => {
    render(<DataSafety />);

    fireEvent.click(screen.getByRole("button", { name: "导出我的数据" }));

    await waitFor(() => {
      expect(mocks.exportMineMutateAsync).toHaveBeenCalledTimes(1);
    });

    const milestone = await screen.findByTestId("export-milestone-callout");
    expect(milestone.textContent).toContain("用户导出已完成，双恢复路径已建立");
    expect(milestone.textContent).toContain("本地快照 + 用户导出");
    expect(
      within(milestone).getByRole("button", { name: "复制本地诊断包" })
    ).toBeTruthy();
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已导出当前用户数据，双恢复路径已建立"
    );
    expect(mocks.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("confirms attachment restore before mutating local files", async () => {
    const confirmSpy = vi
      .spyOn(window, "confirm")
      .mockImplementation(() => true);
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const uploadMutation = mocks.createMutation();
    const uploadSpy = uploadMutation.mutateAsync;
    mocks.createMutation = () => uploadMutation;

    try {
      render(<DataSafety />);
      const attachmentFile = new File(
        [JSON.stringify(createAttachmentPackagePayload("new-note.txt"))],
        "new-attachments.json",
        { type: "application/json" }
      );

      fireEvent.change(screen.getByLabelText("选择附件备份包"), {
        target: { files: [attachmentFile] },
      });

      await waitFor(() => {
        expect(screen.getByText("当前文件：new-attachments.json")).toBeTruthy();
      });

      fireEvent.click(screen.getByRole("button", { name: "恢复选中附件" }));

      await waitFor(() => {
        expect(confirmSpy).toHaveBeenCalled();
      });
      expect(confirmSpy.mock.calls.at(-1)?.[0]).toContain(
        "将恢复 1 个附件，约 4 B。"
      );
      expect(confirmSpy.mock.calls.at(-1)?.[0]).toContain(
        "当前勾选中包含 0 个重复附件。"
      );
      expect(confirmSpy.mock.calls.at(-1)?.[0]).toContain(
        "当前执行建议：\n- 当前勾选项可以直接执行恢复。"
      );
      expect(uploadSpy).toHaveBeenCalled();
      await waitFor(() => {
        expect(
          screen
            .getByText("new-attachments.json")
            .closest('[data-highlighted-history="true"]')
        ).toBeTruthy();
      });
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "已恢复 1 个附件，已定位到恢复历史"
      );
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
    } finally {
      confirmSpy.mockRestore();
      mocks.createMutation = () => ({
        isPending: false,
        mutateAsync: vi.fn(async () => undefined),
      });
    }
  });
});

describe("DataSafety user import integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetBackupMocks();
    mocks.importMineMutateAsync.mockResolvedValue(
      mocks.createImportMineResult()
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined
    );
  });

  it("parses, previews, imports, invalidates, and clears a user export file", async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const userExportPayload = {
      version: 2,
      exportedAt: "2026-04-26T08:00:00.000Z",
      user: {
        openId: "local:alice",
        name: "Alice",
        email: "alice@example.test",
        role: "admin",
      },
      data: {
        contests: [{ name: "周赛" }],
        problems: [{ title: "two pointers" }],
        customRecords: [{ title: "体重", value: 60 }],
        dailyGoals: [{ date: "2026-04-26", title: "复盘" }],
        scheduleBlocks: [],
        pomodoroSessions: [{ duration: 1500 }],
        sleepRecords: [],
        userSettings: [{ key: "theme", value: "dark" }],
        userFiles: [
          {
            filename: "note.txt",
            fileKey: "1-files/note.txt",
            mimeType: "text/plain",
            size: 4,
          },
        ],
      },
      attachments: {
        mode: "embedded",
        totalFiles: 1,
        totalBytes: 4,
        files: [
          {
            fileKey: "1-files/note.txt",
            filename: "note.txt",
            mimeType: "text/plain",
            size: 4,
            contentBase64: "dGVzdA==",
            missing: false,
          },
        ],
      },
      warnings: [],
    };

    const { container } = render(<DataSafety />);
    const importFile = new File(
      [JSON.stringify(userExportPayload)],
      "alice-export.json",
      { type: "application/json" }
    );

    fireEvent.change(screen.getByLabelText("选择导入文件"), {
      target: { files: [importFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("导入预检")).toBeTruthy();
    });

    expect(screen.getByText("当前文件：alice-export.json")).toBeTruthy();
    expect(screen.getByText("风险较低")).toBeTruthy();
    expect(container.textContent).toContain("来源用户：Alice");
    expect(container.textContent).toContain("附件：已嵌入附件");
    expect(container.textContent).toContain("算法：1 场 / 1 题");
    expect(screen.getByText("当前账号影响")).toBeTruthy();
    expect(container.textContent).toContain("当前账号最多变为 43 条结构化记录");
    expect(container.textContent).toContain(
      "合并导入会写入 1 项设置，其中 1 项覆盖同名设置、0 项新增；导入后设置总数预计为 2。"
    );
    expect(container.textContent).not.toContain("实际总数可能更低");

    fireEvent.click(screen.getByRole("button", { name: "替换导入" }));

    await waitFor(() => {
      expect(container.textContent).toContain("替换导入会先清空当前用户");
    });
    expect(container.textContent).toContain(
      "替换导入会先清空当前 2 项设置，再写入 1 项设置。"
    );

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(mocks.importMineMutateAsync).toHaveBeenCalledWith({
        payload: userExportPayload,
        mode: "replace",
      });
    });

    await waitFor(() => {
      expect(mocks.invalidateContestList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateProblemList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateCustomRecordList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateDailyGoalList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateScheduleList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidatePomodoroList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateSleepList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateFileList).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateSettingsGet).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateCurrentUserImportCounts).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "已替换导入，已定位到最近导入回执"
      );
      expect(mocks.toast.info).toHaveBeenCalledWith("服务端导入提醒");
      expect(screen.queryByText("当前文件：alice-export.json")).toBeNull();
      expect(screen.queryByText("导入预检")).toBeNull();
    });

    expect(screen.getByText("最近导入回执")).toBeTruthy();
    expect(
      screen
        .getByText("最近导入回执")
        .closest('[data-highlighted-import-receipt="true"]')
    ).toBeTruthy();
    expect(container.textContent).toContain("alice-export.json 已完成替换导入");
    expect(container.textContent).toContain(
      "写入 4 条结构化记录、1 项设置和 1 个文件记录。"
    );
    expect(container.textContent).toContain(
      "2026-05-05T09-59-59-000Z-pre-import.json"
    );
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });

    fireEvent.click(screen.getByRole("button", { name: "下载回执 JSON" }));

    expect(mocks.createObjectURL).toHaveBeenCalledTimes(1);
    expect(mocks.toast.success).toHaveBeenCalledWith("已下载导入回执 JSON");
  });

  it("ignores stale import file reads after a newer file is selected", async () => {
    render(<DataSafety />);
    const slowRead = createDeferredText();
    const fastRead = createDeferredText();
    const slowFile = new File([""], "slow-export.json", {
      type: "application/json",
    });
    const fastFile = new File([""], "fast-export.json", {
      type: "application/json",
    });
    Object.defineProperty(slowFile, "text", {
      value: vi.fn(() => slowRead.promise),
    });
    Object.defineProperty(fastFile, "text", {
      value: vi.fn(() => fastRead.promise),
    });

    fireEvent.change(screen.getByLabelText("选择导入文件"), {
      target: { files: [slowFile] },
    });
    fireEvent.change(screen.getByLabelText("选择导入文件"), {
      target: { files: [fastFile] },
    });

    fastRead.resolve(JSON.stringify(createUserExportPayload("Fast")));

    await waitFor(() => {
      expect(screen.getByText("当前文件：fast-export.json")).toBeTruthy();
      expect(document.body.textContent).toContain("来源用户：Fast");
    });

    slowRead.resolve(JSON.stringify(createUserExportPayload("Slow")));
    await slowRead.promise;
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("当前文件：fast-export.json")).toBeTruthy();
    expect(document.body.textContent).toContain("来源用户：Fast");
    expect(document.body.textContent).not.toContain("来源用户：Slow");
  });

  it("blocks malformed JSON before it can reach the import mutation", async () => {
    render(<DataSafety />);
    const badFile = new File(["{not-json"], "broken.json", {
      type: "application/json",
    });

    fireEvent.change(screen.getByLabelText("选择导入文件"), {
      target: { files: [badFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "JSON 解析失败，请确认选择的是有效 JSON 文件。"
      );
    });

    expect(screen.getByText("导入预检")).toBeTruthy();
    expect(screen.getByText("高风险")).toBeTruthy();
    expect(
      screen.getByText("这不是受支持的 YurriTime 用户导出文件。")
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "开始导入" }).hasAttribute("disabled")
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    expectNoUserImportMutation();
  });

  it("blocks unsupported JSON objects before import mutation", async () => {
    render(<DataSafety />);
    const unsupportedFile = new File(
      [JSON.stringify({ hello: "world" })],
      "unsupported.json",
      { type: "application/json" }
    );

    fireEvent.change(screen.getByLabelText("选择导入文件"), {
      target: { files: [unsupportedFile] },
    });

    await waitFor(() => {
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "文件结构不符合 YurriTime 用户导出格式。"
      );
    });

    expect(screen.getByText("导入预检")).toBeTruthy();
    expect(screen.getByText("高风险")).toBeTruthy();
    expect(
      screen.getByText("这不是受支持的 YurriTime 用户导出文件。")
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "开始导入" }).hasAttribute("disabled")
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    expectNoUserImportMutation();
  });

  it("blocks dangerous user imports that reference files without embedded attachments", async () => {
    const dangerousPayload = {
      version: 2,
      exportedAt: "2026-04-26T08:00:00.000Z",
      user: {
        openId: "local:bob",
        name: "Bob",
        email: "bob@example.test",
        role: "user",
      },
      data: {
        contests: [],
        problems: [],
        customRecords: [],
        dailyGoals: [],
        scheduleBlocks: [],
        pomodoroSessions: [],
        sleepRecords: [],
        userSettings: [],
        userFiles: [
          {
            filename: "missing-note.txt",
            fileKey: "2-files/missing-note.txt",
            mimeType: "text/plain",
            size: 128,
          },
        ],
      },
      attachments: {
        mode: "omitted",
        totalFiles: 0,
        totalBytes: 0,
        files: [],
      },
      warnings: [],
    };
    render(<DataSafety />);
    const dangerousFile = new File(
      [JSON.stringify(dangerousPayload)],
      "missing-attachments.json",
      { type: "application/json" }
    );

    fireEvent.change(screen.getByLabelText("选择导入文件"), {
      target: { files: [dangerousFile] },
    });

    await waitFor(() => {
      expect(screen.getByText("导入预检")).toBeTruthy();
    });

    expect(screen.getByText("高风险")).toBeTruthy();
    expect(screen.getByText("附件：未嵌入附件")).toBeTruthy();
    expect(document.body.textContent).toContain(
      "导出包包含文件记录，但没有嵌入附件二进制。"
    );
    expect(
      screen.getByRole("button", { name: "开始导入" }).hasAttribute("disabled")
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    expectNoUserImportMutation();
  });
});
