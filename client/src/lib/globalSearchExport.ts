import { buildAiAssistantHref } from "./aiAssistantRoute";
import type { GlobalSearchSection } from "./globalSearch";

function escapeCsvCell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function normalizeQuery(value: string) {
  return value.trim();
}

function flattenSearchItems(sections: readonly GlobalSearchSection[]) {
  return sections.flatMap(section =>
    section.items.map(item => ({
      sectionKey: section.key,
      sectionTitle: section.title,
      id: item.id,
      kind: item.kind,
      title: item.title,
      subtitle: item.subtitle,
      href: item.href,
      badge: item.badge,
      actions: item.actions?.map(action => action.label) ?? [],
    }))
  );
}

export function formatGlobalSearchSummaryMarkdown(input: {
  query: string;
  sections: readonly GlobalSearchSection[];
  totalCount: number;
  activeSectionTitle?: string | null;
}) {
  const query = normalizeQuery(input.query);
  const sectionsWithItems = input.sections.filter(
    section => section.items.length > 0
  );
  const flattened = flattenSearchItems(input.sections);

  return [
    "# YurriTime 搜索结果摘要",
    "",
    `- 关键词：${query || "未输入"}`,
    ...(input.activeSectionTitle
      ? [`- 当前分组：${input.activeSectionTitle}`]
      : []),
    `- 结果总数：${input.totalCount} 条`,
    `- 分组数：${sectionsWithItems.length} 个`,
    ...sectionsWithItems.map(
      section => `- ${section.title}：${section.items.length} 条`
    ),
    "",
    "## 重点结果",
    ...(flattened.length > 0
      ? flattened.slice(0, 12).map((item, index) => {
          const actionLabel = item.actions.length
            ? ` · 动作：${item.actions.join(" / ")}`
            : "";
          return `${index + 1}. [${item.title}](${item.href}) · ${item.sectionTitle} · ${item.badge}${item.subtitle ? ` · ${item.subtitle}` : ""}${actionLabel}`;
        })
      : ["- 当前没有匹配结果。"]),
  ].join("\n");
}

export function buildGlobalSearchAiSummaryHref(input: {
  query: string;
  sections: readonly GlobalSearchSection[];
  totalCount: number;
}) {
  const summaryMarkdown = formatGlobalSearchSummaryMarkdown(input);
  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请基于下面的 YurriTime 搜索结果摘要，生成可执行的整理建议。",
      "",
      summaryMarkdown,
      "",
      "请输出：",
      "1. 当前搜索结果最关键的模式或风险。",
      "2. 最值得继续打开的结果，按优先级排序。",
      "3. 哪些结果应该转成记录、模板或待办。",
      "4. 如果要继续探索，下一步应该搜什么或打开什么。",
      "不要臆造没有出现的内容，只基于摘要回答。",
    ].join("\n"),
  });
}

export function formatGlobalSearchResultsCsv(input: {
  query: string;
  sections: readonly GlobalSearchSection[];
  totalCount: number;
}) {
  const rows = flattenSearchItems(input.sections).map(item => [
    item.sectionTitle,
    item.kind,
    item.title,
    item.subtitle,
    item.badge,
    item.href,
    item.actions.join(" / "),
  ]);

  return [
    ["section", "kind", "title", "subtitle", "badge", "href", "actions"],
    ...rows,
  ]
    .map(row => row.map(cell => escapeCsvCell(cell)).join(","))
    .join("\n");
}
