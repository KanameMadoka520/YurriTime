import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { AttachmentRestoreHistorySection } from "@/components/dataSafety/AttachmentRestoreHistorySection";
import { LocalBackupManagementSection } from "@/components/dataSafety/LocalBackupManagementSection";
import { UserDataImportExportSection } from "@/components/dataSafety/UserDataImportExportSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  appendAttachmentRestoreHistoryRecord,
  clearAttachmentRestoreHistory,
  DATA_SAFETY_ATTACHMENT_RESTORE_HISTORY_KEY,
  parseAttachmentRestoreHistory,
  resolveAttachmentRestoreReplayCategories,
  resolveAttachmentRestoreReplaySelection,
  serializeAttachmentRestoreHistory,
  trimAttachmentRestoreHistory,
  type DataSafetyAttachmentRestoreRecord,
} from "@/lib/dataSafety";
import {
  buildUserFilePackageRestoreNotes,
  filterUserFilePackageEntriesByCategories,
  formatUserFileImportCategoryLabel,
  listUserFileImportDuplicateNameGroups,
  listUserFileImportCategories,
  parseUserFileImportPackage,
  planUserFilePackageImport,
  summarizeUserFileImportSelection,
  summarizeUserFileImportPlan,
  type UserFileImportConflictStrategy,
} from "@/lib/filePackages";
import {
  formatAttachmentRestorePlanReportJson,
  formatAttachmentRestorePlanReportMarkdown,
} from "@/lib/attachmentRestorePlanReport";
import { buildAttachmentPackageIntegrityReport } from "@/lib/attachmentPackageIntegrity";
import { parseAiArtifactFileSource } from "@/lib/fileSources";
import {
  ShieldCheck,
  Upload,
  Archive,
  Copy,
  ExternalLink,
  HardDrive,
  Network,
  CheckCircle2,
  AlertTriangle,
  CircleHelp,
  ListChecks,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  buildLocalReadinessActionPlan,
  buildLocalReadinessReport,
  formatLocalReadinessReportJson,
  formatLocalReadinessReportMarkdown,
  type LocalReadinessStatus,
  type LocalReadinessPriority,
} from "@/lib/localReadiness";
import {
  LOCAL_SAFETY_BASELINE_ESTABLISHED_LABEL,
  LOCAL_SAFETY_BASELINE_FIRST_SUCCESS_LABEL,
} from "@/lib/localSafetyBaseline";
import {
  formatLocalDiagnosticsBundleJson,
  formatLocalDiagnosticsBundleMarkdown,
} from "@/lib/localDiagnosticsBundle";
import {
  buildLocalSetupGuide,
  createEmptyLocalSetupGuideState,
  DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY,
  getNextLocalSetupGuideStep,
  parseLocalSetupGuideState,
  serializeLocalSetupGuideState,
  setLocalSetupGuideStepCompletion,
  type LocalSetupGuideStepId,
  type LocalSetupGuideStepSource,
  type LocalSetupGuideStepStatus,
} from "@/lib/localSetupGuide";
import {
  buildUserImportPreview,
  formatUserImportPreviewAiPrompt,
  formatUserImportPreviewJson,
  formatUserImportPreviewMarkdown,
  hasBlockingUserImportPreviewIssues,
  parseUserImportPreviewPayload,
  type UserImportMode,
  type UserImportPreview,
} from "@/lib/userImportPreview";
import {
  buildUserImportImpactPreview,
  type UserImportImpactPreview,
} from "@/lib/userImportImpactPreview";
import {
  formatUserImportReceiptJson,
  formatUserImportReceiptMarkdown,
  type UserImportReceipt,
} from "@/lib/userImportReceipt";
import { formatBytes } from "@/lib/formatBytes";
import {
  buildLocalBackupRetentionReport,
  formatLocalBackupRetentionReportJson,
  formatLocalBackupRetentionReportMarkdown,
  type LocalBackupRetentionItem,
} from "@/lib/localBackupRetention";
import {
  formatLocalBackupInspectionReportJson,
  formatLocalBackupInspectionReportMarkdown,
  type LocalBackupInspectionReportBackup,
  type LocalBackupInspectionReportInspection,
} from "@/lib/localBackupInspectionReport";
import {
  formatLocalBackupAuditReportJson,
  formatLocalBackupAuditReportMarkdown,
  type LocalBackupAuditReport,
} from "@/lib/localBackupAuditReport";
import {
  buildUserFileInventoryAiBackupPlanHref,
  formatUserFileInventoryCsv,
  formatUserFileInventoryJson,
  formatUserFileInventoryMarkdown,
} from "@/lib/userFileInventory";

function downloadJson(filename: string, data: unknown) {
  downloadTextFile(filename, JSON.stringify(data, null, 2), "application/json");
}

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], {
    type,
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function formatLocalReadinessStatusLabel(status: LocalReadinessStatus) {
  switch (status) {
    case "ok":
      return "就绪";
    case "warning":
      return "建议处理";
    case "action":
      return "需要处理";
    case "unknown":
    default:
      return "待确认";
  }
}

function formatLocalReadinessPriorityLabel(priority: LocalReadinessPriority) {
  switch (priority) {
    case "required":
      return "核心";
    case "recommended":
      return "推荐";
    case "optional":
    default:
      return "可选";
  }
}

function formatLocalReadinessStatusTone(status: LocalReadinessStatus) {
  switch (status) {
    case "ok":
      return "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
    case "warning":
      return "border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
    case "action":
      return "border-rose-300/60 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300";
    case "unknown":
    default:
      return "border-border/70 bg-muted/60 text-muted-foreground";
  }
}

function LocalReadinessStatusIcon({
  status,
}: {
  status: LocalReadinessStatus;
}) {
  if (status === "ok") {
    return <CheckCircle2 size={16} />;
  }

  if (status === "action" || status === "warning") {
    return <AlertTriangle size={16} />;
  }

  return <CircleHelp size={16} />;
}

function formatLocalSetupGuideStatusLabel(status: LocalSetupGuideStepStatus) {
  switch (status) {
    case "done":
      return "完成";
    case "action":
      return "需要处理";
    case "warning":
      return "注意";
    case "optional":
      return "可选";
    case "pending":
    default:
      return "待完成";
  }
}

function formatLocalSetupGuideSummaryLabel(
  status: "complete" | "action" | "in-progress" | "pending"
) {
  switch (status) {
    case "complete":
      return "演练完成";
    case "action":
      return "需要处理";
    case "pending":
      return "待开始";
    case "in-progress":
    default:
      return "演练中";
  }
}

function formatLocalSetupGuideSourceLabel(source: LocalSetupGuideStepSource) {
  switch (source) {
    case "auto":
      return "自动";
    case "mixed":
      return "自动/手动";
    case "manual":
    default:
      return "手动";
  }
}

function formatLocalSetupGuideStatusTone(status: LocalSetupGuideStepStatus) {
  switch (status) {
    case "done":
      return "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
    case "action":
      return "border-rose-300/60 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300";
    case "warning":
      return "border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
    case "optional":
      return "border-sky-300/60 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300";
    case "pending":
    default:
      return "border-border/70 bg-muted/60 text-muted-foreground";
  }
}

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

export default function DataSafety() {
  const { user, loading } = useAuth({ redirectOnUnauthenticated: true });
  const utils = trpc.useUtils();
  const authMode = trpc.auth.mode.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  }).data;
  const localAccessQuery = trpc.system.localAccess.useQuery(undefined, {
    enabled: Boolean(user),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const localRuntimeQuery = trpc.system.localRuntime.useQuery(undefined, {
    enabled: Boolean(user),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const systemHealthQuery = trpc.system.health.useQuery(undefined, {
    enabled: Boolean(user),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 60_000,
  });
  const files =
    trpc.file.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const localMode = authMode?.localServerMode ?? false;
  const currentUserImportCountsQuery =
    trpc.dataSafety.currentUserImportCounts.useQuery(undefined, {
      enabled: localMode && Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
    });
  const [backupLabel, setBackupLabel] = useState("");
  const [selectedBackupPreviewFilename, setSelectedBackupPreviewFilename] =
    useState<string | null>(null);
  const [recentBackupMilestone, setRecentBackupMilestone] = useState<{
    filename: string;
    firstBackup: boolean;
  } | null>(null);
  const [recentExportMilestone, setRecentExportMilestone] = useState<{
    exportedAt: string;
    dualRecoveryPath: boolean;
  } | null>(null);
  const [backupAuditReport, setBackupAuditReport] =
    useState<LocalBackupAuditReport | null>(null);
  const backupPackageImportReadSequenceRef = useRef(0);
  const backupsQuery = trpc.dataSafety.listBackups.useQuery(undefined, {
    enabled: localMode && user?.role === "admin",
    retry: false,
    refetchOnWindowFocus: false,
  });
  const backupInspectionQuery = trpc.dataSafety.inspectBackup.useQuery(
    { filename: selectedBackupPreviewFilename ?? "" },
    {
      enabled:
        localMode &&
        user?.role === "admin" &&
        Boolean(selectedBackupPreviewFilename),
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const attachmentRestoreHistoryQuery = trpc.settings.get.useQuery(
    { key: DATA_SAFETY_ATTACHMENT_RESTORE_HISTORY_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const localSetupGuideQuery = trpc.settings.get.useQuery(
    { key: DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY },
    {
      enabled: Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
    }
  );

  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPayload, setImportPayload] = useState<unknown | null>(null);
  const [importPreview, setImportPreview] = useState<UserImportPreview | null>(
    null
  );
  const importFileReadSequenceRef = useRef(0);
  const [importMode, setImportMode] = useState<UserImportMode>("merge");
  const [lastImportReceipt, setLastImportReceipt] =
    useState<UserImportReceipt | null>(null);
  const [highlightedImportReceipt, setHighlightedImportReceipt] =
    useState(false);
  const [attachmentImportFile, setAttachmentImportFile] = useState<File | null>(
    null
  );
  const [attachmentImportPackage, setAttachmentImportPackage] =
    useState<ReturnType<typeof parseUserFileImportPackage> | null>(null);
  const attachmentImportReadSequenceRef = useRef(0);
  const [
    attachmentImportConflictStrategy,
    setAttachmentImportConflictStrategy,
  ] = useState<UserFileImportConflictStrategy>("skip_duplicates");
  const [selectedAttachmentCategoryKeys, setSelectedAttachmentCategoryKeys] =
    useState<string[]>([]);
  const [selectedAttachmentImportKeys, setSelectedAttachmentImportKeys] =
    useState<string[]>([]);
  const [attachmentRestoreHistory, setAttachmentRestoreHistory] = useState<
    DataSafetyAttachmentRestoreRecord[]
  >([]);
  const [
    highlightedAttachmentRestoreHistoryId,
    setHighlightedAttachmentRestoreHistoryId,
  ] = useState<string | null>(null);
  const [localSetupGuideState, setLocalSetupGuideState] = useState(
    createEmptyLocalSetupGuideState
  );
  const [
    hasHydratedAttachmentRestoreHistory,
    setHasHydratedAttachmentRestoreHistory,
  ] = useState(false);
  const [hasHydratedLocalSetupGuide, setHasHydratedLocalSetupGuide] =
    useState(false);
  const [pendingAttachmentReplay, setPendingAttachmentReplay] = useState<{
    sourceFileName: string;
    restoredFiles: string[];
    restoredFingerprints: string[];
  } | null>(null);

  const exportMutation = trpc.dataSafety.exportMine.useMutation({
    onError: error => toast.error(error.message),
  });
  const importMutation = trpc.dataSafety.importMine.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.contest.list.invalidate(),
        utils.problem.list.invalidate(),
        utils.customRecord.list.invalidate(),
        utils.dailyGoal.list.invalidate(),
        utils.schedule.list.invalidate(),
        utils.pomodoro.list.invalidate(),
        utils.sleep.list.invalidate(),
        utils.file.list.invalidate(),
        utils.settings.get.invalidate(),
        utils.dataSafety.currentUserImportCounts.invalidate(),
      ]);
    },
    onError: error => toast.error(error.message),
  });
  const createBackupMutation = trpc.dataSafety.createBackup.useMutation({
    onSuccess: async () => {
      setBackupAuditReport(null);
      await backupsQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const exportBackupPackageMutation = trpc.dataSafety.exportBackup.useMutation({
    onError: error => toast.error(error.message),
  });
  const importBackupPackageMutation = trpc.dataSafety.importBackup.useMutation({
    onError: error => toast.error(error.message),
  });
  const deleteBackupMutation = trpc.dataSafety.deleteBackup.useMutation({
    onSuccess: async () => {
      setBackupAuditReport(null);
      await backupsQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const auditBackupsMutation = trpc.dataSafety.auditBackups.useMutation({
    onSuccess: async report => {
      setBackupAuditReport(report);
    },
    onError: error => toast.error(error.message),
  });
  const restoreBackupMutation = trpc.dataSafety.restoreBackup.useMutation({
    onSuccess: async () => {
      setBackupAuditReport(null);
      await Promise.all([
        backupsQuery.refetch(),
        utils.contest.list.invalidate(),
        utils.problem.list.invalidate(),
        utils.customRecord.list.invalidate(),
        utils.dailyGoal.list.invalidate(),
        utils.schedule.list.invalidate(),
        utils.pomodoro.list.invalidate(),
        utils.sleep.list.invalidate(),
        utils.file.list.invalidate(),
        utils.settings.get.invalidate(),
        utils.auth.me.invalidate(),
        utils.auth.localUsers.invalidate(),
        utils.dataSafety.currentUserImportCounts.invalidate(),
      ]);
    },
    onError: error => toast.error(error.message),
  });
  const restoreAttachmentPackageMutation = trpc.file.upload.useMutation({
    onSuccess: async () => {
      await utils.file.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const saveSettingsMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });
  const saveSetupGuideMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });

  const backupRetentionReport = useMemo(
    () => buildLocalBackupRetentionReport(backupsQuery.data ?? []),
    [backupsQuery.data]
  );
  const backupRetentionItems = useMemo(
    () =>
      new Map(
        backupRetentionReport.items.map(item => [item.filename, item] as const)
      ),
    [backupRetentionReport]
  );
  const attachmentSummary = useMemo(() => {
    const totalBytes = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
    return {
      count: files.length,
      totalBytes,
    };
  }, [files]);
  const attachmentInventoryMarkdown = useMemo(
    () => formatUserFileInventoryMarkdown(files),
    [files]
  );
  const attachmentInventoryCsv = useMemo(
    () => formatUserFileInventoryCsv(files),
    [files]
  );
  const attachmentInventoryJson = useMemo(
    () => formatUserFileInventoryJson(files),
    [files]
  );
  const attachmentInventoryAiBackupPlanHref = useMemo(
    () => buildUserFileInventoryAiBackupPlanHref(files),
    [files]
  );
  const localReadinessReport = useMemo(
    () =>
      buildLocalReadinessReport({
        localServerMode: authMode?.localServerMode ?? null,
        isAdmin: user?.role === "admin",
        services: systemHealthQuery.data?.services ?? null,
        localAccess: localAccessQuery.data ?? null,
        backupCount:
          localMode && user?.role === "admin"
            ? (backupsQuery.data?.length ?? null)
            : null,
        attachmentCount: attachmentSummary.count,
        attachmentBytes: attachmentSummary.totalBytes,
      }),
    [
      attachmentSummary.count,
      attachmentSummary.totalBytes,
      authMode?.localServerMode,
      backupsQuery.data,
      localAccessQuery.data,
      localMode,
      systemHealthQuery.data?.services,
      user?.role,
    ]
  );
  const localSetupGuideReport = useMemo(
    () =>
      buildLocalSetupGuide({
        state: localSetupGuideState,
        readiness: localReadinessReport,
        localServerMode: authMode?.localServerMode ?? null,
        isAdmin: user?.role === "admin",
        backupCount:
          localMode && user?.role === "admin"
            ? (backupsQuery.data?.length ?? null)
            : null,
        attachmentCount: attachmentSummary.count,
        localAccess: localAccessQuery.data ?? null,
        services: systemHealthQuery.data?.services ?? null,
      }),
    [
      attachmentSummary.count,
      authMode?.localServerMode,
      backupsQuery.data,
      localAccessQuery.data,
      localMode,
      localReadinessReport,
      localSetupGuideState,
      systemHealthQuery.data?.services,
      user?.role,
    ]
  );
  const localReadinessActionPlan = useMemo(
    () => buildLocalReadinessActionPlan(localReadinessReport, 3),
    [localReadinessReport]
  );
  const nextLocalSetupGuideStep = useMemo(
    () => getNextLocalSetupGuideStep(localSetupGuideReport),
    [localSetupGuideReport]
  );

  const exportFilename = useMemo(() => {
    const username = user?.openId?.replace(/^local:/, "") || "user";
    const date = new Date().toISOString().slice(0, 10);
    return `yurritime-${username}-${date}.json`;
  }, [user?.openId]);
  const attachmentImportCategoryOptions = useMemo(
    () =>
      attachmentImportPackage
        ? listUserFileImportCategories(attachmentImportPackage.files)
        : [],
    [attachmentImportPackage]
  );
  const attachmentImportPlan = useMemo(
    () =>
      attachmentImportPackage
        ? planUserFilePackageImport({
            existingFiles: files.map(file => ({
              filename: file.filename,
              mimeType: file.mimeType,
              size: file.size ?? 0,
              category: file.category,
              notes: file.notes,
            })),
            importedFiles: filterUserFilePackageEntriesByCategories(
              attachmentImportPackage.files,
              selectedAttachmentCategoryKeys
            ),
            conflictStrategy: attachmentImportConflictStrategy,
          })
        : null,
    [
      attachmentImportConflictStrategy,
      attachmentImportPackage,
      files,
      selectedAttachmentCategoryKeys,
    ]
  );
  const attachmentImportPlanSummary = useMemo(
    () =>
      attachmentImportPlan
        ? summarizeUserFileImportPlan(attachmentImportPlan)
        : null,
    [attachmentImportPlan]
  );
  const attachmentPackageIntegrityReport = useMemo(
    () =>
      attachmentImportPackage
        ? buildAttachmentPackageIntegrityReport(attachmentImportPackage)
        : null,
    [attachmentImportPackage]
  );
  const attachmentImportDuplicateNameGroups = useMemo(
    () =>
      attachmentImportPlan
        ? listUserFileImportDuplicateNameGroups(attachmentImportPlan, 3)
        : [],
    [attachmentImportPlan]
  );
  const selectedAttachmentImportItems = useMemo(
    () =>
      attachmentImportPlan
        ? attachmentImportPlan.items.filter(item =>
            selectedAttachmentImportKeys.includes(item.selectionKey)
          )
        : [],
    [attachmentImportPlan, selectedAttachmentImportKeys]
  );
  const selectedAttachmentImportBytes = useMemo(
    () =>
      selectedAttachmentImportItems.reduce((sum, item) => sum + item.size, 0),
    [selectedAttachmentImportItems]
  );
  const selectedAttachmentImportDuplicateCount = useMemo(
    () =>
      selectedAttachmentImportItems.filter(item => item.duplicate).length,
    [selectedAttachmentImportItems]
  );
  const selectedAttachmentImportSummary = useMemo(
    () =>
      attachmentImportPlan
        ? summarizeUserFileImportSelection({
            plan: attachmentImportPlan,
            selectedSelectionKeys: selectedAttachmentImportKeys,
          })
        : null,
    [attachmentImportPlan, selectedAttachmentImportKeys]
  );
  const currentImportPreview = useMemo(
    () =>
      importPayload == null
        ? importPreview
        : buildUserImportPreview(importPayload, importMode),
    [importMode, importPayload, importPreview]
  );
  const importImpactPreview = useMemo<UserImportImpactPreview | null>(
    () =>
      currentImportPreview && currentUserImportCountsQuery.data
        ? buildUserImportImpactPreview({
            currentCounts: currentUserImportCountsQuery.data,
            preview: currentImportPreview,
            mode: importMode,
          })
        : null,
    [currentImportPreview, currentUserImportCountsQuery.data, importMode]
  );
  const importPreviewHasBlockingIssues = currentImportPreview
    ? hasBlockingUserImportPreviewIssues(currentImportPreview)
    : false;
  const importBlocked =
    !importFile ||
    !importPayload ||
    !currentImportPreview?.valid ||
    currentImportPreview.riskLevel === "danger" ||
    importPreviewHasBlockingIssues;
  const importBlockReason = !importFile
    ? "请先选择 YurriTime 用户导出 JSON 文件。"
    : !importPayload
      ? "导入文件还没有成功解析。"
      : !currentImportPreview?.valid
        ? "当前文件不是受支持的 YurriTime 用户导出格式。"
        : currentImportPreview.riskLevel === "danger" ||
            importPreviewHasBlockingIssues
          ? "预检判定为高风险，请按导入建议重新导出完整包或先创建快照。"
          : null;

  const handleCopyAccessUrl = async (url: string) => {
    try {
      await copyTextToClipboard(url);
      try {
        await markLocalSetupGuideStep("save-access-method", true);
      } catch {
        toast.error("访问地址已复制，但演练状态保存失败");
        return;
      }
      toast.success("已复制访问地址");
    } catch {
      toast.error("复制失败，请手动选择地址");
    }
  };

  const handleCopyLocalRuntimePath = async (
    label: string,
    value: string | null | undefined
  ) => {
    if (!value) {
      toast.error(`${label} 当前不可用`);
      return;
    }

    try {
      await copyTextToClipboard(value);
      toast.success(`已复制${label}`);
    } catch {
      toast.error(`复制${label}失败`);
    }
  };

  const handleCopyLocalReadinessReport = async () => {
    try {
      await copyTextToClipboard(
        formatLocalReadinessReportMarkdown(localReadinessReport)
      );
      toast.success("已复制本地就绪报告");
    } catch {
      toast.error("复制本地就绪报告失败");
    }
  };

  const handleDownloadLocalReadinessJson = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-local-readiness-${datePart}.json`,
        formatLocalReadinessReportJson(localReadinessReport),
        "application/json;charset=utf-8"
      );
      toast.success("已下载本地就绪 JSON");
    } catch {
      toast.error("下载本地就绪 JSON 失败");
    }
  };

  const handleCopyLocalDiagnosticsBundle = async () => {
    try {
      await copyTextToClipboard(
        formatLocalDiagnosticsBundleMarkdown({
          localReadiness: localReadinessReport,
          services: systemHealthQuery.data?.services ?? null,
          backupRetention: backupRetentionReport,
          attachmentFiles: files,
          localSetupGuide: localSetupGuideReport,
          localSetupGuideStateUpdatedAt: localSetupGuideState.updatedAt,
          attachmentRestoreHistory,
        })
      );
      toast.success("已复制本地诊断包");
    } catch {
      toast.error("复制本地诊断包失败");
    }
  };

  const handleDownloadLocalDiagnosticsBundleJson = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-local-diagnostics-${datePart}.json`,
        formatLocalDiagnosticsBundleJson({
          localReadiness: localReadinessReport,
          services: systemHealthQuery.data?.services ?? null,
          backupRetention: backupRetentionReport,
          attachmentFiles: files,
          localSetupGuide: localSetupGuideReport,
          localSetupGuideStateUpdatedAt: localSetupGuideState.updatedAt,
          attachmentRestoreHistory,
        }),
        "application/json;charset=utf-8"
      );
      toast.success("已下载本地诊断包 JSON");
    } catch {
      toast.error("下载本地诊断包 JSON 失败");
    }
  };

  const handleCopyAttachmentInventory = async () => {
    try {
      await copyTextToClipboard(attachmentInventoryMarkdown);
      toast.success("已复制附件清单");
    } catch {
      toast.error("复制附件清单失败");
    }
  };

  const handleCopyAttachmentInventoryJson = async () => {
    try {
      await copyTextToClipboard(attachmentInventoryJson);
      toast.success("已复制附件清单 JSON");
    } catch {
      toast.error("复制附件清单 JSON 失败");
    }
  };

  const handleExportAttachmentInventoryCsv = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-attachment-inventory-${datePart}.csv`,
        attachmentInventoryCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出附件清单 CSV");
    } catch {
      toast.error("导出附件清单 CSV 失败");
    }
  };

  const handleExportAttachmentInventoryJson = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-attachment-inventory-${datePart}.json`,
        attachmentInventoryJson,
        "application/json;charset=utf-8"
      );
      toast.success("已导出附件清单 JSON");
    } catch {
      toast.error("导出附件清单 JSON 失败");
    }
  };

  const handleCopyBackupRetentionReport = async () => {
    try {
      await copyTextToClipboard(
        formatLocalBackupRetentionReportMarkdown(backupRetentionReport)
      );
      toast.success("已复制快照保留报告");
    } catch {
      toast.error("复制快照保留报告失败");
    }
  };

  const handleDownloadBackupRetentionJson = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-backup-retention-${datePart}.json`,
        formatLocalBackupRetentionReportJson(backupRetentionReport),
        "application/json;charset=utf-8"
      );
      toast.success("已下载快照保留 JSON");
    } catch {
      toast.error("下载快照保留 JSON 失败");
    }
  };

  const handleCopyBackupAuditReport = async () => {
    if (!backupAuditReport) {
      toast.error("还没有可复制的批量审计报告");
      return;
    }

    try {
      await copyTextToClipboard(
        formatLocalBackupAuditReportMarkdown(backupAuditReport)
      );
      toast.success("已复制批量审计报告");
    } catch {
      toast.error("复制批量审计报告失败");
    }
  };

  const handleDownloadBackupAuditMarkdown = () => {
    if (!backupAuditReport) {
      toast.error("还没有可下载的批量审计报告");
      return;
    }

    try {
      const datePart = backupAuditReport.generatedAt.slice(0, 10);
      downloadTextFile(
        `yurritime-backup-audit-${datePart}.md`,
        formatLocalBackupAuditReportMarkdown(backupAuditReport),
        "text/markdown;charset=utf-8"
      );
      toast.success("已下载批量审计 Markdown");
    } catch {
      toast.error("下载批量审计 Markdown 失败");
    }
  };

  const handleDownloadBackupAuditJson = () => {
    if (!backupAuditReport) {
      toast.error("还没有可下载的批量审计报告");
      return;
    }

    try {
      const datePart = backupAuditReport.generatedAt.slice(0, 10);
      downloadTextFile(
        `yurritime-backup-audit-${datePart}.json`,
        formatLocalBackupAuditReportJson(backupAuditReport),
        "application/json;charset=utf-8"
      );
      toast.success("已下载批量审计 JSON");
    } catch {
      toast.error("下载批量审计 JSON 失败");
    }
  };

  const handleCopyAttachmentRestorePlanReport = async () => {
    if (
      !attachmentImportFile ||
      !attachmentImportPackage ||
      !attachmentImportPlan ||
      !attachmentImportPlanSummary
    ) {
      toast.error("请先选择一个附件备份包");
      return;
    }

    try {
      await copyTextToClipboard(
        formatAttachmentRestorePlanReportMarkdown({
          packageFileName: attachmentImportFile.name,
          importedPackage: attachmentImportPackage,
          plan: attachmentImportPlan,
          summary: attachmentImportPlanSummary,
          selectedSelectionKeys: selectedAttachmentImportKeys,
          selectedCategoryKeys: selectedAttachmentCategoryKeys,
          skipDuplicateImports:
            attachmentImportConflictStrategy === "skip_duplicates",
          duplicateNameGroups: attachmentImportDuplicateNameGroups,
          integrityReport: attachmentPackageIntegrityReport,
        })
      );
      toast.success("已复制附件恢复计划");
    } catch {
      toast.error("复制附件恢复计划失败");
    }
  };

  const handleDownloadAttachmentRestorePlanJson = () => {
    if (
      !attachmentImportFile ||
      !attachmentImportPackage ||
      !attachmentImportPlan ||
      !attachmentImportPlanSummary
    ) {
      toast.error("请先选择一个附件备份包");
      return;
    }

    try {
      const datePart = new Date().toISOString().slice(0, 10);
      const safeName = attachmentImportFile.name.replace(/\.json$/i, "");
      downloadTextFile(
        `yurritime-attachment-restore-plan-${safeName}-${datePart}.json`,
        formatAttachmentRestorePlanReportJson({
          packageFileName: attachmentImportFile.name,
          importedPackage: attachmentImportPackage,
          plan: attachmentImportPlan,
          summary: attachmentImportPlanSummary,
          selectedSelectionKeys: selectedAttachmentImportKeys,
          selectedCategoryKeys: selectedAttachmentCategoryKeys,
          skipDuplicateImports:
            attachmentImportConflictStrategy === "skip_duplicates",
          duplicateNameGroups: attachmentImportDuplicateNameGroups,
          integrityReport: attachmentPackageIntegrityReport,
        }),
        "application/json;charset=utf-8"
      );
      toast.success("已下载附件恢复计划 JSON");
    } catch {
      toast.error("下载附件恢复计划 JSON 失败");
    }
  };

  const handleCopyBackupInspectionReport = async (
    backup: LocalBackupInspectionReportBackup,
    inspection: LocalBackupInspectionReportInspection,
    retentionItem?: LocalBackupRetentionItem
  ) => {
    try {
      await copyTextToClipboard(
        formatLocalBackupInspectionReportMarkdown({
          backup,
          inspection,
          retentionItem,
        })
      );
      toast.success("已复制快照预览报告");
    } catch {
      toast.error("复制快照预览报告失败");
    }
  };

  const handleDownloadBackupInspectionJson = (
    backup: LocalBackupInspectionReportBackup,
    inspection: LocalBackupInspectionReportInspection,
    retentionItem?: LocalBackupRetentionItem
  ) => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      const safeName = backup.filename.replace(/\.json$/i, "");
      downloadTextFile(
        `yurritime-backup-inspection-${safeName}-${datePart}.json`,
        formatLocalBackupInspectionReportJson({
          backup,
          inspection,
          retentionItem,
        }),
        "application/json;charset=utf-8"
      );
      toast.success("已下载快照预览 JSON");
    } catch {
      toast.error("下载快照预览 JSON 失败");
    }
  };

  useEffect(() => {
    if (
      !attachmentRestoreHistoryQuery.isSuccess ||
      hasHydratedAttachmentRestoreHistory
    ) {
      return;
    }

    setAttachmentRestoreHistory(
      parseAttachmentRestoreHistory(attachmentRestoreHistoryQuery.data)
    );
    setHasHydratedAttachmentRestoreHistory(true);
  }, [
    attachmentRestoreHistoryQuery.data,
    attachmentRestoreHistoryQuery.isSuccess,
    hasHydratedAttachmentRestoreHistory,
  ]);

  useEffect(() => {
    if (!localSetupGuideQuery.isSuccess || hasHydratedLocalSetupGuide) {
      return;
    }

    setLocalSetupGuideState(
      parseLocalSetupGuideState(localSetupGuideQuery.data)
    );
    setHasHydratedLocalSetupGuide(true);
  }, [
    hasHydratedLocalSetupGuide,
    localSetupGuideQuery.data,
    localSetupGuideQuery.isSuccess,
  ]);

  const persistLocalSetupGuideState = async (
    nextState: typeof localSetupGuideState
  ) => {
    const serialized = serializeLocalSetupGuideState(nextState);
    setLocalSetupGuideState(nextState);
    utils.settings.get.setData(
      { key: DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY },
      serialized
    );
    await saveSetupGuideMutation.mutateAsync({
      key: DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY,
      value: serialized,
    });
  };

  async function markLocalSetupGuideStep(
    stepId: LocalSetupGuideStepId,
    completed: boolean
  ) {
    if (localSetupGuideState.completedStepIds.includes(stepId) === completed) {
      return;
    }

    const nextState = setLocalSetupGuideStepCompletion(
      localSetupGuideState,
      stepId,
      completed
    );
    await persistLocalSetupGuideState(nextState);
  }

  const handleToggleLocalSetupGuideStep = async (
    stepId: LocalSetupGuideStepId,
    completed: boolean
  ) => {
    await markLocalSetupGuideStep(stepId, completed);
    toast.success(completed ? "已标记演练步骤完成" : "已取消演练步骤标记");
  };

  const handleExport = async () => {
    const payload = await exportMutation.mutateAsync();
    downloadJson(exportFilename, payload);
    const hasBackupRecoveryPath =
      localMode && user?.role === "admin" && (backupsQuery.data?.length ?? 0) > 0;
    try {
      await markLocalSetupGuideStep("export-user-data", true);
    } catch {
      toast.error("数据已导出，但演练状态保存失败");
      return;
    }
    setRecentExportMilestone({
      exportedAt: new Date().toISOString(),
      dualRecoveryPath: hasBackupRecoveryPath,
    });
    toast.success(
      hasBackupRecoveryPath
        ? "已导出当前用户数据，双恢复路径已建立"
        : "已导出当前用户数据"
    );
  };

  const handleImportFileChange = async (file: File | null) => {
    const readSequence = importFileReadSequenceRef.current + 1;
    importFileReadSequenceRef.current = readSequence;
    setImportFile(file);
    setImportPayload(null);
    setImportPreview(null);
    if (file) {
      setLastImportReceipt(null);
    }

    if (!file) {
      return;
    }

    try {
      const fileText = await file.text();
      if (importFileReadSequenceRef.current !== readSequence) {
        return;
      }
      const payload = parseUserImportPreviewPayload(fileText);
      const preview = buildUserImportPreview(payload, importMode);
      if (importFileReadSequenceRef.current !== readSequence) {
        return;
      }
      setImportPayload(payload);
      setImportPreview(preview);
      if (!preview.valid) {
        toast.error(preview.error ?? "导入文件不可用");
      }
    } catch (error) {
      if (importFileReadSequenceRef.current !== readSequence) {
        return;
      }
      const message =
        error instanceof Error ? error.message : "解析导入文件失败";
      setImportPreview(buildUserImportPreview(null, importMode));
      toast.error(message);
    }
  };

  const handleExportImportPreviewMarkdown = () => {
    if (!currentImportPreview) {
      toast.error("请先选择导入文件并生成预检");
      return;
    }

    const datePart = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `yurritime-import-preview-${datePart}.md`,
      formatUserImportPreviewMarkdown(currentImportPreview, {
        filename: importFile?.name ?? null,
        mode: importMode,
      }),
      "text/markdown;charset=utf-8"
    );
    toast.success("已导出导入预检报告");
  };

  const handleExportImportPreviewJson = () => {
    if (!currentImportPreview) {
      toast.error("请先选择导入文件并生成预检");
      return;
    }

    const datePart = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `yurritime-import-preview-${datePart}.json`,
      formatUserImportPreviewJson(currentImportPreview, {
        filename: importFile?.name ?? null,
        mode: importMode,
      }),
      "application/json;charset=utf-8"
    );
    toast.success("已导出导入预检 JSON 摘要");
  };

  const handleCopyImportPreviewMarkdown = async () => {
    if (!currentImportPreview) {
      toast.error("请先选择导入文件并生成预检");
      return;
    }

    try {
      await copyTextToClipboard(
        formatUserImportPreviewMarkdown(currentImportPreview, {
          filename: importFile?.name ?? null,
          mode: importMode,
        })
      );
      toast.success("已复制导入预检报告");
    } catch {
      toast.error("复制导入预检报告失败");
    }
  };

  const handleCopyImportPreviewJson = async () => {
    if (!currentImportPreview) {
      toast.error("请先选择导入文件并生成预检");
      return;
    }

    try {
      await copyTextToClipboard(
        formatUserImportPreviewJson(currentImportPreview, {
          filename: importFile?.name ?? null,
          mode: importMode,
        })
      );
      toast.success("已复制导入预检 JSON 摘要");
    } catch {
      toast.error("复制导入预检 JSON 摘要失败");
    }
  };

  const handleCopyImportPreviewAiPrompt = async () => {
    if (!currentImportPreview) {
      toast.error("请先选择导入文件并生成预检");
      return;
    }

    try {
      await copyTextToClipboard(
        formatUserImportPreviewAiPrompt(currentImportPreview, {
          filename: importFile?.name ?? null,
          mode: importMode,
        })
      );
      toast.success("已复制 AI 排查提示");
    } catch {
      toast.error("复制 AI 排查提示失败");
    }
  };

  const handleImport = async () => {
    if (!importFile || !importPayload) {
      toast.error("请先选择一个 JSON 文件");
      return;
    }
    if (!currentImportPreview?.valid) {
      toast.error("当前导入文件格式不受支持");
      return;
    }
    if (
      currentImportPreview.riskLevel === "danger" ||
      hasBlockingUserImportPreviewIssues(currentImportPreview)
    ) {
      toast.error("当前导入预检存在高风险，请更换导出文件或重新导出附件");
      return;
    }

    const result = await importMutation.mutateAsync({
      payload: importPayload,
      mode: importMode,
    });
    setLastImportReceipt({
      filename: importFile.name,
      mode: importMode,
      importedAt: result.importedAt,
      preImportBackup: result.preImportBackup,
      imported: result.imported,
      warnings: result.warnings,
      preview: currentImportPreview,
    });
    setHighlightedImportReceipt(true);
    toast.success(
      importMode === "merge"
        ? "已合并导入，已定位到最近导入回执"
        : "已替换导入，已定位到最近导入回执"
    );
    if (result.warnings.length > 0) {
      toast.info(result.warnings[0]);
    }
    setImportFile(null);
    setImportPayload(null);
    setImportPreview(null);
  };

  const handleCopyImportReceiptMarkdown = async () => {
    if (!lastImportReceipt) {
      toast.error("还没有可复制的导入回执");
      return;
    }

    try {
      await copyTextToClipboard(
        formatUserImportReceiptMarkdown(lastImportReceipt)
      );
      toast.success("已复制导入回执");
    } catch {
      toast.error("复制导入回执失败");
    }
  };

  const handleDownloadImportReceiptJson = () => {
    if (!lastImportReceipt) {
      toast.error("还没有可下载的导入回执");
      return;
    }

    const datePart = lastImportReceipt.importedAt.slice(0, 10);
    downloadTextFile(
      `yurritime-import-receipt-${datePart}.json`,
      formatUserImportReceiptJson(lastImportReceipt),
      "application/json;charset=utf-8"
    );
    toast.success("已下载导入回执 JSON");
  };

  const handleCreateBackup = async () => {
    const normalizedLabel = backupLabel.trim();
    const wasFirstBackup = (backupsQuery.data?.length ?? 0) === 0;
    const backup = await createBackupMutation.mutateAsync({
      label: normalizedLabel || undefined,
    });
    setBackupLabel("");
    setSelectedBackupPreviewFilename(backup.filename);
    setRecentBackupMilestone({
      filename: backup.filename,
      firstBackup: wasFirstBackup,
    });
    toast.success(
      wasFirstBackup
        ? `已创建首个本地快照，${LOCAL_SAFETY_BASELINE_ESTABLISHED_LABEL}`
        : "已创建本地快照，并自动选中预览"
    );
  };

  const handleInspectBackup = async (filename: string) => {
    setSelectedBackupPreviewFilename(filename);
    toast.success("已选择快照预览");
  };

  const handleRestoreBackup = async (filename: string) => {
    if (backupInspectionQuery.data?.filename !== filename) {
      setSelectedBackupPreviewFilename(filename);
      toast.error("请先查看该快照的恢复预览，再执行恢复");
      return;
    }

    if (
      !window.confirm(
        `确定恢复备份 ${filename} 吗？当前本地 store 会先自动生成一份 pre-restore 快照。`
      )
    ) {
      return;
    }

    await restoreBackupMutation.mutateAsync({ filename });
    toast.success("备份已恢复。建议刷新页面并重新确认数据状态。");
  };

  const handleExportBackupPackage = async (filename: string) => {
    if (backupInspectionQuery.data?.filename !== filename) {
      setSelectedBackupPreviewFilename(filename);
      toast.error("请先查看该快照预览，再下载完整备份包");
      return;
    }

    const payload = await exportBackupPackageMutation.mutateAsync({ filename });
    downloadJson(filename, payload);
    toast.success("已下载备份包");
  };

  const handleImportBackupPackage = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const readSequence = backupPackageImportReadSequenceRef.current + 1;
    backupPackageImportReadSequenceRef.current = readSequence;
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    try {
      const fileText = await file.text();
      if (backupPackageImportReadSequenceRef.current !== readSequence) {
        return;
      }
      const payload = JSON.parse(fileText);
      const backup = await importBackupPackageMutation.mutateAsync({
        payload,
        label: file.name.replace(/\.json$/i, ""),
      });
      if (backupPackageImportReadSequenceRef.current !== readSequence) {
        return;
      }
      setBackupAuditReport(null);
      await backupsQuery.refetch();
      if (backupPackageImportReadSequenceRef.current !== readSequence) {
        return;
      }
      setSelectedBackupPreviewFilename(backup.filename);
      toast.success(
        `已导入为待预览快照 ${backup.filename}。请先预览，再决定是否恢复。`
      );
    } catch (error) {
      if (backupPackageImportReadSequenceRef.current !== readSequence) {
        return;
      }
      toast.error(
        error instanceof Error ? error.message : "备份包解析或导入失败"
      );
    }
  };

  const handleDeleteBackup = async (filename: string) => {
    if (backupInspectionQuery.data?.filename !== filename) {
      setSelectedBackupPreviewFilename(filename);
      toast.error("请先查看该快照预览，再执行删除");
      return;
    }

    if (
      !window.confirm(
        `确定删除本地快照 ${filename} 吗？这只会删除备份文件，不会删除当前数据或上传附件。`
      )
    ) {
      return;
    }

    await deleteBackupMutation.mutateAsync({ filename });
    if (selectedBackupPreviewFilename === filename) {
      setSelectedBackupPreviewFilename(null);
    }
    toast.success("已删除本地快照");
  };

  const handleAuditBackups = async () => {
    await auditBackupsMutation.mutateAsync();
    toast.success("已完成批量审计");
  };

  const persistAttachmentRestoreHistory = async (
    nextHistory: DataSafetyAttachmentRestoreRecord[]
  ) => {
    const serialized = serializeAttachmentRestoreHistory(nextHistory);
    setAttachmentRestoreHistory(nextHistory);
    utils.settings.get.setData(
      { key: DATA_SAFETY_ATTACHMENT_RESTORE_HISTORY_KEY },
      serialized
    );
    await saveSettingsMutation.mutateAsync({
      key: DATA_SAFETY_ATTACHMENT_RESTORE_HISTORY_KEY,
      value: serialized,
    });
  };

  const handleTrimAttachmentRestoreHistory = async (limit: number) => {
    await persistAttachmentRestoreHistory(
      trimAttachmentRestoreHistory(attachmentRestoreHistory, limit)
    );
    toast.success(`已仅保留最近 ${limit} 条附件恢复记录`);
  };

  const handleClearAttachmentRestoreHistory = async () => {
    await persistAttachmentRestoreHistory(clearAttachmentRestoreHistory());
    toast.success("附件恢复历史已清空");
  };

  useEffect(() => {
    if (!highlightedImportReceipt) return;
    const timeoutId = window.setTimeout(() => {
      setHighlightedImportReceipt(false);
    }, 4_000);
    return () => window.clearTimeout(timeoutId);
  }, [highlightedImportReceipt]);

  useEffect(() => {
    if (!highlightedAttachmentRestoreHistoryId) return;
    const timeoutId = window.setTimeout(() => {
      setHighlightedAttachmentRestoreHistoryId(current =>
        current === highlightedAttachmentRestoreHistoryId ? null : current
      );
    }, 4_000);
    return () => window.clearTimeout(timeoutId);
  }, [highlightedAttachmentRestoreHistoryId]);

  const handleAttachmentImportFileChange = async (file: File | null) => {
    const readSequence = attachmentImportReadSequenceRef.current + 1;
    attachmentImportReadSequenceRef.current = readSequence;
    setAttachmentImportFile(file);
    setAttachmentImportPackage(null);
    setSelectedAttachmentCategoryKeys([]);
    setSelectedAttachmentImportKeys([]);
    setPendingAttachmentReplay(null);
    if (!file) {
      return;
    }

    try {
      const fileText = await file.text();
      if (attachmentImportReadSequenceRef.current !== readSequence) {
        return;
      }
      setAttachmentImportPackage(parseUserFileImportPackage(fileText));
    } catch (error) {
      if (attachmentImportReadSequenceRef.current !== readSequence) {
        return;
      }
      setAttachmentImportPackage(null);
      toast.error(
        error instanceof Error ? error.message : "解析附件备份包失败"
      );
    }
  };

  const toggleAttachmentImportSelection = (
    selectionKey: string,
    checked: boolean
  ) => {
    setSelectedAttachmentImportKeys(current =>
      checked
        ? current.includes(selectionKey)
          ? current
          : [...current, selectionKey]
        : current.filter(key => key !== selectionKey)
    );
  };

  const handleReplayAttachmentRestoreCategories = (
    item: DataSafetyAttachmentRestoreRecord
  ) => {
    if (!attachmentImportPackage) {
      toast.error("请先选择当前要回填的附件备份包");
      return;
    }

    setPendingAttachmentReplay(null);
    const categoryReplay = resolveAttachmentRestoreReplayCategories({
      selectedCategories: item.selectedCategories,
      availableCategoryKeys: attachmentImportCategoryOptions.map(
        option => option.key
      ),
    });
    setSelectedAttachmentCategoryKeys(categoryReplay.selectedCategories);

    if (!categoryReplay.hasExplicitCategoryFilter) {
      toast.success("已回填分类筛选：不限分类");
      return;
    }

    if (!categoryReplay.hasAnyMatchedCategory) {
      toast.error("当前附件包中没有匹配的历史分类，已回填为空筛选");
      return;
    }

    toast.success(
      categoryReplay.missingCount > 0
        ? `已回填 ${categoryReplay.selectedCategories.length} 个分类筛选，另有 ${categoryReplay.missingCount} 个分类当前不可用`
        : `已回填 ${categoryReplay.selectedCategories.length} 个分类筛选`
    );
  };

  const handleReplayAttachmentRestoreSelection = (
    item: DataSafetyAttachmentRestoreRecord
  ) => {
    if (!attachmentImportPackage) {
      toast.error("请先选择当前要回填的附件备份包");
      return;
    }

    const categoryReplay = resolveAttachmentRestoreReplayCategories({
      selectedCategories: item.selectedCategories,
      availableCategoryKeys: attachmentImportCategoryOptions.map(
        option => option.key
      ),
    });
    if (
      categoryReplay.hasExplicitCategoryFilter &&
      !categoryReplay.hasAnyMatchedCategory
    ) {
      toast.error("当前附件包中没有匹配的历史分类，无法回填附件选择");
      return;
    }

    setSelectedAttachmentCategoryKeys(categoryReplay.selectedCategories);
    setPendingAttachmentReplay({
      sourceFileName: item.sourceFileName,
      restoredFiles: item.restoredFiles,
      restoredFingerprints: item.restoredFingerprints,
    });
  };

  const handleRestoreAttachmentPackage = async () => {
    if (!attachmentImportPackage || !attachmentImportPlan) {
      toast.error("请先选择一个有效的附件备份包");
      return;
    }
    if (selectedAttachmentImportItems.length === 0) {
      toast.error("请至少勾选一个要恢复的附件");
      return;
    }
    if (attachmentPackageIntegrityReport?.status === "action") {
      toast.error("附件包内容自检未通过，请重新导出附件包后再恢复");
      return;
    }
    if (attachmentImportPlan.blockedCount > 0) {
      toast.error("当前冲突策略要求先处理重复附件，请切换策略或调整勾选后再恢复");
      return;
    }
    if (
      !window.confirm(
        [
          `将恢复 ${selectedAttachmentImportItems.length} 个附件，约 ${formatBytes(
            selectedAttachmentImportBytes
          )}。`,
          `当前策略：${
            attachmentImportConflictStrategy === "skip_duplicates"
              ? "跳过重复"
              : attachmentImportConflictStrategy === "import_all"
              ? "全部导入"
              : "发现冲突即阻断"
          }。`,
          `当前勾选中包含 ${selectedAttachmentImportSummary?.duplicateSelectedCount ?? 0} 个重复附件。`,
          attachmentImportPlan.duplicateCount > 0 &&
          (selectedAttachmentImportSummary?.duplicateSelectedCount ?? 0) === 0
            ? `当前计划共识别到 ${attachmentImportPlan.duplicateCount} 个重复附件，但当前勾选未包含这些重复项。`
            : null,
          selectedAttachmentImportSummary &&
          selectedAttachmentImportSummary.advice.length > 0
            ? `当前执行建议：\n${selectedAttachmentImportSummary.advice
                .map(item => `- ${item}`)
                .join("\n")}`
            : null,
          "确认后将开始写入本地附件数据。",
        ]
          .filter(Boolean)
          .join("\n")
      )
    ) {
      return;
    }

    const restoredItems: typeof selectedAttachmentImportItems = [];
    const failedSelectionKeys: string[] = [];

    for (const file of selectedAttachmentImportItems) {
      try {
        await restoreAttachmentPackageMutation.mutateAsync({
          filename: file.filename,
          base64Data: file.contentBase64,
          mimeType: file.mimeType ?? "application/octet-stream",
          size: file.size,
          category: file.category ?? undefined,
          notes: buildUserFilePackageRestoreNotes(file) ?? undefined,
        });
        restoredItems.push(file);
      } catch {
        failedSelectionKeys.push(file.selectionKey);
      }
    }

    if (restoredItems.length > 0) {
      try {
        const nextHistory = appendAttachmentRestoreHistoryRecord(
          attachmentRestoreHistory,
          {
            sourceFileName:
              attachmentImportFile?.name ?? "attachment-package.json",
            packageSource: attachmentImportPackage.source,
            restoredCount: restoredItems.length,
            skippedCount:
              attachmentImportPlan.total - selectedAttachmentImportItems.length,
            failedCount: failedSelectionKeys.length,
            selectedCategories: selectedAttachmentCategoryKeys,
            restoredFiles: restoredItems
              .map(item => item.filename)
              .slice(0, 24),
            restoredFingerprints: restoredItems.map(
              item => item.replayFingerprint
            ),
            restoredAiArtifactSources: restoredItems
              .map(item => {
                const source = parseAiArtifactFileSource(item.notes);
                return source
                  ? {
                      filename: item.filename,
                      runId: source.runId,
                      step: source.step,
                      title: source.title,
                    }
                  : null;
              })
              .filter(
                (
                  source
                ): source is {
                  filename: string;
                  runId: string;
                  step: number | null;
                  title: string | null;
                } => Boolean(source)
              )
              .slice(0, 24),
          }
        );
        await persistAttachmentRestoreHistory(nextHistory);
        setHighlightedAttachmentRestoreHistoryId(nextHistory[0]?.id ?? null);
      } catch {
        toast.error("附件恢复已完成，但恢复历史写入失败");
      }
    }

    if (failedSelectionKeys.length === 0) {
      setAttachmentImportFile(null);
      setAttachmentImportPackage(null);
      setAttachmentImportConflictStrategy("skip_duplicates");
      setSelectedAttachmentCategoryKeys([]);
      setSelectedAttachmentImportKeys([]);
      toast.success(`已恢复 ${restoredItems.length} 个附件，已定位到恢复历史`);
      return;
    }

    setSelectedAttachmentImportKeys(failedSelectionKeys);
    toast.error(
      restoredItems.length > 0
        ? `已恢复 ${restoredItems.length} 个附件，另有 ${failedSelectionKeys.length} 个恢复失败，请重试`
        : `有 ${failedSelectionKeys.length} 个附件恢复失败，请重试`
    );
  };

  useEffect(() => {
    if (!attachmentImportPackage) {
      setSelectedAttachmentCategoryKeys([]);
      return;
    }

    setSelectedAttachmentCategoryKeys(
      listUserFileImportCategories(attachmentImportPackage.files).map(
        option => option.key
      )
    );
  }, [attachmentImportPackage]);

  useEffect(() => {
    if (!attachmentImportPlan) {
      setSelectedAttachmentImportKeys([]);
      return;
    }

    setSelectedAttachmentImportKeys(
      attachmentImportPlan.items
        .filter(item => item.resolution === "import")
        .map(item => item.selectionKey)
    );
  }, [attachmentImportPlan, attachmentImportConflictStrategy]);

  useEffect(() => {
    if (!pendingAttachmentReplay || !attachmentImportPlan) {
      return;
    }

    const replay = resolveAttachmentRestoreReplaySelection({
      plan: attachmentImportPlan,
      replay: pendingAttachmentReplay,
      skipDuplicateImports:
        attachmentImportConflictStrategy === "skip_duplicates",
      currentSourceFileName: attachmentImportFile?.name,
    });
    const messageSuffix = [
      replay.sourceMismatch ? "当前附件包与历史来源不同，已按当前包匹配" : null,
      replay.duplicateBlockedCount > 0 &&
      attachmentImportConflictStrategy === "skip_duplicates"
        ? `${replay.duplicateBlockedCount} 个当前因重复被排除`
        : null,
      replay.missingCount > 0
        ? `${replay.missingCount} 个未在当前附件包中找到`
        : null,
    ]
      .filter(Boolean)
      .join("，");

    setSelectedAttachmentImportKeys(replay.selectedSelectionKeys);
    setPendingAttachmentReplay(null);

    if (replay.selectedSelectionKeys.length === 0) {
      toast.error(
        messageSuffix
          ? `没有可回填的附件选择，${messageSuffix}`
          : "当前附件包中没有可回填的附件选择"
      );
      return;
    }

    toast.success(
      messageSuffix
        ? `已回填 ${replay.selectedSelectionKeys.length} 个附件选择，${messageSuffix}`
        : `已回填 ${replay.selectedSelectionKeys.length} 个附件选择`
    );
  }, [
    attachmentImportPlan,
    attachmentImportConflictStrategy,
    pendingAttachmentReplay,
  ]);

  if (loading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        页面加载中...
      </div>
    );
  }

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
              <ShieldCheck className="text-amber-600" size={22} />
              数据安全
            </h1>
            <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
              导出当前用户数据、导入历史备份，并在本地 server
              模式下为整个存储创建快照。
            </p>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                  本地就绪检查清单
                </CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  把本地 server、数据层、附件、快照、局域网和 AI
                  状态汇总成可执行检查项。
                </p>
              </div>
              <Badge
                variant="outline"
                className={formatLocalReadinessStatusTone(
                  localReadinessReport.summary.status
                )}
              >
                {formatLocalReadinessStatusLabel(
                  localReadinessReport.summary.status
                )}
              </Badge>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void handleCopyLocalReadinessReport();
                  }}
                >
                  <Copy size={14} />
                  复制就绪报告
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadLocalReadinessJson}
                >
                  <Archive size={14} />
                  下载就绪 JSON
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void handleCopyLocalDiagnosticsBundle();
                  }}
                >
                  <Copy size={14} />
                  复制诊断包
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleDownloadLocalDiagnosticsBundleJson}
                >
                  <Archive size={14} />
                  下载诊断包 JSON
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <div className="rounded-2xl border border-border/60 bg-background/45 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    {localReadinessReport.summary.headline}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    本清单优先服务本机和小团队长期使用，不按公开高并发部署标准打分。
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold tabular-nums">
                    {localReadinessReport.summary.score}
                  </p>
                  <p className="text-xs text-muted-foreground">就绪分</p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${localReadinessReport.summary.score}%`,
                  }}
                />
              </div>
              <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                <p>就绪：{localReadinessReport.summary.okCount}</p>
                <p>建议：{localReadinessReport.summary.warningCount}</p>
                <p>处理：{localReadinessReport.summary.actionCount}</p>
                <p>待确认：{localReadinessReport.summary.unknownCount}</p>
              </div>
            </div>

            {localReadinessActionPlan.length > 0 ? (
              <div className="rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 text-sm dark:border-amber-900/60 dark:bg-amber-950/20">
                <p className="font-medium text-amber-900 dark:text-amber-100">
                  下一步优先处理
                </p>
                <div className="mt-3 grid gap-2 md:grid-cols-3">
                  {localReadinessActionPlan.map(item => (
                    <div
                      key={`local-readiness-action-${item.id}`}
                      className="rounded-xl border border-amber-200/70 bg-background/60 p-3 dark:border-amber-900/50"
                    >
                      <p className="text-xs font-medium text-amber-900 dark:text-amber-100">
                        {item.order}. {item.title} · {item.actionLabel}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid gap-3 lg:grid-cols-3">
              {localReadinessReport.items.map(item => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border/60 bg-background/40 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${formatLocalReadinessStatusTone(
                        item.status
                      )}`}
                    >
                      <LocalReadinessStatusIcon status={item.status} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{item.title}</p>
                        <Badge variant="outline" className="text-[11px]">
                          {formatLocalReadinessPriorityLabel(item.priority)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ListChecks size={18} className="text-cyan-600" />
                  本地上手与恢复演练
                </CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  记录你是否完成过关键本地操作习惯。这里不会执行真实恢复，只帮助你提前确认流程。
                </p>
              </div>
              <Badge
                variant="outline"
                className={
                  localSetupGuideReport.summary.status === "complete"
                    ? formatLocalSetupGuideStatusTone("done")
                    : localSetupGuideReport.summary.status === "action"
                      ? formatLocalSetupGuideStatusTone("action")
                      : formatLocalSetupGuideStatusTone("pending")
                }
              >
                {formatLocalSetupGuideSummaryLabel(
                  localSetupGuideReport.summary.status
                )}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <div className="rounded-2xl border border-border/60 bg-background/45 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    {localSetupGuideReport.summary.headline}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    必做步骤{" "}
                    {localSetupGuideReport.summary.completedRequiredCount} /{" "}
                    {localSetupGuideReport.summary.requiredCount}
                    {localSetupGuideReport.summary.optionalCount > 0
                      ? `，可选步骤 ${localSetupGuideReport.summary.completedOptionalCount} / ${localSetupGuideReport.summary.optionalCount}`
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold tabular-nums">
                    {localSetupGuideReport.summary.progressPercent}%
                  </p>
                  <p className="text-xs text-muted-foreground">演练进度</p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-cyan-500 transition-all"
                  style={{
                    width: `${localSetupGuideReport.summary.progressPercent}%`,
                  }}
                />
              </div>
              {nextLocalSetupGuideStep ? (
                <div className="mt-3 rounded-xl border border-cyan-300/60 bg-cyan-50/70 p-3 text-xs leading-relaxed text-cyan-950 dark:border-cyan-900/60 dark:bg-cyan-950/20 dark:text-cyan-100">
                  <p className="font-medium">
                    下一步：{nextLocalSetupGuideStep.nextActionLabel} ·{" "}
                    {nextLocalSetupGuideStep.title}
                  </p>
                  <p className="mt-1 text-cyan-900/80 dark:text-cyan-100/80">
                    {nextLocalSetupGuideStep.description}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              {localSetupGuideReport.steps.map(step => (
                <div
                  key={step.id}
                  className="rounded-xl border border-border/60 bg-background/40 p-4"
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={step.status === "done"}
                      disabled={
                        !step.canToggle || saveSetupGuideMutation.isPending
                      }
                      onCheckedChange={checked =>
                        void handleToggleLocalSetupGuideStep(
                          step.id,
                          checked === true
                        )
                      }
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{step.title}</p>
                        <Badge
                          variant="outline"
                          className={`text-[11px] ${formatLocalSetupGuideStatusTone(
                            step.status
                          )}`}
                        >
                          {formatLocalSetupGuideStatusLabel(step.status)}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {formatLocalSetupGuideSourceLabel(step.source)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-cyan-300/60 bg-cyan-50/70 p-4 text-xs leading-relaxed text-cyan-900 dark:border-cyan-900/60 dark:bg-cyan-950/20 dark:text-cyan-100">
              导出成功会自动标记“导出一次当前用户数据”；复制任一访问地址会自动标记“保存可靠访问地址”。恢复路径步骤仅确认你理解流程，不会在这里恢复或覆盖数据。
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <HardDrive size={18} className="text-sky-600" />
              当前本地路径
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <p className="text-sm text-muted-foreground">
              明确当前服务把结构化数据、快照和附件写到哪里，便于做同步、备份、迁移和排障。
            </p>

            {localRuntimeQuery.isPending ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                正在读取本地路径信息...
              </div>
            ) : localRuntimeQuery.data ? (
              <div className="space-y-3" data-testid="local-runtime-card">
                <div className="grid gap-3 md:grid-cols-3">
                  {[
                    {
                      key: "data-file",
                      label: "数据文件",
                      value: localRuntimeQuery.data.dataFile,
                    },
                    {
                      key: "backup-dir",
                      label: "快照目录",
                      value: localRuntimeQuery.data.backupDir,
                    },
                    {
                      key: "uploads-dir",
                      label: "附件目录",
                      value: localRuntimeQuery.data.uploadsDir,
                    },
                  ].map(item => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-border/60 bg-background/40 p-4"
                    >
                      <p className="text-xs text-muted-foreground">{item.label}</p>
                      <p className="mt-2 break-all font-mono text-xs leading-relaxed">
                        {item.value ?? "当前模式下不可用"}
                      </p>
                      <div className="mt-3">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleCopyLocalRuntimePath(item.label, item.value)
                          }
                          disabled={!item.value}
                        >
                          <Copy size={14} />
                          复制路径
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-sky-300/60 bg-sky-50/70 p-4 text-sm text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-100">
                  <p className="font-medium">
                    当前模式：
                    {localRuntimeQuery.data.localServerMode
                      ? "本地 server"
                      : "MySQL / 服务端"}{" "}
                    · 附件驱动：{localRuntimeQuery.data.storageDriver}
                  </p>
                  <div className="mt-2 space-y-1 text-xs leading-relaxed">
                    {localRuntimeQuery.data.notes.map(note => (
                      <p key={note}>- {note}</p>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                暂时无法读取本地路径信息，请确认已经登录并刷新页面。
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Network size={18} className="text-teal-600" />
              本地 / 局域网访问助手
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <p className="text-sm text-muted-foreground">
              用于确认当前 server 的访问地址。本机使用 `localhost`
              最稳；手机或其他设备访问时，需要和服务器处于同一网络，并以宿主机
              IP 与映射端口为准。
            </p>

            {localAccessQuery.isPending ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                正在检测本地访问地址...
              </div>
            ) : localAccessQuery.data ? (
              <div className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          当前访问
                        </p>
                        <p className="mt-2 break-all text-sm font-medium">
                          {localAccessQuery.data.currentOrigin}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          localAccessQuery.data.secureContext
                            ? "border-emerald-300/60 text-emerald-700 dark:text-emerald-300"
                            : "border-amber-300/60 text-amber-700 dark:text-amber-300"
                        }
                      >
                        {localAccessQuery.data.secureContext
                          ? "安全上下文"
                          : "普通 HTTP"}
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void handleCopyAccessUrl(
                            localAccessQuery.data.currentOrigin
                          )
                        }
                      >
                        <Copy size={14} />
                        复制
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <a href={localAccessQuery.data.currentOrigin}>
                          <ExternalLink size={14} />
                          打开
                        </a>
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                    <p className="text-xs text-muted-foreground">本机访问</p>
                    <p className="mt-2 break-all text-sm font-medium">
                      {localAccessQuery.data.loopbackUrl}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      `localhost` 的 HTTP 在浏览器里通常仍可用于 PWA / Service
                      Worker 调试。
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void handleCopyAccessUrl(
                            localAccessQuery.data.loopbackUrl
                          )
                        }
                      >
                        <Copy size={14} />
                        复制
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <a href={localAccessQuery.data.loopbackUrl}>
                          <ExternalLink size={14} />
                          打开
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">局域网候选地址</p>
                    <Badge variant="outline">
                      {localAccessQuery.data.lanUrls.length} 个
                    </Badge>
                  </div>
                  {localAccessQuery.data.lanUrls.length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {localAccessQuery.data.lanUrls.map(item => (
                        <div
                          key={`${item.label}:${item.url}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/50 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">
                              {item.label} · {item.family}
                            </p>
                            <p className="break-all text-sm font-medium">
                              {item.url}
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleCopyAccessUrl(item.url)}
                            >
                              <Copy size={14} />
                              复制
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <a href={item.url}>
                                <ExternalLink size={14} />
                                打开
                              </a>
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">
                      暂未检测到可用的 IPv4 局域网地址。Docker
                      环境下请优先查看宿主机 IP 和端口映射。
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-amber-300/60 bg-amber-50/70 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-100">
                  <p className="font-medium">本地部署注意事项</p>
                  <div className="mt-2 space-y-1 text-xs leading-relaxed">
                    {localAccessQuery.data.warnings.map(warning => (
                      <p key={warning}>- {warning}</p>
                    ))}
                    <p>
                      - 后期通过 frp 暴露时建议使用
                      HTTPS；否则页面可访问，但安装 PWA 和 Service Worker
                      可能不会启用。
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                暂时无法读取访问诊断信息，请确认已经登录并刷新页面。
              </div>
            )}
          </CardContent>
        </Card>

        <Card
          className="glass-card border-0"
          data-testid="attachment-inventory-card"
        >
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Archive size={18} className="text-violet-500" />
                  附件清单与备份计划
                </CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  将当前上传附件整理成可复制、可导出的清单，方便本地备份、迁移前检查和
                  AI 规划。
                </p>
              </div>
              <Badge variant="outline">
                {attachmentSummary.count} 个 ·{" "}
                {formatBytes(attachmentSummary.totalBytes)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            <p className="text-sm text-muted-foreground">
              清单只导出元数据，不包含附件二进制；真正迁移附件仍应使用文件页的附件包导出或本地快照。
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopyAttachmentInventory();
                }}
              >
                <Copy size={14} />
                复制附件清单
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportAttachmentInventoryCsv}
              >
                <Archive size={14} />
                导出附件 CSV
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportAttachmentInventoryJson}
              >
                <Archive size={14} />
                导出附件 JSON
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopyAttachmentInventoryJson();
                }}
              >
                <Copy size={14} />
                复制附件 JSON
              </Button>
              <Button asChild size="sm" variant="secondary">
                <a href={attachmentInventoryAiBackupPlanHref}>
                  <ListChecks size={14} />
                  AI 生成附件备份计划
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        <UserDataImportExportSection
          attachmentCount={attachmentSummary.count}
          attachmentTotalBytes={attachmentSummary.totalBytes}
          importFilename={importFile?.name ?? null}
          importMode={importMode}
          importPreview={currentImportPreview}
          importImpactPreview={importImpactPreview}
          isExporting={exportMutation.isPending}
          isImporting={importMutation.isPending}
          isImportBlocked={importBlocked}
          importBlockReason={importBlockReason}
          lastImportReceipt={lastImportReceipt}
          highlightedImportReceipt={highlightedImportReceipt}
          onExport={() => void handleExport()}
          onImportFileChange={file => void handleImportFileChange(file)}
          onImportModeChange={setImportMode}
          onCopyImportPreviewAiPrompt={() =>
            void handleCopyImportPreviewAiPrompt()
          }
          onCopyImportPreviewJson={() => void handleCopyImportPreviewJson()}
          onCopyImportPreview={() => void handleCopyImportPreviewMarkdown()}
          onExportImportPreview={handleExportImportPreviewMarkdown}
          onExportImportPreviewJson={handleExportImportPreviewJson}
          onCopyImportReceipt={() => void handleCopyImportReceiptMarkdown()}
          onDownloadImportReceiptJson={handleDownloadImportReceiptJson}
          onImport={() => void handleImport()}
        />

        {recentExportMilestone ? (
          <Card
            className="glass-card border-0 border-emerald-300/60 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/20"
            data-testid="export-milestone-callout"
          >
            <CardContent className="space-y-3 p-4 lg:p-5 text-sm text-emerald-950 dark:text-emerald-100">
              <p className="font-medium">
                {recentExportMilestone.dualRecoveryPath
                  ? "用户导出已完成，双恢复路径已建立"
                  : "用户导出已完成"}
              </p>
              <div className="space-y-1 text-xs leading-relaxed text-emerald-900/80 dark:text-emerald-100/80">
                <p>
                  - 导出时间：
                  {new Date(recentExportMilestone.exportedAt).toLocaleString(
                    "zh-CN"
                  )}
                </p>
                {recentExportMilestone.dualRecoveryPath ? (
                  <p>
                    - 现在你已经同时拥有“本地快照 + 用户导出”两条恢复路径；后续迁移或排障时可以把它们配合使用。
                  </p>
                ) : (
                  <p>
                    - 当前已完成用户级导出；如果你还没有创建本地快照，建议继续到下方建立完整恢复点。
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyLocalDiagnosticsBundle()}
                >
                  <Copy size={14} />
                  复制本地诊断包
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Upload size={18} className="text-violet-500" />
              附件包恢复
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <p className="text-sm text-muted-foreground">
              从文件页导出的单文件 /
              多文件备份包中恢复附件，不会影响结构化数据。适合只迁移截图、笔记附件和资料文件。
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopyAttachmentRestorePlanReport();
                }}
                disabled={
                  !attachmentImportFile ||
                  !attachmentImportPackage ||
                  !attachmentImportPlan ||
                  !attachmentImportPlanSummary
                }
              >
                <Copy size={14} />
                复制恢复计划
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadAttachmentRestorePlanJson}
                disabled={
                  !attachmentImportFile ||
                  !attachmentImportPackage ||
                  !attachmentImportPlan ||
                  !attachmentImportPlanSummary
                }
              >
                <Archive size={14} />
                下载恢复计划 JSON
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="attachment-import-package-input">
                选择附件备份包
              </Label>
              <Input
                id="attachment-import-package-input"
                type="file"
                aria-label="选择附件备份包"
                accept="application/json,.json"
                onChange={event =>
                  void handleAttachmentImportFileChange(
                    event.target.files?.[0] ?? null
                  )
                }
              />
              <p className="text-xs text-muted-foreground">
                当前文件：
                {attachmentImportFile ? attachmentImportFile.name : "未选择"}
              </p>
            </div>

            {attachmentImportPackage && attachmentImportPlan ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {attachmentImportPackage.source === "bundle"
                      ? `多文件备份包 · ${attachmentImportPlan.total} 个附件`
                      : attachmentImportPlan.items[0]?.filename}
                  </p>
                  {attachmentImportPlanSummary ? (
                    <Badge
                      variant={
                        attachmentImportPlanSummary.status === "ok"
                          ? "default"
                          : "outline"
                      }
                    >
                      {attachmentImportPlanSummary.statusLabel}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <p>
                    包类型：
                    {attachmentImportPackage.source === "bundle"
                      ? "多文件备份包"
                      : "单文件备份包"}
                  </p>
                  <p>
                    导出时间：
                    {new Date(
                      attachmentImportPackage.exportedAt
                    ).toLocaleString("zh-CN")}
                  </p>
                  <p>计划恢复：{attachmentImportPlan.importCount} 个</p>
                  <p>检测到重复：{attachmentImportPlan.duplicateCount} 个</p>
                  <p>冲突阻断：{attachmentImportPlan.blockedCount} 个</p>
                  {attachmentImportPlanSummary ? (
                    <>
                      <p>
                        恢复大小：
                        {formatBytes(selectedAttachmentImportBytes)} / 总计{" "}
                        {formatBytes(attachmentImportPlanSummary.totalBytes)}
                      </p>
                      <p>
                        预计耗时：
                        {selectedAttachmentImportSummary?.estimatedRestoreLabel ??
                          attachmentImportPlanSummary.estimatedRestoreLabel}
                      </p>
                      <p>
                        分类覆盖：
                        {
                          attachmentImportPlanSummary.categoryCount
                        } 类，未分类{" "}
                        {attachmentImportPlanSummary.uncategorizedCount} 个
                      </p>
                      <p>
                        重复率：
                        {attachmentImportPlanSummary.duplicateRatio.toFixed(0)}
                        %，重复大小{" "}
                        {formatBytes(
                          attachmentImportPlanSummary.duplicateBytes
                        )}
                      </p>
                      <p>
                        最大文件：
                        {attachmentImportPlanSummary.largestFile
                          ? `${attachmentImportPlanSummary.largestFile.filename} · ${formatBytes(
                              attachmentImportPlanSummary.largestFile.size
                            )}`
                          : "无"}
                      </p>
                    </>
                  ) : null}
                </div>
                {attachmentImportPlanSummary ? (
                  <div className="mt-3 rounded-lg border border-border/50 bg-background/40 p-3 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      {attachmentImportPlanSummary.statusDescription}
                    </p>
                    <p className="mt-1">
                      以下建议基于整包计划；“当前执行摘要”仅反映你当前勾选的恢复子集。
                    </p>
                    <div className="mt-2 space-y-1">
                      {attachmentImportPlanSummary.advice.map(item => (
                        <p key={item}>- {item}</p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {attachmentPackageIntegrityReport ? (
                  <div className="mt-3 rounded-lg border border-border/50 bg-background/40 p-3 text-xs text-muted-foreground">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-foreground">
                        附件内容自检
                      </p>
                      <Badge
                        variant={
                          attachmentPackageIntegrityReport.status === "ok"
                            ? "default"
                            : "outline"
                        }
                      >
                        {attachmentPackageIntegrityReport.statusLabel}
                      </Badge>
                    </div>
                    <p className="mt-2">
                      {attachmentPackageIntegrityReport.statusDescription}
                    </p>
                    <div className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-5">
                      <p>
                        可恢复内容：
                        {attachmentPackageIntegrityReport.validFiles} /{" "}
                        {attachmentPackageIntegrityReport.totalFiles}
                      </p>
                      <p>
                        base64 异常：
                        {attachmentPackageIntegrityReport.invalidBase64Files}
                      </p>
                      <p>
                        大小不一致：
                        {attachmentPackageIntegrityReport.sizeMismatchFiles}
                      </p>
                      <p>
                        指纹不一致：
                        {attachmentPackageIntegrityReport.hashMismatchFiles}
                      </p>
                      <p>
                        声明 / 实际：
                        {formatBytes(
                          attachmentPackageIntegrityReport.declaredBytes
                        )}{" "}
                        /{" "}
                        {formatBytes(
                          attachmentPackageIntegrityReport.decodedBytes
                        )}
                      </p>
                    </div>
                    <div className="mt-2 space-y-1">
                      {attachmentPackageIntegrityReport.advice.map(item => (
                        <p key={item}>- {item}</p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {attachmentImportDuplicateNameGroups.length > 0 ? (
                  <div className="mt-3 rounded-lg border border-amber-300/60 bg-amber-50/70 p-3 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-100">
                    <p className="font-medium">重名附件需要复核</p>
                    <div className="mt-2 space-y-1">
                      {attachmentImportDuplicateNameGroups.map(group => (
                        <p key={group.filename}>
                          {group.filename}：{group.count} 个同名文件，预计恢复{" "}
                          {group.importCount} 个，重复跳过{" "}
                          {group.duplicateCount} 个，合计{" "}
                          {formatBytes(group.totalBytes)}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {attachmentImportCategoryOptions.length > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">按分类过滤恢复</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSelectedAttachmentCategoryKeys(
                          attachmentImportCategoryOptions.map(
                            option => option.key
                          )
                        )
                      }
                    >
                      全选分类
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedAttachmentCategoryKeys([])}
                    >
                      清空过滤
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {attachmentImportCategoryOptions.map(option => {
                    const selected = selectedAttachmentCategoryKeys.includes(
                      option.key
                    );
                    return (
                      <Button
                        key={option.key}
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        onClick={() =>
                          setSelectedAttachmentCategoryKeys(current =>
                            current.includes(option.key)
                              ? current.filter(key => key !== option.key)
                              : [...current, option.key]
                          )
                        }
                      >
                        {formatUserFileImportCategoryLabel(option.key)} ·{" "}
                        {option.count}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="rounded-xl border border-border/60 bg-background/30 p-4">
              <div className="space-y-3 text-sm">
                <div className="space-y-1">
                  <p className="font-medium">重复附件冲突策略</p>
                  <p className="text-xs text-muted-foreground">
                    按文件名、大小、类型、分类、备注识别重复附件，再决定跳过、全部导入或直接阻断。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={
                      attachmentImportConflictStrategy === "skip_duplicates"
                        ? "default"
                        : "outline"
                    }
                    onClick={() =>
                      setAttachmentImportConflictStrategy("skip_duplicates")
                    }
                  >
                    跳过重复
                  </Button>
                  <Button
                    size="sm"
                    variant={
                      attachmentImportConflictStrategy === "import_all"
                        ? "default"
                        : "outline"
                    }
                    onClick={() =>
                      setAttachmentImportConflictStrategy("import_all")
                    }
                  >
                    全部导入
                  </Button>
                  <Button
                    size="sm"
                    variant={
                      attachmentImportConflictStrategy === "abort_on_conflict"
                        ? "default"
                        : "outline"
                    }
                    onClick={() =>
                      setAttachmentImportConflictStrategy("abort_on_conflict")
                    }
                  >
                    发现冲突即阻断
                  </Button>
                </div>
              </div>
            </div>

            {attachmentImportPlan ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">恢复预览</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSelectedAttachmentImportKeys(
                          attachmentImportPlan.items
                            .filter(item => item.resolution === "import")
                            .map(item => item.selectionKey)
                        )
                      }
                    >
                      全选可恢复项
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedAttachmentImportKeys([])}
                      disabled={selectedAttachmentImportKeys.length === 0}
                    >
                      清空勾选
                    </Button>
                  </div>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {attachmentImportPlan.items.map((item, index) => (
                    <div
                      key={`${item.fingerprint}-${index}`}
                      className="rounded-xl border border-border/60 bg-background/30 p-3"
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={selectedAttachmentImportKeys.includes(
                            item.selectionKey
                          )}
                          onCheckedChange={checked =>
                            toggleAttachmentImportSelection(
                              item.selectionKey,
                              checked === true
                            )
                          }
                          disabled={item.resolution !== "import"}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">
                              {item.resolution === "blocked"
                                ? "冲突阻断"
                                : item.resolution === "skip"
                                  ? "重复跳过"
                                  : item.duplicate
                                    ? "重复但导入"
                                    : "将导入"}
                            </Badge>
                            <p className="text-sm font-medium">
                              {item.filename}
                            </p>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.mimeType ?? "application/octet-stream"} ·{" "}
                            {formatBytes(item.size)}
                            {item.category ? ` · ${item.category}` : ""}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    当前已勾选 {selectedAttachmentImportItems.length} 个附件。
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {`当前勾选大小 ${formatBytes(
                      selectedAttachmentImportBytes
                    )}，含重复 ${selectedAttachmentImportDuplicateCount} 个。`}
                  </p>
                  <div className="rounded-lg border border-border/50 bg-background/40 p-3 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">当前执行摘要</p>
                    <p className="mt-1">
                      {`本次如果立即恢复，将写入 ${selectedAttachmentImportItems.length} 个附件，约 ${formatBytes(
                        selectedAttachmentImportBytes
                      )}，重复项 ${selectedAttachmentImportDuplicateCount} 个。阻断项 ${
                        selectedAttachmentImportItems.filter(
                          item => item.resolution === "blocked"
                        ).length
                      } 个。预计耗时 ${
                        selectedAttachmentImportSummary?.estimatedRestoreLabel ??
                        "未知"
                      }。`}
                    </p>
                    {selectedAttachmentImportSummary &&
                    selectedAttachmentImportSummary.advice.length > 0 ? (
                      <div className="mt-2 space-y-1">
                        {selectedAttachmentImportSummary.advice.map(item => (
                          <p key={item}>- {item}</p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            <Button
              onClick={() => void handleRestoreAttachmentPackage()}
              disabled={
                restoreAttachmentPackageMutation.isPending ||
                !attachmentImportPackage ||
                attachmentPackageIntegrityReport?.status === "action" ||
                attachmentImportPlanSummary?.status === "blocked"
              }
            >
              <Upload />
              {restoreAttachmentPackageMutation.isPending
                ? "恢复中..."
                : "恢复选中附件"}
            </Button>

            <AttachmentRestoreHistorySection
              history={attachmentRestoreHistory}
              highlightedHistoryId={highlightedAttachmentRestoreHistoryId}
              canReplay={attachmentImportPackage != null}
              isSaving={saveSettingsMutation.isPending}
              onTrimHistory={limit =>
                void handleTrimAttachmentRestoreHistory(limit)
              }
              onClearHistory={() => void handleClearAttachmentRestoreHistory()}
              onReplayCategories={handleReplayAttachmentRestoreCategories}
              onReplaySelection={handleReplayAttachmentRestoreSelection}
            />
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Archive size={18} className="text-rose-500" />
              本地快照
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            {!localMode ? (
              <p className="text-sm text-muted-foreground">
                快照备份仅在本地 server 模式下可用。
              </p>
            ) : user?.role !== "admin" ? (
              <p className="text-sm text-muted-foreground">
                只有管理员可以创建和恢复整个本地 store 的快照。
              </p>
            ) : (
              <>
                {recentBackupMilestone ? (
                  <div
                    className="rounded-xl border border-emerald-300/60 bg-emerald-50/70 p-4 text-sm text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-100"
                    data-testid="backup-milestone-callout"
                  >
                    <p className="font-medium">
                      {recentBackupMilestone.firstBackup
                        ? LOCAL_SAFETY_BASELINE_FIRST_SUCCESS_LABEL
                        : "新的本地快照已建立"}
                    </p>
                    <div className="mt-2 space-y-1 text-xs leading-relaxed">
                      <p>
                        - 当前快照：
                        <span className="font-mono">
                          {recentBackupMilestone.filename}
                        </span>
                      </p>
                      {recentBackupMilestone.firstBackup ? (
                        <>
                          <p>
                            - 现在你已经拥有最小安全基线：结构化数据和本地附件都有了第一个完整恢复点。
                          </p>
                          <p>
                            - 建议下一步先预览这份快照，再导出一次当前用户数据，形成“本地快照 + 用户导出”两条恢复路径。
                          </p>
                        </>
                      ) : (
                        <p>
                          - 建议顺手预览这份快照，确认当前数据和附件都已经进入新的恢复点。
                        </p>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void handleInspectBackup(recentBackupMilestone.filename)
                        }
                      >
                        预览当前快照
                      </Button>
                      {recentBackupMilestone.firstBackup ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleExport()}
                          disabled={exportMutation.isPending}
                        >
                          {exportMutation.isPending
                            ? "导出中..."
                            : "继续：导出我的数据"}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

              <LocalBackupManagementSection
                backupLabel={backupLabel}
                onBackupLabelChange={setBackupLabel}
                onCreateBackup={() => void handleCreateBackup()}
                backups={backupsQuery.data ?? []}
                retentionReport={backupRetentionReport}
                retentionItemsByFilename={backupRetentionItems}
                selectedBackupPreviewFilename={selectedBackupPreviewFilename}
                inspection={
                  backupInspectionQuery.data?.filename ===
                  selectedBackupPreviewFilename
                    ? backupInspectionQuery.data
                    : null
                }
                inspectionError={backupInspectionQuery.error}
                backupAuditReport={backupAuditReport}
                isAuditingBackups={auditBackupsMutation.isPending}
                isCreatingBackup={createBackupMutation.isPending}
                isImportingBackupPackage={importBackupPackageMutation.isPending}
                isInspectingBackup={backupInspectionQuery.isFetching}
                isRestoringBackup={restoreBackupMutation.isPending}
                isExportingBackupPackage={exportBackupPackageMutation.isPending}
                isDeletingBackup={deleteBackupMutation.isPending}
                onCopyRetentionReport={() =>
                  void handleCopyBackupRetentionReport()
                }
                onDownloadRetentionJson={handleDownloadBackupRetentionJson}
                onAuditBackups={() => void handleAuditBackups()}
                onCopyBackupAuditReport={() =>
                  void handleCopyBackupAuditReport()
                }
                onDownloadBackupAuditMarkdown={
                  handleDownloadBackupAuditMarkdown
                }
                onDownloadBackupAuditJson={handleDownloadBackupAuditJson}
                onImportBackupPackage={event =>
                  void handleImportBackupPackage(event)
                }
                onInspectBackup={filename => void handleInspectBackup(filename)}
                onCopyBackupInspectionReport={(
                  backup,
                  inspection,
                  retentionItem
                ) =>
                  void handleCopyBackupInspectionReport(
                    backup,
                    inspection,
                    retentionItem
                  )
                }
                onDownloadBackupInspectionJson={
                  handleDownloadBackupInspectionJson
                }
                onRestoreBackup={filename => void handleRestoreBackup(filename)}
                onExportBackupPackage={filename =>
                  void handleExportBackupPackage(filename)
                }
                onDeleteBackup={filename => void handleDeleteBackup(filename)}
              />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
