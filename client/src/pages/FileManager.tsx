/**
 * File Manager Page
 * Upload / list / delete user attachments via tRPC backend.
 */
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  buildUserFilesPackageDownloadName,
  buildUserFilePackageDownloadName,
  buildUserFilePackageRestoreNotes,
  filterUserFilePackageEntriesByCategories,
  formatUserFileImportCategoryLabel,
  listUserFileImportCategories,
  parseUserFileImportPackage,
  planUserFilePackageImport,
  serializeUserFilePackage,
  serializeUserFilesPackage,
} from "@/lib/filePackages";
import {
  buildUserFileInventoryAiBackupPlanHref,
  formatUserFileInventoryCsv,
  formatUserFileInventoryJson,
  formatUserFileInventoryMarkdown,
} from "@/lib/userFileInventory";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import { parseAiRunSourceFile } from "@/lib/aiRunSources";
import { formatFeatureLabel, formatRunStatus } from "@/lib/aiDisplay";
import { parseAiArtifactFileSource } from "@/lib/fileSources";
import {
  buildFileManagerHref,
  parseFileManagerRoute,
  type FileManagerRouteIntentKind,
} from "@/lib/filesRoute";
import { formatBytes } from "@/lib/formatBytes";
import { buildAttachmentPackageIntegrityReport } from "@/lib/attachmentPackageIntegrity";
import { sha256Bytes } from "@/lib/browserSha256";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { trpc } from "@/lib/trpc";
import { motion } from "framer-motion";
import {
  Bot,
  Download,
  ExternalLink,
  FileText,
  Files,
  Image as ImageIcon,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocation, useSearch } from "wouter";

function downloadJson(filename: string, data: string) {
  downloadTextFile(filename, data, "application/json;charset=utf-8");
}

function downloadTextFile(filename: string, data: string, type: string) {
  const blob = new Blob([data], {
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

async function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("读取文件失败"));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("读取文件失败：未知返回类型"));
        return;
      }
      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error("读取文件失败：非法 DataURL"));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.readAsDataURL(blob);
  });
}

async function hashBlobSha256(blob: Blob) {
  return sha256Bytes(new Uint8Array(await blob.arrayBuffer()));
}

function getFilePackageSource(notes: string | null | undefined) {
  const source = parseAiArtifactFileSource(notes);
  return source ? ({ kind: "ai-artifact", ...source } as const) : null;
}

async function readFileAsBase64(file: File): Promise<string> {
  const maxBytes = 30 * 1024 * 1024; // keep a conservative limit on the client
  if (file.size > maxBytes) {
    throw new Error("文件过大：请上传 30MB 以内的文件");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("读取文件失败"));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("读取文件失败：未知返回类型"));
        return;
      }
      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error("读取文件失败：非法 DataURL"));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.readAsDataURL(file);
  });
}

function formatFileRouteIntentLabel(intent: FileManagerRouteIntentKind) {
  switch (intent) {
    case "analysis":
      return "AI 文件分析";
    case "record-preview":
      return "AI 记录草稿";
    case "workflow":
      return "AI 文件工作流";
  }
}

type FileScopeFilter = "all" | "unprocessed" | "processed" | "ai-artifacts";

function formatFileScopeFilterLabel(filter: FileScopeFilter) {
  switch (filter) {
    case "unprocessed":
      return "未 AI 处理";
    case "processed":
      return "已 AI 处理";
    case "ai-artifacts":
      return "AI 产物";
    case "all":
    default:
      return "全部";
  }
}

function normalizeFileSearchText(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function matchesFileSearchQuery(
  file: {
    filename: string;
    mimeType?: string | null;
    category?: string | null;
    notes?: string | null;
  },
  query: string
) {
  const normalizedQuery = normalizeFileSearchText(query);
  if (!normalizedQuery) return true;
  const aiSource = parseAiArtifactFileSource(file.notes);
  const haystack = [
    file.filename,
    file.mimeType,
    file.category,
    file.notes,
    aiSource?.runId,
    aiSource?.feature,
    aiSource?.step != null ? String(aiSource.step) : "",
    aiSource?.title,
  ]
    .map(normalizeFileSearchText)
    .join(" ");

  return haystack.includes(normalizedQuery);
}

function buildFileRouteIntentAiHref(input: {
  file: {
    id: number;
    filename: string;
    category?: string | null;
    notes?: string | null;
  };
  intent: FileManagerRouteIntentKind;
  prompt: string;
}) {
  const prompt =
    input.prompt.trim() ||
    [
      `文件：${input.file.filename}`,
      input.file.category ? `分类：${input.file.category}` : "",
      input.file.notes ? `备注：${input.file.notes}` : "",
    ]
      .filter(Boolean)
      .join("；");

  switch (input.intent) {
    case "analysis":
      return buildAiAssistantHref({
        action: "file-analysis",
        autoRun: true,
        fileId: input.file.id,
        filePrompt: prompt,
      });
    case "record-preview":
      return buildAiAssistantHref({
        action: "file-record-preview",
        autoRun: true,
        fileId: input.file.id,
        filePrompt: prompt,
      });
    case "workflow":
      return buildAiAssistantHref({
        action: "file-workflow",
        autoRun: true,
        fileId: input.file.id,
        filePrompt: prompt,
      });
  }
}

export default function FileManager() {
  const [, setLocation] = useLocation();
  const routeSearch = useSearch();
  const { registerScrollTarget, scrollToTarget } = useScrollTargetRegistry<
    string,
    HTMLTableRowElement
  >();
  const utils = trpc.useUtils();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isReadingUpload, setIsReadingUpload] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState("");
  const [notes, setNotes] = useState("");
  const [importPackageFile, setImportPackageFile] = useState<File | null>(null);
  const [importPackagePreview, setImportPackagePreview] = useState<ReturnType<
    typeof parseUserFileImportPackage
  > | null>(null);
  const importPackageReadSequenceRef = useRef(0);
  const uploadReadSequenceRef = useRef(0);
  const [skipDuplicateImports, setSkipDuplicateImports] = useState(true);
  const [selectedImportCategoryKeys, setSelectedImportCategoryKeys] = useState<
    string[]
  >([]);
  const [selectedImportKeys, setSelectedImportKeys] = useState<string[]>([]);
  const [exportingFileId, setExportingFileId] = useState<number | null>(null);
  const [exportingBulkPackage, setExportingBulkPackage] = useState(false);
  const [workflowFileId, setWorkflowFileId] = useState<number | null>(null);
  const [highlightFileId, setHighlightFileId] = useState<number | null>(null);
  const [fileScopeFilter, setFileScopeFilter] =
    useState<FileScopeFilter>("all");
  const [fileSearchQuery, setFileSearchQuery] = useState("");
  const [routeFileIntent, setRouteFileIntent] = useState<{
    fileId: number;
    intent: FileManagerRouteIntentKind;
    prompt: string;
  } | null>(null);

  const filesQuery = trpc.file.list.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const runsQuery = trpc.ai.listRuns.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });

  const uploadMutation = trpc.file.upload.useMutation({
    onSuccess: async () => {
      await utils.file.list.invalidate();
    },
  });

  const deleteMutation = trpc.file.delete.useMutation({
    onSuccess: async () => {
      await utils.file.list.invalidate();
      toast.success("已删除");
    },
    onError: error => toast.error(error.message),
  });

  const fileWorkflowMutation = trpc.ai.runFileWorkflow.useMutation({
    onSuccess: async (run, input) => {
      await utils.ai.listRuns.invalidate();
      setWorkflowFileId(null);
      toast.success("文件工作流草稿已生成，正在打开草稿");
      setLocation(
        buildAiAssistantHref({
          runId: run.id,
          fileId: input.fileId,
        })
      );
    },
    onError: error => {
      setWorkflowFileId(null);
      toast.error(error.message);
    },
  });

  const files = filesQuery.data ?? [];
  const aiRuns = runsQuery.data ?? [];
  const latestAiRunByFileId = useMemo(() => {
    const result = new Map<number, (typeof aiRuns)[number]>();
    for (const run of aiRuns) {
      const sourceFile = parseAiRunSourceFile(run);
      if (!sourceFile) continue;
      const existing = result.get(sourceFile.fileId);
      if (
        !existing ||
        new Date(run.updatedAt).getTime() >
          new Date(existing.updatedAt).getTime()
      ) {
        result.set(sourceFile.fileId, run);
      }
    }
    return result;
  }, [aiRuns]);
  const aiArtifactSourceByFileId = useMemo(() => {
    const result = new Map<number, ReturnType<typeof parseAiArtifactFileSource>>();
    for (const file of files) {
      const source = parseAiArtifactFileSource(file.notes);
      if (source) {
        result.set(file.id, source);
      }
    }
    return result;
  }, [files]);
  const scopeFilteredFiles = useMemo(() => {
    switch (fileScopeFilter) {
      case "unprocessed":
        return files.filter(
          file =>
            !latestAiRunByFileId.has(file.id) &&
            !aiArtifactSourceByFileId.has(file.id)
        );
      case "processed":
        return files.filter(file => latestAiRunByFileId.has(file.id));
      case "ai-artifacts":
        return files.filter(file => aiArtifactSourceByFileId.has(file.id));
      case "all":
      default:
        return files;
    }
  }, [aiArtifactSourceByFileId, fileScopeFilter, files, latestAiRunByFileId]);
  const filteredFiles = useMemo(
    () =>
      scopeFilteredFiles.filter(file =>
        matchesFileSearchQuery(file, fileSearchQuery)
      ),
    [fileSearchQuery, scopeFilteredFiles]
  );
  const hasActiveFileFilter =
    fileScopeFilter !== "all" || fileSearchQuery.trim().length > 0;
  const fileScopeCounts = useMemo(
    () => ({
      all: files.length,
      unprocessed: files.filter(
        file =>
          !latestAiRunByFileId.has(file.id) &&
          !aiArtifactSourceByFileId.has(file.id)
      ).length,
      processed: files.filter(file => latestAiRunByFileId.has(file.id)).length,
      aiArtifacts: files.filter(file => aiArtifactSourceByFileId.has(file.id))
        .length,
    }),
    [aiArtifactSourceByFileId, files, latestAiRunByFileId]
  );
  const highlightedFileExists =
    highlightFileId != null && files.some(file => file.id === highlightFileId);

  const summary = useMemo(() => {
    const totalBytes = files.reduce((sum, f) => sum + (f.size ?? 0), 0);
    const imageCount = files.filter(f =>
      (f.mimeType ?? "").startsWith("image/")
    ).length;
    return { totalBytes, imageCount, count: files.length };
  }, [files]);
  const selectedFiles = useMemo(
    () => files.filter(file => selectedFileIds.includes(file.id)),
    [files, selectedFileIds]
  );
  const inventoryAiBackupPlanHref = useMemo(
    () => buildUserFileInventoryAiBackupPlanHref(filteredFiles),
    [filteredFiles]
  );
  const importPlan = useMemo(
    () =>
      importPackagePreview
        ? planUserFilePackageImport({
            existingFiles: files.map(file => ({
              filename: file.filename,
              mimeType: file.mimeType,
              size: file.size ?? 0,
              category: file.category,
              notes: file.notes,
            })),
            importedFiles: filterUserFilePackageEntriesByCategories(
              importPackagePreview.files,
              selectedImportCategoryKeys
            ),
            deduplicate: skipDuplicateImports,
          })
        : null,
    [
      files,
      importPackagePreview,
      selectedImportCategoryKeys,
      skipDuplicateImports,
    ]
  );
  const importPackageIntegrityReport = useMemo(
    () =>
      importPackagePreview
        ? buildAttachmentPackageIntegrityReport(importPackagePreview)
        : null,
    [importPackagePreview]
  );
  const importCategoryOptions = useMemo(
    () =>
      importPackagePreview
        ? listUserFileImportCategories(importPackagePreview.files)
        : [],
    [importPackagePreview]
  );
  const selectedImportItems = useMemo(
    () =>
      importPlan
        ? importPlan.items.filter(item =>
            selectedImportKeys.includes(item.selectionKey)
          )
        : [],
    [importPlan, selectedImportKeys]
  );
  const routeIntentFile = useMemo(
    () =>
      routeFileIntent
        ? (files.find(file => file.id === routeFileIntent.fileId) ?? null)
        : null,
    [files, routeFileIntent]
  );
  const routeFileIntentAiHref = useMemo(
    () =>
      routeFileIntent && routeIntentFile
        ? buildFileRouteIntentAiHref({
            file: routeIntentFile,
            intent: routeFileIntent.intent,
            prompt: routeFileIntent.prompt,
          })
        : null,
    [routeFileIntent, routeIntentFile]
  );

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: () => {
      const routeIntent = parseFileManagerRoute(routeSearch);
      let consumed = false;

      if (routeIntent.openUpload) {
        setUploadOpen(true);
        setCategory(routeIntent.category);
        setNotes(routeIntent.notes);
        consumed = true;
      }

      if (routeIntent.fileId != null) {
        setHighlightFileId(routeIntent.fileId);
        if (routeIntent.intent) {
          setRouteFileIntent({
            fileId: routeIntent.fileId,
            intent: routeIntent.intent,
            prompt: routeIntent.prompt,
          });
        } else {
          setRouteFileIntent(null);
        }
        consumed = true;
      }

      return consumed ? buildFileManagerHref() : null;
    },
  });

  useDelayedHighlightScroll({
    highlightId: highlightFileId,
    targetExists: highlightedFileExists,
    onScroll: fileId => {
      scrollToTarget(`user-file-${fileId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: fileId => {
      setHighlightFileId(current => (current === fileId ? null : current));
    },
  });

  useEffect(() => {
    setSelectedFileIds(current =>
      current.filter(id => files.some(file => file.id === id))
    );
  }, [files]);

  useEffect(() => {
    if (!importPlan) {
      setSelectedImportKeys([]);
      return;
    }

    setSelectedImportKeys(
      importPlan.items
        .filter(item => !item.duplicate || !skipDuplicateImports)
        .map(item => item.selectionKey)
    );
  }, [importPlan, skipDuplicateImports]);

  useEffect(() => {
    if (!importPackagePreview) {
      setSelectedImportCategoryKeys([]);
      return;
    }

    setSelectedImportCategoryKeys(
      listUserFileImportCategories(importPackagePreview.files).map(
        option => option.key
      )
    );
  }, [importPackagePreview]);

  const toggleSelectedFile = (fileId: number, checked: boolean) => {
    setSelectedFileIds(current =>
      checked
        ? current.includes(fileId)
          ? current
          : [...current, fileId]
        : current.filter(id => id !== fileId)
    );
  };

  const toggleSelectedImportItem = (selectionKey: string, checked: boolean) => {
    setSelectedImportKeys(current =>
      checked
        ? current.includes(selectionKey)
          ? current
          : [...current, selectionKey]
        : current.filter(key => key !== selectionKey)
    );
  };

  const resetUploadForm = () => {
    setSelectedFile(null);
    setCategory("");
    setNotes("");
  };

  const closeUploadDialog = () => {
    uploadReadSequenceRef.current += 1;
    setIsReadingUpload(false);
    resetUploadForm();
    setUploadOpen(false);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("请先选择一个文件");
      return;
    }

    const readSequence = uploadReadSequenceRef.current + 1;
    uploadReadSequenceRef.current = readSequence;
    const fileSnapshot = selectedFile;
    const categorySnapshot = category.trim() || undefined;
    const notesSnapshot = notes.trim() || undefined;
    setIsReadingUpload(true);

    try {
      const base64Data = await readFileAsBase64(fileSnapshot);
      if (uploadReadSequenceRef.current !== readSequence) {
        return;
      }
      const uploadedFile = await uploadMutation.mutateAsync({
        filename: fileSnapshot.name,
        base64Data,
        mimeType: fileSnapshot.type || "application/octet-stream",
        size: fileSnapshot.size,
        category: categorySnapshot,
        notes: notesSnapshot,
      });
      if (uploadReadSequenceRef.current !== readSequence) {
        return;
      }

      const hadActiveFilter =
        fileScopeFilter !== "all" || fileSearchQuery.trim().length > 0;
      if (hadActiveFilter) {
        setFileScopeFilter("all");
        setFileSearchQuery("");
      }
      setHighlightFileId(uploadedFile.id);
      resetUploadForm();
      setUploadOpen(false);
      toast.success(
        hadActiveFilter
          ? "上传成功，已清空当前筛选并定位到新文件"
          : "上传成功，已定位到新文件"
      );
    } catch (error: unknown) {
      if (uploadReadSequenceRef.current !== readSequence) {
        return;
      }
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      if (uploadReadSequenceRef.current === readSequence) {
        setIsReadingUpload(false);
      }
    }
  };

  const handleExportFilePackage = async (file: (typeof files)[number]) => {
    if ((file.size ?? 0) > 30 * 1024 * 1024) {
      toast.error("文件过大：请改用整库备份或直接保留原文件");
      return;
    }

    try {
      setExportingFileId(file.id);
      const response = await fetch(file.url, {
        method: "GET",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("下载原文件失败");
      }

      const blob = await response.blob();
      const contentBase64 = await readBlobAsBase64(blob);
      const sha256 = await hashBlobSha256(blob);
      const serialized = serializeUserFilePackage({
        filename: file.filename,
        mimeType: file.mimeType,
        size: file.size ?? blob.size,
        category: file.category,
        notes: file.notes,
        source: getFilePackageSource(file.notes),
        createdAt:
          typeof file.createdAt === "string"
            ? file.createdAt
            : file.createdAt
              ? new Date(file.createdAt as any).toISOString()
              : null,
        sha256,
        contentBase64,
      });

      downloadJson(buildUserFilePackageDownloadName(file.filename), serialized);
      toast.success("文件备份包已导出");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "导出文件失败");
    } finally {
      setExportingFileId(null);
    }
  };

  const handleExportFilesPackage = async (
    targetFiles: Array<(typeof files)[number]>
  ) => {
    if (targetFiles.length === 0) {
      toast.error("请先选择至少一个文件");
      return;
    }

    const oversized = targetFiles.find(
      file => (file.size ?? 0) > 30 * 1024 * 1024
    );
    if (oversized) {
      toast.error(`文件过大，暂不支持打包：${oversized.filename}`);
      return;
    }

    try {
      setExportingBulkPackage(true);
      const exportedFiles = [];

      for (const file of targetFiles) {
        const response = await fetch(file.url, {
          method: "GET",
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error(`下载文件失败：${file.filename}`);
        }

        const blob = await response.blob();
        exportedFiles.push({
          filename: file.filename,
          mimeType: file.mimeType ?? null,
          size: file.size ?? blob.size,
          category: file.category ?? null,
          notes: file.notes ?? null,
          source: getFilePackageSource(file.notes),
          createdAt:
            typeof file.createdAt === "string"
              ? file.createdAt
              : file.createdAt
                ? new Date(file.createdAt as any).toISOString()
                : null,
          sha256: await hashBlobSha256(blob),
          contentBase64: await readBlobAsBase64(blob),
        });
      }

      downloadJson(
        buildUserFilesPackageDownloadName(exportedFiles.length),
        serializeUserFilesPackage({
          files: exportedFiles,
        })
      );
      toast.success(`已导出 ${exportedFiles.length} 个文件的备份包`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "导出多文件包失败");
    } finally {
      setExportingBulkPackage(false);
    }
  };

  const handleExportInventoryMarkdown = () => {
    if (filteredFiles.length === 0) {
      toast.error("当前清单没有可导出的文件");
      return;
    }

    downloadTextFile(
      "yurritime-file-inventory.md",
      formatUserFileInventoryMarkdown(filteredFiles),
      "text/markdown;charset=utf-8"
    );
    toast.success("附件清单 Markdown 已导出");
  };

  const handleExportInventoryCsv = () => {
    if (filteredFiles.length === 0) {
      toast.error("当前清单没有可导出的文件");
      return;
    }

    downloadTextFile(
      "yurritime-file-inventory.csv",
      formatUserFileInventoryCsv(filteredFiles),
      "text/csv;charset=utf-8"
    );
    toast.success("附件清单 CSV 已导出");
  };

  const handleExportInventoryJson = () => {
    if (filteredFiles.length === 0) {
      toast.error("当前清单没有可导出的文件");
      return;
    }

    downloadJson(
      "yurritime-file-inventory.json",
      formatUserFileInventoryJson(filteredFiles)
    );
    toast.success("附件清单 JSON 已导出");
  };

  const handleImportPackageFileChange = async (file: File | null) => {
    const readSequence = importPackageReadSequenceRef.current + 1;
    importPackageReadSequenceRef.current = readSequence;
    setImportPackageFile(file);
    setImportPackagePreview(null);
    setSelectedImportCategoryKeys([]);
    setSelectedImportKeys([]);
    if (!file) {
      return;
    }

    try {
      const fileText = await file.text();
      if (importPackageReadSequenceRef.current !== readSequence) {
        return;
      }
      const parsed = parseUserFileImportPackage(fileText);
      setImportPackagePreview(parsed);
    } catch (error: unknown) {
      if (importPackageReadSequenceRef.current !== readSequence) {
        return;
      }
      setImportPackagePreview(null);
      toast.error(error instanceof Error ? error.message : "解析备份包失败");
    }
  };

  const handleImportPackage = async () => {
    if (!importPackagePreview || !importPlan) {
      toast.error("请先选择一个有效的文件备份包");
      return;
    }
    if (importPackageIntegrityReport?.status === "action") {
      toast.error("附件包内容自检未通过，请从原设备重新导出备份包");
      return;
    }

    const filesToImport = selectedImportItems.filter(
      item => !item.duplicate || !skipDuplicateImports
    );
    if (filesToImport.length === 0) {
      toast.error(
        skipDuplicateImports
          ? "当前没有可恢复的已选文件，可能都被判定为重复项"
          : "请至少勾选一个要恢复的文件"
      );
      return;
    }

    let restoredCount = 0;
    let highlightedRestoredFileId: number | null = null;
    try {
      for (const file of filesToImport) {
        const restoredFile = await uploadMutation.mutateAsync({
          filename: file.filename,
          base64Data: file.contentBase64,
          mimeType: file.mimeType ?? "application/octet-stream",
          size: file.size,
          category: file.category ?? undefined,
          notes: buildUserFilePackageRestoreNotes(file) ?? undefined,
        });
        restoredCount += 1;
        if (
          filesToImport.length === 1 &&
          typeof restoredFile?.id === "number"
        ) {
          highlightedRestoredFileId = restoredFile.id;
        }
      }
    } catch (error: unknown) {
      toast.error(
        restoredCount > 0
          ? `已恢复 ${restoredCount} 个文件，但后续恢复失败：${error instanceof Error ? error.message : "未知错误"}`
          : error instanceof Error
            ? error.message
            : "恢复附件失败"
      );
      return;
    }

    setImportPackageFile(null);
    setImportPackagePreview(null);
    setImportOpen(false);
    setSelectedImportKeys([]);
    const hadActiveFilter =
      fileScopeFilter !== "all" || fileSearchQuery.trim().length > 0;
    if (hadActiveFilter) {
      setFileScopeFilter("all");
      setFileSearchQuery("");
    }
    if (highlightedRestoredFileId != null) {
      setHighlightFileId(highlightedRestoredFileId);
      toast.success(
        skipDuplicateImports && importPlan.duplicateCount > 0
          ? hadActiveFilter
            ? `已恢复 ${filesToImport.length} 个文件，跳过 ${importPlan.duplicateCount} 个重复项；已清空当前筛选并定位到恢复的文件`
            : `已恢复 ${filesToImport.length} 个文件，跳过 ${importPlan.duplicateCount} 个重复项；已定位到恢复的文件`
          : hadActiveFilter
            ? `已恢复 ${filesToImport.length} 个文件，已清空当前筛选并定位到恢复的文件`
            : `已恢复 ${filesToImport.length} 个文件，已定位到恢复的文件`
      );
      return;
    }
    toast.success(
      skipDuplicateImports && importPlan.duplicateCount > 0
        ? `已恢复 ${filesToImport.length} 个文件，跳过 ${importPlan.duplicateCount} 个重复项`
        : `已恢复 ${filesToImport.length} 个文件`
    );
  };

  return (
    <div className="pb-24 lg:pb-8">
      {/* Header */}
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Files className="text-violet-500" size={22} />
              文件管理
            </h1>
            <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
              上传并管理你的截图、笔记附件与资料。支持本地存储（开发环境）或云存储（配置存储代理后）。
            </p>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        {/* Summary + Upload */}
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Upload size={18} className="text-indigo-500" />
                上传与概览
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Dialog
                  open={importOpen}
                  onOpenChange={open => {
                    setImportOpen(open);
                    if (!open) {
                      importPackageReadSequenceRef.current += 1;
                      setImportPackageFile(null);
                      setImportPackagePreview(null);
                      setSkipDuplicateImports(true);
                      setSelectedImportCategoryKeys([]);
                      setSelectedImportKeys([]);
                    }
                  }}
                >
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" className="gap-2">
                      <Upload size={16} />
                      导入备份包
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>导入文件备份包</DialogTitle>
                      <DialogDescription>
                        从 YurriTime
                        导出的附件备份包中选择要恢复的文件，并按分类或重复策略过滤导入。
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="import-package-file-input">
                          选择备份包
                        </Label>
                        <Input
                          id="import-package-file-input"
                          type="file"
                          accept="application/json,.json"
                          aria-label="选择备份包文件"
                          onChange={event =>
                            void handleImportPackageFileChange(
                              event.target.files?.[0] ?? null
                            )
                          }
                        />
                        <p className="text-xs text-muted-foreground">
                          当前文件：
                          {importPackageFile
                            ? importPackageFile.name
                            : "未选择"}
                        </p>
                      </div>

                      {importPackagePreview && importPlan ? (
                        <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm">
                          <p className="font-medium">
                            {importPackagePreview.source === "bundle"
                              ? `多文件备份包 · ${importPlan.total} 个文件`
                              : importPlan.items[0]?.filename}
                          </p>
                          <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                            <p>
                              包类型：
                              {importPackagePreview.source === "bundle"
                                ? "多文件备份包"
                                : "单文件备份包"}
                            </p>
                            <p>
                              导出时间：
                              {new Date(
                                importPackagePreview.exportedAt
                              ).toLocaleString("zh-CN")}
                            </p>
                            <p>计划恢复：{importPlan.importCount} 个</p>
                            <p>重复跳过：{importPlan.duplicateCount} 个</p>
                          </div>
                        </div>
                      ) : null}

                      {importPackageIntegrityReport ? (
                        <div
                          className={`rounded-xl border p-4 text-sm ${
                            importPackageIntegrityReport.status === "ok"
                              ? "border-emerald-300/60 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-100"
                              : importPackageIntegrityReport.status ===
                                  "warning"
                                ? "border-amber-300/60 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-100"
                                : "border-rose-300/60 bg-rose-50/70 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-100"
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-medium">
                                附件内容自检 ·{" "}
                                {importPackageIntegrityReport.statusLabel}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed">
                                {importPackageIntegrityReport.statusDescription}
                              </p>
                            </div>
                            <Badge variant="outline">
                              {importPackageIntegrityReport.validFiles} /{" "}
                              {importPackageIntegrityReport.totalFiles}
                            </Badge>
                          </div>
          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
            <p>
              解码失败：
              {importPackageIntegrityReport.invalidBase64Files}
            </p>
            <p>
              大小不符：
              {importPackageIntegrityReport.sizeMismatchFiles}
            </p>
            <p>
              指纹不符：
              {importPackageIntegrityReport.hashMismatchFiles}
            </p>
            <p>
              内容体积：
              {formatBytes(
                                importPackageIntegrityReport.decodedBytes
                              )}
                            </p>
                          </div>
                          {importPackageIntegrityReport.advice.length > 0 ? (
                            <div className="mt-2 space-y-1 text-xs leading-relaxed">
                              {importPackageIntegrityReport.advice.map(item => (
                                <p key={item}>- {item}</p>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {importCategoryOptions.length > 0 ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium">
                              按分类过滤恢复
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setSelectedImportCategoryKeys(
                                    importCategoryOptions.map(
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
                                onClick={() =>
                                  setSelectedImportCategoryKeys([])
                                }
                              >
                                清空过滤
                              </Button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {importCategoryOptions.map(option => {
                              const selected =
                                selectedImportCategoryKeys.includes(option.key);
                              return (
                                <Button
                                  key={option.key}
                                  size="sm"
                                  variant={selected ? "default" : "outline"}
                                  onClick={() =>
                                    setSelectedImportCategoryKeys(current =>
                                      current.includes(option.key)
                                        ? current.filter(
                                            key => key !== option.key
                                          )
                                        : [...current, option.key]
                                    )
                                  }
                                >
                                  {formatUserFileImportCategoryLabel(
                                    option.key
                                  )}{" "}
                                  · {option.count}
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={skipDuplicateImports}
                            onCheckedChange={checked =>
                              setSkipDuplicateImports(checked === true)
                            }
                          />
                          <div className="space-y-1 text-sm">
                            <p className="font-medium">跳过重复附件</p>
                            <p className="text-xs text-muted-foreground">
                              按文件名、大小、类型、分类、备注去重。关闭后会把包内所有文件都恢复为新附件。
                            </p>
                          </div>
                        </div>
                      </div>

                      {importPlan ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium">恢复预览</p>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setSelectedImportKeys(
                                    importPlan.items
                                      .filter(
                                        item =>
                                          !item.duplicate ||
                                          !skipDuplicateImports
                                      )
                                      .map(item => item.selectionKey)
                                  )
                                }
                              >
                                全选可恢复项
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedImportKeys([])}
                                disabled={selectedImportKeys.length === 0}
                              >
                                清空勾选
                              </Button>
                            </div>
                          </div>
                          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {importPlan.items.map((item, index) => (
                              <div
                                key={`${item.fingerprint}-${index}`}
                                className="rounded-xl border border-border/60 bg-background/30 p-3"
                              >
                                <div className="flex items-start gap-3">
                                  <Checkbox
                                    checked={selectedImportKeys.includes(
                                      item.selectionKey
                                    )}
                                    onCheckedChange={checked =>
                                      toggleSelectedImportItem(
                                        item.selectionKey,
                                        checked === true
                                      )
                                    }
                                    disabled={
                                      item.duplicate && skipDuplicateImports
                                    }
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge variant="outline">
                                        {item.duplicate ? "重复" : "将导入"}
                                      </Badge>
                                      <p className="text-sm font-medium">
                                        {item.filename}
                                      </p>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {item.mimeType ??
                                        "application/octet-stream"}{" "}
                                      · {formatBytes(item.size)}
                                      {item.category
                                        ? ` · ${item.category}`
                                        : ""}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                            <p className="text-xs text-muted-foreground">
                              当前已勾选 {selectedImportItems.length} 个文件。
                            </p>
                          </div>
                        </div>
                      ) : null}

                      <p className="text-sm text-muted-foreground">
                        导入后会恢复为新的附件记录，保留原文件名、分类和备注，但创建时间将以当前导入时间为准。
                      </p>
                    </div>
                    <DialogFooter className="gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setImportOpen(false)}
                        disabled={uploadMutation.isPending}
                      >
                        取消
                      </Button>
                      <Button
                        type="button"
                        onClick={() => void handleImportPackage()}
                        disabled={
                          uploadMutation.isPending ||
                          !importPackagePreview ||
                          importPackageIntegrityReport?.status === "action"
                        }
                      >
                        {uploadMutation.isPending ? "恢复中..." : "恢复附件"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog
                  open={uploadOpen}
                  onOpenChange={open => {
                    if (!open) {
                      closeUploadDialog();
                      return;
                    }
                    setUploadOpen(true);
                  }}
                >
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-2">
                      <Upload size={16} />
                      上传文件
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>上传文件</DialogTitle>
                      <DialogDescription>
                        上传单个附件，并可选填写分类与备注，便于后续检索、导出和
                        AI 工作流使用。
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="upload-file-input">选择文件</Label>
                        <Input
                          id="upload-file-input"
                          type="file"
                          aria-label="选择上传文件"
                          disabled={isReadingUpload || uploadMutation.isPending}
                          onChange={e => {
                            uploadReadSequenceRef.current += 1;
                            setIsReadingUpload(false);
                            setSelectedFile(e.target.files?.[0] ?? null);
                          }}
                        />
                        <p className="text-xs text-muted-foreground">
                          当前选择：
                          {selectedFile
                            ? `${selectedFile.name}（${formatBytes(selectedFile.size)}）`
                            : "未选择"}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="upload-file-category-input">
                          分类（可选）
                        </Label>
                        <Input
                          id="upload-file-category-input"
                          value={category}
                          onChange={e => setCategory(e.target.value)}
                          placeholder="例如：notes / screenshot / attachment"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="upload-file-notes-input">
                          备注（可选）
                        </Label>
                        <Textarea
                          id="upload-file-notes-input"
                          value={notes}
                          onChange={e => setNotes(e.target.value)}
                          placeholder="写下文件来源、用途或关联任务"
                          rows={4}
                        />
                      </div>
                    </div>
                    <DialogFooter className="gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={closeUploadDialog}
                        disabled={uploadMutation.isPending}
                      >
                        取消
                      </Button>
                      <Button
                        type="button"
                        onClick={handleUpload}
                        disabled={isReadingUpload || uploadMutation.isPending}
                      >
                        {isReadingUpload
                          ? "读取中..."
                          : uploadMutation.isPending
                            ? "上传中..."
                            : "上传"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pb-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">共 {summary.count} 个文件</Badge>
                <Badge variant="secondary">
                  总大小 {formatBytes(summary.totalBytes)}
                </Badge>
                <Badge variant="secondary">图片 {summary.imageCount}</Badge>
                <Badge variant="secondary">
                  当前清单 {filteredFiles.length} 个
                </Badge>
                <Badge variant="secondary">支持多文件备份包</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  已选 {selectedFileIds.length} 个
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSelectedFileIds(filteredFiles.map(file => file.id))
                  }
                  disabled={filteredFiles.length === 0}
                >
                  全选当前
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedFileIds([])}
                  disabled={selectedFileIds.length === 0}
                >
                  清空
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleExportFilesPackage(selectedFiles)}
                  disabled={
                    selectedFileIds.length === 0 || exportingBulkPackage
                  }
                >
                  <Download size={16} />
                  {exportingBulkPackage ? "打包中..." : "导出选中包"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleExportFilesPackage(files)}
                  disabled={files.length === 0 || exportingBulkPackage}
                >
                  <Download size={16} />
                  {exportingBulkPackage ? "打包中..." : "导出全部包"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportInventoryMarkdown}
                  disabled={filteredFiles.length === 0}
                >
                  清单 MD
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportInventoryCsv}
                  disabled={filteredFiles.length === 0}
                >
                  清单 CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportInventoryJson}
                  disabled={filteredFiles.length === 0}
                >
                  清单 JSON
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  asChild
                  disabled={filteredFiles.length === 0}
                >
                  <a
                    href={
                      filteredFiles.length > 0
                        ? inventoryAiBackupPlanHref
                        : undefined
                    }
                  >
                    <Bot size={16} />
                    AI 整理清单
                  </a>
                </Button>
              </div>
            </div>
            {routeFileIntent && routeIntentFile && routeFileIntentAiHref ? (
              <div className="mt-4 rounded-xl border border-violet-200/70 bg-violet-50/70 p-4 text-sm text-violet-950 dark:border-violet-900/60 dark:bg-violet-950/20 dark:text-violet-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      已定位文件：{routeIntentFile.filename}
                    </p>
                    <p className="mt-1 text-xs text-violet-900/80 dark:text-violet-100/80">
                      准备执行{" "}
                      {formatFileRouteIntentLabel(routeFileIntent.intent)}
                      {routeFileIntent.prompt
                        ? ` · 提示词：${routeFileIntent.prompt}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <a href={routeFileIntentAiHref}>
                        打开{" "}
                        {formatFileRouteIntentLabel(routeFileIntent.intent)}
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRouteFileIntent(null)}
                    >
                      隐藏提示
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* List */}
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Files size={18} className="text-violet-500" />
              文件列表
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-5">
            {filesQuery.isLoading ? (
              <div className="text-sm text-muted-foreground">加载中...</div>
            ) : files.length === 0 ? (
              <Empty className="border-border/50">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Files />
                  </EmptyMedia>
                  <EmptyTitle>还没有文件</EmptyTitle>
                  <EmptyDescription>
                    点击右上角“上传文件”开始添加你的第一份资料。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button onClick={() => setUploadOpen(true)} className="gap-2">
                    <Upload size={16} />
                    上传文件
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", fileScopeCounts.all],
                        ["unprocessed", fileScopeCounts.unprocessed],
                        ["processed", fileScopeCounts.processed],
                        ["ai-artifacts", fileScopeCounts.aiArtifacts],
                      ] as const
                    ).map(([filter, count]) => (
                      <Button
                        key={filter}
                        size="sm"
                        variant={
                          fileScopeFilter === filter ? "default" : "outline"
                        }
                        onClick={() => setFileScopeFilter(filter)}
                      >
                        {formatFileScopeFilterLabel(filter)} · {count}
                      </Button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Input
                      className="h-8 w-full sm:w-64"
                      value={fileSearchQuery}
                      onChange={event => setFileSearchQuery(event.target.value)}
                      placeholder="搜索文件名 / 分类 / 备注 / AI 来源"
                      aria-label="搜索文件"
                    />
                    {fileSearchQuery.trim() ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setFileSearchQuery("")}
                      >
                        清空搜索
                      </Button>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      当前显示 {filteredFiles.length} / {files.length} 个文件
                    </p>
                  </div>
                </div>
                {filteredFiles.length === 0 ? (
                  <div
                    className="rounded-xl border border-dashed border-border/60 bg-background/35 px-4 py-8 text-sm text-muted-foreground"
                    data-testid="file-manager-empty-filter-state"
                  >
                    <p>
                      当前筛选“{formatFileScopeFilterLabel(fileScopeFilter)}”
                      {fileSearchQuery.trim()
                        ? ` + 搜索“${fileSearchQuery.trim()}”`
                        : ""}
                      没有匹配文件。
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {hasActiveFileFilter ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setFileScopeFilter("all");
                            setFileSearchQuery("");
                          }}
                        >
                          清空筛选
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setUploadOpen(true)}
                      >
                        上传文件
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[48px]">选择</TableHead>
                        <TableHead>文件</TableHead>
                        <TableHead>分类</TableHead>
                        <TableHead>大小</TableHead>
                        <TableHead>时间</TableHead>
                        <TableHead className="text-right">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredFiles.map(file => {
                    const isImage = (file.mimeType ?? "").startsWith("image/");
                    const Icon = isImage ? ImageIcon : FileText;
                    const createdAt = file.createdAt
                      ? new Date(file.createdAt as any).toLocaleString("zh-CN")
                      : "-";
                    const latestAiRun = latestAiRunByFileId.get(file.id);
                    const aiArtifactSource = aiArtifactSourceByFileId.get(
                      file.id
                    );
                    return (
                      <TableRow
                        key={file.id}
                        id={`user-file-${file.id}`}
                        ref={registerScrollTarget(`user-file-${file.id}`)}
                        data-testid={`file-row-${file.id}`}
                        data-file-id={file.id}
                        data-highlighted={
                          highlightFileId === file.id ? "true" : "false"
                        }
                        className={
                          highlightFileId === file.id
                            ? "bg-violet-50/80 dark:bg-violet-950/20"
                            : undefined
                        }
                      >
                        <TableCell>
                          <Checkbox
                            checked={selectedFileIds.includes(file.id)}
                            onCheckedChange={checked =>
                              toggleSelectedFile(file.id, checked === true)
                            }
                          />
                        </TableCell>
                        <TableCell className="max-w-[420px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="p-1.5 rounded-md bg-muted/60">
                              <Icon
                                size={16}
                                className={
                                  isImage
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-indigo-600 dark:text-indigo-400"
                                }
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="font-medium truncate">
                                {file.filename}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {file.mimeType ?? "application/octet-stream"}
                              </div>
                              {latestAiRun ? (
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <span>
                                    最近 AI：
                                    {formatFeatureLabel(latestAiRun.feature)}
                                    {" · "}
                                    {formatRunStatus(latestAiRun.status)}
                                  </span>
                                  <a
                                    className="underline underline-offset-2 hover:text-foreground"
                                    href={buildAiRunLogHref({
                                      runId: latestAiRun.id,
                                      fileId: file.id,
                                    })}
                                  >
                                    查看运行
                                  </a>
                                </div>
                              ) : null}
                              {aiArtifactSource ? (
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <span>
                                    AI 产物来源：
                                    {aiArtifactSource.title ?? "步骤"}
                                    {aiArtifactSource.step
                                      ? ` · 步骤 ${aiArtifactSource.step}`
                                      : ""}
                                  </span>
                                  <a
                                    className="underline underline-offset-2 hover:text-foreground"
                                    href={buildAiRunLogHref({
                                      runId: aiArtifactSource.runId,
                                    })}
                                  >
                                    回到运行
                                  </a>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {file.category ? (
                            <Badge variant="outline">{file.category}</Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              -
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {formatBytes(file.size ?? 0)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {createdAt}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              data-testid={`file-export-button-${file.id}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleExportFilePackage(file)}
                              disabled={exportingFileId === file.id}
                            >
                              <Download size={16} />
                              {exportingFileId === file.id
                                ? "导出中..."
                                : "导出包"}
                            </Button>
                            <Button
                              data-testid={`file-ai-workflow-button-${file.id}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setWorkflowFileId(file.id);
                                fileWorkflowMutation.mutate({
                                  fileId: file.id,
                                  prompt: file.notes?.trim() || undefined,
                                });
                              }}
                              disabled={fileWorkflowMutation.isPending}
                            >
                              <Bot size={16} />
                              {fileWorkflowMutation.isPending &&
                              workflowFileId === file.id
                                ? "工作流中..."
                                : "AI 工作流"}
                            </Button>
                            <Button variant="ghost" size="icon" asChild>
                              <a
                                data-testid={`file-open-link-${file.id}`}
                                href={file.url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label="打开文件"
                              >
                                <ExternalLink size={16} />
                              </a>
                            </Button>
                            <Button
                              data-testid={`file-delete-button-${file.id}`}
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                deleteMutation.mutate({ id: file.id })
                              }
                              disabled={deleteMutation.isPending}
                              aria-label="删除文件"
                            >
                              <Trash2 size={16} className="text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                      })}
                    </TableBody>
                  </Table>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
