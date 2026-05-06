import type { AiRunFeature, AiRunRecord } from "@shared/ai";

export type AiRunSourceFile = {
  fileId: number;
  prompt: string;
  inputPrefix: "file" | "file-query" | "file-record-preview" | "file-workflow";
};

export function parseAiRunSourceFile(
  run: Pick<AiRunRecord, "feature" | "inputText">
): AiRunSourceFile | null {
  const expectedPrefix = getFileInputPrefix(run.feature);
  if (!expectedPrefix) return null;

  const [prefix, rawFileId, ...rest] = run.inputText.split(":");
  const fileId = parseSourceFileId(rawFileId);
  if (prefix !== expectedPrefix || fileId == null) {
    return null;
  }

  return {
    fileId,
    prompt: rest.join(":").trim(),
    inputPrefix: expectedPrefix,
  };
}

function parseSourceFileId(value: string | undefined) {
  if (!value || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function getFileInputPrefix(
  feature: AiRunFeature
): AiRunSourceFile["inputPrefix"] | null {
  switch (feature) {
    case "file-analysis":
      return "file";
    case "file-query":
      return "file-query";
    case "file-record-preview":
      return "file-record-preview";
    case "file-workflow":
      return "file-workflow";
    default:
      return null;
  }
}
