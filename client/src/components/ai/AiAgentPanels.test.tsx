import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AiReviewPlanningPanels } from "./AiReviewPlanningPanels";
import { AiAlertsWorkflowPanels } from "./AiAlertsWorkflowPanels";

describe("AiReviewPlanningPanels", () => {
  it("supports native review and planning form submission", () => {
    const onGenerateReview = vi.fn();
    const onGeneratePlan = vi.fn();

    render(
      <AiReviewPlanningPanels
        reviewPeriod="week"
        onReviewPeriodChange={vi.fn()}
        reviewFocus="睡眠波动"
        onReviewFocusChange={vi.fn()}
        onGenerateReview={onGenerateReview}
        streamingReview={false}
        streamingReviewText=""
        latestReviewRun={null}
        latestPlanningRun={null}
        isSaveRunPending={false}
        isSaveMemoryCardPending={false}
        onSaveRun={vi.fn()}
        onSaveMemoryCard={vi.fn()}
        isSaveReviewTemplatePending={false}
        onSaveReviewAsTemplateRecord={vi.fn()}
        isSavePlanningTemplatePending={false}
        onSavePlanningAsTemplateRecord={vi.fn()}
        planHorizon="week"
        onPlanHorizonChange={vi.fn()}
        planGoal="稳定训练节奏"
        onPlanGoalChange={vi.fn()}
        onGeneratePlan={onGeneratePlan}
        isPlanningPending={false}
      />
    );

    expect(
      (screen.getByLabelText("关注点（可选）") as HTMLInputElement).value
    ).toBe("睡眠波动");
    expect((screen.getByLabelText("目标") as HTMLInputElement).value).toBe(
      "稳定训练节奏"
    );

    fireEvent.submit(screen.getByTestId("ai-review-form"));
    fireEvent.submit(screen.getByTestId("ai-planning-form"));

    expect(onGenerateReview).toHaveBeenCalledTimes(1);
    expect(onGeneratePlan).toHaveBeenCalledTimes(1);
  });
});

describe("AiAlertsWorkflowPanels", () => {
  it("supports native alerts and workflow form submission", () => {
    const onGenerateAlerts = vi.fn();
    const onRunWorkflow = vi.fn();

    render(
      <AiAlertsWorkflowPanels
        streamingAlerts={false}
        streamingAlertsText=""
        latestAlertsRun={null}
        onGenerateAlerts={onGenerateAlerts}
        isSaveRunPending={false}
        isSaveMemoryCardPending={false}
        onSaveRun={vi.fn()}
        onSaveMemoryCard={vi.fn()}
        workflowPeriod="week"
        onWorkflowPeriodChange={vi.fn()}
        workflowHorizon="day"
        onWorkflowHorizonChange={vi.fn()}
        workflowObjective="恢复下周计划"
        onWorkflowObjectiveChange={vi.fn()}
        onRunWorkflow={onRunWorkflow}
        isWorkflowPending={false}
      />
    );

    expect((screen.getByLabelText("目标") as HTMLInputElement).value).toBe(
      "恢复下周计划"
    );

    fireEvent.submit(screen.getByTestId("ai-alerts-form"));
    fireEvent.submit(screen.getByTestId("ai-workflow-form"));

    expect(onGenerateAlerts).toHaveBeenCalledTimes(1);
    expect(onRunWorkflow).toHaveBeenCalledTimes(1);
  });
});
