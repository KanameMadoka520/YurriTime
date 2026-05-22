import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  UserDataImportExportSection,
  type UserDataImportExportSectionProps,
} from "./UserDataImportExportSection";
import type { UserImportImpactPreview } from "@/lib/userImportImpactPreview";
import type { UserImportReceipt } from "@/lib/userImportReceipt";
import type { UserImportPreview } from "@/lib/userImportPreview";

const emptyCounts = {
  contests: 0,
  problems: 0,
  customRecords: 0,
  dailyGoals: 0,
  scheduleBlocks: 0,
  pomodoroSessions: 0,
  sleepRecords: 0,
  userSettings: 0,
  userFiles: 0,
  totalStructuredRecords: 0,
};

const safePreview: UserImportPreview = {
  valid: true,
  version: 2,
  exportedAt: "2026-04-26T08:00:00.000Z",
  sourceUser: {
    openId: "local:alice",
    name: "Alice",
    email: "alice@example.test",
    role: "admin",
  },
  counts: {
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 1,
    userFiles: 8,
    totalStructuredRecords: 28,
  },
  settingKeys: ["theme"],
  attachments: {
    supported: true,
    mode: "embedded",
    totalFiles: 8,
    totalBytes: 1536,
    embeddedFiles: 8,
    missingFiles: 0,
  },
  attachmentCoveragePercent: 100,
  issues: [],
  warnings: ["导出包包含 1 条提醒。"],
  riskLevel: "safe",
  summary:
    "28 条结构化记录 · 1 项设置 · 8 个文件记录 · 8 个附件二进制，约 1.5 KB",
  decisionHint:
    "可合并导入：将追加 28 条结构化记录和 8 个文件记录；重复导入同一文件可能产生重复记录。",
  modeWarning: "合并导入会在现有数据上追加此包中的 28 条结构化记录。",
  error: null,
};

const invalidPreview: UserImportPreview = {
  valid: false,
  version: null,
  exportedAt: null,
  sourceUser: {
    openId: null,
    name: null,
    email: null,
    role: null,
  },
  counts: emptyCounts,
  settingKeys: [],
  attachments: {
    supported: false,
    mode: "unknown",
    totalFiles: 0,
    totalBytes: 0,
    embeddedFiles: 0,
    missingFiles: 0,
  },
  attachmentCoveragePercent: null,
  issues: [
    {
      code: "unsupported-format",
      severity: "danger",
      message: "文件结构不符合 YurriTime 用户导出格式。",
      count: 1,
      sampleKeys: [],
      suggestedAction: "重新选择从 YurriTime 数据安全页导出的用户 JSON 文件。",
      blocking: true,
    },
  ],
  warnings: ["文件结构不符合 YurriTime 用户导出格式。"],
  riskLevel: "danger",
  summary: "这不是受支持的 YurriTime 用户导出文件。",
  decisionHint:
    "无法导入：文件结构不受支持，请重新选择 YurriTime 导出的用户 JSON。",
  modeWarning: "请重新选择从 YurriTime 数据安全页导出的用户 JSON。",
  error: "文件结构不符合 YurriTime 用户导出格式。",
};

const dangerPreview: UserImportPreview = {
  ...safePreview,
  attachments: {
    supported: true,
    mode: "omitted",
    totalFiles: 0,
    totalBytes: 0,
    embeddedFiles: 0,
    missingFiles: 0,
  },
  attachmentCoveragePercent: 0,
  issues: [
    {
      code: "omitted-attachment-bundle",
      severity: "danger",
      message: "导出包包含文件记录，但没有嵌入附件二进制。",
      count: 8,
      sampleKeys: ["1-files/a.txt"],
      suggestedAction:
        "请重新导出包含附件的 V2 完整用户包，或改用便携备份包恢复文件内容。",
      blocking: true,
    },
  ],
  warnings: ["导出包包含文件记录，但没有嵌入附件二进制。"],
  riskLevel: "danger",
  summary: "28 条结构化记录 · 1 项设置 · 8 个文件记录 · 附件二进制未嵌入",
  decisionHint:
    "不要直接导入：导出包包含 8 个文件记录，但没有嵌入附件二进制；请重新导出包含附件的完整包。",
};

const cautionPreview: UserImportPreview = {
  ...safePreview,
  riskLevel: "caution",
  issues: [
    {
      code: "replace-mode",
      severity: "warning",
      message: "替换导入会覆盖当前用户数据，建议先创建本地快照。",
      count: 1,
      sampleKeys: [],
      suggestedAction: "继续前先创建本地快照；确认无误后再使用替换导入。",
      blocking: false,
    },
  ],
  decisionHint: "谨慎导入：替换模式会覆盖当前用户数据。建议先创建本地快照。",
};

const emptyValidPreview: UserImportPreview = {
  ...safePreview,
  counts: emptyCounts,
  attachments: {
    supported: true,
    mode: "embedded",
    totalFiles: 0,
    totalBytes: 0,
    embeddedFiles: 0,
    missingFiles: 0,
  },
  attachmentCoveragePercent: null,
  warnings: [],
  summary: "0 条结构化记录 · 0 项设置 · 0 个文件记录 · 0 个附件二进制，约 0 B",
  decisionHint:
    "可导入但内容很少：导出包没有结构化记录或文件记录，请确认是否选错文件。",
};

const lastImportReceipt: UserImportReceipt = {
  filename: "alice-export.json",
  mode: "replace",
  importedAt: "2026-05-05T10:00:00.000Z",
  preImportBackup: {
    filename: "2026-05-05T09-59-59-000Z-pre-import.json",
    createdAt: "2026-05-05T09:59:59.000Z",
    size: 4096,
  },
  imported: {
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 1,
    userFiles: 2,
  },
  warnings: ["服务端导入提醒"],
  preview: {
    valid: true,
    riskLevel: "caution",
    summary: "28 条结构化记录 · 1 项设置 · 2 个文件记录",
    decisionHint: "谨慎导入：替换模式会覆盖当前用户数据。",
    modeWarning: "替换导入会先清空当前用户数据。",
    counts: {
      contests: 1,
      problems: 2,
      customRecords: 3,
      dailyGoals: 4,
      scheduleBlocks: 5,
      pomodoroSessions: 6,
      sleepRecords: 7,
      userSettings: 1,
      userFiles: 2,
      totalStructuredRecords: 28,
    },
    attachments: {
      supported: true,
      mode: "embedded",
      totalFiles: 2,
      totalBytes: 4096,
      embeddedFiles: 2,
      missingFiles: 0,
    },
    attachmentCoveragePercent: 100,
    issues: [],
    warnings: [],
  },
};

const importImpactPreview: UserImportImpactPreview = {
  mode: "replace",
  currentCounts: {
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
  },
  incomingCounts: {
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 1,
    userFiles: 6,
    totalStructuredRecords: 28,
  },
  afterCounts: {
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 1,
    userFiles: 6,
    totalStructuredRecords: 28,
  },
  countDeltas: {
    contests: -1,
    problems: -8,
    customRecords: -1,
    dailyGoals: 1,
    scheduleBlocks: 0,
    pomodoroSessions: -2,
    sleepRecords: 1,
    userSettings: -1,
    userFiles: 3,
    totalStructuredRecords: -10,
  },
  replacedCounts: {
    contests: 2,
    problems: 10,
    customRecords: 4,
    dailyGoals: 3,
    scheduleBlocks: 5,
    pomodoroSessions: 8,
    sleepRecords: 6,
    userSettings: 2,
    userFiles: 3,
    totalStructuredRecords: 38,
  },
  restorableUserFiles: 6,
  skippedUserFiles: 2,
  settingProjectionExact: true,
  settingKeyImpact: {
    exact: true,
    incomingSettings: 1,
    newSettings: 0,
    overwrittenSettings: 1,
  },
  summary: "替换后预计保留 28 条结构化记录、6 个可恢复文件记录和 1 项设置。",
  settingsNote: "替换导入会先清空当前 2 项设置，再写入 1 项设置。",
  replacementNote:
    "替换导入会先移除当前 38 条结构化记录、3 个文件记录和 2 项设置。",
};

function handlers() {
  return {
    onExport: vi.fn(),
    onImportFileChange: vi.fn(),
    onImportModeChange: vi.fn(),
    onCopyImportPreviewAiPrompt: vi.fn(),
    onCopyImportPreviewJson: vi.fn(),
    onCopyImportPreview: vi.fn(),
    onExportImportPreview: vi.fn(),
    onExportImportPreviewJson: vi.fn(),
    onCopyImportReceipt: vi.fn(),
    onDownloadImportReceiptJson: vi.fn(),
    onImport: vi.fn(),
  };
}

function renderSection(
  overrides: Partial<UserDataImportExportSectionProps> = {}
) {
  const callbacks = handlers();
  const result = render(
    <UserDataImportExportSection
      attachmentCount={2}
      attachmentTotalBytes={1536}
      importFilename={null}
      importMode="merge"
      importPreview={null}
      isExporting={false}
      isImporting={false}
      isImportBlocked={true}
      importBlockReason="请先选择 YurriTime 用户导出 JSON 文件。"
      {...callbacks}
      {...overrides}
    />
  );

  return { ...result, callbacks };
}

describe("UserDataImportExportSection", () => {
  it("renders export summary and wires export callback", () => {
    const { callbacks, container } = renderSection();

    expect(screen.getByText("用户导出")).toBeTruthy();
    expect(container.textContent).toContain("当前附件：2 个，约 1.5 KB");

    fireEvent.click(screen.getByRole("button", { name: "导出我的数据" }));

    expect(callbacks.onExport).toHaveBeenCalledTimes(1);
  });

  it("shows export and import pending states", () => {
    renderSection({
      isExporting: true,
      isImporting: true,
      isImportBlocked: false,
    });

    expect(
      screen.getByRole("button", { name: "导出中..." }).hasAttribute("disabled")
    ).toBe(true);
    expect(screen.getByLabelText("选择导入文件").hasAttribute("disabled")).toBe(
      true
    );
    expect(
      screen.getByRole("button", { name: "合并导入" }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "替换导入" }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "导入中..." }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("wires file selection and import mode callbacks", () => {
    const { callbacks } = renderSection({
      importFilename: "export.json",
    });

    expect(screen.getByText("当前文件：export.json")).toBeTruthy();

    const file = new File(["{}"], "next-export.json", {
      type: "application/json",
    });
    const fileInput = screen.getByLabelText("选择导入文件") as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "替换导入" }));

    expect(callbacks.onImportFileChange).toHaveBeenCalledWith(file);
    expect(fileInput.value).toBe("");
    expect(callbacks.onImportModeChange).toHaveBeenCalledWith("replace");
  });

  it("renders safe preview details and allows import", () => {
    const { callbacks, container } = renderSection({
      importFilename: "safe-export.json",
      importPreview: safePreview,
      isImportBlocked: false,
    });

    expect(screen.getByText("导入预检")).toBeTruthy();
    expect(screen.getByText("风险较低")).toBeTruthy();
    expect(container.textContent).toContain("版本：2");
    expect(container.textContent).toContain("来源用户：Alice");
    expect(container.textContent).toContain("附件：已嵌入附件");
    expect(container.textContent).toContain("附件覆盖：100%");
    expect(container.textContent).toContain("算法：1 场 / 2 题");
    expect(container.textContent).toContain("自定义记录：3");
    expect(container.textContent).toContain("日程/番茄/睡眠：5 / 6 / 7");
    expect(container.textContent).toContain("文件：8 个记录 / 8 个二进制");
    expect(container.textContent).toContain("导入建议：可合并导入");
    expect(container.textContent).toContain(
      "预计文件导入：可恢复 8 个，可能跳过 0 个。"
    );
    expect(container.textContent).toContain("导出包包含 1 条提醒。");

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    expect(callbacks.onImport).toHaveBeenCalledTimes(1);
  });

  it("wires import preview report copy, JSON summary, AI prompt, and exports", () => {
    const { callbacks } = renderSection({
      importFilename: "safe-export.json",
      importPreview: safePreview,
      isImportBlocked: false,
    });

    fireEvent.click(screen.getByRole("button", { name: "复制预检报告" }));
    fireEvent.click(screen.getByRole("button", { name: "复制 JSON 摘要" }));
    fireEvent.click(screen.getByRole("button", { name: "复制 AI 排查提示" }));
    fireEvent.click(screen.getByRole("button", { name: "导出预检报告" }));
    fireEvent.click(screen.getByRole("button", { name: "导出 JSON 摘要" }));

    expect(callbacks.onCopyImportPreview).toHaveBeenCalledTimes(1);
    expect(callbacks.onCopyImportPreviewJson).toHaveBeenCalledTimes(1);
    expect(callbacks.onCopyImportPreviewAiPrompt).toHaveBeenCalledTimes(1);
    expect(callbacks.onExportImportPreview).toHaveBeenCalledTimes(1);
    expect(callbacks.onExportImportPreviewJson).toHaveBeenCalledTimes(1);
  });

  it("renders current account import impact when available", () => {
    const { container } = renderSection({
      importFilename: "safe-export.json",
      importPreview: safePreview,
      importImpactPreview,
      isImportBlocked: false,
    });

    expect(screen.getByText("当前账号影响")).toBeTruthy();
    expect(container.textContent).toContain(
      "替换后预计保留 28 条结构化记录、6 个可恢复文件记录"
    );
    expect(container.textContent).toContain(
      "替换导入会先移除当前 38 条结构化记录"
    );
    expect(container.textContent).toContain(
      "替换导入会先清空当前 2 项设置，再写入 1 项设置。"
    );
    expect(container.textContent).toContain("有 2 个文件记录缺少可恢复二进制");
    expect(container.textContent).toContain("28 条结构化（-10）");
  });

  it("renders the last import receipt after preview clears and wires receipt actions", () => {
    const { callbacks, container } = renderSection({
      lastImportReceipt,
      isImportBlocked: true,
    });

    expect(screen.getByText("最近导入回执")).toBeTruthy();
    expect(container.textContent).toContain("alice-export.json 已完成替换导入");
    expect(container.textContent).toContain(
      "2026-05-05T09-59-59-000Z-pre-import.json"
    );
    expect(container.textContent).toContain("服务端提醒：1 条");

    fireEvent.click(screen.getByRole("button", { name: "复制回执" }));
    fireEvent.click(screen.getByRole("button", { name: "下载回执 JSON" }));

    expect(callbacks.onCopyImportReceipt).toHaveBeenCalledTimes(1);
    expect(callbacks.onDownloadImportReceiptJson).toHaveBeenCalledTimes(1);
  });

  it("scrolls the highlighted import receipt into view", async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });

    renderSection({
      lastImportReceipt,
      highlightedImportReceipt: true,
      isImportBlocked: true,
    });

    await waitFor(() => {
      expect(
        screen
          .getByText("最近导入回执")
          .closest('[data-highlighted-import-receipt="true"]')
      ).toBeTruthy();
    });
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
  });

  it("hides the last import receipt while a new preview is active", () => {
    renderSection({
      importPreview: safePreview,
      lastImportReceipt,
      isImportBlocked: false,
    });

    expect(screen.getByText("导入预检")).toBeTruthy();
    expect(screen.queryByText("最近导入回执")).toBeNull();
  });

  it("renders invalid preview and keeps import blocked", () => {
    const { callbacks, container } = renderSection({
      importFilename: "bad.json",
      importPreview: invalidPreview,
      isImportBlocked: true,
    });

    expect(screen.getByText("高风险")).toBeTruthy();
    expect(container.textContent).toContain(
      "这不是受支持的 YurriTime 用户导出文件。"
    );
    expect(container.textContent).toContain(
      "文件结构不符合 YurriTime 用户导出格式。"
    );
    expect(container.textContent).toContain("导入建议：无法导入");
    expect(container.textContent).toContain("暂不能导入");
    expect(
      screen.getByRole("button", { name: "开始导入" }).hasAttribute("disabled")
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    expect(callbacks.onImport).not.toHaveBeenCalled();
  });

  it("renders dangerous missing-attachment preview and keeps import blocked", () => {
    const { callbacks, container } = renderSection({
      importFilename: "missing-attachments.json",
      importPreview: dangerPreview,
      isImportBlocked: true,
    });

    expect(container.textContent).toContain("附件：未嵌入附件");
    expect(container.textContent).toContain("附件覆盖：0%");
    expect(container.textContent).toContain("附件二进制未嵌入");
    expect(container.textContent).toContain("导入建议：不要直接导入");
    expect(container.textContent).toContain(
      "预计文件导入：可恢复 0 个，可能跳过 8 个。"
    );
    expect(container.textContent).toContain(
      "未匹配或缺失的文件不会写入本地附件目录。"
    );
    expect(container.textContent).toContain(
      "导出包包含文件记录，但没有嵌入附件二进制。"
    );
    expect(container.textContent).toContain("结构化问题");
    expect(container.textContent).toContain("阻断");
    expect(container.textContent).toContain("数量：8");
    expect(container.textContent).toContain("样例：1-files/a.txt");
    expect(container.textContent).toContain("建议：请重新导出包含附件的 V2");
    expect(container.textContent).toContain("暂不能导入");
    expect(
      screen.getByRole("button", { name: "开始导入" }).hasAttribute("disabled")
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "开始导入" }));

    expect(callbacks.onImport).not.toHaveBeenCalled();
  });

  it("renders caution preview risk copy", () => {
    const { container } = renderSection({
      importFilename: "caution-export.json",
      importPreview: cautionPreview,
      isImportBlocked: false,
    });

    expect(screen.getByText("需要谨慎")).toBeTruthy();
    expect(container.textContent).toContain("导入建议：谨慎导入");
    expect(container.textContent).toContain("提醒");
    expect(container.textContent).toContain("替换导入会覆盖当前用户数据");
  });

  it("renders empty preview attachment coverage as no file records", () => {
    const { container } = renderSection({
      importFilename: "empty-export.json",
      importPreview: emptyValidPreview,
      isImportBlocked: false,
    });

    expect(container.textContent).toContain("附件覆盖：无文件记录");
    expect(container.textContent).toContain("导入建议：可导入但内容很少");
  });

  it("truncates long import warning lists with a remaining count", () => {
    const { container } = renderSection({
      importFilename: "many-warnings.json",
      importPreview: {
        ...safePreview,
        warnings: [
          "warning 1",
          "warning 2",
          "warning 3",
          "warning 4",
          "warning 5",
          "warning 6",
          "warning 7",
        ],
      },
      isImportBlocked: false,
    });

    expect(container.textContent).toContain("- warning 1");
    expect(container.textContent).toContain("- warning 5");
    expect(container.textContent).not.toContain("warning 6");
    expect(screen.getByText("另有 2 条提醒未显示。")).toBeTruthy();
  });
});
