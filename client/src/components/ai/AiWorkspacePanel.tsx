import { useMemo, useRef, useState } from "react";
import type { AiPreview, AiRunRecord } from "@shared/ai";
import type { AutomationRule } from "@shared/automation";
import type { AiMemoryCard } from "@shared/aiMemory";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatFeatureLabel, formatRunTime } from "@/lib/aiDisplay";
import {
  describeAutomationRuleForMemoryCard,
  formatAutomationFeatureLabel,
} from "@/lib/aiAutomationDisplay";
import {
  canCreateAutomationRuleFromRecipe,
  createAutomationRuleFromMemoryCard,
  listMemoryAutomationTags,
} from "@/lib/aiAutomationRecipes";
import {
  parseAiRunReplayPlan,
  summarizeAiRunReplayPlan,
} from "@/lib/aiRunReplay";
import type {
  AiWorkspaceAssetKind,
  AiWorkspaceAssets,
  AiWorkspaceImportHistoryItem,
  AiWorkspaceImportProfile,
  AiMemoryBulkAction,
  AiMemoryFollowUpSuggestion,
  AiMemoryManagementSuggestion,
  AiMemoryReviewSuggestion,
  AiMemoryTimelineItem,
  AiPreviewTemplate,
  AiMemorySuggestion,
  AiPromptPreset,
  AiPromptPresetTarget,
  AiRunRecipe,
} from "@/lib/aiWorkspace";
import {
  AI_WORKSPACE_ASSET_KINDS,
  compareAiWorkspaceImport,
  formatAiWorkspaceAssetKindLabel,
  formatAiWorkspaceImportHistorySummary,
  formatAiWorkspaceImportProfileScope,
  formatAiWorkspaceImportSourceLabel,
  formatAiMemoryCardAsMarkdown,
  getAiWorkspaceImportHistoryReplaySelection,
  listNonEmptyAiWorkspaceAssetKinds,
  pickAiWorkspaceAssets,
  formatPromptPresetTarget,
  parseAiWorkspaceImportPayload,
  parseAiMemoryTags,
  serializeAiMemoryCardForExport,
  serializeAiWorkspaceExportBundle,
  summarizeAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import {
  buildAiWorkspaceInventory,
  buildAiWorkspaceInventoryReviewHref,
  formatAiWorkspaceInventoryCsv,
  formatAiWorkspaceInventoryMarkdown,
} from "@/lib/aiWorkspaceInventory";
import {
  Archive,
  Bot,
  Check,
  Copy,
  Brain,
  BookTemplate,
  Clock3,
  Download,
  NotebookPen,
  Pencil,
  Pin,
  Play,
  RefreshCw,
  Trash2,
  Upload,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";

type AiWorkspacePanelProps = {
  runRecipes: AiRunRecipe[];
  promptPresets: AiPromptPreset[];
  previewTemplates: AiPreviewTemplate[];
  memoryCards: AiMemoryCard[];
  memorySuggestions: AiMemorySuggestion[];
  memoryManagementSuggestions: AiMemoryManagementSuggestion[];
  memoryReviewSuggestions: AiMemoryReviewSuggestion[];
  memoryFollowUpSuggestions: AiMemoryFollowUpSuggestion[];
  memoryTimelineItems: AiMemoryTimelineItem[];
  workspaceAssets: AiWorkspaceAssets;
  automationRules: AutomationRule[];
  runs: AiRunRecord[];
  isRunningRecipe: boolean;
  isCreatingAutomationRule: boolean;
  isSavingWorkspaceAssets: boolean;
  canApplyTemplate: boolean;
  isApplyingTemplate: boolean;
  onApplyRunRecipe: (recipe: AiRunRecipe) => void;
  onRunRecipe: (recipe: AiRunRecipe) => void;
  onCreateAutomationRule: (recipe: AiRunRecipe) => void;
  onOpenAutomationRuleEditor: (recipe: AiRunRecipe) => void;
  onDeleteRunRecipe: (id: string) => void;
  onApplyPromptPreset: (preset: AiPromptPreset) => void;
  onDeletePromptPreset: (id: string) => void;
  onApplyPreviewTemplate: (template: AiPreviewTemplate) => void;
  onDeletePreviewTemplate: (id: string) => void;
  onApplyMemoryCard: (card: AiMemoryCard) => void;
  onOpenRun: (runId: string) => void;
  onToggleMemoryCardPinned: (id: string) => void;
  onToggleMemoryCardArchived: (id: string) => void;
  onDeleteMemoryCard: (id: string) => void;
  onUpdateMemoryCardTags: (
    id: string,
    tags: string[]
  ) => Promise<unknown> | unknown;
  onApplyMemoryBulkAction: (input: {
    cardIds: string[];
    action: AiMemoryBulkAction;
  }) => Promise<unknown> | unknown;
  onReviewMemoryCard: (card: AiMemoryCard) => void;
  onMarkMemoryCardReviewed: (cardId: string) => Promise<unknown> | unknown;
  onApplyMemoryToPlanning: (card: AiMemoryCard) => void;
  onApplyMemoryToWorkflow: (card: AiMemoryCard) => void;
  onApplyMemoryToRecordPreview: (
    card: AiMemoryCard
  ) => Promise<unknown> | unknown;
  onCreateMemoryAutomationRule: (input: {
    cardId: string;
    rule: AutomationRule;
  }) => Promise<unknown> | unknown;
  onOpenMemoryAutomationRuleEditor: (input: {
    cardId: string;
    rule: AutomationRule;
  }) => void;
  onApplyMemoryManagementSuggestion: (
    suggestion: AiMemoryManagementSuggestion
  ) => void;
  onApplyAllMemoryManagementSuggestions: (
    suggestions: AiMemoryManagementSuggestion[]
  ) => Promise<unknown> | unknown;
  onSaveMemorySuggestion: (suggestion: AiMemorySuggestion) => void;
  workspaceImportProfiles: AiWorkspaceImportProfile[];
  workspaceImportHistory: AiWorkspaceImportHistoryItem[];
  onImportWorkspaceAssets: (input: {
    assets: AiWorkspaceAssets;
    mode: "merge" | "replace";
    selectedKinds: AiWorkspaceAssetKind[];
    fileName?: string;
    source?: "workspace-bundle" | "workspace-assets" | "data-safety-export";
  }) => Promise<unknown> | unknown;
  onSaveWorkspaceImportProfile: (input: {
    title: string;
    selectedKinds: AiWorkspaceAssetKind[];
    mode: "merge" | "replace";
    profileId?: string;
  }) => Promise<unknown> | unknown;
  onDeleteWorkspaceImportProfile: (
    profileId: string
  ) => Promise<unknown> | unknown;
  onTrimWorkspaceImportHistory: (limit: number) => Promise<unknown> | unknown;
  onClearWorkspaceImportHistory: () => Promise<unknown> | unknown;
};

function summarizeOperations(preview: AiPreview) {
  if (preview.operations.length === 0) {
    return "无结构化操作";
  }

  const counts = new Map<string, number>();
  for (const operation of preview.operations) {
    counts.set(operation.kind, (counts.get(operation.kind) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([kind, count]) => `${kind} × ${count}`)
    .join(" · ");
}

function groupPromptPresetsByTarget(promptPresets: AiPromptPreset[]) {
  const groups = new Map<
    AiPromptPresetTarget,
    { target: AiPromptPresetTarget; items: AiPromptPreset[] }
  >();

  for (const preset of promptPresets) {
    const group = groups.get(preset.target) ?? {
      target: preset.target,
      items: [],
    };
    group.items.push(preset);
    groups.set(preset.target, group);
  }

  return Array.from(groups.values());
}

function formatWorkspaceImportChangeLabel(
  change: "added" | "imported-wins" | "current-wins" | "removed"
) {
  switch (change) {
    case "added":
      return "新增";
    case "imported-wins":
      return "导入覆盖";
    case "current-wins":
      return "保留当前";
    case "removed":
      return "将被移除";
  }
}

export function AiWorkspacePanel({
  runRecipes,
  promptPresets,
  previewTemplates,
  memoryCards,
  memorySuggestions,
  memoryManagementSuggestions,
  memoryReviewSuggestions,
  memoryFollowUpSuggestions,
  memoryTimelineItems,
  workspaceAssets,
  automationRules,
  runs,
  isRunningRecipe,
  isCreatingAutomationRule,
  isSavingWorkspaceAssets,
  canApplyTemplate,
  isApplyingTemplate,
  onApplyRunRecipe,
  onRunRecipe,
  onCreateAutomationRule,
  onOpenAutomationRuleEditor,
  onDeleteRunRecipe,
  onApplyPromptPreset,
  onDeletePromptPreset,
  onApplyPreviewTemplate,
  onDeletePreviewTemplate,
  onApplyMemoryCard,
  onOpenRun,
  onToggleMemoryCardPinned,
  onToggleMemoryCardArchived,
  onDeleteMemoryCard,
  onUpdateMemoryCardTags,
  onApplyMemoryBulkAction,
  onReviewMemoryCard,
  onMarkMemoryCardReviewed,
  onApplyMemoryToPlanning,
  onApplyMemoryToWorkflow,
  onApplyMemoryToRecordPreview,
  onCreateMemoryAutomationRule,
  onOpenMemoryAutomationRuleEditor,
  onApplyMemoryManagementSuggestion,
  onApplyAllMemoryManagementSuggestions,
  onSaveMemorySuggestion,
  workspaceImportProfiles,
  workspaceImportHistory,
  onImportWorkspaceAssets,
  onSaveWorkspaceImportProfile,
  onDeleteWorkspaceImportProfile,
  onTrimWorkspaceImportHistory,
  onClearWorkspaceImportHistory,
}: AiWorkspacePanelProps) {
  const promptGroups = groupPromptPresetsByTarget(promptPresets);
  const workspaceImportFileInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceImportReadSequenceRef = useRef(0);
  const [selectedMemoryCardIds, setSelectedMemoryCardIds] = useState<string[]>(
    []
  );
  const [tagEditorState, setTagEditorState] = useState<{
    cardId: string;
    value: string;
  } | null>(null);
  const [memoryRuleDialogState, setMemoryRuleDialogState] = useState<{
    card: AiMemoryCard;
    selectedTag: string;
  } | null>(null);
  const [workspaceImportDialogOpen, setWorkspaceImportDialogOpen] =
    useState(false);
  const [workspaceImportMode, setWorkspaceImportMode] = useState<
    "merge" | "replace"
  >("merge");
  const [selectedWorkspaceImportKinds, setSelectedWorkspaceImportKinds] =
    useState<AiWorkspaceAssetKind[]>(() => [...AI_WORKSPACE_ASSET_KINDS]);
  const [workspaceImportProfileTitle, setWorkspaceImportProfileTitle] =
    useState("");
  const [editingWorkspaceImportProfileId, setEditingWorkspaceImportProfileId] =
    useState<string | null>(null);
  const [showOnlyChangedImportDiffs, setShowOnlyChangedImportDiffs] =
    useState(true);
  const [expandedImportDiffKeys, setExpandedImportDiffKeys] = useState<
    string[]
  >([]);
  const [workspaceImportState, setWorkspaceImportState] = useState<{
    fileName: string;
    importedAt: string | null;
    sourceKey: "workspace-bundle" | "workspace-assets" | "data-safety-export";
    source: string;
    assets: AiWorkspaceAssets;
    availableKinds: AiWorkspaceAssetKind[];
  } | null>(null);
  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  const workspaceAssetSummary = useMemo(
    () => summarizeAiWorkspaceAssets(workspaceAssets),
    [workspaceAssets]
  );
  const workspaceInventory = useMemo(
    () => buildAiWorkspaceInventory({ assets: workspaceAssets }),
    [workspaceAssets]
  );
  const workspaceInventoryMarkdown = useMemo(
    () =>
      formatAiWorkspaceInventoryMarkdown({
        assets: workspaceAssets,
      }),
    [workspaceAssets]
  );
  const workspaceInventoryCsv = useMemo(
    () =>
      formatAiWorkspaceInventoryCsv({
        assets: workspaceAssets,
      }),
    [workspaceAssets]
  );
  const workspaceInventoryHref = useMemo(
    () =>
      buildAiWorkspaceInventoryReviewHref({
        assets: workspaceAssets,
      }),
    [workspaceAssets]
  );
  const sortedMemoryCards = [...memoryCards].sort(
    (left, right) =>
      Number(right.pinned) - Number(left.pinned) ||
      Number(left.archived) - Number(right.archived) ||
      right.updatedAt.localeCompare(left.updatedAt)
  );
  const selectedMemoryCards = useMemo(
    () =>
      sortedMemoryCards.filter(card => selectedMemoryCardIds.includes(card.id)),
    [selectedMemoryCardIds, sortedMemoryCards]
  );
  const dueReviewCardIds = useMemo(
    () => new Set(memoryReviewSuggestions.map(item => item.cardId)),
    [memoryReviewSuggestions]
  );
  const hasAssets =
    runRecipes.length > 0 ||
    promptPresets.length > 0 ||
    previewTemplates.length > 0 ||
    memoryCards.length > 0;
  const memoryRuleTags = useMemo(
    () =>
      memoryRuleDialogState
        ? listMemoryAutomationTags(memoryRuleDialogState.card)
        : [],
    [memoryRuleDialogState]
  );
  const previewMemoryRule = useMemo(
    () =>
      memoryRuleDialogState
        ? createAutomationRuleFromMemoryCard(memoryRuleDialogState.card, {
            tag: memoryRuleDialogState.selectedTag,
          })
        : null,
    [memoryRuleDialogState]
  );
  const detailCard =
    detailCardId != null
      ? (memoryCards.find(card => card.id === detailCardId) ?? null)
      : null;
  const detailTimelineItems = useMemo(
    () =>
      detailCard
        ? memoryTimelineItems.filter(item => item.cardId === detailCard.id)
        : [],
    [detailCard, memoryTimelineItems]
  );
  const detailSourceRun = useMemo(
    () =>
      detailCard?.sourceRunId
        ? (runs.find(run => run.id === detailCard.sourceRunId) ?? null)
        : null,
    [detailCard, runs]
  );
  const detailRelatedRuns = useMemo(() => {
    if (!detailCard) return [];

    return runs
      .filter(
        run =>
          run.feature === detailCard.sourceFeature ||
          (detailCard.sourceRunId != null && run.id === detailCard.sourceRunId)
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, 4);
  }, [detailCard, runs]);
  const detailRelatedRules = useMemo(() => {
    if (!detailCard) return [];

    return automationRules
      .map(rule => ({
        rule,
        relation: describeAutomationRuleForMemoryCard(rule, detailCard),
      }))
      .filter(item => item.relation.isRelated)
      .sort(
        (left, right) =>
          right.relation.relevanceScore - left.relation.relevanceScore ||
          Number(right.rule.enabled) - Number(left.rule.enabled) ||
          right.rule.updatedAt.localeCompare(left.rule.updatedAt)
      )
      .slice(0, 6);
  }, [automationRules, detailCard]);
  const detailCardExportContent = useMemo(
    () =>
      detailCard
        ? {
            markdown: formatAiMemoryCardAsMarkdown(detailCard),
            json: serializeAiMemoryCardForExport(detailCard),
          }
        : null,
    [detailCard]
  );
  const selectedWorkspaceImportAssets = useMemo(
    () =>
      workspaceImportState
        ? pickAiWorkspaceAssets(
            workspaceImportState.assets,
            selectedWorkspaceImportKinds
          )
        : null,
    [selectedWorkspaceImportKinds, workspaceImportState]
  );
  const importedWorkspaceAssetSummary = useMemo(
    () =>
      selectedWorkspaceImportAssets
        ? summarizeAiWorkspaceAssets(selectedWorkspaceImportAssets)
        : null,
    [selectedWorkspaceImportAssets]
  );
  const workspaceImportDiff = useMemo(
    () =>
      workspaceImportState
        ? compareAiWorkspaceImport(
            workspaceAssets,
            workspaceImportState.assets,
            selectedWorkspaceImportKinds,
            workspaceImportMode
          )
        : [],
    [
      selectedWorkspaceImportKinds,
      workspaceAssets,
      workspaceImportMode,
      workspaceImportState,
    ]
  );
  const visibleWorkspaceImportDiff = useMemo(
    () =>
      (showOnlyChangedImportDiffs
        ? workspaceImportDiff.filter(item => item.hasChanges)
        : workspaceImportDiff
      ).sort(
        (left, right) =>
          Number(right.hasChanges) - Number(left.hasChanges) ||
          right.addedCount +
            right.importedWinCount +
            right.removedCount -
            (left.addedCount + left.importedWinCount + left.removedCount)
      ),
    [showOnlyChangedImportDiffs, workspaceImportDiff]
  );

  const handleCopyMemoryText = async (label: string, value: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = value;
        textarea.setAttribute("readonly", "true");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();

        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!copied) {
          throw new Error("copy failed");
        }
      }

      toast.success(`已复制${label}`);
    } catch {
      toast.error(`复制${label}失败`);
    }
  };

  const handleDownloadMemoryExport = (
    card: AiMemoryCard,
    format: "md" | "json",
    content: string
  ) => {
    const safeTitle =
      card.title
        .trim()
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, "-")
        .slice(0, 48) || "memory-card";
    const datePart = (card.updatedAt || card.createdAt).slice(0, 10);
    const fileName = `yurritime-memory-${datePart}-${safeTitle}.${format}`;
    const blob = new Blob([content], {
      type:
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast.success(`已导出 ${fileName}`);
  };

  const toggleSelectedMemoryCard = (cardId: string, checked: boolean) => {
    setSelectedMemoryCardIds(current =>
      checked
        ? current.includes(cardId)
          ? current
          : [...current, cardId]
        : current.filter(id => id !== cardId)
    );
  };

  const handleApplyMemoryBulkAction = async (action: AiMemoryBulkAction) => {
    if (selectedMemoryCardIds.length === 0) return;
    await onApplyMemoryBulkAction({
      cardIds: selectedMemoryCardIds,
      action,
    });
    setSelectedMemoryCardIds([]);
  };

  const handleSaveTagEditor = async () => {
    if (!tagEditorState) return;
    await onUpdateMemoryCardTags(
      tagEditorState.cardId,
      parseAiMemoryTags(tagEditorState.value)
    );
    setTagEditorState(null);
  };

  const openMemoryRuleDialog = (card: AiMemoryCard) => {
    const tags = listMemoryAutomationTags(card);
    if (tags.length === 0) return;
    setMemoryRuleDialogState({
      card,
      selectedTag: tags[0],
    });
  };

  const handleCreateMemoryRule = async (mode: "save" | "edit") => {
    if (!previewMemoryRule || !memoryRuleDialogState) return;

    if (mode === "edit") {
      onOpenMemoryAutomationRuleEditor({
        cardId: memoryRuleDialogState.card.id,
        rule: previewMemoryRule,
      });
    } else {
      await onCreateMemoryAutomationRule({
        cardId: memoryRuleDialogState.card.id,
        rule: previewMemoryRule,
      });
    }

    setMemoryRuleDialogState(null);
  };

  const handleDownloadWorkspaceExport = () => {
    const datePart = new Date().toISOString().slice(0, 10);
    const fileName = `yurritime-ai-workspace-${datePart}.json`;
    const blob = new Blob([serializeAiWorkspaceExportBundle(workspaceAssets)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast.success("AI 工作区已导出");
  };

  const handleDownloadWorkspaceInventory = (format: "md" | "csv") => {
    const datePart = new Date().toISOString().slice(0, 10);
    const fileName = `yurritime-ai-workspace-inventory-${datePart}.${format}`;
    const content =
      format === "md" ? workspaceInventoryMarkdown : workspaceInventoryCsv;
    const blob = new Blob([content], {
      type:
        format === "md"
          ? "text/markdown;charset=utf-8"
          : "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast.success(`已导出 ${fileName}`);
  };

  const resetWorkspaceImportSelection = () => {
    setWorkspaceImportState(null);
    setWorkspaceImportMode("merge");
    setSelectedWorkspaceImportKinds([...AI_WORKSPACE_ASSET_KINDS]);
    setWorkspaceImportProfileTitle("");
    setEditingWorkspaceImportProfileId(null);
    setShowOnlyChangedImportDiffs(true);
    setExpandedImportDiffKeys([]);
    if (workspaceImportFileInputRef.current) {
      workspaceImportFileInputRef.current.value = "";
    }
  };

  const handleWorkspaceImportFile = async (file: File | null) => {
    const readSequence = workspaceImportReadSequenceRef.current + 1;
    workspaceImportReadSequenceRef.current = readSequence;
    const importMode = workspaceImportMode;

    setWorkspaceImportState(null);
    setSelectedWorkspaceImportKinds([]);
    setExpandedImportDiffKeys([]);

    if (!file) return;

    try {
      const text = await file.text();
      if (workspaceImportReadSequenceRef.current !== readSequence) {
        return;
      }
      const parsed = parseAiWorkspaceImportPayload(text);
      const selectedKinds = listNonEmptyAiWorkspaceAssetKinds(parsed.assets);
      const diffItems = compareAiWorkspaceImport(
        workspaceAssets,
        parsed.assets,
        selectedKinds,
        importMode
      );
      if (workspaceImportReadSequenceRef.current !== readSequence) {
        return;
      }
      setWorkspaceImportState({
        fileName: file.name,
        importedAt: parsed.exportedAt,
        sourceKey: parsed.source,
        source: formatAiWorkspaceImportSourceLabel(parsed.source),
        assets: parsed.assets,
        availableKinds: parsed.availableKinds,
      });
      setSelectedWorkspaceImportKinds(selectedKinds);
      setExpandedImportDiffKeys(
        diffItems.filter(item => item.hasChanges).map(item => item.key)
      );
      setWorkspaceImportDialogOpen(true);
    } catch (error) {
      if (workspaceImportReadSequenceRef.current !== readSequence) {
        return;
      }
      toast.error(error instanceof Error ? error.message : "解析导入文件失败");
    }
  };

  const handleConfirmWorkspaceImport = async () => {
    if (!workspaceImportState || !selectedWorkspaceImportAssets) {
      toast.error("请先选择一个导入文件");
      return;
    }

    const normalizedSelectedKinds = getAiWorkspaceImportHistoryReplaySelection(
      {
        mode: workspaceImportMode,
        selectedKinds: selectedWorkspaceImportKinds,
      },
      workspaceImportState.availableKinds
    ).selectedKinds;
    const normalizedSelectedAssets = pickAiWorkspaceAssets(
      workspaceImportState.assets,
      normalizedSelectedKinds
    );

    if (normalizedSelectedKinds.length === 0) {
      toast.error("请至少选择一种要导入的 AI 资产类型");
      return;
    }

    if (
      workspaceImportMode === "merge" &&
      summarizeAiWorkspaceAssets(normalizedSelectedAssets).total === 0
    ) {
      toast.error("当前选择没有可合并的 AI 资产内容");
      return;
    }

    if (
      normalizedSelectedKinds.length !== selectedWorkspaceImportKinds.length
    ) {
      setSelectedWorkspaceImportKinds(normalizedSelectedKinds);
      toast.info("已自动忽略当前导入文件中不存在的 AI 资产类型");
    }

    await onImportWorkspaceAssets({
      assets: workspaceImportState.assets,
      mode: workspaceImportMode,
      selectedKinds: normalizedSelectedKinds,
      fileName: workspaceImportState.fileName,
      source: workspaceImportState.sourceKey,
    });

    setWorkspaceImportDialogOpen(false);
    workspaceImportReadSequenceRef.current += 1;
    resetWorkspaceImportSelection();
  };

  const handleSaveWorkspaceImportProfile = async () => {
    if (selectedWorkspaceImportKinds.length === 0) {
      toast.error("请先选择至少一种资产类型");
      return;
    }

    const title =
      workspaceImportProfileTitle.trim() ||
      `${workspaceImportMode === "replace" ? "替换" : "合并"} · ${selectedWorkspaceImportKinds
        .map(kind => formatAiWorkspaceAssetKindLabel(kind))
        .join(" / ")}`;

    await onSaveWorkspaceImportProfile({
      title,
      selectedKinds: selectedWorkspaceImportKinds,
      mode: workspaceImportMode,
      profileId: editingWorkspaceImportProfileId ?? undefined,
    });
    setWorkspaceImportProfileTitle("");
    setEditingWorkspaceImportProfileId(null);
  };

  const handleApplyWorkspaceImportHistoryItem = (
    item: Pick<AiWorkspaceImportHistoryItem, "mode" | "selectedKinds">
  ) => {
    const replaySelection = getAiWorkspaceImportHistoryReplaySelection(
      item,
      workspaceImportState ? workspaceImportState.availableKinds : undefined
    );
    if (workspaceImportState && replaySelection.selectedKinds.length === 0) {
      toast.error("当前导入文件中没有匹配这条历史记录的 AI 资产类型");
      return;
    }

    if (
      workspaceImportState &&
      replaySelection.selectedKinds.length !== item.selectedKinds.length
    ) {
      toast.info("已忽略当前导入文件中不存在的 AI 资产类型");
    }

    setEditingWorkspaceImportProfileId(null);
    setWorkspaceImportProfileTitle("");
    setWorkspaceImportMode(replaySelection.mode);
    setSelectedWorkspaceImportKinds(replaySelection.selectedKinds);
    setShowOnlyChangedImportDiffs(true);
  };

  const handleApplyWorkspaceImportProfile = (
    profile: Pick<AiWorkspaceImportProfile, "mode" | "selectedKinds">
  ) => {
    const replaySelection = getAiWorkspaceImportHistoryReplaySelection(
      profile,
      workspaceImportState ? workspaceImportState.availableKinds : undefined
    );
    if (workspaceImportState && replaySelection.selectedKinds.length === 0) {
      toast.error("当前导入文件中没有匹配这份方案的 AI 资产类型");
      return;
    }

    if (
      workspaceImportState &&
      replaySelection.selectedKinds.length !== profile.selectedKinds.length
    ) {
      toast.info("已忽略当前导入文件中不存在的 AI 资产类型");
    }

    setEditingWorkspaceImportProfileId(null);
    setWorkspaceImportProfileTitle("");
    setWorkspaceImportMode(replaySelection.mode);
    setSelectedWorkspaceImportKinds(replaySelection.selectedKinds);
    setShowOnlyChangedImportDiffs(true);
  };

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <WandSparkles size={18} className="text-amber-500" />
            AI 资产
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadWorkspaceExport}
              disabled={isSavingWorkspaceAssets}
            >
              <Download />
              导出工作区
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                workspaceImportReadSequenceRef.current += 1;
                workspaceImportFileInputRef.current?.click();
              }}
              disabled={isSavingWorkspaceAssets}
            >
              <Upload />
              导入工作区
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pb-5">
        <input
          ref={workspaceImportFileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={event => {
            const file = event.target.files?.[0] ?? null;
            void handleWorkspaceImportFile(file);
            event.currentTarget.value = "";
          }}
        />

        <div className="rounded-xl border border-border/60 bg-background/30 px-4 py-3 text-sm text-muted-foreground">
          当前 AI
          面板输入会按用户自动保留。你也可以把常用操作保存成运行配方或提示词，把结构化预览存成模板，并在后续直接复用。
          <div className="mt-2 text-xs">
            当前共保存 {workspaceAssetSummary.total} 项 AI 资产：草稿 Inbox{" "}
            {workspaceAssetSummary.draftInboxItems}、提示词{" "}
            {workspaceAssetSummary.promptPresets}、模板{" "}
            {workspaceAssetSummary.previewTemplates}、运行配方{" "}
            {workspaceAssetSummary.runRecipes}、记忆卡片{" "}
            {workspaceAssetSummary.memoryCards}。
          </div>
        </div>

        <div
          className="rounded-xl border border-border/60 bg-background/35 p-4"
          data-testid="ai-workspace-inventory"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-medium">AI 资产体检</p>
              <p className="text-xs leading-5 text-muted-foreground">
                当前资产总数 {workspaceInventory.total} 项，重名资产{" "}
                {workspaceInventory.duplicateTitleGroups.length} 组，
                长期未复查记忆 {workspaceInventory.staleMemoryCards.length} 张，
                接近容量类型 {workspaceInventory.nearCapacityKinds.length} 个。
              </p>
              <p className="text-xs leading-5 text-muted-foreground">
                推荐下一步：{workspaceInventory.recommendations[0]}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  handleCopyMemoryText(
                    "AI 资产体检摘要",
                    workspaceInventoryMarkdown
                  )
                }
              >
                <Copy />
                复制体检摘要
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleDownloadWorkspaceInventory("md")}
              >
                <Download />
                下载 Markdown
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleDownloadWorkspaceInventory("csv")}
              >
                <Download />
                导出 CSV
              </Button>
              <Button asChild size="sm">
                <a href={workspaceInventoryHref}>
                  <Bot />
                  AI 整理资产
                </a>
              </Button>
            </div>
          </div>
        </div>

        {!hasAssets ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
            还没有保存的运行配方、提示词或模板。先在运行日志或待确认草稿里保存，之后就能在这里复用。
          </div>
        ) : null}

        {memoryTimelineItems.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Clock3 size={16} className="text-slate-500" />
              <p className="text-sm font-medium">记忆时间线</p>
            </div>

            <div className="space-y-2">
              {memoryTimelineItems.map(item => {
                const targetCard =
                  memoryCards.find(card => card.id === item.cardId) ?? null;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background/30 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{item.label}</p>
                          <Badge variant="outline">{item.cardTitle}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatRunTime(item.createdAt)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.detail || "无补充说明"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            targetCard && setDetailCardId(targetCard.id)
                          }
                          disabled={!targetCard}
                        >
                          详情
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            targetCard && onApplyMemoryCard(targetCard)
                          }
                          disabled={!targetCard}
                        >
                          <Brain />
                          查看上下文
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            targetCard && onReviewMemoryCard(targetCard)
                          }
                          disabled={!targetCard}
                        >
                          <RefreshCw />
                          再次复查
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {runRecipes.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <RefreshCw size={16} className="text-sky-500" />
              <p className="text-sm font-medium">运行配方</p>
            </div>

            <Accordion type="multiple" className="space-y-3">
              {runRecipes.map(recipe => {
                const replayPlan = parseAiRunReplayPlan(recipe);
                const canCreateAutomation =
                  canCreateAutomationRuleFromRecipe(recipe);

                return (
                  <AccordionItem
                    key={recipe.id}
                    value={recipe.id}
                    className="rounded-xl border border-border/60 bg-background/30 px-4"
                  >
                    <AccordionTrigger className="py-3 hover:no-underline">
                      <div className="flex flex-wrap items-center gap-2 text-left">
                        <span className="text-sm font-medium">
                          {recipe.title}
                        </span>
                        <Badge variant="outline">
                          {formatFeatureLabel(recipe.feature)}
                        </Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3 pb-4">
                      <p className="text-sm text-muted-foreground">
                        {replayPlan
                          ? summarizeAiRunReplayPlan(replayPlan)
                          : recipe.inputText}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        保存于 {formatRunTime(recipe.createdAt)}
                      </p>
                      <pre className="whitespace-pre-wrap rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                        {recipe.inputText}
                      </pre>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onApplyRunRecipe(recipe)}
                        >
                          填入面板
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => onRunRecipe(recipe)}
                          disabled={isRunningRecipe}
                        >
                          <Play />
                          立即运行
                        </Button>
                        {canCreateAutomation ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => onCreateAutomationRule(recipe)}
                              disabled={isCreatingAutomationRule}
                            >
                              <RefreshCw />
                              生成规则
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => onOpenAutomationRuleEditor(recipe)}
                            >
                              <NotebookPen />
                              编辑后生成
                            </Button>
                          </>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onDeleteRunRecipe(recipe.id)}
                        >
                          <Trash2 />
                          删除
                        </Button>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </div>
        ) : null}

        {memoryReviewSuggestions.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <RefreshCw size={16} className="text-rose-500" />
              <p className="text-sm font-medium">待复查记忆</p>
            </div>

            <div className="space-y-2">
              {memoryReviewSuggestions.map(item => {
                const targetCard =
                  memoryCards.find(card => card.id === item.cardId) ?? null;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background/30 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">
                            {item.cardTitle}
                          </p>
                          <Badge variant="outline">复查提醒</Badge>
                          {item.reviewCount > 0 ? (
                            <Badge variant="outline">
                              已复查 {item.reviewCount} 次
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {item.lastReviewedAt
                            ? `最近复查：${formatRunTime(item.lastReviewedAt)}`
                            : `尚未复查，最近更新：${formatRunTime(item.createdAt)}`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.reason}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            targetCard && onReviewMemoryCard(targetCard)
                          }
                          disabled={!targetCard}
                        >
                          <Brain />
                          发起复查
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void onMarkMemoryCardReviewed(item.cardId)
                          }
                        >
                          <RefreshCw />
                          标记已复查
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {memoryFollowUpSuggestions.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <WandSparkles size={16} className="text-indigo-500" />
              <p className="text-sm font-medium">复查后动作</p>
            </div>

            <div className="space-y-2">
              {memoryFollowUpSuggestions.map(item => {
                const targetCard =
                  memoryCards.find(card => card.id === item.cardId) ?? null;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background/30 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">
                            {item.cardTitle}
                          </p>
                          <Badge variant="outline">
                            {item.action === "planning"
                              ? "转成计划"
                              : item.action === "workflow"
                                ? "转成工作流"
                                : item.action === "automation"
                                  ? "转成规则"
                                  : "生成草稿"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          最近复查：{formatRunTime(item.createdAt)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.reason}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {item.action === "planning" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              targetCard && onApplyMemoryToPlanning(targetCard)
                            }
                            disabled={!targetCard}
                          >
                            <NotebookPen />
                            载入规划
                          </Button>
                        ) : null}
                        {item.action === "workflow" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              targetCard && onApplyMemoryToWorkflow(targetCard)
                            }
                            disabled={!targetCard}
                          >
                            <Play />
                            载入工作流
                          </Button>
                        ) : null}
                        {item.action === "automation" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              targetCard && openMemoryRuleDialog(targetCard)
                            }
                            disabled={!targetCard}
                          >
                            <RefreshCw />
                            生成规则
                          </Button>
                        ) : null}
                        {item.action === "record-preview" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              targetCard &&
                              void onApplyMemoryToRecordPreview(targetCard)
                            }
                            disabled={!targetCard}
                          >
                            <WandSparkles />
                            生成草稿
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {memoryCards.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Brain size={16} className="text-emerald-500" />
              <p className="text-sm font-medium">记忆卡片</p>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    已选 {selectedMemoryCardIds.length} 张记忆卡片
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    其中已置顶{" "}
                    {selectedMemoryCards.filter(card => card.pinned).length}{" "}
                    张，已归档{" "}
                    {selectedMemoryCards.filter(card => card.archived).length}{" "}
                    张。可对所选卡片批量置顶、取消置顶、归档或恢复。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setSelectedMemoryCardIds(
                        sortedMemoryCards.map(card => card.id)
                      )
                    }
                  >
                    全选当前列表
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedMemoryCardIds([])}
                    disabled={selectedMemoryCardIds.length === 0}
                  >
                    清空
                  </Button>
                </div>
              </div>

              {selectedMemoryCardIds.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleApplyMemoryBulkAction("pin")}
                  >
                    <Pin />
                    批量置顶
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleApplyMemoryBulkAction("unpin")}
                  >
                    <Pin />
                    取消置顶
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleApplyMemoryBulkAction("archive")}
                  >
                    <Archive />
                    批量归档
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleApplyMemoryBulkAction("restore")}
                  >
                    <Archive />
                    批量恢复
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              {sortedMemoryCards.map(card => (
                <div
                  key={card.id}
                  className="rounded-xl border border-border/60 bg-background/30 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <Checkbox
                        checked={selectedMemoryCardIds.includes(card.id)}
                        onCheckedChange={checked =>
                          toggleSelectedMemoryCard(card.id, checked === true)
                        }
                      />
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{card.title}</p>
                          <Badge variant="outline">{card.sourceFeature}</Badge>
                          <Badge variant="outline">
                            轨迹 {card.timelineEvents.length}
                          </Badge>
                          {dueReviewCardIds.has(card.id) ? (
                            <Badge variant="outline">待复查</Badge>
                          ) : null}
                          {card.pinned ? (
                            <Badge variant="outline">置顶</Badge>
                          ) : null}
                          {card.archived ? (
                            <Badge variant="outline">已归档</Badge>
                          ) : null}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {card.summary}
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-3 whitespace-pre-wrap">
                          {card.content}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {card.tags.map(tag => (
                            <Badge key={`${card.id}-${tag}`} variant="outline">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          保存于 {formatRunTime(card.createdAt)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {card.lastReviewedAt
                            ? `最近复查 ${formatRunTime(card.lastReviewedAt)}`
                            : "尚未复查"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDetailCardId(card.id)}
                      >
                        详情
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onApplyMemoryCard(card)}
                      >
                        填入问答
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openMemoryRuleDialog(card)}
                        disabled={listMemoryAutomationTags(card).length === 0}
                      >
                        <RefreshCw />
                        生成规则
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setTagEditorState({
                            cardId: card.id,
                            value: card.tags.join(", "),
                          })
                        }
                      >
                        <Pencil />
                        编辑标签
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void onMarkMemoryCardReviewed(card.id)}
                      >
                        <RefreshCw />
                        标记复查
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onToggleMemoryCardPinned(card.id)}
                      >
                        <Pin />
                        {card.pinned ? "取消置顶" : "置顶"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onToggleMemoryCardArchived(card.id)}
                      >
                        <Archive />
                        {card.archived ? "恢复" : "归档"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDeleteMemoryCard(card.id)}
                      >
                        <Trash2 />
                        删除
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <Sheet
          open={detailCard != null}
          onOpenChange={open => {
            if (!open) {
              setDetailCardId(null);
            }
          }}
        >
          <SheetContent side="right" className="w-full sm:max-w-xl">
            {detailCard ? (
              <>
                <SheetHeader className="border-b border-border/60 pb-4">
                  <SheetTitle>{detailCard.title}</SheetTitle>
                  <SheetDescription>{detailCard.summary}</SheetDescription>
                </SheetHeader>

                <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-6">
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Badge variant="outline">{detailCard.sourceFeature}</Badge>
                    <Badge variant="outline">
                      复查 {detailCard.reviewCount} 次
                    </Badge>
                    {detailCard.pinned ? (
                      <Badge variant="outline">置顶</Badge>
                    ) : null}
                    {detailCard.archived ? (
                      <Badge variant="outline">已归档</Badge>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm font-medium">最近状态</p>
                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      <p>创建时间：{formatRunTime(detailCard.createdAt)}</p>
                      <p>最近更新：{formatRunTime(detailCard.updatedAt)}</p>
                      <p>
                        最近复查：
                        {detailCard.lastReviewedAt
                          ? formatRunTime(detailCard.lastReviewedAt)
                          : "尚未复查"}
                      </p>
                    </div>
                  </div>

                  {detailCardExportContent ? (
                    <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                      <p className="text-sm font-medium">导出与速用</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleCopyMemoryText(
                              "摘要",
                              detailCard.summary
                            )
                          }
                        >
                          <Copy />
                          复制摘要
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleCopyMemoryText(
                              "全文",
                              detailCard.content
                            )
                          }
                        >
                          <Copy />
                          复制全文
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleCopyMemoryText(
                              "Markdown",
                              detailCardExportContent.markdown
                            )
                          }
                        >
                          <Copy />
                          复制 Markdown
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleCopyMemoryText(
                              "JSON",
                              detailCardExportContent.json
                            )
                          }
                        >
                          <Copy />
                          复制 JSON
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleDownloadMemoryExport(
                              detailCard,
                              "md",
                              detailCardExportContent.markdown
                            )
                          }
                        >
                          <Download />
                          下载 Markdown
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleDownloadMemoryExport(
                              detailCard,
                              "json",
                              detailCardExportContent.json
                            )
                          }
                        >
                          <Download />
                          下载 JSON
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm font-medium">完整内容</p>
                    <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                      {detailCard.content}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm font-medium">标签</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {detailCard.tags.map(tag => (
                        <Badge
                          key={`${detailCard.id}-detail-${tag}`}
                          variant="outline"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {detailSourceRun ? (
                    <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">来源运行</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatFeatureLabel(detailSourceRun.feature)} ·{" "}
                            {formatRunTime(detailSourceRun.createdAt)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onOpenRun(detailSourceRun.id)}
                        >
                          打开运行
                        </Button>
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground">
                        {detailSourceRun.summary || detailSourceRun.inputText}
                      </p>
                    </div>
                  ) : null}

                  {detailRelatedRules.length > 0 ? (
                    <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                      <p className="text-sm font-medium">关联规则</p>
                      <div className="mt-3 space-y-3">
                        {detailRelatedRules.map(item => (
                          <div
                            key={item.rule.id}
                            className="rounded-lg border border-border/60 bg-background/40 p-3"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium">
                                {item.rule.label}
                              </p>
                              <Badge variant="outline">
                                {formatAutomationFeatureLabel(
                                  item.rule.feature
                                )}
                              </Badge>
                              <Badge variant="outline">
                                {item.rule.enabled ? "启用中" : "已停用"}
                              </Badge>
                            </div>
                            <p className="mt-2 text-sm text-muted-foreground">
                              {item.relation.reason}
                            </p>
                            <p className="mt-2 text-xs text-muted-foreground">
                              条件：{item.relation.conditionSummary}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              调度：{item.relation.scheduleSummary}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              执行内容：{item.relation.objectiveSummary}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {detailRelatedRuns.length > 0 ? (
                    <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                      <p className="text-sm font-medium">相关运行</p>
                      <div className="mt-3 space-y-3">
                        {detailRelatedRuns.map(run => (
                          <div
                            key={run.id}
                            className="rounded-lg border border-border/60 bg-background/40 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium">
                                  {formatFeatureLabel(run.feature)}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {formatRunTime(run.createdAt)}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onOpenRun(run.id)}
                              >
                                打开
                              </Button>
                            </div>
                            <p className="mt-2 text-sm text-muted-foreground">
                              {run.summary || run.inputText}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm font-medium">完整时间线</p>
                    <div className="mt-3 space-y-3">
                      {detailTimelineItems.map(item => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-border/60 bg-background/40 p-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium">{item.label}</p>
                            <Badge variant="outline">{item.eventType}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatRunTime(item.createdAt)}
                          </p>
                          {item.detail ? (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {item.detail}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : null}
          </SheetContent>
        </Sheet>

        {memorySuggestions.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Brain size={16} className="text-sky-500" />
              <p className="text-sm font-medium">建议沉淀</p>
            </div>

            <div className="space-y-2">
              {memorySuggestions.map(item => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border/60 bg-background/30 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{item.title}</p>
                        <Badge variant="outline">{item.featureLabel}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatRunTime(item.createdAt)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.summary}
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onSaveMemorySuggestion(item)}
                    >
                      <Brain />
                      保存为记忆
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {memoryManagementSuggestions.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Archive size={16} className="text-amber-500" />
              <p className="text-sm font-medium">整理建议</p>
            </div>

            {memoryManagementSuggestions.length > 1 ? (
              <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    当前共有 {memoryManagementSuggestions.length}{" "}
                    条整理建议，可一次性执行。
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void onApplyAllMemoryManagementSuggestions(
                        memoryManagementSuggestions
                      )
                    }
                  >
                    <Archive />
                    执行全部建议
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              {memoryManagementSuggestions.map(item => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border/60 bg-background/30 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{item.cardTitle}</p>
                        <Badge variant="outline">
                          {item.action === "pin" ? "建议置顶" : "建议归档"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatRunTime(item.createdAt)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.reason}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.summary}
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onApplyMemoryManagementSuggestion(item)}
                    >
                      {item.action === "pin" ? <Pin /> : <Archive />}
                      {item.action === "pin" ? "按建议置顶" : "按建议归档"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <Dialog
          open={workspaceImportDialogOpen}
          onOpenChange={open => {
            setWorkspaceImportDialogOpen(open);
            if (!open) {
              workspaceImportReadSequenceRef.current += 1;
              resetWorkspaceImportSelection();
            }
          }}
        >
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>导入 AI 工作区</DialogTitle>
              <DialogDescription className="sr-only">
                选择要导入的 AI 资产类型、导入模式与差异预览，然后确认导入。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-xl border border-border/60 bg-background/30 p-4 text-sm text-muted-foreground">
                支持三种文件：AI 工作区导出包、AI 工作区原始
                JSON，以及数据安全页导出的整库备份 JSON。此操作只影响 AI
                工作区资产，不会改动算法训练、日程、睡眠等其他模块。
              </div>

              {workspaceImportState ? (
                <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                  <p className="text-sm font-medium">
                    {workspaceImportState.fileName}
                  </p>
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <p>来源：{workspaceImportState.source}</p>
                    <p>
                      导出时间：
                      {workspaceImportState.importedAt
                        ? formatRunTime(workspaceImportState.importedAt)
                        : "未提供"}
                    </p>
                    {importedWorkspaceAssetSummary ? (
                      <p>
                        将导入 {importedWorkspaceAssetSummary.total}{" "}
                        项资产：草稿 Inbox{" "}
                        {importedWorkspaceAssetSummary.draftInboxItems}
                        、提示词 {importedWorkspaceAssetSummary.promptPresets}
                        、模板 {importedWorkspaceAssetSummary.previewTemplates}
                        、运行配方 {importedWorkspaceAssetSummary.runRecipes}
                        、记忆卡片 {importedWorkspaceAssetSummary.memoryCards}。
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Input
                    type="file"
                    accept="application/json,.json"
                    onChange={event => {
                      const file = event.target.files?.[0] ?? null;
                      void handleWorkspaceImportFile(file);
                      event.currentTarget.value = "";
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    还没有选择文件。你也可以点击上方“导入工作区”重新选择。
                  </p>
                </div>
              )}

              {workspaceImportState ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">选择导入内容</p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setSelectedWorkspaceImportKinds(
                            listNonEmptyAiWorkspaceAssetKinds(
                              workspaceImportState.assets
                            ).filter(kind =>
                              workspaceImportState.availableKinds.includes(kind)
                            )
                          )
                        }
                      >
                        全选有内容项
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedWorkspaceImportKinds([])}
                        disabled={selectedWorkspaceImportKinds.length === 0}
                      >
                        清空
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {AI_WORKSPACE_ASSET_KINDS.map(kind => {
                      const count = summarizeAiWorkspaceAssets(
                        workspaceImportState.assets
                      )[kind];
                      const declared =
                        workspaceImportState.availableKinds.includes(kind);
                      const checked =
                        selectedWorkspaceImportKinds.includes(kind);
                      return (
                        <button
                          key={kind}
                          type="button"
                          className={`rounded-xl border px-4 py-3 text-left transition ${
                            checked
                              ? "border-primary/60 bg-primary/5"
                              : "border-border/60 bg-background/30"
                          } ${!declared ? "opacity-50" : ""}`}
                          onClick={() =>
                            declared &&
                            setSelectedWorkspaceImportKinds(current =>
                              current.includes(kind)
                                ? current.filter(item => item !== kind)
                                : [...current, kind]
                            )
                          }
                          disabled={!declared}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${
                                checked
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-input bg-background/40"
                              }`}
                            >
                              {checked ? <Check className="size-3" /> : null}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium">
                                {formatAiWorkspaceAssetKindLabel(kind)}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                导入文件中共有 {count} 项
                                {declared && count === 0
                                  ? " · 可用于清空当前同类资产"
                                  : ""}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">导入方案</p>
                  <div className="flex flex-wrap gap-2">
                    {editingWorkspaceImportProfileId ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingWorkspaceImportProfileId(null);
                          setWorkspaceImportProfileTitle("");
                        }}
                      >
                        取消编辑
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleSaveWorkspaceImportProfile()}
                      disabled={selectedWorkspaceImportKinds.length === 0}
                    >
                      {editingWorkspaceImportProfileId
                        ? "更新当前方案"
                        : "保存当前方案"}
                    </Button>
                  </div>
                </div>
                <label
                  htmlFor="workspace-import-profile-title-input"
                  className="sr-only"
                >
                  导入方案标题
                </label>
                <Input
                  id="workspace-import-profile-title-input"
                  value={workspaceImportProfileTitle}
                  onChange={event =>
                    setWorkspaceImportProfileTitle(event.target.value)
                  }
                  placeholder="例如：只合并记忆卡 / 替换模板与提示词"
                />
                {workspaceImportProfiles.length > 0 ? (
                  <div className="space-y-2">
                    {workspaceImportProfiles.map(profile => (
                      <div
                        key={profile.id}
                        className="rounded-xl border border-border/60 bg-background/30 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium">
                              {profile.title}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatAiWorkspaceImportProfileScope(profile)}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleApplyWorkspaceImportProfile(profile)
                              }
                            >
                              应用
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingWorkspaceImportProfileId(profile.id);
                                setWorkspaceImportProfileTitle(profile.title);
                                setWorkspaceImportMode(profile.mode);
                                setSelectedWorkspaceImportKinds(
                                  profile.selectedKinds
                                );
                              }}
                            >
                              编辑
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                void onDeleteWorkspaceImportProfile(profile.id)
                              }
                            >
                              删除
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    还没有保存的导入方案。保存后可在不同导入文件之间快速复用。
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">最近导入</p>
                  {workspaceImportHistory.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleApplyWorkspaceImportHistoryItem(
                            workspaceImportHistory[0]!
                          )
                        }
                      >
                        回填最近一次
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void onTrimWorkspaceImportHistory(5)}
                        disabled={isSavingWorkspaceAssets}
                      >
                        仅保留最近 5 条
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void onClearWorkspaceImportHistory()}
                        disabled={isSavingWorkspaceAssets}
                      >
                        清空历史
                      </Button>
                    </div>
                  ) : null}
                </div>
                {workspaceImportHistory.length > 0 ? (
                  <div className="space-y-2">
                    {workspaceImportHistory.slice(0, 4).map(item => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-border/60 bg-background/30 p-4"
                      >
                        <p className="text-sm font-medium">{item.fileName}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatRunTime(item.createdAt)} ·{" "}
                          {formatAiWorkspaceImportSourceLabel(item.source)}
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {formatAiWorkspaceImportHistorySummary(item)}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleApplyWorkspaceImportHistoryItem(item)
                            }
                          >
                            回填选择
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    还没有导入记录。完成一次导入后会在这里显示最近记录。
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={
                    workspaceImportMode === "merge" ? "default" : "outline"
                  }
                  onClick={() => setWorkspaceImportMode("merge")}
                >
                  合并导入
                </Button>
                <Button
                  size="sm"
                  variant={
                    workspaceImportMode === "replace" ? "default" : "outline"
                  }
                  onClick={() => setWorkspaceImportMode("replace")}
                >
                  替换 AI 工作区
                </Button>
              </div>

              <p className="text-sm text-muted-foreground">
                {workspaceImportMode === "merge"
                  ? "合并导入会按语义去重：运行配方按输入、提示词按目标与内容、记忆卡按来源运行或记录合并。"
                  : "替换 AI 工作区只会替换当前 AI 资产，不会影响其他业务数据。"}
              </p>

              {workspaceImportState ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">导入差异预览</p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant={
                          showOnlyChangedImportDiffs ? "default" : "outline"
                        }
                        onClick={() => setShowOnlyChangedImportDiffs(true)}
                      >
                        仅看变化
                      </Button>
                      <Button
                        size="sm"
                        variant={
                          showOnlyChangedImportDiffs ? "outline" : "default"
                        }
                        onClick={() => setShowOnlyChangedImportDiffs(false)}
                      >
                        查看全部
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {visibleWorkspaceImportDiff.map(item => (
                      <div
                        key={item.key}
                        className="rounded-xl border border-border/60 bg-background/30 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium">{item.label}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              当前 {item.currentCount} · 导入{" "}
                              {item.importedCount}· 结果 {item.resultCount}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {item.addedCount > 0 ? (
                              <Badge variant="outline">
                                新增 {item.addedCount}
                              </Badge>
                            ) : null}
                            {item.importedWinCount > 0 ? (
                              <Badge variant="outline">
                                导入覆盖 {item.importedWinCount}
                              </Badge>
                            ) : null}
                            {item.currentWinCount > 0 ? (
                              <Badge variant="outline">
                                保留当前 {item.currentWinCount}
                              </Badge>
                            ) : null}
                            {item.removedCount > 0 ? (
                              <Badge variant="outline">
                                移除 {item.removedCount}
                              </Badge>
                            ) : null}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setExpandedImportDiffKeys(current =>
                                  current.includes(item.key)
                                    ? current.filter(key => key !== item.key)
                                    : [...current, item.key]
                                )
                              }
                            >
                              {expandedImportDiffKeys.includes(item.key)
                                ? "收起"
                                : "展开"}
                            </Button>
                          </div>
                        </div>
                        {expandedImportDiffKeys.includes(item.key) &&
                        item.samples.length > 0 ? (
                          <div className="mt-3 space-y-2">
                            {item.samples.map(sample => (
                              <div
                                key={`${item.key}-${sample.change}-${sample.title}`}
                                className="rounded-lg border border-border/60 bg-background/40 px-3 py-2"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant="outline">
                                    {formatWorkspaceImportChangeLabel(
                                      sample.change
                                    )}
                                  </Badge>
                                  <p className="text-xs text-muted-foreground">
                                    {sample.title}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : expandedImportDiffKeys.includes(item.key) ? (
                          <p className="mt-3 text-xs text-muted-foreground">
                            当前没有变化。
                          </p>
                        ) : null}
                      </div>
                    ))}
                    {visibleWorkspaceImportDiff.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/60 bg-background/30 p-4 text-sm text-muted-foreground">
                        当前筛选下没有变化项。可切换到“查看全部”确认每一类资产的导入结果。
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setWorkspaceImportDialogOpen(false)}
                >
                  取消
                </Button>
                <Button
                  onClick={() => void handleConfirmWorkspaceImport()}
                  disabled={!workspaceImportState || isSavingWorkspaceAssets}
                >
                  <Upload />
                  {isSavingWorkspaceAssets ? "导入中..." : "开始导入"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={memoryRuleDialogState != null}
          onOpenChange={open => {
            if (!open) {
              setMemoryRuleDialogState(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>从记忆卡片生成自动化规则</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {memoryRuleDialogState ? (
                <>
                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm font-medium">
                      {memoryRuleDialogState.card.title}
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {memoryRuleDialogState.card.summary}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">选择触发标签</p>
                    <div className="flex flex-wrap gap-2">
                      {memoryRuleTags.map(tag => (
                        <Button
                          key={tag}
                          size="sm"
                          variant={
                            memoryRuleDialogState.selectedTag === tag
                              ? "default"
                              : "outline"
                          }
                          onClick={() =>
                            setMemoryRuleDialogState(current =>
                              current
                                ? {
                                    ...current,
                                    selectedTag: tag,
                                  }
                                : current
                            )
                          }
                        >
                          {tag}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {previewMemoryRule ? (
                    <div className="rounded-xl border border-border/60 bg-background/30 p-4 text-sm text-muted-foreground">
                      <p>
                        将生成：
                        {previewMemoryRule.feature === "workflow"
                          ? "工作流"
                          : previewMemoryRule.feature === "planning"
                            ? "规划"
                            : previewMemoryRule.feature === "review"
                              ? "复盘"
                              : "提醒"}
                        规则
                      </p>
                      <p className="mt-2">
                        触发条件：
                        {previewMemoryRule.conditionType ===
                        "pinned-memory-tag-present"
                          ? "存在置顶记忆标签"
                          : "存在记忆标签"}{" "}
                        {previewMemoryRule.conditionTag}
                      </p>
                      <p className="mt-2">
                        调度：
                        {previewMemoryRule.scheduleType === "daily"
                          ? `每日 ${previewMemoryRule.time}`
                          : `每周 ${previewMemoryRule.time}`}
                      </p>
                    </div>
                  ) : null}

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setMemoryRuleDialogState(null)}
                    >
                      取消
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => void handleCreateMemoryRule("edit")}
                      disabled={!previewMemoryRule}
                    >
                      编辑后生成
                    </Button>
                    <Button
                      onClick={() => void handleCreateMemoryRule("save")}
                      disabled={!previewMemoryRule}
                    >
                      直接生成
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={tagEditorState != null}
          onOpenChange={open => {
            if (!open) {
              setTagEditorState(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>编辑记忆标签</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  使用英文逗号分隔多个标签，系统会自动去重并转成小写，方便自动化规则复用。
                </p>
                <Input
                  value={tagEditorState?.value ?? ""}
                  placeholder="例如 sleep, insight, workflow"
                  onChange={event =>
                    setTagEditorState(current =>
                      current
                        ? {
                            ...current,
                            value: event.target.value,
                          }
                        : current
                    )
                  }
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setTagEditorState(null)}
                >
                  取消
                </Button>
                <Button onClick={() => void handleSaveTagEditor()}>
                  保存标签
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {promptPresets.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <NotebookPen size={16} className="text-violet-500" />
              <p className="text-sm font-medium">提示词收藏</p>
            </div>

            {promptGroups.map(group => (
              <div
                key={group.target}
                className="rounded-xl border border-border/60 bg-background/30 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">
                    {formatPromptPresetTarget(group.target)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {group.items.length} 条
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {group.items.map(preset => (
                    <div
                      key={preset.id}
                      className="rounded-lg border border-border/60 bg-background/40 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{preset.title}</p>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {preset.content}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onApplyPromptPreset(preset)}
                          >
                            填入
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onDeletePromptPreset(preset.id)}
                          >
                            <Trash2 />
                            删除
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {previewTemplates.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BookTemplate size={16} className="text-emerald-500" />
              <p className="text-sm font-medium">预览模板</p>
            </div>

            <Accordion type="multiple" className="space-y-3">
              {previewTemplates.map(template => (
                <AccordionItem
                  key={template.id}
                  value={template.id}
                  className="rounded-xl border border-border/60 bg-background/30 px-4"
                >
                  <AccordionTrigger className="py-3 hover:no-underline">
                    <div className="flex flex-wrap items-center gap-2 text-left">
                      <span className="text-sm font-medium">
                        {template.title}
                      </span>
                      <Badge variant="outline">
                        {template.preview.operations.length} 条操作
                      </Badge>
                      <Badge variant="outline">
                        {formatFeatureLabel(template.sourceFeature)}
                      </Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pb-4">
                    <p className="text-sm text-muted-foreground">
                      {template.preview.summary || "模板未保存额外总结。"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {summarizeOperations(template.preview)}
                    </p>
                    <pre className="whitespace-pre-wrap rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                      {JSON.stringify(template.preview, null, 2)}
                    </pre>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onApplyPreviewTemplate(template)}
                        disabled={!canApplyTemplate || isApplyingTemplate}
                      >
                        {canApplyTemplate
                          ? "应用到当前草稿"
                          : "需要先打开一个草稿"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDeletePreviewTemplate(template.id)}
                      >
                        <Trash2 />
                        删除
                      </Button>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
