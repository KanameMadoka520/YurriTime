import { formatBytes } from "./formatBytes";
import {
  formatUserFileImportCategoryLabel,
  type UserFileImportDuplicateNameGroup,
  type UserFileImportPackage,
  type UserFileImportPlan,
  type UserFileImportPlanSummary,
} from "./filePackages";

export type AttachmentRestorePlanReportInput = {
  packageFileName?: string | null;
  importedPackage: UserFileImportPackage;
  plan: UserFileImportPlan;
  summary: UserFileImportPlanSummary;
  selectedSelectionKeys: readonly string[];
  selectedCategoryKeys: readonly string[];
  skipDuplicateImports: boolean;
  duplicateNameGroups?: readonly UserFileImportDuplicateNameGroup[];
  generatedAt?: string | Date;
};

function resolveGeneratedAt(value: string | Date | undefined) {
  return value instanceof Date
    ? value.toISOString()
    : (value ?? new Date().toISOString());
}

function summarizeSelectedItems(input: AttachmentRestorePlanReportInput) {
  const selected = new Set(input.selectedSelectionKeys);
  const selectedItems = input.plan.items.filter(item =>
    selected.has(item.selectionKey)
  );

  return {
    selectedCount: selectedItems.length,
    selectedBytes: selectedItems.reduce((sum, item) => sum + item.size, 0),
    duplicateSelectedCount: selectedItems.filter(item => item.duplicate).length,
    items: selectedItems.slice(0, 20).map(item => ({
      filename: item.filename,
      mimeType: item.mimeType ?? null,
      size: item.size,
      category: item.category ?? null,
      hasNotes: Boolean(item.notes?.trim()),
      duplicate: item.duplicate,
    })),
  };
}

function summarizeCategoryFilters(input: AttachmentRestorePlanReportInput) {
  if (input.selectedCategoryKeys.length === 0) {
    return {
      mode: "all",
      selectedCategories: [] as string[],
    };
  }

  return {
    mode: "filtered",
    selectedCategories: input.selectedCategoryKeys.map(key =>
      formatUserFileImportCategoryLabel(key)
    ),
  };
}

export function formatAttachmentRestorePlanReportJson(
  input: AttachmentRestorePlanReportInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);
  const selection = summarizeSelectedItems(input);
  const categoryFilters = summarizeCategoryFilters(input);

  return JSON.stringify(
    {
      schema: "yurritime.attachmentRestorePlan.v1",
      generatedAt,
      source: {
        fileName: input.packageFileName ?? null,
        packageType: input.importedPackage.source,
        exportedAt: input.importedPackage.exportedAt,
      },
      options: {
        skipDuplicateImports: input.skipDuplicateImports,
        categoryFilters,
      },
      plan: {
        total: input.plan.total,
        importCount: input.plan.importCount,
        duplicateCount: input.plan.duplicateCount,
      },
      summary: {
        status: input.summary.status,
        statusLabel: input.summary.statusLabel,
        statusDescription: input.summary.statusDescription,
        totalBytes: input.summary.totalBytes,
        importBytes: input.summary.importBytes,
        duplicateBytes: input.summary.duplicateBytes,
        categoryCount: input.summary.categoryCount,
        uncategorizedCount: input.summary.uncategorizedCount,
        duplicateRatio: input.summary.duplicateRatio,
        estimatedRestoreSeconds: input.summary.estimatedRestoreSeconds,
        estimatedRestoreLabel: input.summary.estimatedRestoreLabel,
        largestFile: input.summary.largestFile,
        advice: input.summary.advice,
      },
      selection,
      duplicateNameGroups: (input.duplicateNameGroups ?? []).map(group => ({
        filename: group.filename,
        count: group.count,
        importCount: group.importCount,
        duplicateCount: group.duplicateCount,
        totalBytes: group.totalBytes,
      })),
    },
    null,
    2
  );
}

export function formatAttachmentRestorePlanReportMarkdown(
  input: AttachmentRestorePlanReportInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);
  const selection = summarizeSelectedItems(input);
  const categoryFilters = summarizeCategoryFilters(input);
  const advice =
    input.summary.advice.length > 0
      ? input.summary.advice.map(item => `- ${item}`)
      : ["- 无"];
  const selectedItems =
    selection.items.length > 0
      ? selection.items.map(
          item =>
            `- ${item.filename} · ${item.category ?? "未分类"} · ${formatBytes(item.size)}${item.duplicate ? " · 重复" : ""}${item.hasNotes ? " · 有备注" : ""}`
        )
      : ["- 当前没有勾选附件"];

  return [
    "# YurriTime 附件恢复计划",
    "",
    "## 来源",
    `- 文件名：${input.packageFileName ?? "未选择"}`,
    `- 包类型：${input.importedPackage.source === "bundle" ? "多文件备份包" : "单文件备份包"}`,
    `- 导出时间：${input.importedPackage.exportedAt}`,
    `- 生成时间：${generatedAt}`,
    "",
    "## 计划",
    `- 计划状态：${input.summary.statusLabel}`,
    `- ${input.summary.statusDescription}`,
    `- 总附件：${input.plan.total}`,
    `- 预计恢复：${input.plan.importCount}`,
    `- 重复跳过：${input.plan.duplicateCount}`,
    `- 当前勾选：${selection.selectedCount}`,
    `- 当前勾选体积：${formatBytes(selection.selectedBytes)}`,
    `- 过滤模式：${categoryFilters.mode === "all" ? "全部分类" : categoryFilters.selectedCategories.join("、")}`,
    `- 跳过重复：${input.skipDuplicateImports ? "是" : "否"}`,
    `- 预计耗时：${input.summary.estimatedRestoreLabel}`,
    "",
    "## 风险建议",
    ...advice,
    "",
    "## 勾选样本",
    ...selectedItems,
    "",
  ].join("\n");
}
