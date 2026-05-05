import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BackupRecordDiffPanel,
  type BackupRecordDiff,
  type BackupRecordDiffExample,
  type BackupRecordDiffModule,
  type BackupRecordDiffTotals,
} from "./BackupRecordDiffPanel";

type DiffOverrides = Omit<Partial<BackupRecordDiff>, "totals" | "modules"> & {
  totals?: Partial<BackupRecordDiffTotals>;
  modules?: BackupRecordDiffModule[];
};

function createDiff(overrides: DiffOverrides = {}): BackupRecordDiff {
  const { totals, modules, ...rest } = overrides;

  return {
    totals: {
      addedInBackup: 0,
      missingFromBackup: 0,
      changed: 0,
      common: 0,
      ...totals,
    },
    modules: modules ?? [],
    exampleLimit: 3,
    truncated: false,
    ...rest,
  };
}

function example(
  key: string,
  label: string,
  overrides: Partial<BackupRecordDiffExample> = {}
): BackupRecordDiffExample {
  return {
    key,
    label,
    ...overrides,
  };
}

function moduleDiff(
  key: string,
  label: string,
  overrides: Partial<BackupRecordDiffModule> = {}
): BackupRecordDiffModule {
  return {
    key,
    label,
    addedInBackup: 0,
    missingFromBackup: 0,
    changed: 0,
    common: 0,
    addedExamples: [],
    missingExamples: [],
    changedExamples: [],
    truncated: false,
    ...overrides,
  };
}

describe("BackupRecordDiffPanel", () => {
  it("renders no-risk record diff state", () => {
    const { container } = render(
      React.createElement(BackupRecordDiffPanel, {
        diff: createDiff({
          totals: {
            common: 4,
          },
        }),
      })
    );

    expect(screen.getByText("记录级差异摘要")).toBeTruthy();
    expect(
      screen.getByText("记录级对比未发现新增、移除或内容覆盖风险。")
    ).toBeTruthy();
    expect(
      screen.getByText(
        "恢复风险：低风险：记录级对比未发现新增、移除或内容覆盖风险。"
      )
    ).toBeTruthy();
    expect(container.textContent).toMatch(/快照会新增\s*0/);
    expect(container.textContent).toMatch(/当前会移除\s*0/);
    expect(container.textContent).toMatch(/内容会覆盖\s*0/);
  });

  it("renders multi-module risk sections and changed labels", () => {
    render(
      React.createElement(BackupRecordDiffPanel, {
        diff: createDiff({
          totals: {
            addedInBackup: 1,
            missingFromBackup: 1,
            changed: 1,
            common: 2,
          },
          modules: [
            moduleDiff("customRecords", "Custom", {
              addedInBackup: 1,
              addedExamples: [
                example("custom:1", "晨间记录", {
                  date: "2026-04-26",
                  owner: "admin",
                }),
              ],
            }),
            moduleDiff("userFiles", "Files", {
              missingFromBackup: 1,
              missingExamples: [
                example("file:1", "当前附件元数据", {
                  owner: "admin",
                }),
              ],
              truncated: true,
            }),
            moduleDiff("problems", "Problems", {
              changed: 1,
              changedExamples: [
                example("problem:1", "Two Sum", {
                  date: "2026-04-25",
                  owner: "admin",
                  currentLabel: "未完成",
                  backupLabel: "已完成",
                }),
              ],
            }),
          ],
        }),
      })
    );

    expect(screen.getByText("自定义记录")).toBeTruthy();
    expect(screen.getByText("文件记录")).toBeTruthy();
    expect(screen.getByText("题目记录")).toBeTruthy();
    expect(screen.getByText("恢复会从快照带回：")).toBeTruthy();
    expect(
      screen.getByText(
        "恢复风险：需确认：恢复会移除 1 条当前记录并覆盖 1 条记录，建议先下载便携备份包再恢复。"
      )
    ).toBeTruthy();
    expect(screen.getByText("恢复会移除当前数据：")).toBeTruthy();
    expect(screen.getByText("恢复会用快照版本覆盖：")).toBeTruthy();
    expect(screen.getByText("- 2026-04-26 · admin · 晨间记录")).toBeTruthy();
    expect(screen.getByText("- admin · 当前附件元数据")).toBeTruthy();
    expect(
      screen.getByText("- 2026-04-25 · admin · 当前：未完成 -> 快照：已完成")
    ).toBeTruthy();
    expect(screen.getByText("此模块还有更多差异未展开显示。")).toBeTruthy();
  });

  it("uses fallback labels for unknown modules and renders unchanged changed-label examples", () => {
    render(
      React.createElement(BackupRecordDiffPanel, {
        diff: createDiff({
          totals: {
            changed: 1,
          },
          modules: [
            moduleDiff("unknownModule", "未知模块", {
              changed: 1,
              changedExamples: [
                example("unknown:1", "同名记录", {
                  currentLabel: "同名记录",
                  backupLabel: "同名记录",
                }),
              ],
            }),
          ],
        }),
      })
    );

    expect(screen.getByText("未知模块")).toBeTruthy();
    expect(screen.getByText("- 同名记录")).toBeTruthy();
  });

  it("renders global truncated warning", () => {
    render(
      React.createElement(BackupRecordDiffPanel, {
        diff: createDiff({
          truncated: true,
          totals: {
            addedInBackup: 1,
          },
          modules: [
            moduleDiff("dailyGoals", "Goals", {
              addedInBackup: 1,
              addedExamples: [example("goal:1", "每日目标")],
            }),
          ],
        }),
      })
    );

    expect(
      screen.getByText(
        "差异示例已截断；如需完整核查，请先下载便携备份包再离线对比。"
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        "恢复风险：低风险：恢复会从快照带回 1 条记录，当前未发现会被移除或覆盖的记录。"
      )
    ).toBeTruthy();
  });
});
