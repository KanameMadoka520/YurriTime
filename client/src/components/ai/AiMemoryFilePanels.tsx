import type { AiRunRecord } from "@shared/ai";
import { AiTextOutputCard } from "@/components/ai/AiTextOutputCard";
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
import { Textarea } from "@/components/ui/textarea";
import { getTodayDateString } from "@/lib/aiDisplay";
import {
  canCreateCustomRecordFromAiRun,
  getAiRunStructuredRecordLabel,
} from "@/lib/aiRunStructuredRecords";
import {
  Brain,
  FileSearch,
  GitBranchPlus,
  MessagesSquare,
  NotebookPen,
  Sparkles,
} from "lucide-react";

type TextRun = Pick<AiRunRecord, "id" | "createdAt" | "responseText">;
type MemoryReviewTarget = {
  title: string;
  summary: string;
};

type FileOption = {
  id: number;
  filename: string;
};

type AiMemoryFilePanelsProps = {
  memoryQuestion: string;
  onMemoryQuestionChange: (value: string) => void;
  onAskMemory: () => void;
  memoryReviewTarget?: MemoryReviewTarget | null;
  onClearMemoryReviewTarget: () => void;
  streamingMemory: boolean;
  streamingMemoryText: string;
  latestMemoryRun?: AiRunRecord | null;
  capturedStructuredRunIds: ReadonlySet<string>;
  selectedFileId: string;
  onSelectedFileIdChange: (value: string) => void;
  files: FileOption[];
  filePrompt: string;
  onFilePromptChange: (value: string) => void;
  onAnalyzeFile: () => void;
  onPreviewFileRecords: () => void;
  onRunFileWorkflow: () => void;
  streamingFile: boolean;
  streamingFileText: string;
  latestFileRun?: TextRun | null;
  fileQuestion: string;
  onFileQuestionChange: (value: string) => void;
  onAskFileQuestion: () => void;
  streamingFileQuestion: boolean;
  streamingFileQuestionText: string;
  latestFileQueryRun?: TextRun | null;
  isPreviewFilePending: boolean;
  isFileWorkflowPending: boolean;
  isSaveRunPending: boolean;
  isSaveMemoryCardPending: boolean;
  isSaveStructuredRecordPending: boolean;
  onSaveRun: (runId: string, fallbackTitle: string) => void;
  onSaveMemoryCard: (runId: string) => void;
  onSaveStructuredRecord: (run: AiRunRecord) => void;
};

export function AiMemoryFilePanels({
  memoryQuestion,
  onMemoryQuestionChange,
  onAskMemory,
  memoryReviewTarget,
  onClearMemoryReviewTarget,
  streamingMemory,
  streamingMemoryText,
  latestMemoryRun,
  capturedStructuredRunIds,
  selectedFileId,
  onSelectedFileIdChange,
  files,
  filePrompt,
  onFilePromptChange,
  onAnalyzeFile,
  onPreviewFileRecords,
  onRunFileWorkflow,
  streamingFile,
  streamingFileText,
  latestFileRun,
  fileQuestion,
  onFileQuestionChange,
  onAskFileQuestion,
  streamingFileQuestion,
  streamingFileQuestionText,
  latestFileQueryRun,
  isPreviewFilePending,
  isFileWorkflowPending,
  isSaveRunPending,
  isSaveMemoryCardPending,
  isSaveStructuredRecordPending,
  onSaveRun,
  onSaveMemoryCard,
  onSaveStructuredRecord,
}: AiMemoryFilePanelsProps) {
  const isFileActionDisabled =
    streamingFile ||
    streamingFileQuestion ||
    isFileWorkflowPending ||
    isPreviewFilePending ||
    files.length === 0;
  const canSaveMemoryStructuredRecord =
    latestMemoryRun && canCreateCustomRecordFromAiRun(latestMemoryRun);
  const memoryStructuredRecordSaved = latestMemoryRun
    ? capturedStructuredRunIds.has(latestMemoryRun.id)
    : false;

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Brain size={18} className="text-emerald-500" />
            Memory Q&A
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-5">
          {memoryReviewTarget ? (
            <div className="rounded-xl border border-rose-200/60 bg-rose-50/60 px-4 py-3 text-sm dark:border-rose-900/40 dark:bg-rose-950/10">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-foreground">
                    当前复查目标：{memoryReviewTarget.title}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    本次数据问答完成后，会自动刷新这张记忆卡片的摘要与复查时间。
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onClearMemoryReviewTarget}
                >
                  取消绑定
                </Button>
              </div>
            </div>
          ) : null}

          <form
            className="space-y-4"
            data-testid="ai-memory-question-form"
            onSubmit={event => {
              event.preventDefault();
              onAskMemory();
            }}
          >
            <Label htmlFor="ai-memory-question-input">提问我的数据</Label>
            <Textarea
              id="ai-memory-question-input"
              value={memoryQuestion}
              onChange={event => onMemoryQuestionChange(event.target.value)}
              rows={4}
              placeholder="例如：我最近哪种安排最容易睡不好？我这个月时间主要花在哪？"
            />

            <Button type="submit" disabled={streamingMemory}>
              <MessagesSquare />
              {streamingMemory ? "流式回答中..." : "提问我的数据"}
            </Button>
          </form>

          <AiTextOutputCard
            streaming={streamingMemory}
            streamingText={streamingMemoryText}
            run={latestMemoryRun}
            streamingLabel="AI 正在流式回答..."
            isSaving={isSaveRunPending}
            isSavingMemoryCard={isSaveMemoryCardPending}
            saveTitle={`AI 数据问答 ${getTodayDateString()}`}
            onSave={onSaveRun}
            onSaveMemoryCard={onSaveMemoryCard}
          />

          {!streamingMemory &&
          latestMemoryRun &&
          canSaveMemoryStructuredRecord ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSaveStructuredRecord(latestMemoryRun)}
              disabled={
                isSaveStructuredRecordPending || memoryStructuredRecordSaved
              }
            >
              <NotebookPen />
              {memoryStructuredRecordSaved
                ? "已存记录"
                : getAiRunStructuredRecordLabel(latestMemoryRun)}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <FileSearch size={18} className="text-cyan-500" />
            File Intelligence
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-5">
          <form
            className="space-y-4"
            data-testid="ai-file-analysis-form"
            onSubmit={event => {
              event.preventDefault();
              onAnalyzeFile();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="ai-memory-file-select">选择文件</Label>
              <Select
                value={selectedFileId}
                onValueChange={onSelectedFileIdChange}
              >
                <SelectTrigger id="ai-memory-file-select">
                  <SelectValue placeholder="选择一个文本 / PDF / 图片附件" />
                </SelectTrigger>
                <SelectContent>
                  {files.length === 0 ? (
                    <SelectItem value="__empty" disabled>
                      暂无可分析文件
                    </SelectItem>
                  ) : (
                    files.map(file => (
                      <SelectItem key={file.id} value={String(file.id)}>
                        {file.filename}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-file-prompt-input">
                分析/提取要求（可选）
              </Label>
              <Textarea
                id="ai-file-prompt-input"
                value={filePrompt}
                onChange={event => onFilePromptChange(event.target.value)}
                rows={3}
                placeholder="例如：总结这份笔记并提炼出可以写进 YurriTime 的结构化记录方向"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={isFileActionDisabled}>
                <FileSearch />
                {streamingFile ? "流式分析中..." : "分析文件"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onPreviewFileRecords}
                disabled={isFileActionDisabled}
              >
                <Sparkles />
                {isPreviewFilePending ? "生成草稿中..." : "生成记录草稿"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onRunFileWorkflow}
                disabled={isFileActionDisabled}
              >
                <GitBranchPlus />
                {isFileWorkflowPending ? "工作流执行中..." : "运行文件工作流"}
              </Button>
            </div>
          </form>

          <p className="text-xs text-muted-foreground">
            当前支持本地文本、PDF 文本提取和图片
            OCR；抽取后的文本会做本地缓存，便于连续问答和后续工作流复用。
          </p>

          <AiTextOutputCard
            streaming={streamingFile}
            streamingText={streamingFileText}
            run={latestFileRun}
            streamingLabel="AI 正在流式分析..."
            isSaving={isSaveRunPending}
            isSavingMemoryCard={isSaveMemoryCardPending}
            saveTitle={`AI 文件分析 ${getTodayDateString()}`}
            onSave={onSaveRun}
            onSaveMemoryCard={onSaveMemoryCard}
          />

          <form
            className="space-y-2"
            data-testid="ai-file-question-form"
            onSubmit={event => {
              event.preventDefault();
              onAskFileQuestion();
            }}
          >
            <Label htmlFor="ai-file-question-input">针对文件提问</Label>
            <Textarea
              id="ai-file-question-input"
              value={fileQuestion}
              onChange={event => onFileQuestionChange(event.target.value)}
              rows={3}
              placeholder="例如：这份 PDF 里最值得转成 YurriTime 记录的 3 个信息是什么？"
            />

            <Button
              type="submit"
              variant="secondary"
              disabled={isFileActionDisabled}
            >
              <MessagesSquare />
              {streamingFileQuestion ? "流式回答中..." : "向文件提问"}
            </Button>
          </form>

          <AiTextOutputCard
            streaming={streamingFileQuestion}
            streamingText={streamingFileQuestionText}
            run={latestFileQueryRun}
            streamingLabel="AI 正在基于文件内容回答..."
            isSaving={isSaveRunPending}
            isSavingMemoryCard={isSaveMemoryCardPending}
            saveTitle={`AI 文件问答 ${getTodayDateString()}`}
            onSave={onSaveRun}
            onSaveMemoryCard={onSaveMemoryCard}
          />
        </CardContent>
      </Card>
    </div>
  );
}
