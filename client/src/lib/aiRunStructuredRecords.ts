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
]);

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
