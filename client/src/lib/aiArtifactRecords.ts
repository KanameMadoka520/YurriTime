import type { AiRunRecord } from "@shared/ai";
import { formatFeatureLabel } from "./aiDisplay";
import {
  formatAiArtifactSourceNote,
  parseAiArtifactSource,
} from "./fileSources";

export type AiArtifactRecordPayload = {
  recordType: "ai-artifact";
  title: string;
  value: null;
  unit: undefined;
  tags: string[];
  notes: string;
};

export function buildAiArtifactRecordPayload(input: {
  run: AiRunRecord;
  title: string;
  content: string;
}): AiArtifactRecordPayload {
  const artifactIndex = Math.max(
    0,
    input.run.artifacts.findIndex(
      artifact =>
        artifact.title === input.title && artifact.content === input.content
    )
  );
  const step = artifactIndex + 1;
  const sourceLine = formatAiArtifactSourceNote({
    runId: input.run.id,
    feature: input.run.feature,
    step,
    title: input.title,
  });

  return {
    recordType: "ai-artifact",
    title: `${formatFeatureLabel(input.run.feature)} · ${input.title}`,
    value: null,
    unit: undefined,
    tags: ["ai", "artifact", input.run.feature, `run:${input.run.id}`],
    notes: [sourceLine, "", input.content].join("\n"),
  };
}

export function parseAiArtifactRecordSource(
  notes: string | null | undefined
) {
  return parseAiArtifactSource(notes);
}

export function stripAiArtifactRecordSourceLine(
  notes: string | null | undefined
) {
  if (!notes) return "";
  const lines = notes.split(/\r?\n/);
  if (!parseAiArtifactRecordSource(lines[0] ?? "")) {
    return notes.trim();
  }
  return lines.slice(1).join("\n").trim();
}
