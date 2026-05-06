export type AiArtifactSource = {
  runId: string;
  feature: string | null;
  step: number | null;
  title: string | null;
};

export type AiArtifactFileSource = AiArtifactSource;

export function formatAiArtifactSourceNote(input: {
  runId: string;
  feature: string;
  step: number;
  title: string;
}) {
  return [
    "AI 运行产物：",
    `runId=${sanitizeSourceValue(input.runId)}`,
    `feature=${sanitizeSourceValue(input.feature)}`,
    `step=${input.step}`,
    `title=${sanitizeSourceValue(input.title)}`,
  ].join("，");
}

export function parseAiArtifactSource(
  notes: string | null | undefined
): AiArtifactSource | null {
  if (!notes) return null;

  const runId = matchSourceValue(notes, "runId");
  if (!runId) return null;

  return {
    runId,
    feature: matchSourceValue(notes, "feature"),
    step: parseSourceStep(matchSourceValue(notes, "step")),
    title: matchSourceValue(notes, "title"),
  };
}

export function parseAiArtifactFileSource(
  notes: string | null | undefined
): AiArtifactFileSource | null {
  return parseAiArtifactSource(notes);
}

function matchSourceValue(notes: string, key: string) {
  const match = notes.match(new RegExp(`${key}=([^，,\\n]+)`));
  return match?.[1]?.trim() || null;
}

function parseSourceStep(value: string | null) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function sanitizeSourceValue(value: string) {
  return value.replace(/[，,\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}
