export type AiArtifactFileSource = {
  runId: string;
  feature: string | null;
  step: number | null;
  title: string | null;
};

export function parseAiArtifactFileSource(
  notes: string | null | undefined
): AiArtifactFileSource | null {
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

function matchSourceValue(notes: string, key: string) {
  const match = notes.match(new RegExp(`${key}=([^，,\\n]+)`));
  return match?.[1]?.trim() || null;
}

function parseSourceStep(value: string | null) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}
