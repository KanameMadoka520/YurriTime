import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export type AiJsonTransferAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: "default" | "outline" | "secondary" | "ghost" | "link";
};

type BuildAiJsonTransferActionsInput = {
  canImport: boolean;
  onMerge?: () => void;
  onReplace?: () => void;
  mergeLabel?: string;
  replaceLabel?: string;
};

export function buildAiJsonTransferActions({
  canImport,
  onMerge,
  onReplace,
  mergeLabel = "合并导入",
  replaceLabel = "替换导入",
}: BuildAiJsonTransferActionsInput): AiJsonTransferAction[] {
  return [
    ...(onMerge
      ? [
          {
            label: mergeLabel,
            disabled: !canImport,
            onClick: onMerge,
          },
        ]
      : []),
    ...(onReplace
      ? [
          {
            label: replaceLabel,
            disabled: !canImport,
            onClick: onReplace,
          },
        ]
      : []),
  ];
}

type AiJsonTransferPanelProps = {
  exportLabel: string;
  exportAriaLabel: string;
  exportValue: string;
  importLabel: string;
  importAriaLabel: string;
  importValue: string;
  importPlaceholder: string;
  onImportChange: (value: string) => void;
  previewMessage: string;
  previewTone?: "default" | "destructive";
  previewTestId: string;
  actions: readonly AiJsonTransferAction[];
  className?: string;
};

export function AiJsonTransferPanel({
  exportLabel,
  exportAriaLabel,
  exportValue,
  importLabel,
  importAriaLabel,
  importValue,
  importPlaceholder,
  onImportChange,
  previewMessage,
  previewTone = "default",
  previewTestId,
  actions,
  className = "grid gap-3 rounded-lg border border-border/50 bg-background/30 p-3 lg:grid-cols-2",
}: AiJsonTransferPanelProps) {
  return (
    <div className={className}>
      <label className="grid gap-1 text-xs">
        <span className="font-medium text-muted-foreground">{exportLabel}</span>
        <Textarea
          aria-label={exportAriaLabel}
          readOnly
          value={exportValue}
          className="min-h-28 font-mono text-[11px]"
        />
      </label>
      <div className="space-y-2">
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-muted-foreground">
            {importLabel}
          </span>
          <Textarea
            aria-label={importAriaLabel}
            value={importValue}
            onChange={event => onImportChange(event.currentTarget.value)}
            placeholder={importPlaceholder}
            className="min-h-28 font-mono text-[11px]"
          />
        </label>
        <p
          className={
            previewTone === "destructive"
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
          data-testid={previewTestId}
        >
          {previewMessage}
        </p>
        <div className="flex flex-wrap gap-2">
          {actions.map(action => (
            <Button
              key={`${previewTestId}-${action.label}`}
              type="button"
              size="sm"
              variant={action.variant ?? "outline"}
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
