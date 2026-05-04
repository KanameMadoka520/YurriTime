import { describe, expect, it } from "vitest";
import type {
  SystemLocalAccessInfo,
  SystemServicesHealth,
} from "@shared/system";
import { buildLocalReadinessReport } from "./localReadiness";
import {
  buildLocalSetupGuide,
  createEmptyLocalSetupGuideState,
  getNextLocalSetupGuideStep,
  parseLocalSetupGuideState,
  serializeLocalSetupGuideState,
  setLocalSetupGuideStepCompletion,
  type BuildLocalSetupGuideInput,
  type LocalSetupGuideReport,
} from "./localSetupGuide";

const healthyServices: SystemServicesHealth = {
  status: "not-configured",
  database: {
    status: "ok",
    mode: "local-server",
    canConnect: true,
    checkedAt: "2026-04-26T00:00:00.000Z",
  },
  storage: {
    status: "ok",
    driver: "local",
    writable: true,
    probeMode: "filesystem",
    checkedAt: "2026-04-26T00:00:00.000Z",
  },
  ai: {
    status: "not-configured",
    checkedAt: "2026-04-26T00:00:00.000Z",
    enabledUsers: 0,
    validConfigUsers: 0,
    invalidConfigUsers: 0,
    unverifiedUsers: 0,
    connectionVerifiedUsers: 0,
    workflowProvenUsers: 0,
    degradedUsers: 0,
    staleUsers: 0,
    latestActivityAt: null,
  },
};

const localAccess: SystemLocalAccessInfo = {
  currentOrigin: "http://localhost:5000",
  currentHost: "localhost",
  protocol: "http",
  port: 5000,
  secureContext: true,
  serviceWorkerLikelyAvailable: true,
  loopbackUrl: "http://localhost:5000",
  lanUrls: [
    {
      label: "eth0",
      url: "http://192.168.1.10:5000",
      host: "192.168.1.10",
      port: 5000,
      family: "IPv4",
      scope: "lan",
      secureContext: false,
    },
  ],
  warnings: [],
};

function buildGuideInput(
  overrides: Partial<BuildLocalSetupGuideInput> = {}
): BuildLocalSetupGuideInput {
  const localServerMode = overrides.localServerMode ?? true;
  const isAdmin = overrides.isAdmin ?? true;
  const backupCount = overrides.backupCount ?? 1;
  const attachmentCount = overrides.attachmentCount ?? 0;
  const services = overrides.services ?? healthyServices;
  const access =
    overrides.localAccess === undefined ? localAccess : overrides.localAccess;
  const readiness =
    overrides.readiness ??
    buildLocalReadinessReport({
      localServerMode,
      isAdmin,
      services,
      localAccess: access,
      backupCount,
      attachmentCount,
      attachmentBytes: attachmentCount * 1024,
    });

  return {
    state: overrides.state ?? createEmptyLocalSetupGuideState(),
    readiness,
    localServerMode,
    isAdmin,
    backupCount,
    attachmentCount,
    localAccess: access,
    services,
  };
}

function step(report: LocalSetupGuideReport, id: string) {
  const matched = report.steps.find(item => item.id === id);
  if (!matched) throw new Error(`Missing step: ${id}`);
  return matched;
}

describe("localSetupGuide state", () => {
  it("parses, deduplicates, filters, and serializes guide state", () => {
    const parsed = parseLocalSetupGuideState(
      JSON.stringify({
        completedStepIds: [
          "export-user-data",
          "unknown-step",
          "export-user-data",
          "save-access-method",
          "frp-exposure-plan",
        ],
        updatedAt: "2026-04-26T00:00:00.000Z",
      })
    );

    expect(parsed).toEqual({
      completedStepIds: [
        "export-user-data",
        "save-access-method",
        "frp-exposure-plan",
      ],
      updatedAt: "2026-04-26T00:00:00.000Z",
    });
    expect(parseLocalSetupGuideState("not json")).toEqual(
      createEmptyLocalSetupGuideState()
    );
    expect(
      parseLocalSetupGuideState(serializeLocalSetupGuideState(parsed))
    ).toEqual(parsed);
  });

  it("toggles manual step completion with a stable timestamp", () => {
    const first = setLocalSetupGuideStepCompletion(
      createEmptyLocalSetupGuideState(),
      "export-user-data",
      true,
      "2026-04-26T01:00:00.000Z"
    );
    const second = setLocalSetupGuideStepCompletion(
      first,
      "export-user-data",
      false,
      "2026-04-26T02:00:00.000Z"
    );

    expect(first).toEqual({
      completedStepIds: ["export-user-data"],
      updatedAt: "2026-04-26T01:00:00.000Z",
    });
    expect(second).toEqual({
      completedStepIds: [],
      updatedAt: "2026-04-26T02:00:00.000Z",
    });
  });
});

describe("buildLocalSetupGuide", () => {
  it("auto-completes safe inferred steps and keeps manual rehearsal steps pending", () => {
    const report = buildLocalSetupGuide(buildGuideInput());

    expect(step(report, "local-server-ready").status).toBe("done");
    expect(step(report, "first-local-snapshot").status).toBe("done");
    expect(step(report, "attachment-recovery-awareness").status).toBe("done");
    expect(step(report, "export-user-data").status).toBe("action");
    expect(step(report, "save-access-method").status).toBe("pending");
    expect(step(report, "restore-path-understood").description).toContain(
      "不会执行真实恢复"
    );
    expect(report.summary.completedRequiredCount).toBeLessThan(
      report.summary.requiredCount
    );
    expect(getNextLocalSetupGuideStep(report)).toMatchObject({
      id: "export-user-data",
      order: 3,
      nextActionLabel: "先处理",
    });
  });

  it("marks guide complete when all required manual steps are persisted", () => {
    const state = [
      "export-user-data",
      "save-access-method",
      "restore-path-understood",
      "app-entrypoint",
    ].reduce(
      (current, stepId) =>
        setLocalSetupGuideStepCompletion(
          current,
          stepId as Parameters<typeof setLocalSetupGuideStepCompletion>[1],
          true,
          "2026-04-26T00:00:00.000Z"
        ),
      createEmptyLocalSetupGuideState()
    );
    const report = buildLocalSetupGuide(buildGuideInput({ state }));

    expect(report.summary.status).toBe("complete");
    expect(report.summary.progressPercent).toBe(100);
    expect(step(report, "frp-exposure-plan").status).toBe("warning");
    expect(step(report, "frp-exposure-plan").optional).toBe(true);
    expect(step(report, "optional-ai-provider").status).toBe("optional");
    expect(getNextLocalSetupGuideStep(report)).toMatchObject({
      id: "frp-exposure-plan",
      nextActionLabel: "先确认",
      optional: true,
    });
  });

  it("returns no next setup step after required and optional work is done", () => {
    const state = [
      "export-user-data",
      "save-access-method",
      "restore-path-understood",
      "app-entrypoint",
      "frp-exposure-plan",
      "optional-ai-provider",
    ].reduce(
      (current, stepId) =>
        setLocalSetupGuideStepCompletion(
          current,
          stepId as Parameters<typeof setLocalSetupGuideStepCompletion>[1],
          true,
          "2026-04-26T00:00:00.000Z"
        ),
      createEmptyLocalSetupGuideState()
    );
    const report = buildLocalSetupGuide(buildGuideInput({ state }));

    expect(getNextLocalSetupGuideStep(report)).toBeNull();
  });

  it("lets non-admin users manually confirm snapshot responsibility", () => {
    const pending = buildLocalSetupGuide(
      buildGuideInput({ isAdmin: false, backupCount: null })
    );
    const confirmedState = setLocalSetupGuideStepCompletion(
      createEmptyLocalSetupGuideState(),
      "first-local-snapshot",
      true,
      "2026-04-26T00:00:00.000Z"
    );
    const confirmed = buildLocalSetupGuide(
      buildGuideInput({
        isAdmin: false,
        backupCount: null,
        state: confirmedState,
      })
    );

    expect(step(pending, "first-local-snapshot")).toMatchObject({
      status: "warning",
      canToggle: true,
    });
    expect(step(confirmed, "first-local-snapshot").status).toBe("done");
  });

  it("blocks snapshot rehearsal when local server mode is disabled", () => {
    const report = buildLocalSetupGuide(
      buildGuideInput({
        localServerMode: false,
        backupCount: null,
      })
    );

    expect(step(report, "local-server-ready").status).toBe("action");
    expect(step(report, "first-local-snapshot").status).toBe("action");
    expect(report.summary.status).toBe("action");
  });

  it("requires attachment recovery awareness when attachments exist", () => {
    const report = buildLocalSetupGuide(
      buildGuideInput({
        attachmentCount: 3,
      })
    );

    expect(step(report, "attachment-recovery-awareness")).toMatchObject({
      status: "pending",
      canToggle: true,
    });
  });

  it("handles unavailable access diagnostics without pretending the URL was saved", () => {
    const report = buildLocalSetupGuide(
      buildGuideInput({
        localAccess: null,
      })
    );

    expect(step(report, "save-access-method")).toMatchObject({
      status: "warning",
      canToggle: false,
    });
    expect(step(report, "app-entrypoint").status).toBe("warning");
    expect(step(report, "frp-exposure-plan")).toMatchObject({
      status: "warning",
      canToggle: false,
      optional: true,
    });
  });

  it("adds optional frp exposure rehearsal without blocking local-only completion", () => {
    const state = setLocalSetupGuideStepCompletion(
      createEmptyLocalSetupGuideState(),
      "frp-exposure-plan",
      true,
      "2026-04-26T00:00:00.000Z"
    );
    const report = buildLocalSetupGuide(buildGuideInput({ state }));

    expect(step(report, "frp-exposure-plan")).toMatchObject({
      status: "done",
      source: "manual",
      canToggle: true,
      optional: true,
    });
    expect(report.summary.requiredCount).toBe(7);
  });

  it("auto-completes frp rehearsal only in HTTPS secure contexts", () => {
    const httpsAccess: SystemLocalAccessInfo = {
      ...localAccess,
      currentOrigin: "https://yurri.example.com",
      currentHost: "yurri.example.com",
      protocol: "https",
      secureContext: true,
      serviceWorkerLikelyAvailable: true,
    };
    const plainLanAccess: SystemLocalAccessInfo = {
      ...localAccess,
      currentOrigin: "http://172.17.0.2:5000",
      currentHost: "172.17.0.2",
      secureContext: false,
      serviceWorkerLikelyAvailable: false,
      lanUrls: [],
    };

    expect(
      step(
        buildLocalSetupGuide(buildGuideInput({ localAccess: httpsAccess })),
        "frp-exposure-plan"
      )
    ).toMatchObject({
      status: "done",
      source: "auto",
      canToggle: false,
      optional: true,
    });
    expect(
      step(
        buildLocalSetupGuide(buildGuideInput({ localAccess: plainLanAccess })),
        "frp-exposure-plan"
      )
    ).toMatchObject({
      status: "warning",
      canToggle: true,
      optional: true,
    });
  });

  it("auto-completes optional AI step only when provider health is proven", () => {
    const withHealthyAi: SystemServicesHealth = {
      ...healthyServices,
      status: "ok",
      ai: {
        ...healthyServices.ai,
        status: "ok",
        enabledUsers: 1,
        validConfigUsers: 1,
        connectionVerifiedUsers: 1,
        workflowProvenUsers: 1,
      },
    };
    const withDegradedAi: SystemServicesHealth = {
      ...healthyServices,
      status: "degraded",
      ai: {
        ...healthyServices.ai,
        status: "degraded",
        enabledUsers: 1,
        validConfigUsers: 1,
        degradedUsers: 1,
      },
    };

    expect(
      step(
        buildLocalSetupGuide(buildGuideInput({ services: withHealthyAi })),
        "optional-ai-provider"
      ).status
    ).toBe("done");
    expect(
      step(
        buildLocalSetupGuide(buildGuideInput({ services: withDegradedAi })),
        "optional-ai-provider"
      ).status
    ).toBe("warning");
  });
});
