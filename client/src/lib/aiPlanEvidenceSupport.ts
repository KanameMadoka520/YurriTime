import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";

export type AiPlanEvidenceSupportFields = {
  verificationMethod: string;
  artifactRef: string;
};

export type AiPlanEvidenceSupportLike = {
  verificationMethod?: string | null;
  artifactRef?: string | null;
};

export type AiPlanEvidenceSupportGap = "验证方式" | "证据产物";

export function formatAiPlanEvidenceSupportFieldValue(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map(item => String(item ?? "").trim())
      .filter(Boolean)
      .join("、");
  }
  if (value == null) return "";
  return String(value).trim();
}

export function extractAiPlanEvidenceSupportFromNotes(
  notes: string | null | undefined
): AiPlanEvidenceSupportFields {
  const parsed = parseStructuredCustomRecordNotes(notes);

  return {
    verificationMethod: formatAiPlanEvidenceSupportFieldValue(
      parsed.meta?.fieldValues.verification_method
    ),
    artifactRef: formatAiPlanEvidenceSupportFieldValue(
      parsed.meta?.fieldValues.artifact_ref
    ),
  };
}

export function hasCompleteAiPlanEvidenceSupport(
  support: AiPlanEvidenceSupportLike
) {
  return Boolean(
    support.verificationMethod?.trim() && support.artifactRef?.trim()
  );
}

export function getAiPlanEvidenceSupportGaps(
  support: AiPlanEvidenceSupportLike | null
): AiPlanEvidenceSupportGap[] {
  if (!support) return [];

  return [
    support.verificationMethod?.trim() ? null : "验证方式",
    support.artifactRef?.trim() ? null : "证据产物",
  ].filter((item): item is AiPlanEvidenceSupportGap => Boolean(item));
}

export function formatAiPlanEvidenceSupportGaps(
  gaps: readonly AiPlanEvidenceSupportGap[]
) {
  return gaps.join("和");
}

export function getAiPlanEvidenceSupportBadges(
  input: AiPlanEvidenceSupportLike
) {
  return [
    input.verificationMethod?.trim() ? "带验证" : "缺验证",
    input.artifactRef?.trim() ? "带产物" : "缺产物",
  ];
}
