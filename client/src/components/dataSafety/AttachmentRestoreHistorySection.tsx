import { Button } from "@/components/ui/button";
import {
  formatAttachmentRestoreSourceLabel,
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
  canReplay: boolean;
  isSaving: boolean;
  onTrimHistory: (limit: number) => void;
  onClearHistory: () => void;
  onReplayCategories: (item: DataSafetyAttachmentRestoreRecord) => void;
  onReplaySelection: (item: DataSafetyAttachmentRestoreRecord) => void;
};

export function AttachmentRestoreHistorySection({
  history,
  canReplay,
  isSaving,
  onTrimHistory,
  onClearHistory,
  onReplayCategories,
  onReplaySelection,
}: AttachmentRestoreHistorySectionProps) {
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
        回填只会作用到当前已加载的附件备份包，用历史分类和文件名恢复筛选或勾选，不会自动重新读取旧文件。
      </p>
      <div className="space-y-2">
        {history.slice(0, 4).map(item => (
          <div
            key={item.id}
            className="rounded-xl border border-border/60 bg-background/30 p-4"
          >
            <p className="text-sm font-medium">{item.sourceFileName}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {new Date(item.createdAt).toLocaleString("zh-CN")} ·{" "}
              {formatAttachmentRestoreSourceLabel(item.packageSource)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              已恢复 {item.restoredCount} 个，跳过 {item.skippedCount} 个
              {item.failedCount > 0 ? `，失败 ${item.failedCount} 个` : ""}
              {item.selectedCategories.length > 0
                ? ` · 分类：${item.selectedCategories
                    .map(key => formatUserFileImportCategoryLabel(key))
                    .join(" / ")}`
                : ""}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              文件：{summarizeAttachmentRestorePreview(item.restoredFiles)}
            </p>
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
        ))}
      </div>
    </div>
  );
}
