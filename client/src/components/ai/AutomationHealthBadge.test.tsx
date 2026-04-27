import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AutomationSystemHealth } from "@shared/automation";
import { AutomationHealthBadge } from "./AutomationHealthBadge";

function createHealth(
  status: AutomationSystemHealth["runtime"]["owner"]["status"] = "other"
): AutomationSystemHealth {
  return {
    runtime: {
      embeddedEnabled: false,
      started: false,
      busy: false,
      tickIntervalMs: 60000,
      storageMode: "database",
      owner: {
        status,
        source: status === "none" ? null : "worker",
        observedAt: "2026-04-17T03:00:00.000Z",
        label: null,
        connectionId: "11",
      },
      ownershipStatus: status,
      ownerSource: status === "none" ? null : "worker",
      ownerObservedAt: "2026-04-17T03:00:00.000Z",
      ownerLabel: null,
    },
    totalUsers: 2,
    trackedUsers: 2,
    okUsers: 2,
    errorUsers: 0,
    idleUsers: 0,
    neverScannedUsers: 0,
    staleUsers: 0,
    latestTick: {
      userId: 1,
      source: "worker",
      status: "ok",
      completedAt: "2026-04-17T02:59:00.000Z",
      updatedAt: "2026-04-17T02:59:00.000Z",
    },
    activity: {
      windows: [],
      recentEvents: [],
    },
  };
}

describe("AutomationHealthBadge", () => {
  it("renders a compact owner badge linked to the automation panel", () => {
    render(
      <AutomationHealthBadge
        compact
        health={createHealth("other")}
        href="/ai?sectionId=ai-automation-panel"
      />
    );

    expect(screen.getByText("其他值守")).toBeTruthy();
    expect(
      screen.getByRole("link").getAttribute("href")
    ).toBe("/ai?sectionId=ai-automation-panel");
  });

  it("surfaces attention wording when no owner is present", () => {
    render(<AutomationHealthBadge health={createHealth("none")} href="/ai" />);

    expect(screen.getByText("待接管")).toBeTruthy();
  });

  it("shows a loading label while health is still pending", () => {
    render(
      <AutomationHealthBadge
        isLoading
        health={null}
        href="/ai?sectionId=ai-automation-panel"
      />
    );

    expect(screen.getByText("读取中")).toBeTruthy();
  });
});
