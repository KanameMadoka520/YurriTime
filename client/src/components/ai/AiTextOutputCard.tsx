import type { AiRunRecord } from "@shared/ai";
import { Button } from "@/components/ui/button";
import { formatRunTime } from "@/lib/aiDisplay";
import { Brain, Save } from "lucide-react";

type MinimalTextRun = Pick<AiRunRecord, "id" | "createdAt" | "responseText">;

type AiTextOutputCardProps = {
  streaming: boolean;
  streamingText: string;
  run?: MinimalTextRun | null;
  streamingLabel: string;
  isSaving: boolean;
  isSavingMemoryCard?: boolean;
  saveTitle?: string;
  onSave?: (runId: string, fallbackTitle: string) => void;
  onSaveMemoryCard?: (runId: string) => void;
};

export function AiTextOutputCard({
  streaming,
  streamingText,
  run,
  streamingLabel,
  isSaving,
  isSavingMemoryCard = false,
  saveTitle,
  onSave,
  onSaveMemoryCard,
}: AiTextOutputCardProps) {
  const resolvedText = streamingText || run?.responseText || "";
  if (!resolvedText) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border/60 bg-background/40 p-4">
      <p className="text-xs text-muted-foreground mb-2">
        {streaming
          ? streamingLabel
          : run
            ? `最近生成于 ${formatRunTime(run.createdAt)}`
            : ""}
      </p>
      <pre className="whitespace-pre-wrap text-sm leading-6 text-foreground">
        {resolvedText}
      </pre>
      {!streaming && run ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {onSave && saveTitle ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSave(run.id, saveTitle)}
              disabled={isSaving}
            >
              <Save />
              保存为记录
            </Button>
          ) : null}
          {onSaveMemoryCard ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSaveMemoryCard(run.id)}
              disabled={isSavingMemoryCard}
            >
              <Brain />
              保存为记忆
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
