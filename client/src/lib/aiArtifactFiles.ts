import type { AiRunRecord } from "@shared/ai";
import { formatFeatureLabel } from "./aiDisplay";
import { formatAiArtifactSourceNote } from "./fileSources";

export const MAX_AI_ARTIFACT_FILE_BYTES = 30 * 1024 * 1024;

export type AiArtifactFileBuildResult =
  | {
      ok: true;
      input: {
        filename: string;
        base64Data: string;
        mimeType: "text/markdown";
        size: number;
        category: "ai-artifact";
        notes: string;
      };
    }
  | {
      ok: false;
      error: string;
      size: number;
    };

export function buildAiArtifactFileUploadInput(input: {
  run: AiRunRecord;
  title: string;
  content: string;
}): AiArtifactFileBuildResult {
  const artifactIndex = Math.max(
    0,
    input.run.artifacts.findIndex(
      artifact =>
        artifact.title === input.title && artifact.content === input.content
    )
  );
  const markdown = buildAiArtifactMarkdown({
    run: input.run,
    artifactIndex,
    title: input.title,
    content: input.content,
  });
  const size = new Blob([markdown]).size;

  if (size > MAX_AI_ARTIFACT_FILE_BYTES) {
    return {
      ok: false,
      error: "步骤内容过大：请保存 30MB 以内的 AI 产物文件",
      size,
    };
  }

  const filename = [
    "yurritime-ai",
    sanitizeArtifactFilenamePart(formatFeatureLabel(input.run.feature)),
    `step-${artifactIndex + 1}`,
    sanitizeArtifactFilenamePart(input.title),
    input.run.id,
  ].join("-");

  return {
    ok: true,
    input: {
      filename: `${filename}.md`,
      base64Data: encodeUtf8Base64(markdown),
      mimeType: "text/markdown",
      size,
      category: "ai-artifact",
      notes: formatAiArtifactSourceNote({
        runId: input.run.id,
        feature: input.run.feature,
        step: artifactIndex + 1,
        title: input.title,
      }),
    },
  };
}

export function buildAiArtifactMarkdown(input: {
  run: AiRunRecord;
  artifactIndex: number;
  title: string;
  content: string;
}) {
  return [
    `# ${input.title}`,
    "",
    "- 来源：YurriTime AI 运行日志",
    `- 运行 ID：${input.run.id}`,
    `- 步骤序号：${input.artifactIndex + 1}`,
    `- 功能：${formatFeatureLabel(input.run.feature)}`,
    `- 状态：${input.run.status}`,
    `- 生成时间：${input.run.updatedAt ?? input.run.createdAt}`,
    "",
    "## 内容",
    "",
    input.content,
  ].join("\n");
}

function encodeUtf8Base64(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index] ?? 0);
  }
  return btoa(binary);
}

function sanitizeArtifactFilenamePart(value: string) {
  return (
    value
      .trim()
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "artifact"
  );
}
