import { buildAiAssistantHref } from "./aiAssistantRoute";
import { parseAiArtifactFileSource, type AiArtifactSource } from "./fileSources";
import { formatBytes } from "./formatBytes";

export type UserFileInventorySource =
  | ({
      kind: "ai-artifact";
    } & AiArtifactSource)
  | null;

export type UserFileInventoryItem = {
  id?: number;
  filename: string;
  mimeType?: string | null;
  size?: number | null;
  category?: string | null;
  notes?: string | null;
  createdAt?: string | Date | null;
  source?: UserFileInventorySource;
};

export type UserFileInventoryMarkdownOptions = {
  includeNotes?: boolean;
};

function escapeCsvCell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function normalizeDate(value: string | Date | null | undefined) {
  if (!value) return "";
  return value instanceof Date ? value.toISOString() : value;
}

function summarizeInventory(files: readonly UserFileInventoryItem[]) {
  const totalBytes = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
  const categoryCounts = new Map<string, number>();
  let aiSourceCount = 0;

  for (const file of files) {
    const category = file.category?.trim() || "未分类";
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
    if (getUserFileInventorySource(file)) {
      aiSourceCount += 1;
    }
  }

  return {
    totalBytes,
    aiSourceCount,
    categoryRows: Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort(
        (left, right) =>
          right.count - left.count ||
          left.category.localeCompare(right.category)
      ),
    uncategorizedCount: categoryCounts.get("未分类") ?? 0,
  };
}

function getUserFileInventorySource(
  file: UserFileInventoryItem
): UserFileInventorySource {
  if (file.source !== undefined) return file.source;
  const source = parseAiArtifactFileSource(file.notes);
  return source ? { kind: "ai-artifact", ...source } : null;
}

function formatInventorySourceLabel(source: UserFileInventorySource) {
  if (!source) return "";
  const parts = [
    source.kind,
    source.runId,
    source.feature,
    source.step ? `step-${source.step}` : "",
    source.title,
  ].filter(Boolean);
  return parts.join(" / ");
}

export function formatUserFileInventoryCsv(
  files: readonly UserFileInventoryItem[]
) {
  const rows = files.map(file => {
    const source = getUserFileInventorySource(file);
    return [
      file.id ?? "",
      file.filename,
      file.mimeType ?? "",
      file.size ?? 0,
      file.category ?? "",
      file.notes ?? "",
      normalizeDate(file.createdAt),
      source?.kind ?? "",
      source?.runId ?? "",
      source?.feature ?? "",
      source?.step ?? "",
      source?.title ?? "",
    ];
  });

  return [
    [
      "id",
      "filename",
      "mimeType",
      "size",
      "category",
      "notes",
      "createdAt",
      "sourceKind",
      "sourceRunId",
      "sourceFeature",
      "sourceStep",
      "sourceTitle",
    ],
    ...rows,
  ]
    .map(row => row.map(cell => escapeCsvCell(cell)).join(","))
    .join("\n");
}

export function formatUserFileInventoryMarkdown(
  files: readonly UserFileInventoryItem[],
  options: UserFileInventoryMarkdownOptions = {}
) {
  const summary = summarizeInventory(files);
  const includeNotes = options.includeNotes ?? true;

  return [
    "# YurriTime 附件清单",
    "",
    `- 附件数量：${files.length} 个`,
    `- 总大小：${formatBytes(summary.totalBytes)}`,
    `- 分类数量：${summary.categoryRows.length} 个`,
    `- 未分类：${summary.uncategorizedCount} 个`,
    `- AI 来源附件：${summary.aiSourceCount} 个`,
    "",
    "## 分类分布",
    ...(summary.categoryRows.length > 0
      ? summary.categoryRows.map(row => `- ${row.category}：${row.count} 个`)
      : ["- 暂无附件。"]),
    "",
    "## 附件样本",
    ...(files.length > 0
      ? files.slice(0, 20).map(file => {
          const size = formatBytes(file.size ?? 0);
          const category = file.category?.trim() || "未分类";
          const sourceLabel = formatInventorySourceLabel(
            getUserFileInventorySource(file)
          );
          const source = sourceLabel ? ` · 来源：${sourceLabel}` : "";
          const note = file.notes?.trim()
            ? includeNotes
              ? ` · ${file.notes.trim()}`
              : " · 有备注"
            : "";
          return `- ${file.filename} · ${category} · ${file.mimeType ?? "application/octet-stream"} · ${size}${source}${note}`;
        })
      : ["- 当前没有附件。"]),
  ].join("\n");
}

export function formatUserFileInventoryJson(
  files: readonly UserFileInventoryItem[],
  options: { generatedAt?: string | Date } = {}
) {
  const summary = summarizeInventory(files);
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());

  return JSON.stringify(
    {
      schema: "yurritime.userFileInventory.v1",
      generatedAt,
      summary: {
        totalCount: files.length,
        totalBytes: summary.totalBytes,
        categoryCount: summary.categoryRows.length,
        uncategorizedCount: summary.uncategorizedCount,
        aiSourceCount: summary.aiSourceCount,
        categories: summary.categoryRows,
      },
      files: files.map(file => {
        const source = getUserFileInventorySource(file);
        return {
          id: file.id ?? null,
          filename: file.filename,
          mimeType: file.mimeType ?? null,
          size: file.size ?? 0,
          category: file.category?.trim() || null,
          hasNotes: Boolean(file.notes?.trim()),
          source,
          createdAt: normalizeDate(file.createdAt) || null,
        };
      }),
    },
    null,
    2
  );
}

export function buildUserFileInventoryAiBackupPlanHref(
  files: readonly UserFileInventoryItem[]
) {
  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请基于下面的 YurriTime 附件清单，生成本地附件备份与整理计划。",
      "",
      formatUserFileInventoryMarkdown(files),
      "",
      "请输出：",
      "1. 当前附件备份风险和需要优先处理的类别。",
      "2. 哪些文件需要补分类、备注或去重。",
      "3. 本地备份、导出包、frp 外部访问前的检查清单。",
      "4. 如果要分批整理，给出 15 分钟内可完成的第一批动作。",
      "不要臆造不存在的文件，只基于清单回答。",
    ].join("\n"),
  });
}
