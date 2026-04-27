import type { AiRunFeature, AiRunRecord } from "@shared/ai";

export type AiRunReplayPlan =
  | {
      feature: "inbox-preview";
      sectionId: "ai-natural-language-draft";
      draftText: string;
    }
  | {
      feature: "review";
      sectionId: "ai-review-planning";
      reviewPeriod: "week" | "month";
      reviewFocus: string;
    }
  | {
      feature: "planning";
      sectionId: "ai-review-planning";
      planHorizon: "day" | "week";
      planGoal: string;
    }
  | {
      feature: "memory-query";
      sectionId: "ai-memory-file";
      memoryQuestion: string;
    }
  | {
      feature: "file-analysis";
      sectionId: "ai-memory-file";
      fileId: number;
      filePrompt: string;
    }
  | {
      feature: "file-record-preview";
      sectionId: "ai-memory-file";
      fileId: number;
      filePrompt: string;
    }
  | {
      feature: "file-query";
      sectionId: "ai-memory-file";
      fileId: number;
      fileQuestion: string;
    }
  | {
      feature: "file-workflow";
      sectionId: "ai-memory-file";
      fileId: number;
      filePrompt: string;
    }
  | {
      feature: "alerts";
      sectionId: "ai-alerts-workflow";
    }
  | {
      feature: "workflow";
      sectionId: "ai-alerts-workflow";
      workflowPeriod: "week" | "month";
      workflowHorizon: "day" | "week";
      workflowObjective: string;
    };

function parseFileInput(
  inputText: string,
  expectedPrefix: string
): { fileId: number; content: string } | null {
  const [prefix, rawFileId, ...rest] = inputText.split(":");
  const fileId = Number(rawFileId);

  if (prefix !== expectedPrefix || !Number.isFinite(fileId) || fileId <= 0) {
    return null;
  }

  return {
    fileId,
    content: rest.join(":").trim(),
  };
}

function shortenText(value: string, maxLength = 64) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.length > maxLength
    ? `${trimmed.slice(0, maxLength - 3)}...`
    : trimmed;
}

export function parseAiRunReplayPlan(
  run: Pick<AiRunRecord, "feature" | "inputText">
): AiRunReplayPlan | null {
  switch (run.feature) {
    case "inbox-preview": {
      const draftText = run.inputText.trim();
      return draftText
        ? {
            feature: "inbox-preview",
            sectionId: "ai-natural-language-draft",
            draftText,
          }
        : null;
    }
    case "review": {
      const [reviewPeriod, ...rest] = run.inputText.split(":");
      if (reviewPeriod !== "week" && reviewPeriod !== "month") {
        return null;
      }
      return {
        feature: "review",
        sectionId: "ai-review-planning",
        reviewPeriod,
        reviewFocus: rest.join(":").trim(),
      };
    }
    case "planning": {
      const [planHorizon, ...rest] = run.inputText.split(":");
      if (planHorizon !== "day" && planHorizon !== "week") {
        return null;
      }
      const planGoal = rest.join(":").trim();
      return planGoal
        ? {
            feature: "planning",
            sectionId: "ai-review-planning",
            planHorizon,
            planGoal,
          }
        : null;
    }
    case "memory-query": {
      const memoryQuestion = run.inputText.trim();
      return memoryQuestion
        ? {
            feature: "memory-query",
            sectionId: "ai-memory-file",
            memoryQuestion,
          }
        : null;
    }
    case "file-analysis": {
      const parsed = parseFileInput(run.inputText, "file");
      return parsed
        ? {
            feature: "file-analysis",
            sectionId: "ai-memory-file",
            fileId: parsed.fileId,
            filePrompt: parsed.content,
          }
        : null;
    }
    case "file-record-preview": {
      const parsed = parseFileInput(run.inputText, "file-record-preview");
      return parsed
        ? {
            feature: "file-record-preview",
            sectionId: "ai-memory-file",
            fileId: parsed.fileId,
            filePrompt: parsed.content,
          }
        : null;
    }
    case "file-query": {
      const parsed = parseFileInput(run.inputText, "file-query");
      return parsed && parsed.content
        ? {
            feature: "file-query",
            sectionId: "ai-memory-file",
            fileId: parsed.fileId,
            fileQuestion: parsed.content,
          }
        : null;
    }
    case "file-workflow": {
      const parsed = parseFileInput(run.inputText, "file-workflow");
      return parsed
        ? {
            feature: "file-workflow",
            sectionId: "ai-memory-file",
            fileId: parsed.fileId,
            filePrompt: parsed.content,
          }
        : null;
    }
    case "alerts":
      return {
        feature: "alerts",
        sectionId: "ai-alerts-workflow",
      };
    case "workflow": {
      const [workflowPeriod, workflowHorizon, ...rest] =
        run.inputText.split(":");
      if (
        (workflowPeriod !== "week" && workflowPeriod !== "month") ||
        (workflowHorizon !== "day" && workflowHorizon !== "week")
      ) {
        return null;
      }
      const workflowObjective = rest.join(":").trim();
      return workflowObjective
        ? {
            feature: "workflow",
            sectionId: "ai-alerts-workflow",
            workflowPeriod,
            workflowHorizon,
            workflowObjective,
          }
        : null;
    }
    case "config-test":
      return null;
  }
}

export function canReplayAiRun(
  run: Pick<AiRunRecord, "feature" | "inputText">
) {
  return parseAiRunReplayPlan(run) != null;
}

export function summarizeAiRunReplayPlan(plan: AiRunReplayPlan) {
  switch (plan.feature) {
    case "inbox-preview":
      return shortenText(plan.draftText);
    case "review":
      return shortenText(plan.reviewFocus || `review:${plan.reviewPeriod}`);
    case "planning":
      return shortenText(plan.planGoal);
    case "memory-query":
      return shortenText(plan.memoryQuestion);
    case "file-analysis":
      return shortenText(plan.filePrompt || `file:${plan.fileId}`);
    case "file-record-preview":
      return shortenText(plan.filePrompt || `preview:${plan.fileId}`);
    case "file-query":
      return shortenText(plan.fileQuestion);
    case "file-workflow":
      return shortenText(plan.filePrompt || `workflow:${plan.fileId}`);
    case "alerts":
      return "生成提醒";
    case "workflow":
      return shortenText(plan.workflowObjective);
  }
}

export function buildAiRunRecipeTitle(
  feature: AiRunFeature,
  inputText: string,
  formatFeatureLabel: (feature: AiRunFeature) => string
) {
  const replayPlan = parseAiRunReplayPlan({ feature, inputText });
  const baseTitle = formatFeatureLabel(feature);
  if (!replayPlan) {
    return `${baseTitle} 运行配方`;
  }

  const detail = summarizeAiRunReplayPlan(replayPlan);
  return detail ? `${baseTitle} · ${detail}` : `${baseTitle} 运行配方`;
}
