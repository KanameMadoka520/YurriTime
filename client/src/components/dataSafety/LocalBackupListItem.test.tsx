import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  LocalBackupListItem,
  type LocalBackupListItemBackup,
  type LocalBackupListItemInspection,
} from "./LocalBackupListItem";
import type { LocalBackupRetentionItem } from "@/lib/localBackupRetention";

const backup: LocalBackupListItemBackup = {
  filename: "2026-04-26T15-00-00-000Z-manual.json",
  createdAt: "2026-04-26T15:00:00.000Z",
  size: 4096,
};

const retentionItem: LocalBackupRetentionItem = {
  filename: backup.filename,
  label: "manual",
  kind: "manual",
  createdAt: backup.createdAt,
  ageDays: 1,
  size: backup.size,
  recommendation: "review",
  reason: "手动快照已超过复核窗口，建议确认是否仍有恢复价值。",
};

const inspection: LocalBackupListItemInspection = {
  filename: backup.filename,
  archiveType: "archive",
  storeVersion: 2,
  counts: {
    users: 2,
    contests: 1,
    problems: 3,
    customRecords: 4,
    dailyGoals: 5,
    scheduleBlocks: 6,
    pomodoroSessions: 7,
    sleepRecords: 8,
    userSettings: 2,
    userFiles: 9,
    totalStructuredRecords: 34,
  },
  currentCounts: {
    users: 1,
    contests: 1,
    problems: 2,
    customRecords: 4,
    dailyGoals: 5,
    scheduleBlocks: 6,
    pomodoroSessions: 7,
    sleepRecords: 8,
    userSettings: 2,
    userFiles: 6,
    totalStructuredRecords: 30,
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
    userFiles: 3,
    totalStructuredRecords: 4,
  },
  recordDiff: {
    totals: {
      addedInBackup: 0,
      missingFromBackup: 0,
      changed: 0,
      common: 3,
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

function handlers() {
  return {
    onInspect: vi.fn(),
    onCopyInspectionReport: vi.fn(),
    onDownloadInspectionJson: vi.fn(),
    onRestore: vi.fn(),
    onExportPackage: vi.fn(),
    onDelete: vi.fn(),
  };
}

function renderItem(
  overrides: Partial<React.ComponentProps<typeof LocalBackupListItem>> = {}
) {
  const callbacks = handlers();
  const result = render(
    <LocalBackupListItem
      backup={backup}
      isSelected={false}
      inspection={null}
      isInspecting={false}
      isRestoring={false}
      isExportingPackage={false}
      isDeleting={false}
      {...callbacks}
      {...overrides}
    />
  );

  return { ...result, callbacks };
}

describe("LocalBackupListItem", () => {
  it("renders backup metadata and keeps restore/download/delete preview-gated by default", () => {
    const { callbacks } = renderItem();

    expect(screen.getByText(backup.filename)).toBeTruthy();
    expect(screen.getByText("2026-04-26T15:00:00.000Z · 4.0 KB")).toBeTruthy();

    const gatedButtons = screen.getAllByRole("button", { name: "先预览" });
    expect(gatedButtons).toHaveLength(3);
    for (const button of gatedButtons) {
      expect(button.hasAttribute("disabled")).toBe(true);
    }
    expect(screen.queryByText("恢复影响预估")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "预览" }));

    expect(callbacks.onInspect).toHaveBeenCalledWith(backup.filename);
    expect(callbacks.onRestore).not.toHaveBeenCalled();
    expect(callbacks.onExportPackage).not.toHaveBeenCalled();
    expect(callbacks.onDelete).not.toHaveBeenCalled();
  });

  it("renders selected preview loading and selected inspection errors", () => {
    renderItem({
      isSelected: true,
      isInspecting: true,
      inspectionError: { message: "快照文件不可读取" },
    });

    const previewButton = screen.getByRole("button", { name: "预览中..." });
    expect(previewButton.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("快照文件不可读取")).toBeTruthy();
  });

  it("renders retention badges and inspected panels with enabled actions", () => {
    const { callbacks, container } = renderItem({
      isSelected: true,
      retentionItem,
      inspection,
    });

    expect(screen.getByText("manual")).toBeTruthy();
    expect(screen.getByText("手动快照")).toBeTruthy();
    expect(screen.getByText("1 天前")).toBeTruthy();
    expect(screen.getByText("建议复核")).toBeTruthy();
    expect(
      screen.getByText(
        "保留建议：手动快照已超过复核窗口，建议确认是否仍有恢复价值。"
      )
    ).toBeTruthy();

    expect(screen.getByText("完整快照包")).toBeTruthy();
    expect(screen.getByText("附件低风险")).toBeTruthy();
    expect(screen.getByText("恢复影响预估")).toBeTruthy();
    expect(screen.getByText("记录级差异摘要")).toBeTruthy();
    expect(screen.getByText("附件二进制指纹差异")).toBeTruthy();
    expect(container.textContent).toContain("用户：1 -> 2 (+1)");

    const restoreButton = screen.getByRole("button", { name: "恢复" });
    const copyReportButton = screen.getByRole("button", { name: "复制报告" });
    const downloadReportButton = screen.getByRole("button", {
      name: "下载报告",
    });
    const downloadButton = screen.getByRole("button", { name: "下载" });
    const deleteButton = screen.getByRole("button", { name: "删除" });
    expect(copyReportButton.hasAttribute("disabled")).toBe(false);
    expect(downloadReportButton.hasAttribute("disabled")).toBe(false);
    expect(restoreButton.hasAttribute("disabled")).toBe(false);
    expect(downloadButton.hasAttribute("disabled")).toBe(false);
    expect(deleteButton.hasAttribute("disabled")).toBe(false);

    fireEvent.click(copyReportButton);
    fireEvent.click(downloadReportButton);
    fireEvent.click(restoreButton);
    fireEvent.click(downloadButton);
    fireEvent.click(deleteButton);

    expect(callbacks.onCopyInspectionReport).toHaveBeenCalledWith(
      backup,
      inspection,
      retentionItem
    );
    expect(callbacks.onDownloadInspectionJson).toHaveBeenCalledWith(
      backup,
      inspection,
      retentionItem
    );
    expect(callbacks.onRestore).toHaveBeenCalledWith(backup.filename);
    expect(callbacks.onExportPackage).toHaveBeenCalledWith(backup.filename);
    expect(callbacks.onDelete).toHaveBeenCalledWith(backup.filename);
  });

  it("keeps restore disabled while pending and renders download/delete pending labels", () => {
    renderItem({
      inspection,
      isRestoring: true,
      isExportingPackage: true,
      isDeleting: true,
    });

    expect(
      screen.getByRole("button", { name: "恢复" }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "下载中..." }).hasAttribute("disabled")
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "删除中..." }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("shows compact attachment restore risk badges after inspection", () => {
    const { rerender } = render(
      <LocalBackupListItem
        backup={backup}
        isSelected={true}
        inspection={{
          ...inspection,
          attachmentDiff: {
            ...inspection.attachmentDiff,
            totals: {
              ...inspection.attachmentDiff.totals,
              changed: 1,
            },
          },
        }}
        isInspecting={false}
        isRestoring={false}
        isExportingPackage={false}
        isDeleting={false}
        {...handlers()}
      />
    );

    expect(screen.getByText("附件需确认")).toBeTruthy();

    rerender(
      <LocalBackupListItem
        backup={backup}
        isSelected={true}
        inspection={{
          ...inspection,
          attachmentDiff: {
            ...inspection.attachmentDiff,
            totals: {
              ...inspection.attachmentDiff.totals,
              missingInBackupBundle: 1,
            },
          },
        }}
        isInspecting={false}
        isRestoring={false}
        isExportingPackage={false}
        isDeleting={false}
        {...handlers()}
      />
    );

    expect(screen.getByText("附件高风险")).toBeTruthy();

    rerender(
      <LocalBackupListItem
        backup={backup}
        isSelected={true}
        inspection={{
          ...inspection,
          attachmentDiff: {
            ...inspection.attachmentDiff,
            totals: {
              ...inspection.attachmentDiff.totals,
              addedInBackup: 1,
              missingOnCurrentDisk: 1,
              unchanged: 0,
            },
          },
        }}
        isInspecting={false}
        isRestoring={false}
        isExportingPackage={false}
        isDeleting={false}
        {...handlers()}
      />
    );

    expect(screen.getByText("可修复附件")).toBeTruthy();

    rerender(
      <LocalBackupListItem
        backup={backup}
        isSelected={true}
        inspection={{
          ...inspection,
          attachmentDiff: {
            ...inspection.attachmentDiff,
            supported: false,
            reason: "旧版快照无法校验附件。",
          },
        }}
        isInspecting={false}
        isRestoring={false}
        isExportingPackage={false}
        isDeleting={false}
        {...handlers()}
      />
    );

    expect(screen.getByText("附件不可验证")).toBeTruthy();

    rerender(
      <LocalBackupListItem
        backup={backup}
        isSelected={true}
        inspection={{
          ...inspection,
          attachmentDiff: {
            ...inspection.attachmentDiff,
            totals: {
              ...inspection.attachmentDiff.totals,
              addedInBackup: 1,
              unchanged: 0,
            },
          },
        }}
        isInspecting={false}
        isRestoring={false}
        isExportingPackage={false}
        isDeleting={false}
        {...handlers()}
      />
    );

    expect(screen.getByText("会带回附件")).toBeTruthy();
  });

  it("does not render inspection errors for unselected rows", () => {
    renderItem({
      isSelected: false,
      inspectionError: { message: "这条错误属于当前全局查询" },
    });

    expect(screen.queryByText("这条错误属于当前全局查询")).toBeNull();
  });

  it("refuses mismatched inspection data even when the prop is non-null", () => {
    renderItem({
      isSelected: true,
      inspection: {
        ...inspection,
        filename: "2026-04-01T15-00-00-000Z-other.json",
      },
    });

    const gatedButtons = screen.getAllByRole("button", { name: "先预览" });
    expect(gatedButtons).toHaveLength(3);
    for (const button of gatedButtons) {
      expect(button.hasAttribute("disabled")).toBe(true);
    }
    expect(screen.queryByText("恢复影响预估")).toBeNull();
    expect(screen.queryByText("完整快照包")).toBeNull();
  });

  it("can scope assertions to one row so preview gate does not leak across rows", () => {
    render(
      <>
        <LocalBackupListItem
          backup={backup}
          isSelected={true}
          inspection={inspection}
          isInspecting={false}
          isRestoring={false}
          isExportingPackage={false}
          isDeleting={false}
          {...handlers()}
        />
        <LocalBackupListItem
          backup={{
            filename: "2026-04-01T15-00-00-000Z-pre-restore.json",
            createdAt: "2026-04-01T15:00:00.000Z",
            size: 1024,
          }}
          isSelected={false}
          inspection={null}
          isInspecting={false}
          isRestoring={false}
          isExportingPackage={false}
          isDeleting={false}
          {...handlers()}
        />
      </>
    );

    const rows = screen
      .getAllByText(/\.json$/)
      .map(node => node.closest(".rounded-xl"));
    expect(rows).toHaveLength(2);
    expect(within(rows[0] as HTMLElement).getByText("恢复")).toBeTruthy();
    expect(within(rows[1] as HTMLElement).getAllByText("先预览")).toHaveLength(
      3
    );
  });
});
