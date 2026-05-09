import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  aiProviderTypeSchema,
  type AiProviderRouteScope,
  mapAiRunFeatureToRouteScope,
  aiRunFeatureSchema,
  aiRunStatusSchema,
  type AiRunRecord,
} from "@shared/ai";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { groupAiRunsByDate } from "@/lib/aiRunGroups";
import {
  formatFeatureLabel,
  formatRunStatus,
  formatRunTime,
  getRunStatusTone,
} from "@/lib/aiDisplay";
import { canReplayAiRun } from "@/lib/aiRunReplay";
import {
  AI_RUN_SCOPE_FILTER_OPTIONS,
  filterAiRuns,
  type AiRunScopeFilter,
} from "@/lib/aiRunFilters";
import { AI_PROVIDER_ROUTE_SCOPE_OPTIONS } from "@/lib/aiProviderRouting";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import {
  buildAiRunLogPresetCleanupResult,
  buildAiRunLogPresetMaintenancePreview,
  buildAiRunLogPresetLabel,
  buildAiRunLogPresetMaintenanceSignals,
  buildAiRunLogPresetMergeResult,
  formatAiRunLogPresetUsageSummary,
  formatAiRunLogPresetSourceLabel,
  findMatchingAiRunLogPreset,
  type AiRunLogPresetMaintenanceActionResult,
  type AiRunLogPresetSourceType,
  type AiRunLogPreset,
  type AiRunLogPresetState,
} from "@/lib/aiRunLogPresets";
import {
  Bot,
  Brain,
  Clock3,
  Copy,
  Download,
  NotebookPen,
  Play,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import {
  canCreateCustomRecordFromAiRun,
  getAiRunStructuredRecordLabel,
} from "@/lib/aiRunStructuredRecords";
import { parseAiRunSourceFile } from "@/lib/aiRunSources";
import {
  buildAiRunLogReviewHref,
  buildSingleAiRunReviewHref,
  formatAiRunLogCsv,
  formatAiRunLogMarkdown,
} from "@/lib/aiRunExports";
import {
  buildAiRunLogInsights,
  buildAiRunLogInsightsReviewHref,
  formatAiRunLogInsightsCsv,
  formatAiRunLogInsightsMarkdown,
} from "@/lib/aiRunInsights";

const ROUTE_SCOPE_OPTIONS: Array<{
  value: AiProviderRouteScope | "all";
  label: string;
}> = [
  { value: "all", label: "全部能力域" },
  ...AI_PROVIDER_ROUTE_SCOPE_OPTIONS.map(option => ({
    value: option.scope,
    label: option.label,
  })),
];

function formatRouteScopeLabel(scope: ReturnType<typeof mapAiRunFeatureToRouteScope>) {
  switch (scope) {
    case "configTest":
      return "连接测试";
    case "preview":
      return "预览";
    case "records":
      return "记录";
    case "analysis":
      return "分析";
    case "review":
      return "复盘";
    case "planning":
      return "规划";
    case "memory":
      return "记忆";
    case "alerts":
      return "提醒";
    case "workflow":
      return "工作流";
  }
}

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  throw new Error("Clipboard API unavailable");
}

type AiRunLogPanelProps = {
  runs: AiRunRecord[];
  sourceFiles?: Array<{
    id: number;
    filename: string;
  }>;
  activeRunId: string | null;
  isUndoPending: boolean;
  isSavingArtifact: boolean;
  isSavingArtifactFile: boolean;
  isSavingWorkspaceAsset: boolean;
  isSavingStructuredRecord: boolean;
  isRerunningRun: boolean;
  capturedStructuredRunIds: ReadonlySet<string>;
  onViewPreview: (runId: string) => void;
  onOpenRun: (runId: string) => void;
  onReuseRunInput: (run: AiRunRecord) => void;
  onRerunRun: (run: AiRunRecord) => Promise<unknown>;
  onUndoRun: (runId: string) => Promise<unknown>;
  onSaveRunRecipe: (run: AiRunRecord) => Promise<unknown> | unknown;
  onSaveMemoryCard: (run: AiRunRecord) => Promise<unknown> | unknown;
  onSaveStructuredRecord: (run: AiRunRecord) => Promise<unknown> | unknown;
  onSaveArtifact: (
    run: AiRunRecord,
    title: string,
    content: string
  ) => Promise<unknown>;
  onSaveArtifactFile: (
    run: AiRunRecord,
    title: string,
    content: string
  ) => Promise<unknown>;
  runLogPresets?: AiRunLogPreset[];
  onSaveRunLogPreset?: (input: {
    label: string;
    presetId: string | null;
    sourceType?: AiRunLogPresetSourceType;
    sourceLabel?: string | null;
    state: AiRunLogPresetState;
  }) => Promise<unknown> | unknown;
  onOpenRunLogPreset?: (presetId: string) => Promise<unknown> | unknown;
  onToggleRunLogPresetPinned?: (presetId: string) => Promise<unknown> | unknown;
  onDeleteRunLogPreset?: (presetId: string) => Promise<unknown> | unknown;
  onCleanupStaleRunLogPresets?: () => Promise<unknown> | unknown;
  onMergeDuplicateRunLogPresets?: () => Promise<unknown> | unknown;
  isSavingRunLogPreset?: boolean;
  initialFilters?: Partial<{
    searchText: string;
    feature: AiRunRecord["feature"] | "all";
    status: AiRunRecord["status"] | "all";
    providerType: AiRunRecord["provider"]["providerType"] | "all";
    routeScope: AiProviderRouteScope | "all";
    scope: AiRunScopeFilter;
  }>;
};

export function AiRunLogPanel({
  runs,
  sourceFiles = [],
  activeRunId,
  isUndoPending,
  isSavingArtifact,
  isSavingArtifactFile,
  isSavingWorkspaceAsset,
  isSavingStructuredRecord,
  isRerunningRun,
  capturedStructuredRunIds,
  onViewPreview,
  onOpenRun,
  onReuseRunInput,
  onRerunRun,
  onUndoRun,
  onSaveRunRecipe,
  onSaveMemoryCard,
  onSaveStructuredRecord,
  onSaveArtifact,
  onSaveArtifactFile,
  runLogPresets = [],
  onSaveRunLogPreset,
  onOpenRunLogPreset,
  onToggleRunLogPresetPinned,
  onDeleteRunLogPreset,
  onCleanupStaleRunLogPresets,
  onMergeDuplicateRunLogPresets,
  isSavingRunLogPreset = false,
  initialFilters,
}: AiRunLogPanelProps) {
  const [searchText, setSearchText] = useState(initialFilters?.searchText ?? "");
  const [featureFilter, setFeatureFilter] = useState<
    "all" | AiRunRecord["feature"]
  >(initialFilters?.feature ?? "all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | AiRunRecord["status"]
  >(initialFilters?.status ?? "all");
  const [providerTypeFilter, setProviderTypeFilter] = useState<
    "all" | AiRunRecord["provider"]["providerType"]
  >(initialFilters?.providerType ?? "all");
  const [routeScopeFilter, setRouteScopeFilter] = useState<
    "all" | AiProviderRouteScope
  >(initialFilters?.routeScope ?? "all");
  const [scopeFilter, setScopeFilter] = useState<AiRunScopeFilter>(
    initialFilters?.scope ?? "all"
  );
  const [presetLabelInput, setPresetLabelInput] = useState("");
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [maintenanceResult, setMaintenanceResult] =
    useState<AiRunLogPresetMaintenanceActionResult | null>(null);

  useEffect(() => {
    if (initialFilters?.searchText != null) {
      setSearchText(initialFilters.searchText);
    }
    if (initialFilters?.feature != null) {
      setFeatureFilter(initialFilters.feature);
    }
    if (initialFilters?.status != null) {
      setStatusFilter(initialFilters.status);
    }
    if (initialFilters?.providerType != null) {
      setProviderTypeFilter(initialFilters.providerType);
    }
    if (initialFilters?.routeScope != null) {
      setRouteScopeFilter(initialFilters.routeScope);
    }
    if (initialFilters?.scope != null) {
      setScopeFilter(initialFilters.scope);
    }
  }, [
    initialFilters?.feature,
    initialFilters?.providerType,
    initialFilters?.routeScope,
    initialFilters?.searchText,
    initialFilters?.scope,
    initialFilters?.status,
  ]);

  const deferredSearchText = useDeferredValue(searchText);
  const sourceFileNameById = useMemo(
    () => new Map(sourceFiles.map(file => [file.id, file.filename])),
    [sourceFiles]
  );
  const sourceFileNameByRunId = useMemo(() => {
    const result = new Map<string, string>();
    for (const run of runs) {
      const sourceFile = parseAiRunSourceFile(run);
      if (!sourceFile) continue;
      const filename = sourceFileNameById.get(sourceFile.fileId);
      if (filename) {
        result.set(run.id, filename);
      }
    }
    return result;
  }, [runs, sourceFileNameById]);
  const filteredRuns = filterAiRuns(
    runs,
    {
      searchText: deferredSearchText,
      feature: featureFilter,
      status: statusFilter,
      providerType: providerTypeFilter,
      routeScope: routeScopeFilter,
      scope: scopeFilter,
    },
    {
      sourceFileNamesByRunId: sourceFileNameByRunId,
    }
  );
  const groupedRuns = useMemo(
    () => groupAiRunsByDate(filteredRuns),
    [filteredRuns]
  );
  const [expandedDateGroups, setExpandedDateGroups] = useState<string[]>([]);
  const runLogScopeLabel = useMemo(() => {
    const parts = [
      AI_RUN_SCOPE_FILTER_OPTIONS.find(option => option.value === scopeFilter)
        ?.label,
      featureFilter === "all" ? null : formatFeatureLabel(featureFilter),
      statusFilter === "all" ? null : formatRunStatus(statusFilter),
      providerTypeFilter === "all" ? null : providerTypeFilter,
      routeScopeFilter === "all"
        ? null
        : ROUTE_SCOPE_OPTIONS.find(option => option.value === routeScopeFilter)
            ?.label,
      searchText.trim() ? `搜索：${searchText.trim()}` : null,
    ].filter((part): part is string => Boolean(part));
    return parts.join(" / ") || "全部运行";
  }, [
    featureFilter,
    providerTypeFilter,
    routeScopeFilter,
    scopeFilter,
    searchText,
    statusFilter,
  ]);
  const runLogMarkdown = useMemo(
    () =>
      formatAiRunLogMarkdown({
        runs: filteredRuns,
        scopeLabel: runLogScopeLabel,
        sourceFileNamesByRunId: sourceFileNameByRunId,
      }),
    [filteredRuns, runLogScopeLabel, sourceFileNameByRunId]
  );
  const runLogCsv = useMemo(
    () =>
      formatAiRunLogCsv({
        runs: filteredRuns,
        scopeLabel: runLogScopeLabel,
        sourceFileNamesByRunId: sourceFileNameByRunId,
      }),
    [filteredRuns, runLogScopeLabel, sourceFileNameByRunId]
  );
  const runLogAiReviewHref = useMemo(
    () =>
      buildAiRunLogReviewHref({
        runs: filteredRuns,
        scopeLabel: runLogScopeLabel,
        sourceFileNamesByRunId: sourceFileNameByRunId,
      }),
    [filteredRuns, runLogScopeLabel, sourceFileNameByRunId]
  );
  const runLogInsights = useMemo(
    () => buildAiRunLogInsights(filteredRuns),
    [filteredRuns]
  );
  const runLogInsightsMarkdown = useMemo(
    () =>
      formatAiRunLogInsightsMarkdown({
        runs: filteredRuns,
        scopeLabel: runLogScopeLabel,
      }),
    [filteredRuns, runLogScopeLabel]
  );
  const runLogInsightsCsv = useMemo(
    () =>
      formatAiRunLogInsightsCsv({
        runs: filteredRuns,
        scopeLabel: runLogScopeLabel,
      }),
    [filteredRuns, runLogScopeLabel]
  );
  const runLogInsightsHref = useMemo(
    () =>
      buildAiRunLogInsightsReviewHref({
        runs: filteredRuns,
        scopeLabel: runLogScopeLabel,
      }),
    [filteredRuns, runLogScopeLabel]
  );
  const currentRunLogHref = useMemo(
    () =>
      buildAiRunLogHref({
        searchText,
        feature: featureFilter,
        status: statusFilter,
        providerType: providerTypeFilter,
        routeScope: routeScopeFilter,
        scope: scopeFilter,
      }),
    [
      featureFilter,
      providerTypeFilter,
      routeScopeFilter,
      searchText,
      scopeFilter,
      statusFilter,
    ]
  );
  const currentPresetState = useMemo(
    () =>
      ({
        searchText: searchText.trim(),
        feature: featureFilter,
        status: statusFilter,
        providerType: providerTypeFilter,
        routeScope: routeScopeFilter,
        scope: scopeFilter,
      }) satisfies AiRunLogPresetState,
    [
      featureFilter,
      providerTypeFilter,
      routeScopeFilter,
      scopeFilter,
      searchText,
      statusFilter,
    ]
  );
  const suggestedPresetLabel = useMemo(
    () => buildAiRunLogPresetLabel(currentPresetState),
    [currentPresetState]
  );
  const activePreset = useMemo(
    () => findMatchingAiRunLogPreset(runLogPresets, currentPresetState),
    [currentPresetState, runLogPresets]
  );
  const editingPreset = useMemo(
    () =>
      (editingPresetId
        ? runLogPresets.find(preset => preset.id === editingPresetId) ?? null
        : null),
    [editingPresetId, runLogPresets]
  );
  const presetMaintenanceSignals = useMemo(
    () => buildAiRunLogPresetMaintenanceSignals(runLogPresets),
    [runLogPresets]
  );
  const presetMaintenancePreview = useMemo(
    () => buildAiRunLogPresetMaintenancePreview(runLogPresets),
    [runLogPresets]
  );

  useEffect(() => {
    if (editingPresetId && !runLogPresets.some(preset => preset.id === editingPresetId)) {
      setEditingPresetId(null);
    }
  }, [editingPresetId, runLogPresets]);

  useEffect(() => {
    setExpandedDateGroups(current => {
      const allowed = new Set(groupedRuns.map(group => group.dateKey));
      const next = current.filter(dateKey => allowed.has(dateKey));
      if (next.length > 0) {
        if (
          next.length === current.length &&
          next.every((dateKey, index) => dateKey === current[index])
        ) {
          return current;
        }
        return next;
      }

      const initialGroups = groupedRuns.slice(0, 3).map(group => group.dateKey);
      if (
        initialGroups.length === current.length &&
        initialGroups.every((dateKey, index) => dateKey === current[index])
      ) {
        return current;
      }

      return initialGroups;
    });
  }, [groupedRuns]);

  const resetFilters = () => {
    setSearchText("");
    setFeatureFilter("all");
    setStatusFilter("all");
    setProviderTypeFilter("all");
    setRouteScopeFilter("all");
    setScopeFilter("all");
    setPresetLabelInput("");
    setEditingPresetId(null);
  };

  const applyRunLogPreset = (preset: AiRunLogPreset) => {
    setSearchText(preset.searchText);
    setFeatureFilter(preset.feature);
    setStatusFilter(preset.status);
    setProviderTypeFilter(preset.providerType);
    setRouteScopeFilter(preset.routeScope);
    setScopeFilter(preset.scope);
    setPresetLabelInput(preset.label);
    setEditingPresetId(preset.id);
  };

  const handleSaveCurrentRunLogPreset = async () => {
    if (!onSaveRunLogPreset) return;

    await onSaveRunLogPreset({
      label: presetLabelInput.trim() || suggestedPresetLabel,
      presetId: editingPresetId ?? activePreset?.id ?? null,
      sourceType: editingPreset?.sourceType ?? activePreset?.sourceType,
      sourceLabel: editingPreset?.sourceLabel ?? activePreset?.sourceLabel,
      state: currentPresetState,
    });
    setPresetLabelInput("");
  };

  const handleCleanupStaleRunLogPresets = async () => {
    if (!onCleanupStaleRunLogPresets) return;
    const result = buildAiRunLogPresetCleanupResult(presetMaintenancePreview);
    await onCleanupStaleRunLogPresets();
    setMaintenanceResult(result);
  };

  const handleMergeDuplicateRunLogPresets = async () => {
    if (!onMergeDuplicateRunLogPresets) return;
    const result = buildAiRunLogPresetMergeResult(presetMaintenancePreview);
    await onMergeDuplicateRunLogPresets();
    setMaintenanceResult(result);
  };

  const handleCopyRunLog = async () => {
    try {
      await copyTextToClipboard(runLogMarkdown);
      toast.success("已复制 AI 运行日志摘要");
    } catch {
      toast.error("复制 AI 运行日志摘要失败");
    }
  };

  const handleDownloadRunLogMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-ai-run-log.md",
        runLogMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 AI 运行日志 Markdown");
    } catch {
      toast.error("导出 AI 运行日志 Markdown 失败");
    }
  };

  const handleDownloadRunLogCsv = () => {
    try {
      downloadTextFile(
        "yurritime-ai-run-log.csv",
        runLogCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 AI 运行日志 CSV");
    } catch {
      toast.error("导出 AI 运行日志 CSV 失败");
    }
  };

  const handleCopyRunLogInsights = async () => {
    try {
      await copyTextToClipboard(runLogInsightsMarkdown);
      toast.success("已复制 AI 运行洞察摘要");
    } catch {
      toast.error("复制 AI 运行洞察摘要失败");
    }
  };

  const handleDownloadRunLogInsightsMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-ai-run-log-insights.md",
        runLogInsightsMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 AI 运行洞察 Markdown");
    } catch {
      toast.error("导出 AI 运行洞察 Markdown 失败");
    }
  };

  const handleDownloadRunLogInsightsCsv = () => {
    try {
      downloadTextFile(
        "yurritime-ai-run-log-insights.csv",
        runLogInsightsCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 AI 运行洞察 CSV");
    } catch {
      toast.error("导出 AI 运行洞察 CSV 失败");
    }
  };
  const handleCopyRunLogViewLink = async () => {
    try {
      const origin =
        typeof window === "undefined" ? "" : window.location.origin;
      await copyTextToClipboard(`${origin}${currentRunLogHref}`);
      toast.success("已复制运行日志视图链接");
    } catch {
      toast.error("复制运行日志视图链接失败");
    }
  };
  const handleRunIssueClusterPrimaryAction = (
    cluster: (typeof runLogInsights.issueClusters)[number]
  ) => {
    if (cluster.primaryAction === "open-preview" && cluster.primaryRunId) {
      onViewPreview(cluster.primaryRunId);
      return;
    }
    if (cluster.primaryAction === "open-run" && cluster.primaryRunId) {
      onOpenRun(cluster.primaryRunId);
      return;
    }
    setSearchText(cluster.searchText);
  };
  const handleRunIssueClusterProviderFocus = (
    cluster: (typeof runLogInsights.issueClusters)[number]
  ) => {
    const providerLabel = cluster.providers[0]?.trim() ?? "";
    if (!providerLabel) return;
    const matchedProviderType =
      aiProviderTypeSchema.options.find(providerType =>
        providerType.toLowerCase().includes(providerLabel.toLowerCase())
      ) ?? "all";
    setProviderTypeFilter(
      matchedProviderType as "all" | AiRunRecord["provider"]["providerType"]
    );
    setSearchText(cluster.searchText);
  };
  const handleRunIssueClusterFeatureFocus = (
    cluster: (typeof runLogInsights.issueClusters)[number]
  ) => {
    const featureLabel = cluster.features[0]?.trim() ?? "";
    const matchedFeature =
      aiRunFeatureSchema.options.find(
        feature => formatFeatureLabel(feature) === featureLabel
      ) ?? "all";
    setFeatureFilter(matchedFeature as "all" | AiRunRecord["feature"]);
    setSearchText(cluster.searchText);
  };

  const renderRunCard = (run: AiRunRecord) => {
    const canSaveStructuredRecord = canCreateCustomRecordFromAiRun(run);
    const structuredRecordSaved = capturedStructuredRunIds.has(run.id);
    const sourceFile = parseAiRunSourceFile(run);
    const sourceFileName = sourceFile
      ? sourceFileNameById.get(sourceFile.fileId)
      : null;
    const routeScope = mapAiRunFeatureToRouteScope(run.feature);

    return (
      <div
        key={run.id}
        className={cn(
          "rounded-xl border border-border/60 bg-background/40 p-4",
          activeRunId === run.id &&
            "border-sky-300 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium">
                {formatFeatureLabel(run.feature)}
              </p>
              <Badge variant="outline">
                {formatRouteScopeLabel(routeScope)}
              </Badge>
              <Badge className={getRunStatusTone(run.status)}>
                {formatRunStatus(run.status)}
              </Badge>
              {activeRunId === run.id ? (
                <Badge variant="outline">当前预览</Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {run.provider.providerLabel} · {run.provider.model} ·{" "}
              {formatRunTime(run.createdAt)}
            </p>
            {sourceFile ? (
              <p className="text-xs text-muted-foreground">
                来源文件 #{sourceFile.fileId}
                {sourceFileName
                  ? ` · ${sourceFileName}`
                  : " · 当前附件不可用或文件名未加载"}{" "}
                ·{" "}
                <a
                  className="underline underline-offset-2 hover:text-foreground"
                  href={`/files?fileId=${sourceFile.fileId}`}
                >
                  {sourceFileName ? "打开文件" : "尝试打开"}
                </a>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {run.status === "preview_ready" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onViewPreview(run.id)}
              >
                查看草稿
              </Button>
            ) : null}
            {canReplayAiRun(run) ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onReuseRunInput(run)}
                >
                  回填输入
                </Button>
                <Button
                  size="sm"
                  onClick={() => void onRerunRun(run)}
                  disabled={isRerunningRun}
                >
                  <Play />
                  重跑
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void onSaveRunRecipe(run)}
                  disabled={isSavingWorkspaceAsset}
                >
                  <Save />
                  保存配方
                </Button>
              </>
            ) : null}
            {run.responseText ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void onSaveMemoryCard(run)}
                disabled={isSavingWorkspaceAsset}
              >
                <Brain />
                保存记忆
              </Button>
            ) : null}
            {canSaveStructuredRecord ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void onSaveStructuredRecord(run)}
                disabled={isSavingStructuredRecord || structuredRecordSaved}
              >
                <NotebookPen />
                {structuredRecordSaved
                  ? "已存记录"
                  : getAiRunStructuredRecordLabel(run)}
              </Button>
            ) : null}
            {run.status === "applied" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void onUndoRun(run.id)}
                disabled={isUndoPending}
              >
                <RotateCcw />
                撤销
              </Button>
            ) : null}
            <Button asChild size="sm" variant="outline">
              <a href={buildSingleAiRunReviewHref(run)}>
                <Bot />
                AI 复盘本次运行
              </a>
            </Button>
          </div>
        </div>

        {run.summary ? (
          <p className="mt-3 text-sm text-muted-foreground">{run.summary}</p>
        ) : null}

        {run.artifacts.length > 0 ? (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-foreground">步骤轨迹</p>
              <p className="text-xs text-muted-foreground">
                共 {run.artifacts.length} 段
              </p>
            </div>
            <Accordion
              type="multiple"
              defaultValue={run.artifacts.map(
                (_artifact, index) => `${run.id}-artifact-${index}`
              )}
              className="rounded-lg border border-border/60 bg-background/30 px-3"
            >
              {run.artifacts.map((artifact, index) => (
                <AccordionItem
                  key={`${run.id}-${artifact.title}-${index}`}
                  value={`${run.id}-artifact-${index}`}
                >
                  <AccordionTrigger className="py-3 hover:no-underline">
                    <div className="flex flex-wrap items-center gap-2 text-left">
                      <span className="text-xs font-medium text-foreground">
                        {artifact.title}
                      </span>
                      <Badge variant="outline">步骤 {index + 1}</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pb-4">
                    <pre className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
                      {artifact.content}
                    </pre>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void onSaveArtifact(
                            run,
                            artifact.title,
                            artifact.content
                          )
                        }
                        disabled={isSavingArtifact}
                      >
                        <Save />
                        保存该步骤
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void onSaveArtifactFile(
                            run,
                            artifact.title,
                            artifact.content
                          )
                        }
                        disabled={isSavingArtifactFile}
                      >
                        <Download />
                        保存为文件
                      </Button>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        ) : null}

        {run.error ? (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
            {run.error}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span>操作数 {run.operations.length}</span>
          <span>已应用 {run.appliedOperations.length}</span>
          {structuredRecordSaved ? <span>已沉淀结构化记录</span> : null}
          {run.confirmedAt ? (
            <span>确认于 {formatRunTime(run.confirmedAt)}</span>
          ) : null}
          {run.undoneAt ? (
            <span>撤销于 {formatRunTime(run.undoneAt)}</span>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Clock3 size={18} className="text-violet-500" />
          运行日志
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        {runs.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-6 text-sm text-muted-foreground">
            还没有 AI 运行记录。先保存配置，再做一次连接测试或生成草稿。
          </div>
        ) : (
          <>
            <div
              className="rounded-xl border border-border/60 bg-background/35 p-4"
              data-testid="ai-run-log-insights"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">运行质量概览</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    当前筛选下共有 {runLogInsights.totalCount} 条运行，失败{" "}
                    {runLogInsights.failedCount} 条，待确认{" "}
                    {runLogInsights.previewReadyCount} 条，已写入{" "}
                    {runLogInsights.appliedCount} 条，待确认积压{" "}
                    {runLogInsights.stalePreviewCount} 条。
                  </p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    成功率 {Math.round(runLogInsights.successRate * 100)}%，
                    最近更新时间 {runLogInsights.newestUpdatedAt ?? "无"}。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyRunLogInsights}
                  >
                    <Copy />
                    复制洞察摘要
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadRunLogInsightsMarkdown}
                  >
                    <Download />
                    下载洞察 Markdown
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadRunLogInsightsCsv}
                  >
                    <Download />
                    导出洞察 CSV
                  </Button>
                  <Button asChild size="sm">
                    <a href={runLogInsightsHref}>
                      <Bot />
                      AI 复盘洞察
                    </a>
                  </Button>
                </div>
              </div>
              {runLogInsights.issueClusters.length > 0 ? (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Top 问题簇
                  </p>
                  <div className="grid gap-2 md:grid-cols-3">
                    {runLogInsights.issueClusters.slice(0, 3).map(cluster => (
                      <div
                        key={cluster.key}
                        className="rounded-lg border border-border/60 bg-background/45 p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {cluster.label}
                            </p>
                            <p className="mt-1 text-muted-foreground">
                              {cluster.count} 次 · 失败 {cluster.failedCount} ·
                              警告 {cluster.warningCount}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              aria-label={`${cluster.primaryActionLabel} ${cluster.label}`}
                              onClick={() =>
                                handleRunIssueClusterPrimaryAction(cluster)
                              }
                            >
                              {cluster.primaryActionLabel}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              aria-label={`筛选 ${cluster.label}`}
                              onClick={() => setSearchText(cluster.searchText)}
                            >
                              筛选
                            </Button>
                          </div>
                        </div>
                        <p className="mt-2 truncate text-muted-foreground">
                          {cluster.providers.slice(0, 2).join("，") ||
                            "无 Provider"}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {cluster.providers[0] ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              aria-label={`聚焦 Provider ${cluster.label}`}
                              onClick={() =>
                                handleRunIssueClusterProviderFocus(cluster)
                              }
                            >
                              只看 Provider
                            </Button>
                          ) : null}
                          {cluster.features[0] ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              aria-label={`聚焦 Feature ${cluster.label}`}
                              onClick={() =>
                                handleRunIssueClusterFeatureFocus(cluster)
                              }
                            >
                              只看 Feature
                            </Button>
                          ) : null}
                        </div>
                        <p className="mt-1 truncate text-muted-foreground">
                          样例 {cluster.sampleRunIds.join("，") || "无"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-xl border border-border/60 bg-background/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <SlidersHorizontal size={16} />
                    搜索与筛选
                  </p>
                  <p className="text-xs text-muted-foreground">
                    当前显示 {filteredRuns.length} / {runs.length} 条运行记录
                  </p>
                  <p className="text-xs text-muted-foreground">
                    当前过滤：{runLogScopeLabel}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleCopyRunLogViewLink();
                    }}
                  >
                    复制当前视图链接
                  </Button>
                  <Button size="sm" variant="outline" onClick={resetFilters}>
                    重置筛选
                  </Button>
                </div>
              </div>

              <div
                className="mt-4 rounded-xl border border-border/50 bg-background/40 p-3"
                data-testid="ai-run-log-presets"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      日志视图预设
                    </p>
                    <p className="text-xs text-muted-foreground">
                      把当前筛选保存下来，后续一键回到同一类日志诊断视图。
                    </p>
                  </div>
                  {activePreset ? (
                    <Badge variant="secondary">
                      当前命中：{activePreset.label}
                    </Badge>
                  ) : editingPreset ? (
                    <Badge variant="outline">
                      编辑预设：{editingPreset.label}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <div className="min-w-[220px] flex-1 space-y-2">
                    <Label htmlFor="ai-run-log-preset-label">预设名称</Label>
                    <Input
                      id="ai-run-log-preset-label"
                      value={presetLabelInput}
                      onChange={event =>
                        setPresetLabelInput(event.currentTarget.value)
                      }
                      placeholder={suggestedPresetLabel}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!onSaveRunLogPreset || isSavingRunLogPreset}
                    onClick={() => {
                      void handleSaveCurrentRunLogPreset();
                    }}
                  >
                    保存当前视图
                  </Button>
                </div>
                {presetMaintenanceSignals.totalIssues > 0 ? (
                  <div
                    className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3"
                    data-testid="ai-run-log-preset-maintenance"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        预设维护提醒
                      </p>
                      <Badge variant="outline">
                        {presetMaintenanceSignals.totalIssues} 项
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {presetMaintenanceSignals.stalePresets.length > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={
                            !onCleanupStaleRunLogPresets || isSavingRunLogPreset
                          }
                          onClick={() => {
                            void handleCleanupStaleRunLogPresets();
                          }}
                        >
                          清理长期未用预设
                        </Button>
                      ) : null}
                      {presetMaintenanceSignals.duplicateGroups.length > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={
                            !onMergeDuplicateRunLogPresets ||
                            isSavingRunLogPreset
                          }
                          onClick={() => {
                            void handleMergeDuplicateRunLogPresets();
                          }}
                        >
                          合并重复筛选
                        </Button>
                      ) : null}
                    </div>
                    {presetMaintenanceSignals.stalePresets.length > 0 ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        长期未打开：超过 21 天未使用的预设有
                        {presetMaintenanceSignals.stalePresets
                          .slice(0, 3)
                          .map(preset => preset.label)
                          .join("、")}
                        {presetMaintenanceSignals.stalePresets.length > 3
                          ? " 等"
                          : ""}
                        。
                      </p>
                    ) : null}
                    {presetMaintenanceSignals.duplicateGroups.length > 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        重复筛选：
                        {presetMaintenanceSignals.duplicateGroups
                          .slice(0, 2)
                          .map(group =>
                            group.presets
                              .map(preset => preset.label)
                              .join(" / ")
                          )
                          .join("；")}
                        {presetMaintenanceSignals.duplicateGroups.length > 2
                          ? " 等"
                          : ""}
                        。
                      </p>
                    ) : null}
                    {maintenanceResult ? (
                      <div
                        className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3"
                        data-testid="ai-run-log-preset-maintenance-result"
                      >
                        <p className="text-xs font-medium text-foreground">
                          维护结果
                        </p>
                        {maintenanceResult.action === "cleanup-stale" ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            已移除 {maintenanceResult.removedCount} 个长期未用预设：
                            {maintenanceResult.removedPresets
                              .slice(0, 3)
                              .map(preset => preset.label)
                              .join("、")}
                            {maintenanceResult.removedPresets.length > 3
                              ? " 等"
                              : ""}
                            。
                          </p>
                        ) : (
                          <>
                            <p className="mt-1 text-xs text-muted-foreground">
                              已合并 {maintenanceResult.removedCount} 个重复预设副本，保留：
                              {maintenanceResult.keptPresets
                                .slice(0, 3)
                                .map(preset => preset.label)
                                .join("、")}
                              ，合并后累计已开{" "}
                              {maintenanceResult.mergedUsageCount} 次。
                            </p>
                            {maintenanceResult.keptPresets[0] ? (
                              <div className="mt-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    const keptPreset =
                                      maintenanceResult.keptPresets[0];
                                    if (!keptPreset) return;
                                    applyRunLogPreset(keptPreset);
                                    if (!onOpenRunLogPreset) return;
                                    void onOpenRunLogPreset(keptPreset.id);
                                  }}
                                >
                                  打开保留预设
                                </Button>
                              </div>
                            ) : null}
                          </>
                        )}
                      </div>
                    ) : null}
                    <div className="mt-3 space-y-2 rounded-lg border border-amber-500/15 bg-background/40 p-3">
                      <p className="text-xs font-medium text-foreground">
                        执行预览
                      </p>
                      {presetMaintenancePreview.stalePresets.length > 0 ? (
                        <div className="space-y-1 text-xs text-muted-foreground">
                          {presetMaintenancePreview.stalePresets
                            .slice(0, 3)
                            .map(preset => (
                              <p key={preset.id}>
                                将移除：
                                {preset.label} ·{" "}
                                {formatAiRunLogPresetSourceLabel(
                                  preset.sourceType,
                                  preset.sourceLabel
                                )} ·{" "}
                                {formatAiRunLogPresetUsageSummary(preset)}
                              </p>
                            ))}
                        </div>
                      ) : null}
                      {presetMaintenancePreview.duplicateMergePreviews.length >
                      0 ? (
                        <div className="space-y-1 text-xs text-muted-foreground">
                          {presetMaintenancePreview.duplicateMergePreviews
                            .slice(0, 2)
                            .map(preview => (
                              <p key={preview.stateKey}>
                                将保留：{preview.keptPreset.label}；合并：
                                {preview.removedPresets
                                  .map(preset => preset.label)
                                  .join(" / ")}{" "}
                                · 合并后
                                {formatAiRunLogPresetUsageSummary({
                                  usageCount: preview.mergedUsageCount,
                                  lastOpenedAt: preview.mergedLastOpenedAt,
                                })}
                              </p>
                            ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {runLogPresets.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {runLogPresets.map(preset => (
                      <div
                        key={preset.id}
                        className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/50 px-2 py-2"
                      >
                        <Button
                          type="button"
                          size="sm"
                          variant={
                            activePreset?.id === preset.id ? "secondary" : "ghost"
                          }
                          onClick={() => {
                            applyRunLogPreset(preset);
                            if (!onOpenRunLogPreset) return;
                            void onOpenRunLogPreset(preset.id);
                          }}
                        >
                          {preset.pinned ? <Star size={12} /> : null}
                          {preset.label}
                        </Button>
                        <span className="text-[11px] text-muted-foreground">
                          {formatAiRunLogPresetUsageSummary(preset)}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatAiRunLogPresetSourceLabel(
                            preset.sourceType,
                            preset.sourceLabel
                          )}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={
                            !onToggleRunLogPresetPinned || isSavingRunLogPreset
                          }
                          aria-label={`${
                            preset.pinned ? "取消固定" : "固定"
                          }日志预设 ${preset.label}`}
                          onClick={() => {
                            if (!onToggleRunLogPresetPinned) return;
                            void onToggleRunLogPresetPinned(preset.id);
                          }}
                        >
                          {preset.pinned ? "取消固定" : "固定"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={!onDeleteRunLogPreset || isSavingRunLogPreset}
                          aria-label={`删除日志预设 ${preset.label}`}
                          onClick={() => {
                            if (!onDeleteRunLogPreset) return;
                            if (editingPresetId === preset.id) {
                              setEditingPresetId(null);
                              setPresetLabelInput("");
                            }
                            void onDeleteRunLogPreset(preset.id);
                          }}
                        >
                          删除
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-[2fr_repeat(5,minmax(0,1fr))]">
                <div className="space-y-2">
                  <Label>搜索</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={searchText}
                      onChange={event => setSearchText(event.target.value)}
                      placeholder="搜 feature、provider、模型、总结、输入、错误"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Feature</Label>
                  <Select
                    value={featureFilter}
                    onValueChange={value =>
                      setFeatureFilter(value as "all" | AiRunRecord["feature"])
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部</SelectItem>
                      {aiRunFeatureSchema.options.map(feature => (
                        <SelectItem key={feature} value={feature}>
                          {formatFeatureLabel(feature)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={statusFilter}
                    onValueChange={value =>
                      setStatusFilter(value as "all" | AiRunRecord["status"])
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部</SelectItem>
                      {aiRunStatusSchema.options.map(status => (
                        <SelectItem key={status} value={status}>
                          {formatRunStatus(status)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Provider</Label>
                  <Select
                    value={providerTypeFilter}
                    onValueChange={value =>
                      setProviderTypeFilter(
                        value as "all" | AiRunRecord["provider"]["providerType"]
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部</SelectItem>
                      {aiProviderTypeSchema.options.map(providerType => (
                        <SelectItem key={providerType} value={providerType}>
                          {providerType}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>能力域</Label>
                  <Select
                    value={routeScopeFilter}
                    onValueChange={value =>
                      setRouteScopeFilter(value as "all" | AiProviderRouteScope)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROUTE_SCOPE_OPTIONS.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Scope</Label>
                  <Select
                    value={scopeFilter}
                    onValueChange={value =>
                      setScopeFilter(value as AiRunScopeFilter)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AI_RUN_SCOPE_FILTER_OPTIONS.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div
              className="rounded-xl border border-border/60 bg-background/35 p-4"
              data-testid="ai-run-log-export"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">运行日志导出与复盘</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    范围：{runLogScopeLabel}。导出当前筛选的{" "}
                    {filteredRuns.length} 条记录，或交给 AI
                    聚类失败、沉淀配方和检查审批风险。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyRunLog}
                  >
                    <Copy />
                    复制日志摘要
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadRunLogMarkdown}
                  >
                    <Download />
                    下载日志 Markdown
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadRunLogCsv}
                  >
                    <Download />
                    导出日志 CSV
                  </Button>
                  <Button asChild size="sm">
                    <a href={runLogAiReviewHref}>
                      <Bot />
                      AI 复盘日志
                    </a>
                  </Button>
                </div>
              </div>
            </div>

            {filteredRuns.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
                当前筛选条件下没有匹配的运行记录。
              </div>
            ) : (
              <Accordion
                type="multiple"
                value={expandedDateGroups}
                onValueChange={value =>
                  setExpandedDateGroups(value as string[])
                }
                className="space-y-3"
              >
                {groupedRuns.map(group => (
                  <AccordionItem
                    key={group.dateKey}
                    value={group.dateKey}
                    className="rounded-xl border border-border/60 bg-background/25 px-4"
                  >
                    <AccordionTrigger className="py-4 hover:no-underline">
                      <div className="flex flex-wrap items-center gap-2 text-left">
                        <span className="text-sm font-medium">
                          {group.label}
                        </span>
                        <Badge variant="outline">{group.runs.length} 条</Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3 pb-4">
                      {group.runs.map(renderRunCard)}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
