import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AutomationSystemHealthStrip } from "./AutomationSystemHealthStrip";
import type { AutomationSystemHealth } from "@shared/automation";

function createHealth(
  overrides?: Partial<AutomationSystemHealth>
): AutomationSystemHealth {
  return {
    runtime: {
      embeddedEnabled: false,
      started: false,
      busy: false,
      tickIntervalMs: 60000,
      storageMode: "database",
      owner: {
        status: "other",
        source: "worker",
        observedAt: "2026-04-17T03:00:00.000Z",
        label: null,
        connectionId: "41",
      },
      ownershipStatus: "other",
      ownerSource: "worker",
      ownerObservedAt: "2026-04-17T03:00:00.000Z",
      ownerLabel: null,
    },
    totalUsers: 3,
    trackedUsers: 2,
    okUsers: 1,
    errorUsers: 1,
    idleUsers: 1,
    neverScannedUsers: 1,
    staleUsers: 1,
    latestTick: {
      userId: 2,
      source: "worker",
      status: "ok",
      completedAt: "2026-04-17T02:59:00.000Z",
      updatedAt: "2026-04-17T02:59:00.000Z",
    },
    activity: {
      windows: [],
      recentEvents: [],
    },
    ...overrides,
  };
}

describe("AutomationSystemHealthStrip", () => {
  it("renders owner and latest tick summary for a healthy worker-owned setup", () => {
    render(
      <AutomationSystemHealthStrip
        health={createHealth()}
        href="/ai?sectionId=ai-automation-panel"
      />
    );

    expect(screen.getByText("自动化运行态势")).toBeTruthy();
    expect(screen.getByText("其他实例值守 · 独立 Worker")).toBeTruthy();
    expect(screen.getByText(/最近扫描：/)).toBeTruthy();
    expect(screen.getByText("用户快照 2/3 · 异常 1 · 陈旧 1")).toBeTruthy();
    expect(screen.getByText("模式 MySQL · 间隔 60000ms")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /查看健康/ }).getAttribute("href")
    ).toBe("/ai?sectionId=ai-automation-panel");
  });

  it("renders a safe fallback when health is unavailable", () => {
    render(<AutomationSystemHealthStrip health={null} href="/ai" />);

    expect(screen.getByText("系统健康暂不可用")).toBeTruthy();
    expect(
      screen.getByText(/等系统健康返回后，会在这里显示 owner、最近扫描与异常快照情况/)
    ).toBeTruthy();
  });

  it("renders a stable empty latest-tick state when health exists but no scans were recorded", () => {
    render(
      <AutomationSystemHealthStrip
        health={createHealth({
          latestTick: null,
        })}
        href="/operations"
      />
    );

    expect(screen.getByText("最近扫描：暂无记录")).toBeTruthy();
    expect(screen.getByText("模式 MySQL · 间隔 60000ms")).toBeTruthy();
  });
});
