import { toast } from "sonner";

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

type ExportInteractionInput = {
  label: string;
  markdown: string;
  markdownFilename: string;
  csv: string;
  csvFilename: string;
  json?: string;
  jsonFilename?: string;
};

export function buildAiExportInteractions(input: ExportInteractionInput) {
  return {
    copyMarkdown: async () => {
      try {
        await copyTextToClipboard(input.markdown);
        toast.success(`已复制${input.label}`);
      } catch {
        toast.error(`复制${input.label}失败`);
      }
    },
    downloadMarkdown: () => {
      try {
        downloadTextFile(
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
        downloadTextFile(input.csvFilename, input.csv, "text/csv;charset=utf-8");
        toast.success(`已导出${input.label} CSV`);
      } catch {
        toast.error(`导出${input.label} CSV 失败`);
      }
    },
    downloadJson: () => {
      if (!input.json || !input.jsonFilename) return;

      try {
        downloadTextFile(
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
