// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import {
  buildLearningObservabilityHref,
  buildLearningObservabilityStorageKey,
  clearPersistedLearningObservabilityRouteSeed,
  LEARNING_OBSERVABILITY_LOCAL_STATE_KEY,
  formatLearningObservabilityRouteSeedLabel,
  hasMeaningfulLearningObservabilityRouteSeed,
  readPersistedLearningObservabilityRouteSeed,
  writePersistedLearningObservabilityRouteSeed,
} from "./learningObservabilityRouteState";

describe("learningObservabilityRouteState", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("treats only focused or filtered observability states as meaningful", () => {
    expect(
      hasMeaningfulLearningObservabilityRouteSeed({
        key: "blank-default",
        view: "audit",
      })
    ).toBe(false);
    expect(
      hasMeaningfulLearningObservabilityRouteSeed({
        key: "non-default-view",
        view: "agents",
      })
    ).toBe(true);
    expect(
      hasMeaningfulLearningObservabilityRouteSeed({
        key: "focused-receipt",
        receiptKey: "learning-generate-1",
      })
    ).toBe(true);
    expect(
      hasMeaningfulLearningObservabilityRouteSeed({
        key: "filtered-search",
        observabilitySearch: "planner",
      })
    ).toBe(true);
    expect(
      hasMeaningfulLearningObservabilityRouteSeed({
        key: "filtered-draft-state",
        draftStateFilter: "approved",
      })
    ).toBe(true);
    expect(
      hasMeaningfulLearningObservabilityRouteSeed({
        key: "focused-step-evidence",
        view: "evidence",
        planStepId: "step_1",
      })
    ).toBe(true);
  });

  it("ignores empty persisted observability state", () => {
    window.localStorage.setItem(
      LEARNING_OBSERVABILITY_LOCAL_STATE_KEY,
      JSON.stringify({
        key: "blank-default",
        learningView: "audit",
      })
    );

    expect(readPersistedLearningObservabilityRouteSeed()).toBeNull();
  });

  it("clears blank default state instead of persisting it", () => {
    writePersistedLearningObservabilityRouteSeed({
      key: "blank-default",
      view: "audit",
    });

    expect(
      window.localStorage.getItem(LEARNING_OBSERVABILITY_LOCAL_STATE_KEY)
    ).toBeNull();

    writePersistedLearningObservabilityRouteSeed({
      key: "focused-receipt",
      view: "receipts",
      receiptKey: "learning-generate-1",
    });

    expect(
      window.localStorage.getItem(LEARNING_OBSERVABILITY_LOCAL_STATE_KEY)
    ).toContain("learning-generate-1");
  });

  it("isolates persisted observability state by optional scope key", () => {
    writePersistedLearningObservabilityRouteSeed(
      {
        key: "user-a",
        view: "receipts",
        receiptKey: "receipt-a",
      },
      "user-a"
    );
    writePersistedLearningObservabilityRouteSeed(
      {
        key: "user-b",
        view: "receipts",
        receiptKey: "receipt-b",
      },
      "user-b"
    );

    expect(
      window.localStorage.getItem(buildLearningObservabilityStorageKey("user-a"))
    ).toContain("receipt-a");
    expect(
      window.localStorage.getItem(buildLearningObservabilityStorageKey("user-b"))
    ).toContain("receipt-b");
    expect(readPersistedLearningObservabilityRouteSeed("user-a")?.receiptKey).toBe(
      "receipt-a"
    );
    expect(readPersistedLearningObservabilityRouteSeed("user-b")?.receiptKey).toBe(
      "receipt-b"
    );

    clearPersistedLearningObservabilityRouteSeed("user-a");
    expect(readPersistedLearningObservabilityRouteSeed("user-a")).toBeNull();
    expect(readPersistedLearningObservabilityRouteSeed("user-b")?.receiptKey).toBe(
      "receipt-b"
    );
  });

  it("formats governance action labels for persisted resume entrypoints", () => {
    expect(
      formatLearningObservabilityRouteSeedLabel({
        key: "gov",
        view: "governance",
        governanceActionId: "gov_1",
        draftId: "draft_1",
        governanceStatusFilter: "pending",
      })
    ).toBe("治理动作 gov_1 · governance · 治理 pending");
  });

  it("formats filter-only observability labels with readable filter summary", () => {
    expect(
      formatLearningObservabilityRouteSeedLabel({
        key: "filters",
        observabilitySearch: "planner",
        draftStateFilter: "approved",
        governanceStatusFilter: "pending",
      })
    ).toBe("学习闭环观测 · 搜索 planner · 草稿 approved · 治理 pending");
  });

  it("formats focused receipt labels with attached filter summary", () => {
    expect(
      formatLearningObservabilityRouteSeedLabel({
        key: "receipt",
        view: "receipts",
        receiptKey: "learning-generate-1",
        observabilitySearch: "draft",
        draftStateFilter: "approved",
      })
    ).toBe(
      "回执 learning-generate-1 · receipts · 搜索 draft · 草稿 approved"
    );
  });

  it("builds and formats focused step evidence links", () => {
    const seed = {
      key: "evidence",
      view: "evidence" as const,
      planStepId: "step_1",
      evidenceStatusFilter: "missing-artifact" as const,
      observabilitySearch: "睡眠",
    };

    expect(buildLearningObservabilityHref(seed)).toBe(
      "/ai?section=ai-learning-plan-center&learningView=evidence&learningPlanStepId=step_1&learningEvidenceStatusFilter=missing-artifact&learningObservabilitySearch=%E7%9D%A1%E7%9C%A0"
    );
    expect(formatLearningObservabilityRouteSeedLabel(seed)).toBe(
      "步骤证据 step_1 · evidence · 搜索 睡眠 · 证据 missing-artifact"
    );
  });
});
