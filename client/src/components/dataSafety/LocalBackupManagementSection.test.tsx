import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  LocalBackupManagementSection,
  type LocalBackupManagementSectionProps,
} from "./LocalBackupManagementSection";
import type { LocalBackupListItemInspection } from "./LocalBackupListItem";
import type {
  LocalBackupRetentionItem,
  LocalBackupRetentionReport,
} from "@/lib/localBackupRetention";

const currentBackup = {
  filename: "2026-04-26T15-00-00-000Z-manual.json",
  createdAt: "2026-04-26T15:00:00.000Z",
  size: 4096,
};

const otherBackup = {
  filename: "2026-04-01T15-00-00-000Z-pre-restore.json",
  createdAt: "2026-04-01T15:00:00.000Z",
  size: 1024,
};

const currentRetentionItem: LocalBackupRetentionItem = {
  filename: currentBackup.filename,
  label: "manual",
  kind: "manual",
  createdAt: currentBackup.createdAt,
  ageDays: 1,
  size: currentBackup.size,
  recommendation: "keep",
  reason: "快照仍在建议保留周期内。",
};

const otherRetentionItem: LocalBackupRetentionItem = {
  filename: otherBackup.filename,
  label: "pre-restore",
  kind: "automatic",
  createdAt: otherBackup.createdAt,
  ageDays: 25,
  size: otherBackup.size,
  recommendation: "delete-candidate",
  reason: "自动快照已超过 14 天，可预览确认后清理。",
};

const inspection: LocalBackupListItemInspection = {
  filename: currentBackup.filename,
  archiveType: "archive",
  storeVersion: 2,
  counts: {
    users: 2,
    contests: 1,
    problems: 2,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 2,
    userFiles: 8,
    totalStructuredRecords: 30,
  },
  currentCounts: {
    users: 1,
    contests: 1,
    problems: 1,
    customRecords: 3,
    dailyGoals: 4,
    scheduleBlocks: 5,
    pomodoroSessions: 6,
    sleepRecords: 7,
    userSettings: 2,
    userFiles: 6,
    totalStructuredRecords: 27,
  },
  countDeltas: {
    users: 1,
    contests: 0,
    problems: 1,
    customRecords: 0,
    dailyGoals: 0,
    scheduleBlocks: 0,
    pomodoroSessions: 0,
    sleepRecords: 0,
    userSettings: 0,
    userFiles: 2,
    totalStructuredRecords: 3,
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
      addedInBackup: 0,
      missingFromBackup: 0,
      changed: 0,
      unchanged: 2,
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
  attachments: {
    mode: "embedded",
    totalFiles: 2,
    totalBytes: 2048,
    embeddedFiles: 2,
    missingFiles: 0,
  },
  warnings: [],
};

function retentionReport(
  overrides: Partial<LocalBackupRetentionReport> = {}
): LocalBackupRetentionReport {
  return {
    status: "warning",
    totalCount: 2,
    totalBytes: 5120,
    automaticCount: 1,
    manualCount: 1,
    unknownCount: 0,
    reviewCount: 0,
    deleteCandidateCount: 1,
    newestAgeDays: 1,
    oldestAgeDays: 25,
    summary: "有 1 个自动快照可预览后清理。",
    items: [currentRetentionItem, otherRetentionItem],
    ...overrides,
  };
}

function handlers() {
  return {
    onBackupLabelChange: vi.fn(),
    onCreateBackup: vi.fn(),
    onImportBackupPackage: vi.fn(),
    onInspectBackup: vi.fn(),
    onRestoreBackup: vi.fn(),
    onExportBackupPackage: vi.fn(),
    onDeleteBackup: vi.fn(),
    onCopyRetentionReport: vi.fn(),
    onDownloadRetentionJson: vi.fn(),
    onAuditBackups: vi.fn(),
    onCopyBackupAuditReport: vi.fn(),
    onDownloadBackupAuditMarkdown: vi.fn(),
    onDownloadBackupAuditJson: vi.fn(),
  };
}

function renderSection(
  overrides: Partial<LocalBackupManagementSectionProps> = {}
) {
  const callbacks = handlers();
  const result = render(
    <LocalBackupManagementSection
      backupLabel="daily-export"
      backups={[currentBackup, otherBackup]}
      retentionReport={retentionReport()}
      retentionItemsByFilename={
        new Map([
          [currentBackup.filename, currentRetentionItem],
          [otherBackup.filename, otherRetentionItem],
        ])
      }
      selectedBackupPreviewFilename={null}
      inspection={null}
      inspectionError={null}
      isCreatingBackup={false}
      isImportingBackupPackage={false}
      isAuditingBackups={false}
      isInspectingBackup={false}
      isRestoringBackup={false}
      isExportingBackupPackage={false}
      isDeletingBackup={false}
      {...callbacks}
      {...overrides}
    />
  );

  return { ...result, callbacks };
}

describe("LocalBackupManagementSection", () => {
  it("renders create controls and wires label/create callbacks", () => {
    const { callbacks } = renderSection();

    const labelInput = screen.getByLabelText("快照标签") as HTMLInputElement;
    expect(labelInput.value).toBe("daily-export");

    fireEvent.change(labelInput, { target: { value: "before-import" } });
    fireEvent.click(screen.getByRole("button", { name: "创建快照" }));

    expect(callbacks.onBackupLabelChange).toHaveBeenCalledWith("before-import");
    expect(callbacks.onCreateBackup).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText("当前共 2 个快照，快照会同时保存本地 store 和上传附件")
    ).toBeTruthy();
  });

  it("disables create and import controls while pending", () => {
    renderSection({
      isCreatingBackup: true,
      isImportingBackupPackage: true,
    });

    expect(screen.getByLabelText("快照标签").hasAttribute("disabled")).toBe(
      true
    );
    expect(
      screen.getByRole("button", { name: "创建中..." }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByLabelText("导入便携备份包").hasAttribute("disabled")
    ).toBe(true);
  });

  it("renders portable backup package import copy and wires file input", () => {
    const { callbacks } = renderSection();
    const fileInput = screen.getByLabelText("导入便携备份包");

    expect(screen.getByText("便携备份包")).toBeTruthy();
    expect(
      screen.getByText(/系统会先放入本地快照列表，预览后再决定是否恢复。/)
    ).toBeTruthy();
    expect(fileInput.getAttribute("accept")).toBe(".json,application/json");

    const file = new File(["{}"], "backup.json", { type: "application/json" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(callbacks.onImportBackupPackage).toHaveBeenCalledTimes(1);
  });

  it("wires batch backup audit and renders the latest audit report", () => {
    const { callbacks, container } = renderSection({
      backupAuditReport: {
        generatedAt: "2026-05-05T10:00:00.000Z",
        total: 2,
        okCount: 1,
        warningCount: 0,
        failedCount: 1,
        items: [
          {
            filename: currentBackup.filename,
            status: "ok",
            statusLabel: "通过",
            archiveType: "archive",
            structuredRecords: 30,
            userFiles: 8,
            warningCount: 0,
            error: null,
          },
          {
            filename: otherBackup.filename,
            status: "failed",
            statusLabel: "审计失败",
            archiveType: null,
            structuredRecords: null,
            userFiles: null,
            warningCount: 1,
            error: "Unexpected token",
          },
        ],
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "批量审计快照" }));

    expect(callbacks.onAuditBackups).toHaveBeenCalledTimes(1);
    expect(screen.getByText("批量审计结果")).toBeTruthy();
    expect(screen.getByText("总计 2")).toBeTruthy();
    expect(screen.getByText("失败 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "复制审计报告" }));
    fireEvent.click(screen.getByRole("button", { name: "下载审计 Markdown" }));
    fireEvent.click(screen.getByRole("button", { name: "下载审计 JSON" }));

    expect(callbacks.onCopyBackupAuditReport).toHaveBeenCalledTimes(1);
    expect(callbacks.onDownloadBackupAuditMarkdown).toHaveBeenCalledTimes(1);
    expect(callbacks.onDownloadBackupAuditJson).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("Unexpected token");
    expect(container.textContent).toContain("archive · 30 条结构化记录");
  });

  it("disables batch backup audit while pending", () => {
    renderSection({
      isAuditingBackups: true,
    });

    expect(
      screen.getByRole("button", { name: "审计中..." }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("renders retention summary, cleanup warning, and warning tone", () => {
    const { container } = renderSection();

    expect(screen.getByText("快照保留建议")).toBeTruthy();
    expect(screen.getByText("有 1 个自动快照可预览后清理。")).toBeTruthy();
    expect(screen.getByText("2 个快照")).toBeTruthy();
    expect(screen.getByText("5.0 KB")).toBeTruthy();
    expect(screen.getByText("自动 1")).toBeTruthy();
    expect(screen.getByText("最旧 25 天前")).toBeTruthy();
    expect(screen.getByText("复制保留报告")).toBeTruthy();
    expect(screen.getByText("下载保留 JSON")).toBeTruthy();
    expect(
      screen.getByText(
        "清理建议不会自动删除文件。请先点开对应快照预览，再使用删除按钮。"
      )
    ).toBeTruthy();
    expect(container.querySelector(".border-rose-300\\/60")).toBeTruthy();
  });

  it("renders empty retention and list states", () => {
    renderSection({
      backups: [],
      retentionItemsByFilename: new Map(),
      retentionReport: retentionReport({
        status: "empty",
        totalCount: 0,
        totalBytes: 0,
        automaticCount: 0,
        manualCount: 0,
        deleteCandidateCount: 0,
        newestAgeDays: null,
        oldestAgeDays: null,
        summary: "还没有本地快照，建议先创建一个手动快照。",
        items: [],
      }),
    });

    expect(
      screen.getByText("还没有本地快照，建议先创建一个手动快照。")
    ).toBeTruthy();
    expect(screen.getByText("还没有本地快照。")).toBeTruthy();
    expect(screen.getByText("0 个快照")).toBeTruthy();
    expect(screen.getByText("0 B")).toBeTruthy();
    expect(screen.getByText("最旧 时间未知")).toBeTruthy();
  });

  it("renders rows with retention badges and keeps uninspected actions gated", () => {
    renderSection();

    expect(screen.getByText(currentBackup.filename)).toBeTruthy();
    expect(screen.getByText(otherBackup.filename)).toBeTruthy();
    expect(screen.getByText("manual")).toBeTruthy();
    expect(screen.getByText("pre-restore")).toBeTruthy();
    expect(screen.getByText("自动快照")).toBeTruthy();
    expect(screen.getByText("可预览后清理")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "先预览" })).toHaveLength(6);
  });

  it("passes inspection only to the selected matching row and wires row callbacks", () => {
    const { callbacks } = renderSection({
      selectedBackupPreviewFilename: currentBackup.filename,
      inspection,
    });

    expect(screen.getByText("恢复影响预估")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "恢复" }).hasAttribute("disabled")
    ).toBe(false);
    expect(screen.getAllByRole("button", { name: "先预览" })).toHaveLength(3);

    fireEvent.click(screen.getAllByRole("button", { name: "预览" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "恢复" }));
    fireEvent.click(screen.getByRole("button", { name: "下载" }));
    fireEvent.click(screen.getByRole("button", { name: "删除" }));

    expect(callbacks.onInspectBackup).toHaveBeenCalledWith(
      currentBackup.filename
    );
    expect(callbacks.onRestoreBackup).toHaveBeenCalledWith(
      currentBackup.filename
    );
    expect(callbacks.onExportBackupPackage).toHaveBeenCalledWith(
      currentBackup.filename
    );
    expect(callbacks.onDeleteBackup).toHaveBeenCalledWith(
      currentBackup.filename
    );
  });

  it("shows selected row inspection errors and selected row preview loading only", () => {
    renderSection({
      selectedBackupPreviewFilename: otherBackup.filename,
      inspectionError: { message: "快照预览失败" },
      isInspectingBackup: true,
    });

    expect(screen.getByText("快照预览失败")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "预览中..." }).hasAttribute("disabled")
    ).toBe(true);
    expect(screen.getAllByRole("button", { name: "预览" })).toHaveLength(1);
  });

  it("keeps mismatched inspection from unlocking the selected row", () => {
    renderSection({
      selectedBackupPreviewFilename: otherBackup.filename,
      inspection,
    });

    const rows = screen
      .getAllByText(/\.json$/)
      .map(node => node.closest(".rounded-xl"));
    expect(rows).toHaveLength(2);
    expect(screen.queryByText("恢复影响预估")).toBeNull();
    expect(within(rows[1] as HTMLElement).getAllByText("先预览")).toHaveLength(
      3
    );
  });

  it("scrolls the selected backup row into view", () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });

    renderSection({
      selectedBackupPreviewFilename: otherBackup.filename,
    });

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
    expect(
      screen
        .getByText(otherBackup.filename)
        .closest('[data-selected-backup="true"]')
    ).toBeTruthy();
  });
});
