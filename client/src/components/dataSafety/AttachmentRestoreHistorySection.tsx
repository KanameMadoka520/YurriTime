import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  formatAttachmentRestoreSourceLabel,
  summarizeAttachmentRestoreHistoryRecord,
  type DataSafetyAttachmentRestoreRecord,
} from "@/lib/dataSafety";
import { formatUserFileImportCategoryLabel } from "@/lib/filePackages";

function summarizeAttachmentRestorePreview(files: string[]) {
  if (files.length === 0) return "无";
  return files.length > 3
    ? `${files.slice(0, 3).join(" / ")} 等 ${files.length} 个文件`
    : files.join(" / ");
}

type AttachmentRestoreHistorySectionProps = {
  history: DataSafetyAttachmentRestoreRecord[];
  highlightedHistoryId?: string | null;
  canReplay: boolean;
  isSaving: boolean;
  onTrimHistory: (limit: number) => void;
  onClearHistory: () => void;
  onReplayCategories: (item: DataSafetyAttachmentRestoreRecord) => void;
  onReplaySelection: (item: DataSafetyAttachmentRestoreRecord) => void;
};

export function AttachmentRestoreHistorySection({
  history,
  highlightedHistoryId = null,
  canReplay,
  isSaving,
  onTrimHistory,
  onClearHistory,
  onReplayCategories,
  onReplaySelection,
}: AttachmentRestoreHistorySectionProps) {
  const historyItemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!highlightedHistoryId) return;
    historyItemRefs.current[highlightedHistoryId]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [highlightedHistoryId]);

  if (history.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">最近附件恢复</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onTrimHistory(5)}
            disabled={isSaving}
          >
            仅保留最近 5 条
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onClearHistory()}
            disabled={isSaving}
          >
            清空历史
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        回填只会作用到当前已加载的附件备份包，用历史分类、内容指纹或文件名恢复筛选和勾选，不会自动重新读取旧文件。
      </p>
      <div className="space-y-2">
        {history.slice(0, 4).map(item => {
          const summary = summarizeAttachmentRestoreHistoryRecord(item);

          return (
            <div
              key={item.id}
              ref={node => {
                historyItemRefs.current[item.id] = node;
              }}
              data-attachment-restore-history-id={item.id}
              data-highlighted-history={
                highlightedHistoryId === item.id ? "true" : "false"
              }
              className={`rounded-xl border p-4 ${
                highlightedHistoryId === item.id
                  ? "border-cyan-300/70 bg-cyan-50/60 dark:border-cyan-800/60 dark:bg-cyan-950/20"
                  : "border-border/60 bg-background/30"
              }`}
            >
              <p className="text-sm font-medium">{item.sourceFileName}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {new Date(item.createdAt).toLocaleString("zh-CN")} ·{" "}
                {formatAttachmentRestoreSourceLabel(item.packageSource)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {summary.statusLabel} · {summary.statusDescription}
                {item.selectedCategories.length > 0
                  ? ` 分类：${item.selectedCategories
                      .map(key => formatUserFileImportCategoryLabel(key))
                      .join(" / ")}`
                  : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                回放依据：{summary.replayModeLabel} ·{" "}
                {summary.replayMode === "fingerprint"
                  ? `已保存 ${item.restoredFingerprints.length} 个内容指纹`
                  : "旧备份将按文件名匹配，重名文件需要人工复核"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                文件：{summarizeAttachmentRestorePreview(item.restoredFiles)}
              </p>
              {item.restoredAiArtifactSources.length > 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  AI 产物来源：
                  {item.restoredAiArtifactSources
                    .slice(0, 2)
                    .map(
                      source =>
                        `${source.title ?? source.filename} · ${source.runId}${
                          source.step ? ` · 步骤 ${source.step}` : ""
                        }`
                    )
                    .join(" / ")}
                  {item.restoredAiArtifactSources.length > 2
                    ? ` 等 ${item.restoredAiArtifactSources.length} 个`
                    : ""}
                </p>
              ) : null}
              <div className="mt-2 rounded-lg border border-border/50 bg-background/40 p-2 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  回放风险：{summary.riskLabel}
                </p>
                <ul className="mt-1 space-y-1">
                  {summary.advice.slice(0, 2).map(advice => (
                    <li key={advice}>{advice}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onReplayCategories(item)}
                  disabled={!canReplay}
                >
                  回填筛选
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onReplaySelection(item)}
                  disabled={!canReplay}
                >
                  回填选择
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
