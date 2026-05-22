import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBytes } from "@/lib/formatBytes";
import type { UserImportImpactPreview } from "@/lib/userImportImpactPreview";
import type { UserImportReceipt } from "@/lib/userImportReceipt";
import type {
  UserImportMode,
  UserImportPreview,
  UserImportPreviewIssue,
  UserImportPreviewRisk,
} from "@/lib/userImportPreview";
import { Download, FileSearch, Upload } from "lucide-react";

export type UserDataImportExportSectionProps = {
  attachmentCount: number;
  attachmentTotalBytes: number;
  importFilename: string | null;
  importMode: UserImportMode;
  importPreview: UserImportPreview | null;
  importImpactPreview?: UserImportImpactPreview | null;
  lastImportReceipt?: UserImportReceipt | null;
  highlightedImportReceipt?: boolean;
  isExporting: boolean;
  isImporting: boolean;
  isImportBlocked: boolean;
  importBlockReason?: string | null;
  onExport: () => void;
  onImportFileChange: (file: File | null) => void;
  onImportModeChange: (mode: UserImportMode) => void;
  onCopyImportPreviewAiPrompt?: () => void;
  onCopyImportPreviewJson?: () => void;
  onCopyImportPreview?: () => void;
  onExportImportPreview?: () => void;
  onExportImportPreviewJson?: () => void;
  onCopyImportReceipt?: () => void;
  onDownloadImportReceiptJson?: () => void;
  onImport: () => void;
};

function formatUserImportRiskLabel(risk: UserImportPreviewRisk) {
  switch (risk) {
    case "safe":
      return "风险较低";
    case "caution":
      return "需要谨慎";
    case "danger":
    default:
      return "高风险";
  }
}

function formatUserImportRiskTone(risk: UserImportPreviewRisk) {
  switch (risk) {
    case "safe":
      return "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
    case "caution":
      return "border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
    case "danger":
    default:
      return "border-rose-300/60 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300";
  }
}

function formatUserImportIssueSeverityLabel(
  severity: UserImportPreviewIssue["severity"]
) {
  return severity === "danger" ? "阻断" : "提醒";
}

function formatUserImportIssueTone(
  severity: UserImportPreviewIssue["severity"]
) {
  return severity === "danger"
    ? "border-rose-300/70 bg-rose-100/70 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
    : "border-amber-300/70 bg-amber-100/70 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200";
}

function formatAttachmentModeLabel(
  mode: UserImportPreview["attachments"]["mode"]
) {
  switch (mode) {
    case "embedded":
      return "已嵌入附件";
    case "omitted":
      return "未嵌入附件";
    case "unknown":
    default:
      return "附件状态未知";
  }
}

function formatAttachmentCoverage(value: number | null) {
  return value == null ? "无文件记录" : `${value.toFixed(0)}%`;
}

function formatImportFileRestoreSummary(preview: UserImportPreview) {
  if (!preview.valid || preview.counts.userFiles === 0) {
    return null;
  }

  const restorableFiles = preview.attachments.embeddedFiles;
  const skippedFiles = Math.max(0, preview.counts.userFiles - restorableFiles);
  return `预计文件导入：可恢复 ${restorableFiles} 个，可能跳过 ${skippedFiles} 个。`;
}

function getReceiptImportedTotal(receipt: UserImportReceipt) {
  return (
    receipt.imported.contests +
    receipt.imported.problems +
    receipt.imported.customRecords +
    receipt.imported.dailyGoals +
    receipt.imported.scheduleBlocks +
    receipt.imported.pomodoroSessions +
    receipt.imported.sleepRecords
  );
}

function formatImpactDelta(value: number) {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function UserDataImportExportSection({
  attachmentCount,
  attachmentTotalBytes,
  importFilename,
  importMode,
  importPreview,
  importImpactPreview,
  lastImportReceipt,
  highlightedImportReceipt = false,
  isExporting,
  isImporting,
  isImportBlocked,
  importBlockReason,
  onExport,
  onImportFileChange,
  onImportModeChange,
  onCopyImportPreviewAiPrompt,
  onCopyImportPreviewJson,
  onCopyImportPreview,
  onExportImportPreview,
  onExportImportPreviewJson,
  onCopyImportReceipt,
  onDownloadImportReceiptJson,
  onImport,
}: UserDataImportExportSectionProps) {
  const importReceiptRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!highlightedImportReceipt) return;
    importReceiptRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [highlightedImportReceipt]);

  return (
    <>
      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Download size={18} className="text-indigo-500" />
            用户导出
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pb-5">
          <p className="text-sm text-muted-foreground">
            导出当前登录用户的数据为
            JSON。内置模块、自定义记录、目标、设置，以及当前用户的文件附件都会纳入导出；本地
            server 模式下会把附件二进制一并嵌入文件。
          </p>
          <p className="text-xs text-muted-foreground">
            当前附件：{attachmentCount} 个，约{" "}
            {formatBytes(attachmentTotalBytes)}
          </p>
          <Button onClick={onExport} disabled={isExporting}>
            <Download />
            {isExporting ? "导出中..." : "导出我的数据"}
          </Button>
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Upload size={18} className="text-cyan-500" />
            用户导入
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-5">
          <div className="space-y-2">
            <Label htmlFor="user-import-file">选择导入文件</Label>
            <Input
              id="user-import-file"
              type="file"
              accept="application/json,.json"
              onChange={event => {
                const file = event.currentTarget.files?.[0] ?? null;
                event.currentTarget.value = "";
                onImportFileChange(file);
              }}
              disabled={isImporting}
            />
            <p className="text-xs text-muted-foreground">
              当前文件：{importFilename ?? "未选择"}
            </p>
          </div>

          {importPreview ? (
            <div
              className={`rounded-xl border p-4 text-sm ${formatUserImportRiskTone(
                importPreview.riskLevel
              )}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    <FileSearch size={16} />
                    导入预检
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {importPreview.summary}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={formatUserImportRiskTone(importPreview.riskLevel)}
                >
                  {formatUserImportRiskLabel(importPreview.riskLevel)}
                </Badge>
              </div>

              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <p>版本：{importPreview.version ?? "未知"}</p>
                <p>
                  导出时间：
                  {importPreview.exportedAt
                    ? new Date(importPreview.exportedAt).toLocaleString("zh-CN")
                    : "未知"}
                </p>
                <p>
                  来源用户：
                  {importPreview.sourceUser.name ||
                    importPreview.sourceUser.openId ||
                    "未知"}
                </p>
                <p>
                  附件：
                  {formatAttachmentModeLabel(importPreview.attachments.mode)}
                </p>
                <p>
                  附件覆盖：
                  {formatAttachmentCoverage(
                    importPreview.attachmentCoveragePercent
                  )}
                </p>
              </div>

              {importPreview.valid ? (
                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <p>
                    算法：{importPreview.counts.contests} 场 /{" "}
                    {importPreview.counts.problems} 题
                  </p>
                  <p>自定义记录：{importPreview.counts.customRecords}</p>
                  <p>
                    日程/番茄/睡眠：{importPreview.counts.scheduleBlocks} /{" "}
                    {importPreview.counts.pomodoroSessions} /{" "}
                    {importPreview.counts.sleepRecords}
                  </p>
                  <p>
                    文件：{importPreview.counts.userFiles} 个记录 /{" "}
                    {importPreview.attachments.embeddedFiles} 个二进制
                  </p>
                </div>
              ) : null}

              {importImpactPreview ? (
                <div className="mt-3 rounded-xl border border-cyan-300/60 bg-cyan-50/80 p-3 text-xs leading-relaxed text-cyan-950 dark:border-cyan-900/60 dark:bg-cyan-950/20 dark:text-cyan-100">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">当前账号影响</p>
                      <p className="mt-1">{importImpactPreview.summary}</p>
                      {importImpactPreview.replacementNote ? (
                        <p className="mt-1">
                          {importImpactPreview.replacementNote}
                        </p>
                      ) : null}
                      <p className="mt-1">{importImpactPreview.settingsNote}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-cyan-300/60 bg-cyan-100/80 text-cyan-800 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-200"
                    >
                      {importImpactPreview.mode === "replace"
                        ? "替换影响"
                        : "合并影响"}
                    </Badge>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg bg-background/60 p-2">
                      <p className="text-muted-foreground">当前账号</p>
                      <p className="mt-1 font-medium">
                        {
                          importImpactPreview.currentCounts
                            .totalStructuredRecords
                        }{" "}
                        条结构化 / {importImpactPreview.currentCounts.userFiles}{" "}
                        个文件
                      </p>
                    </div>
                    <div className="rounded-lg bg-background/60 p-2">
                      <p className="text-muted-foreground">预计导入</p>
                      <p className="mt-1 font-medium">
                        {
                          importImpactPreview.incomingCounts
                            .totalStructuredRecords
                        }{" "}
                        条结构化 / {importImpactPreview.restorableUserFiles}{" "}
                        个可恢复文件
                      </p>
                    </div>
                    <div className="rounded-lg bg-background/60 p-2">
                      <p className="text-muted-foreground">导入后</p>
                      <p className="mt-1 font-medium">
                        {importImpactPreview.afterCounts.totalStructuredRecords}{" "}
                        条结构化（
                        {formatImpactDelta(
                          importImpactPreview.countDeltas.totalStructuredRecords
                        )}
                        ）/ {importImpactPreview.afterCounts.userFiles} 个文件（
                        {formatImpactDelta(
                          importImpactPreview.countDeltas.userFiles
                        )}
                        ）
                      </p>
                    </div>
                  </div>
                  {importImpactPreview.skippedUserFiles > 0 ? (
                    <p className="mt-2">
                      有 {importImpactPreview.skippedUserFiles}{" "}
                      个文件记录缺少可恢复二进制， 本次不会写入这些文件内容。
                    </p>
                  ) : null}
                </div>
              ) : null}

              <p className="mt-3 text-xs leading-relaxed">
                导入建议：{importPreview.decisionHint}
              </p>
              {formatImportFileRestoreSummary(importPreview) ? (
                <p className="mt-2 text-xs leading-relaxed">
                  {formatImportFileRestoreSummary(importPreview)}
                  {importPreview.counts.userFiles >
                  importPreview.attachments.embeddedFiles
                    ? " 未匹配或缺失的文件不会写入本地附件目录。"
                    : ""}
                </p>
              ) : null}
              <p className="mt-2 text-xs leading-relaxed">
                {importPreview.modeWarning}
              </p>
              {importPreview.issues.length > 0 ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs font-medium">结构化问题</p>
                  {importPreview.issues.slice(0, 5).map(issue => (
                    <div
                      key={issue.code}
                      className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${formatUserImportIssueTone(
                        issue.severity
                      )}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={formatUserImportIssueTone(issue.severity)}
                        >
                          {formatUserImportIssueSeverityLabel(issue.severity)}
                        </Badge>
                        <span className="font-medium">{issue.message}</span>
                        <span>数量：{issue.count}</span>
                      </div>
                      {issue.sampleKeys.length > 0 ? (
                        <p className="mt-1">
                          样例：{issue.sampleKeys.join("、")}
                        </p>
                      ) : null}
                      <p className="mt-1">建议：{issue.suggestedAction}</p>
                    </div>
                  ))}
                  {importPreview.issues.length > 5 ? (
                    <p className="text-xs">
                      另有 {importPreview.issues.length - 5} 个问题未显示。
                    </p>
                  ) : null}
                </div>
              ) : null}
              {onCopyImportPreview ||
              onCopyImportPreviewJson ||
              onCopyImportPreviewAiPrompt ||
              onExportImportPreview ||
              onExportImportPreviewJson ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {onCopyImportPreview ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onCopyImportPreview}
                    >
                      <FileSearch />
                      复制预检报告
                    </Button>
                  ) : null}
                  {onCopyImportPreviewJson ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onCopyImportPreviewJson}
                    >
                      <FileSearch />
                      复制 JSON 摘要
                    </Button>
                  ) : null}
                  {onCopyImportPreviewAiPrompt ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={onCopyImportPreviewAiPrompt}
                    >
                      <FileSearch />
                      复制 AI 排查提示
                    </Button>
                  ) : null}
                  {onExportImportPreview ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onExportImportPreview}
                    >
                      <FileSearch />
                      导出预检报告
                    </Button>
                  ) : null}
                  {onExportImportPreviewJson ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onExportImportPreviewJson}
                    >
                      <FileSearch />
                      导出 JSON 摘要
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {importPreview.warnings.length > 0 ? (
                <div className="mt-3 space-y-1 text-xs leading-relaxed">
                  {importPreview.warnings.slice(0, 5).map((warning, index) => (
                    <p key={`${index}-${warning}`}>- {warning}</p>
                  ))}
                  {importPreview.warnings.length > 5 ? (
                    <p>
                      另有 {importPreview.warnings.length - 5} 条提醒未显示。
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {!importPreview && lastImportReceipt ? (
            <div
              ref={importReceiptRef}
              data-highlighted-import-receipt={
                highlightedImportReceipt ? "true" : "false"
              }
              className={`rounded-xl border p-4 text-sm text-emerald-950 dark:text-emerald-100 ${
                highlightedImportReceipt
                  ? "border-cyan-300/70 bg-cyan-50/60 dark:border-cyan-800/60 dark:bg-cyan-950/20"
                  : "border-emerald-300/60 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/20"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    <FileSearch size={16} />
                    最近导入回执
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {lastImportReceipt.filename ?? "未知文件"} 已完成
                    {lastImportReceipt.mode === "replace"
                      ? "替换导入"
                      : "合并导入"}
                    ，写入 {getReceiptImportedTotal(lastImportReceipt)}{" "}
                    条结构化记录、{lastImportReceipt.imported.userSettings}{" "}
                    项设置和 {lastImportReceipt.imported.userFiles} 个文件记录。
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="border-emerald-300/60 bg-emerald-100/70 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  已完成
                </Badge>
              </div>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <p>
                  导入时间：
                  {new Date(lastImportReceipt.importedAt).toLocaleString(
                    "zh-CN"
                  )}
                </p>
                <p>
                  保护快照：
                  {lastImportReceipt.preImportBackup.filename}
                </p>
                <p>
                  快照大小：
                  {formatBytes(lastImportReceipt.preImportBackup.size)}
                </p>
                <p>服务端提醒：{lastImportReceipt.warnings.length} 条</p>
              </div>
              {lastImportReceipt.warnings.length > 0 ? (
                <div className="mt-3 space-y-1 text-xs leading-relaxed">
                  {lastImportReceipt.warnings
                    .slice(0, 3)
                    .map((warning, index) => (
                      <p key={`${index}-${warning}`}>- {warning}</p>
                    ))}
                  {lastImportReceipt.warnings.length > 3 ? (
                    <p>
                      另有 {lastImportReceipt.warnings.length - 3}{" "}
                      条服务端提醒未显示。
                    </p>
                  ) : null}
                </div>
              ) : null}
              {onCopyImportReceipt || onDownloadImportReceiptJson ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {onCopyImportReceipt ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onCopyImportReceipt}
                    >
                      <FileSearch />
                      复制回执
                    </Button>
                  ) : null}
                  {onDownloadImportReceiptJson ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onDownloadImportReceiptJson}
                    >
                      <Download />
                      下载回执 JSON
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={importMode === "merge" ? "default" : "outline"}
              onClick={() => onImportModeChange("merge")}
              disabled={isImporting}
            >
              合并导入
            </Button>
            <Button
              size="sm"
              variant={importMode === "replace" ? "default" : "outline"}
              onClick={() => onImportModeChange("replace")}
              disabled={isImporting}
            >
              替换导入
            </Button>
          </div>

          <p className="text-sm text-muted-foreground">
            `合并导入` 会在现有数据上追加导入。`替换导入`
            会替换当前用户的结构化数据，并在导出文件包含附件时同步恢复对应文件。
          </p>

          <Button onClick={onImport} disabled={isImporting || isImportBlocked}>
            <Upload />
            {isImporting ? "导入中..." : "开始导入"}
          </Button>
          {isImportBlocked && importBlockReason ? (
            <p className="text-xs text-muted-foreground">
              暂不能导入：{importBlockReason}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
