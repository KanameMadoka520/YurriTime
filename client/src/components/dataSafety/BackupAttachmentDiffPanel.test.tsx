import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BackupAttachmentDiffPanel,
  type BackupAttachmentDiff,
  type BackupAttachmentDiffExample,
  type BackupAttachmentDiffTotals,
} from "./BackupAttachmentDiffPanel";

type DiffOverrides = Omit<
  Partial<BackupAttachmentDiff>,
  "totals" | "examples"
> & {
  totals?: Partial<BackupAttachmentDiffTotals>;
  examples?: Partial<BackupAttachmentDiff["examples"]>;
};

function createDiff(overrides: DiffOverrides = {}): BackupAttachmentDiff {
  const { totals, examples: exampleOverrides, ...rest } = overrides;

  return {
    supported: true,
    reason: null,
    totals: {
      addedInBackup: 0,
      missingFromBackup: 0,
      changed: 0,
      unchanged: 0,
      missingInBackupBundle: 0,
      missingOnCurrentDisk: 0,
      ...totals,
    },
    examples: {
      addedInBackup: [],
      missingFromBackup: [],
      changed: [],
      missingInBackupBundle: [],
      missingOnCurrentDisk: [],
      ...exampleOverrides,
    },
    exampleLimit: 3,
    truncated: false,
    ...rest,
  };
}

function example(
  fileKey: string,
  filename: string,
  overrides: Partial<BackupAttachmentDiffExample> = {}
): BackupAttachmentDiffExample {
  return {
    fileKey,
    filename,
    ...overrides,
  };
}

describe("BackupAttachmentDiffPanel", () => {
  it("renders unsupported backup diff state with the reason", () => {
    render(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          supported: false,
          reason: "旧版 JSON 快照不包含附件二进制。",
        }),
      })
    );

    expect(screen.getByText("附件二进制指纹差异")).toBeTruthy();
    expect(screen.getByText("不可用")).toBeTruthy();
    expect(
      screen.getByText(
        "恢复风险：附件不可验证，请查看下方原因后再决定是否恢复。"
      )
    ).toBeTruthy();
    expect(screen.getByText("旧版 JSON 快照不包含附件二进制。")).toBeTruthy();
  });

  it("renders supported no-risk state with unchanged count", () => {
    const { container } = render(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          totals: {
            unchanged: 4,
          },
        }),
      })
    );

    expect(screen.getByText("已计算")).toBeTruthy();
    expect(
      screen.getByText(
        "恢复风险：低风险：附件二进制指纹未发现新增、丢失或覆盖风险。"
      )
    ).toBeTruthy();
    expect(
      screen.getByText("附件二进制指纹未发现新增、丢失或覆盖风险。")
    ).toBeTruthy();
    expect(container.textContent).toMatch(/一致\s*4/);
  });

  it("renders every risk section with short fingerprints and byte sizes", () => {
    const { container } = render(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          totals: {
            addedInBackup: 1,
            missingFromBackup: 1,
            changed: 1,
            missingInBackupBundle: 1,
            missingOnCurrentDisk: 1,
          },
          examples: {
            addedInBackup: [
              example("attachments/new.pdf", "new.pdf", {
                backupSize: 1024,
                backupSha256:
                  "aaaaaaaaaaaabbbbbbbbbbbbccccccccccccddddddddddddeeeeeeeeeeeeffff",
              }),
            ],
            missingFromBackup: [
              example("attachments/current.txt", "current.txt", {
                currentSize: 1536,
                currentSha256:
                  "bbbbbbbbbbbbccccccccccccddddddddddddeeeeeeeeeeeeffffffffffffffff",
              }),
            ],
            changed: [
              example("attachments/changed.md", "changed.md", {
                currentSize: 2048,
                backupSize: 3072,
                currentSha256:
                  "ccccccccccccddddddddddddeeeeeeeeeeeeffffffffffffffffaaaaaaaaaaaa",
                backupSha256:
                  "ddddddddddddeeeeeeeeeeeeffffffffffffffffaaaaaaaaaaaabbbbbbbbbbbb",
              }),
            ],
            missingInBackupBundle: [
              example("attachments/missing-bundle.png", "missing-bundle.png"),
            ],
            missingOnCurrentDisk: [
              example("attachments/missing-current.csv", "missing-current.csv"),
            ],
          },
        }),
      })
    );

    expect(screen.getByText("恢复会从快照带回：")).toBeTruthy();
    expect(
      screen.getByText(/恢复风险：高风险：快照包内缺失 1 个附件二进制/)
    ).toBeTruthy();
    expect(screen.getByText("恢复会移除当前二进制：")).toBeTruthy();
    expect(screen.getByText("恢复会用快照内容覆盖：")).toBeTruthy();
    expect(screen.getByText("创建快照时二进制已缺失：")).toBeTruthy();
    expect(screen.getByText("当前文件记录找不到二进制：")).toBeTruthy();
    expect(container.textContent).toContain("new.pdf · attachments/new.pdf");
    expect(container.textContent).toContain("快照 1.0 KB/aaaaaaaaaaaa");
    expect(container.textContent).toContain("当前 1.5 KB/bbbbbbbbbbbb");
    expect(container.textContent).toContain(
      "当前 2.0 KB/cccccccccccc -> 快照 3.0 KB/dddddddddddd"
    );
    expect(container.textContent).toContain("快照 0 B/无");
    expect(container.textContent).toContain("当前 0 B/无");
  });

  it("renders truncated example warning", () => {
    render(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          truncated: true,
          totals: {
            addedInBackup: 1,
          },
          examples: {
            addedInBackup: [
              example("attachments/more.txt", "more.txt", {
                backupSize: 1,
                backupSha256:
                  "eeeeeeeeeeeeffffffffffffaaaaaaaaaaaabbbbbbbbbbbbccccccccccccdddd",
              }),
            ],
          },
        }),
      })
    );

    expect(
      screen.getByText(
        "附件指纹差异示例已截断；如需完整核查，请下载便携备份包后离线对比。"
      )
    ).toBeTruthy();
  });

  it("summarizes overwrite and add-only attachment restore risks", () => {
    const { rerender } = render(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          totals: {
            missingFromBackup: 1,
            changed: 2,
          },
        }),
      })
    );

    expect(
      screen.getByText(
        "恢复风险：需确认：恢复会移除 1 个当前附件并覆盖 2 个附件，建议先下载便携备份包再恢复。"
      )
    ).toBeTruthy();

    rerender(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          totals: {
            addedInBackup: 3,
          },
        }),
      })
    );

    expect(
      screen.getByText(
        "恢复风险：低风险：恢复会从快照带回 3 个附件，当前未发现会被移除或覆盖的附件。"
      )
    ).toBeTruthy();
  });

  it("distinguishes current missing files that can be restored from the backup", () => {
    const { rerender } = render(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          totals: {
            addedInBackup: 1,
            missingOnCurrentDisk: 1,
          },
        }),
      })
    );

    expect(
      screen.getByText(
        "恢复风险：可修复：当前磁盘缺失 1 个附件，快照会带回 1 个附件；恢复前仍建议下载便携备份包。"
      )
    ).toBeTruthy();

    rerender(
      React.createElement(BackupAttachmentDiffPanel, {
        diff: createDiff({
          totals: {
            missingOnCurrentDisk: 1,
          },
        }),
      })
    );

    expect(
      screen.getByText(
        "恢复风险：需确认：当前磁盘缺失 1 个附件，快照未显示可带回的同类附件。"
      )
    ).toBeTruthy();
  });
});
