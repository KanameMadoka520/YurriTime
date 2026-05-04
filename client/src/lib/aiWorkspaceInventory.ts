import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  AI_WORKSPACE_ASSET_KINDS,
  formatAiWorkspaceAssetKindLabel,
  summarizeAiWorkspaceAssets,
  type AiWorkspaceAssetKind,
  type AiWorkspaceAssets,
} from "./aiWorkspace";

type AiWorkspaceInventoryInput = {
  assets: AiWorkspaceAssets;
  generatedAt?: Date | string | null;
  now?: Date | string | null;
  staleMemoryMs?: number | null;
};

type AiWorkspaceKindInventory = {
  kind: AiWorkspaceAssetKind;
  label: string;
  count: number;
  capacity: number;
  usageRate: number;
};

type AiWorkspaceDuplicateGroup = {
  kind: AiWorkspaceAssetKind;
  label: string;
  title: string;
  count: number;
};

type AiWorkspaceInventory = {
  total: number;
  kindInventory: AiWorkspaceKindInventory[];
  emptyKinds: AiWorkspaceKindInventory[];
  nearCapacityKinds: AiWorkspaceKindInventory[];
  duplicateTitleGroups: AiWorkspaceDuplicateGroup[];
  pinnedMemoryCount: number;
  archivedMemoryCount: number;
  staleMemoryCards: AiWorkspaceAssets["memoryCards"];
  untaggedMemoryCards: AiWorkspaceAssets["memoryCards"];
  recommendations: string[];
};

const ASSET_KIND_CAPACITY = {
  draftInboxItems: 24,
  promptPresets: 24,
  previewTemplates: 24,
  runRecipes: 24,
  memoryCards: 48,
} satisfies Record<AiWorkspaceAssetKind, number>;

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvLine(values: readonly unknown[]) {
  return values.map(csvEscape).join(",");
}

function formatGeneratedAt(value: Date | string | null | undefined) {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date().toISOString()
    : date.toISOString();
}

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function normalizeTitle(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function getAssetTitles(kind: AiWorkspaceAssetKind, assets: AiWorkspaceAssets) {
  switch (kind) {
    case "draftInboxItems":
      return assets.draftInboxItems.map(item => item.title);
    case "promptPresets":
      return assets.promptPresets.map(item => item.title);
    case "previewTemplates":
      return assets.previewTemplates.map(item => item.title);
    case "runRecipes":
      return assets.runRecipes.map(item => item.title);
    case "memoryCards":
      return assets.memoryCards.map(item => item.title);
  }
}

function buildDuplicateTitleGroups(assets: AiWorkspaceAssets) {
  const groups: AiWorkspaceDuplicateGroup[] = [];

  for (const kind of AI_WORKSPACE_ASSET_KINDS) {
    const titles = getAssetTitles(kind, assets);
    const countByTitle = new Map<string, { title: string; count: number }>();
    for (const title of titles) {
      const key = normalizeTitle(title);
      if (!key) continue;
      const current = countByTitle.get(key) ?? {
        title: title.trim(),
        count: 0,
      };
      current.count += 1;
      countByTitle.set(key, current);
    }

    for (const item of Array.from(countByTitle.values())) {
      if (item.count > 1) {
        groups.push({
          kind,
          label: formatAiWorkspaceAssetKindLabel(kind),
          title: item.title,
          count: item.count,
        });
      }
    }
  }

  return groups.sort(
    (left, right) =>
      right.count - left.count ||
      left.label.localeCompare(right.label) ||
      left.title.localeCompare(right.title)
  );
}

export function buildAiWorkspaceInventory(
  input: AiWorkspaceInventoryInput
): AiWorkspaceInventory {
  const summary = summarizeAiWorkspaceAssets(input.assets);
  const now = toTime(input.now ?? new Date());
  const staleMemoryMs = input.staleMemoryMs ?? 30 * 24 * 60 * 60 * 1000;
  const kindInventory = AI_WORKSPACE_ASSET_KINDS.map(kind => {
    const count = summary[kind];
    const capacity = ASSET_KIND_CAPACITY[kind];
    return {
      kind,
      label: formatAiWorkspaceAssetKindLabel(kind),
      count,
      capacity,
      usageRate: count / capacity,
    };
  });
  const staleMemoryCards = input.assets.memoryCards.filter(card => {
    if (card.archived) return false;
    const baseTime = toTime(card.lastReviewedAt ?? card.updatedAt);
    return baseTime > 0 && now - baseTime >= staleMemoryMs;
  });
  const untaggedMemoryCards = input.assets.memoryCards.filter(
    card => card.tags.length === 0
  );
  const duplicateTitleGroups = buildDuplicateTitleGroups(input.assets);
  const emptyKinds = kindInventory.filter(item => item.count === 0);
  const nearCapacityKinds = kindInventory.filter(item => item.usageRate >= 0.8);
  const pinnedMemoryCount = input.assets.memoryCards.filter(
    card => card.pinned
  ).length;
  const archivedMemoryCount = input.assets.memoryCards.filter(
    card => card.archived
  ).length;
  const recommendations: string[] = [];

  if (summary.total === 0) {
    recommendations.push(
      "先从运行日志或待审批草稿保存第一批配方、提示词或记忆卡片。"
    );
  }
  if (staleMemoryCards.length > 0) {
    recommendations.push(
      `优先复查 ${staleMemoryCards.length} 张长期未复查记忆卡片。`
    );
  }
  if (duplicateTitleGroups.length > 0) {
    recommendations.push(
      `合并或重命名 ${duplicateTitleGroups.length} 组重名资产。`
    );
  }
  if (nearCapacityKinds.length > 0) {
    recommendations.push(
      `清理接近容量上限的资产：${nearCapacityKinds
        .map(item => item.label)
        .join("、")}。`
    );
  }
  if (untaggedMemoryCards.length > 0) {
    recommendations.push(
      `给 ${untaggedMemoryCards.length} 张无标签记忆卡片补充标签。`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      "当前 AI 工作区资产结构稳定，可继续沉淀高价值配方和记忆。"
    );
  }

  return {
    total: summary.total,
    kindInventory,
    emptyKinds,
    nearCapacityKinds,
    duplicateTitleGroups,
    pinnedMemoryCount,
    archivedMemoryCount,
    staleMemoryCards,
    untaggedMemoryCards,
    recommendations,
  };
}

export function formatAiWorkspaceInventoryMarkdown(
  input: AiWorkspaceInventoryInput
) {
  const inventory = buildAiWorkspaceInventory(input);
  const lines = [
    "# YurriTime AI 工作区资产体检",
    "",
    `- 资产总数：${inventory.total}`,
    `- 置顶记忆：${inventory.pinnedMemoryCount}`,
    `- 归档记忆：${inventory.archivedMemoryCount}`,
    `- 长期未复查记忆：${inventory.staleMemoryCards.length}`,
    `- 无标签记忆：${inventory.untaggedMemoryCards.length}`,
    `- 重名资产组：${inventory.duplicateTitleGroups.length}`,
    `- 接近容量类型：${inventory.nearCapacityKinds.length}`,
    `- 生成时间：${formatGeneratedAt(input.generatedAt)}`,
    "",
    "## 类型容量",
    ...inventory.kindInventory.map(
      item =>
        `- ${item.label}：${item.count}/${item.capacity}（${Math.round(
          item.usageRate * 100
        )}%）`
    ),
    "",
    "## 建议",
    ...inventory.recommendations.map(item => `- ${item}`),
  ];

  if (inventory.duplicateTitleGroups.length > 0) {
    lines.push(
      "",
      "## 重名资产",
      ...inventory.duplicateTitleGroups.map(
        item => `- ${item.label} · ${item.title} × ${item.count}`
      )
    );
  }

  if (inventory.staleMemoryCards.length > 0) {
    lines.push(
      "",
      "## 待复查记忆",
      ...inventory.staleMemoryCards
        .slice(0, 12)
        .map(card => `- ${card.title} · ${card.updatedAt}`)
    );
  }

  return lines.join("\n");
}

export function formatAiWorkspaceInventoryCsv(
  input: AiWorkspaceInventoryInput
) {
  const inventory = buildAiWorkspaceInventory(input);
  return [
    csvLine(["category", "key", "label", "count", "capacity", "usageRate"]),
    ...inventory.kindInventory.map(item =>
      csvLine([
        "kind",
        item.kind,
        item.label,
        item.count,
        item.capacity,
        item.usageRate,
      ])
    ),
    ...inventory.duplicateTitleGroups.map(item =>
      csvLine(["duplicate", item.kind, item.title, item.count, "", ""])
    ),
    ...inventory.staleMemoryCards.map(card =>
      csvLine(["stale-memory", card.id, card.title, 1, "", ""])
    ),
  ].join("\n");
}

export function buildAiWorkspaceInventoryReviewHref(
  input: AiWorkspaceInventoryInput
) {
  const inventory = buildAiWorkspaceInventory(input);
  const draftText = [
    "请整理 YurriTime AI 工作区资产，目标是生成一份可执行的资产清理、复用和沉淀建议。",
    `资产总数：${inventory.total}`,
    "类型容量：",
    inventory.kindInventory
      .map(item => `- ${item.label} ${item.count}/${item.capacity}`)
      .join("\n"),
    "当前建议：",
    inventory.recommendations.map(item => `- ${item}`).join("\n"),
    "重名资产：",
    inventory.duplicateTitleGroups.length > 0
      ? inventory.duplicateTitleGroups
          .slice(0, 12)
          .map(item => `- ${item.label} · ${item.title} × ${item.count}`)
          .join("\n")
      : "- 无",
    "待复查记忆：",
    inventory.staleMemoryCards.length > 0
      ? inventory.staleMemoryCards
          .slice(0, 12)
          .map(card => `- ${card.title} · ${card.summary}`)
          .join("\n")
      : "- 无",
    "请输出：1）哪些资产该保留；2）哪些应合并/重命名/删除；3）哪些记忆要复查；4）下一步应该沉淀哪些提示词、配方或模板。",
  ].join("\n");

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText,
  });
}
