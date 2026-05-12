import { toast } from "sonner";

export function downloadAiTextFile(
  filename: string,
  content: string,
  type: string
) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export async function copyAiTextToClipboard(value: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  if (typeof document === "undefined") {
    throw new Error("Clipboard API unavailable");
  }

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

type ExportInteractionInput = {
  label: string;
  markdown: string;
  markdownFilename: string;
  csv: string;
  csvFilename: string;
  json?: string;
  jsonFilename?: string;
};

type CopyInteractionInput = {
  label: string;
  getText: () => string;
};

export function buildAiCopyInteraction(input: CopyInteractionInput) {
  return async () => {
    try {
      await copyAiTextToClipboard(input.getText());
      toast.success(`已复制${input.label}`);
    } catch {
      toast.error(`复制${input.label}失败`);
    }
  };
}

export function buildAiExportInteractions(input: ExportInteractionInput) {
  return {
    copyMarkdown: buildAiCopyInteraction({
      label: input.label,
      getText: () => input.markdown,
    }),
    downloadMarkdown: () => {
      try {
        downloadAiTextFile(
          input.markdownFilename,
          input.markdown,
          "text/markdown;charset=utf-8"
        );
        toast.success(`已导出${input.label} Markdown`);
      } catch {
        toast.error(`导出${input.label} Markdown 失败`);
      }
    },
    downloadCsv: () => {
      try {
        downloadAiTextFile(
          input.csvFilename,
          input.csv,
          "text/csv;charset=utf-8"
        );
        toast.success(`已导出${input.label} CSV`);
      } catch {
        toast.error(`导出${input.label} CSV 失败`);
      }
    },
    downloadJson: () => {
      if (!input.json || !input.jsonFilename) return;

      try {
        downloadAiTextFile(
          input.jsonFilename,
          input.json,
          "application/json;charset=utf-8"
        );
        toast.success(`已导出${input.label} JSON`);
      } catch {
        toast.error(`导出${input.label} JSON 失败`);
      }
    },
  };
}
