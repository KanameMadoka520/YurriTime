import type { AiRunRecord } from "@shared/ai";
import { describeOperation, formatOperationKindLabel } from "./aiDisplay";
import {
  buildCustomRecordPayloadFromTemplate,
  getStarterCustomRecordTemplates,
  parseStructuredCustomRecordNotes,
  type CustomRecordTemplate,
  type TemplateRecordValues,
} from "./customRecordTemplates";

export type AiRunStructuredRecordSource = Pick<
  AiRunRecord,
  | "id"
  | "feature"
  | "inputText"
  | "createdAt"
  | "summary"
  | "warnings"
  | "artifacts"
  | "operations"
  | "responseText"
>;

export type AiRunStructuredRecordPayload = ReturnType<
  typeof buildCustomRecordPayloadFromTemplate
>;

type AiRunStructuredRecordDescriptor = {
  templateId: string;
  titlePrefix: string;
  buttonLabel: string;
  buildValues: (run: AiRunStructuredRecordSource) => TemplateRecordValues;
};

const MAX_NOTE_SECTION_LENGTH = 1800;
const MAX_NOTES_LENGTH = 5200;

const AI_RUN_TEMPLATE_IDS = new Set([
  "starter_ai_weekly_review",
  "starter_ai_monthly_review",
  "starter_ai_daily_plan",
  "starter_ai_weekly_plan",
  "starter_ai_plan_refinement",
  "starter_ai_plan_followup_review",
]);

const PLAN_FOLLOW_THROUGH_QUESTION_MARKER = "请复查我最近 AI 计划的执行证据";
const PLAN_EXPLICIT_EVIDENCE_REVIEW_QUESTION_MARKER =
  "请复查我最近 AI 计划后的显式执行证据";
const PLAN_REFINEMENT_GOAL_MARKER = "根据最近 AI 计划复查结果";

type ParsedAiPlanFollowThroughQuestion = {
  sourcePlan: string;
  planStatus: string | null;
  evidenceQuality: string | null;
  evidenceScore: number | null;
  alignmentRate: number | null;
  followUpRecords: number | null;
  alignedRecords: number | null;
  unmatchedRecords: number | null;
  planSignals: string[];
  matchingSignals: string[];
};

function splitTaggedInput(inputText: string) {
  const splitIndex = inputText.indexOf(":");
  if (splitIndex < 0) {
    return {
      tag: inputText.trim(),
      body: "",
    };
  }

  return {
    tag: inputText.slice(0, splitIndex).trim(),
    body: inputText.slice(splitIndex + 1).trim(),
  };
}

function trimText(value: string, maxLength: number) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength - 3).trimEnd()}...`;
}

function findLabeledLineValue(lines: readonly string[], label: string) {
  const prefix = `${label}：`;
  return (
    lines
      .find(line => line.startsWith(prefix))
      ?.slice(prefix.length)
      .trim() ?? ""
  );
}

function parseFirstNumber(value: string) {
  const matched = value.match(/-?\d+(?:\.\d+)?/);
  if (!matched) return null;
  const parsed = Number(matched[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseSignals(value: string) {
  const normalized = value.trim();
  if (!normalized || normalized === "暂无" || normalized === "暂无明确标签") {
    return [];
  }

  return Array.from(
    new Set(
      normalized
        .split(/[、,，\s]+/)
        .map(item => item.trim())
        .filter(Boolean)
    )
  );
}

function parseSourcePlan(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.includes("暂无 AI 计划记录")) return "当前周期暂无 AI 计划记录";
  return (
    trimmed
      .split(" · ")[0]
      ?.replace(/（[^）]*）\s*$/, "")
      .trim() ?? ""
  );
}

function extractFirstMeaningfulLine(value: string) {
  return (
    value
      .split(/\r?\n/)
      .map(line => line.trim())
      .find(Boolean) ?? ""
  );
}

function getPlanFollowThroughQuestionMode(inputText: string) {
  if (inputText.includes(PLAN_FOLLOW_THROUGH_QUESTION_MARKER)) {
    return "standard";
  }
  if (inputText.includes(PLAN_EXPLICIT_EVIDENCE_REVIEW_QUESTION_MARKER)) {
    return "explicit-evidence";
  }
  return null;
}

function parsePlanFollowThroughQuestion(
  inputText: string
): ParsedAiPlanFollowThroughQuestion | null {
  const mode = getPlanFollowThroughQuestionMode(inputText);
  if (!mode) return null;

  const lines = inputText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  const evidenceLine = findLabeledLineValue(lines, "证据质量");
  if (!evidenceLine && mode === "standard") return null;

  const followUpLine = findLabeledLineValue(lines, "后续记录");
  const explicitEvidenceCount = parseFirstNumber(
    followUpLine.match(/显式执行证据：?\s*\d+/)?.[0] ?? ""
  );
  const evidenceQuality =
    evidenceLine.split(/[，,。.\s]+/)[0]?.trim() ||
    (explicitEvidenceCount != null && explicitEvidenceCount > 0
      ? "partial"
      : null);
  const evidenceScore = parseFirstNumber(
    evidenceLine.match(/评分\s*-?\d+(?:\.\d+)?/)?.[0] ?? ""
  );
  const alignmentRate = parseFirstNumber(
    evidenceLine.match(/对齐率\s*-?\d+(?:\.\d+)?/)?.[0] ??
      followUpLine.match(/对齐率：?\s*-?\d+(?:\.\d+)?/)?.[0] ??
      ""
  );
  const followUpRecords = parseFirstNumber(followUpLine);
  const alignedRecords = parseFirstNumber(
    followUpLine.match(/对齐\s*\d+/)?.[0] ?? ""
  );
  const unmatchedRecords = parseFirstNumber(
    followUpLine.match(/未匹配\s*\d+/)?.[0] ?? ""
  );

  const planSignals = parseSignals(findLabeledLineValue(lines, "计划信号"));
  const matchingSignals = parseSignals(findLabeledLineValue(lines, "匹配信号"));

  return {
    sourcePlan: parseSourcePlan(
      findLabeledLineValue(lines, "计划") ||
        findLabeledLineValue(lines, "最近计划")
    ),
    planStatus:
      findLabeledLineValue(lines, "执行状态") ||
      (followUpRecords != null && followUpRecords > 0 ? "active" : null),
    evidenceQuality,
    evidenceScore,
    alignmentRate,
    followUpRecords,
    alignedRecords,
    unmatchedRecords,
    planSignals,
    matchingSignals: matchingSignals.length > 0 ? matchingSignals : planSignals,
  };
}

function getRecordDateFromRun(run: Pick<AiRunRecord, "createdAt">) {
  const date = new Date(run.createdAt);
  if (!Number.isNaN(date.getTime())) {
    return date.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function isJsonLikeText(value: string) {
  const trimmed = value.trim();
  return (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  );
}

function hasSavableRunContent(run: AiRunStructuredRecordSource) {
  return Boolean(
    run.responseText?.trim() ||
      run.summary.trim() ||
      run.warnings.length > 0 ||
      run.artifacts.length > 0 ||
      run.operations.length > 0
  );
}

function getRunDescriptor(
  run: Pick<AiRunRecord, "feature" | "inputText" | "id">
): AiRunStructuredRecordDescriptor | null {
  const input = splitTaggedInput(run.inputText);

  if (run.feature === "review") {
    const isMonth = input.tag === "month";
    return {
      templateId: isMonth
        ? "starter_ai_monthly_review"
        : "starter_ai_weekly_review",
      titlePrefix: isMonth ? "AI 月复盘" : "AI 周复盘",
      buttonLabel: isMonth ? "保存为月复盘记录" : "保存为周复盘记录",
      buildValues: sourceRun => ({
        focus: splitTaggedInput(sourceRun.inputText).body,
        source_run_id: sourceRun.id,
      }),
    };
  }

  if (
    run.feature === "planning" &&
    input.body.includes(PLAN_REFINEMENT_GOAL_MARKER)
  ) {
    return {
      templateId: "starter_ai_plan_refinement",
      titlePrefix: "AI 修正计划",
      buttonLabel: "保存为修正计划记录",
      buildValues: sourceRun => {
        const parsedInput = splitTaggedInput(sourceRun.inputText);
        const goal = extractFirstMeaningfulLine(parsedInput.body);
        return {
          goal,
          horizon: parsedInput.tag === "day" ? "day" : "week",
          refinement_reason: "AI 计划复查",
          refinement_context: parsedInput.body,
          source_run_id: sourceRun.id,
        };
      },
    };
  }

  if (run.feature === "planning") {
    const isDay = input.tag === "day";
    return {
      templateId: isDay ? "starter_ai_daily_plan" : "starter_ai_weekly_plan",
      titlePrefix: isDay ? "AI 日计划" : "AI 周计划",
      buttonLabel: isDay ? "保存为日计划记录" : "保存为周计划记录",
      buildValues: sourceRun => ({
        goal: splitTaggedInput(sourceRun.inputText).body,
        source_run_id: sourceRun.id,
      }),
    };
  }

  if (
    run.feature === "memory-query" &&
    parsePlanFollowThroughQuestion(run.inputText)
  ) {
    return {
      templateId: "starter_ai_plan_followup_review",
      titlePrefix: "AI 计划复查",
      buttonLabel: "保存为计划复查记录",
      buildValues: sourceRun => {
        const parsed = parsePlanFollowThroughQuestion(sourceRun.inputText);
        return {
          source_plan: parsed?.sourcePlan ?? "",
          plan_status: parsed?.planStatus ?? null,
          evidence_quality: parsed?.evidenceQuality ?? null,
          evidence_score: parsed?.evidenceScore ?? null,
          alignment_rate: parsed?.alignmentRate ?? null,
          follow_up_records: parsed?.followUpRecords ?? null,
          aligned_records: parsed?.alignedRecords ?? null,
          unmatched_records: parsed?.unmatchedRecords ?? null,
          plan_signals: parsed?.planSignals ?? [],
          matching_signals: parsed?.matchingSignals ?? [],
          source_run_id: sourceRun.id,
        };
      },
    };
  }

  return null;
}

function findTemplateById(
  templateId: string,
  templates: readonly CustomRecordTemplate[] | null | undefined
) {
  return (
    templates?.find(template => template.id === templateId) ??
    getStarterCustomRecordTemplates().find(
      template => template.id === templateId
    ) ??
    null
  );
}

function formatRunOperations(run: AiRunStructuredRecordSource) {
  return run.operations
    .map(
      (operation, index) =>
        `${index + 1}. ${formatOperationKindLabel(operation.kind)} - ${describeOperation(operation)}`
    )
    .join("\n");
}

function formatRunArtifacts(run: AiRunStructuredRecordSource) {
  return run.artifacts
    .map(
      (artifact, index) =>
        `步骤 ${index + 1} · ${artifact.title}\n${trimText(
          artifact.content,
          MAX_NOTE_SECTION_LENGTH
        )}`
    )
    .join("\n\n");
}

function buildAiRunNotes(run: AiRunStructuredRecordSource) {
  const sections: string[] = [];
  const summary = run.summary.trim();
  const responseText = run.responseText?.trim() ?? "";

  if (summary) {
    sections.push(`AI 摘要\n${trimText(summary, MAX_NOTE_SECTION_LENGTH)}`);
  }

  if (run.warnings.length > 0) {
    sections.push(
      `提醒\n${run.warnings
        .map((warning, index) => `${index + 1}. ${warning}`)
        .join("\n")}`
    );
  }

  if (run.operations.length > 0) {
    sections.push(
      `草稿操作\n${trimText(formatRunOperations(run), MAX_NOTE_SECTION_LENGTH)}`
    );
  }

  if (run.artifacts.length > 0) {
    sections.push(
      `步骤轨迹\n${trimText(formatRunArtifacts(run), MAX_NOTE_SECTION_LENGTH)}`
    );
  }

  const shouldIncludeResponse =
    responseText &&
    (run.feature === "review" ||
      (run.feature === "memory-query" &&
        Boolean(parsePlanFollowThroughQuestion(run.inputText))) ||
      sections.length === 0 ||
      !isJsonLikeText(responseText));

  if (shouldIncludeResponse) {
    sections.push(
      `AI 输出\n${trimText(responseText, MAX_NOTE_SECTION_LENGTH)}`
    );
  }

  return trimText(sections.join("\n\n"), MAX_NOTES_LENGTH);
}

export function canCreateCustomRecordFromAiRun(
  run: AiRunStructuredRecordSource
) {
  return Boolean(getRunDescriptor(run) && hasSavableRunContent(run));
}

export function getAiRunStructuredRecordLabel(
  run: Pick<AiRunRecord, "feature" | "inputText" | "id">
) {
  return getRunDescriptor(run)?.buttonLabel ?? "保存为结构化记录";
}

export function createCustomRecordPayloadFromAiRun(
  run: AiRunStructuredRecordSource,
  options?: {
    templates?: readonly CustomRecordTemplate[] | null;
    date?: string;
  }
): AiRunStructuredRecordPayload | null {
  const descriptor = getRunDescriptor(run);
  if (!descriptor || !hasSavableRunContent(run)) return null;

  const template = findTemplateById(descriptor.templateId, options?.templates);
  if (!template) return null;

  const date = options?.date ?? getRecordDateFromRun(run);
  const payload = buildCustomRecordPayloadFromTemplate({
    template,
    date,
    values: descriptor.buildValues(run),
    userNotes: buildAiRunNotes(run),
  });

  return {
    ...payload,
    title: `${descriptor.titlePrefix} ${date}`,
  };
}

export function getAiRunSourceIdFromStructuredRecord(record: {
  notes?: string | null;
}) {
  const parsed = parseStructuredCustomRecordNotes(record.notes);
  if (!parsed.meta || !AI_RUN_TEMPLATE_IDS.has(parsed.meta.templateId)) {
    return null;
  }

  const sourceRunId = parsed.meta.fieldValues.source_run_id;
  return typeof sourceRunId === "string" && sourceRunId.trim()
    ? sourceRunId.trim()
    : null;
}

export function listCapturedAiRunStructuredRecordIds(
  records: readonly { notes?: string | null }[]
) {
  return new Set(
    records
      .map(record => getAiRunSourceIdFromStructuredRecord(record))
      .filter((runId): runId is string => Boolean(runId))
  );
}
