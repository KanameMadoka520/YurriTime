import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AI_PLAYBOOK_ROUTINES_KEY } from "@/lib/aiPlaybookRoutines";
import SearchCenter from "./SearchCenter";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  notificationItems: [] as unknown[],
  runs: [] as unknown[],
  customRecords: [] as unknown[],
  files: [] as unknown[],
  problems: [] as unknown[],
  contests: [] as unknown[],
  pomodoros: [] as unknown[],
  sleepRecords: [] as unknown[],
  scheduleBlocks: [] as unknown[],
  settingsValuesByKey: {} as Record<string, string | null>,
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: 1, username: "yurri" }, loading: false }),
}));

vi.mock("@/hooks/useNotificationCenter", () => ({
  useNotificationCenter: () => ({
    items: mocks.notificationItems,
    unreadCount: 0,
    isLoading: false,
    isSaving: false,
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    markManyRead: vi.fn(),
  }),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/search", mocks.setLocation] as const,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    ai: {
      listRuns: {
        useQuery: () => ({ data: mocks.runs }),
      },
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
    },
    file: {
      list: {
        useQuery: () => ({ data: mocks.files }),
      },
    },
    problem: {
      list: {
        useQuery: () => ({ data: mocks.problems }),
      },
    },
    contest: {
      list: {
        useQuery: () => ({ data: mocks.contests }),
      },
    },
    pomodoro: {
      list: {
        useQuery: () => ({ data: mocks.pomodoros }),
      },
    },
    sleep: {
      list: {
        useQuery: () => ({ data: mocks.sleepRecords }),
      },
    },
    schedule: {
      list: {
        useQuery: () => ({ data: mocks.scheduleBlocks }),
      },
    },
    settings: {
      get: {
        useQuery: (input?: { key?: string }) => ({
          data: input?.key
            ? (mocks.settingsValuesByKey[input.key] ?? null)
            : null,
        }),
      },
    },
  },
}));

async function searchAndClickPage(query: string, title: string) {
  const input = screen.getByPlaceholderText(
    "搜索页面、记录标题、文件名、AI 总结、题目标签..."
  );

  fireEvent.change(input, {
    target: { value: query },
  });

  await waitFor(() => {
    expect(screen.getByText(title)).toBeTruthy();
  });

  const trigger = screen.getByText(title).closest("button");
  expect(trigger).toBeTruthy();
  fireEvent.click(trigger!);
}

describe("SearchCenter primary page entries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.notificationItems = [];
    mocks.runs = [];
    mocks.customRecords = [];
    mocks.files = [];
    mocks.problems = [];
    mocks.contests = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.scheduleBlocks = [];
    mocks.settingsValuesByKey = {};
  });

  it.each([
    ["项目", "项目目标", "/projects"],
    ["operations", "运行健康", "/operations"],
    ["backup", "数据安全", "/data"],
    ["日程", "日程管理", "/schedule"],
    ["focus", "番茄钟", "/pomodoro"],
    ["sleep", "睡眠健康", "/sleep"],
  ])(
    "routes the %s page search result to %s",
    async (query, title, expectedHref) => {
      render(<SearchCenter />);

      await searchAndClickPage(query, title);

      expect(mocks.setLocation).toHaveBeenLastCalledWith(expectedHref);
    }
  );

  it("routes AI routine search results to the clicked routine step only", async () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_ROUTINES_KEY] = JSON.stringify([
      {
        id: "routine-morning",
        label: "晨间启动",
        description: "先趋势再规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
        enabled: true,
        createdAt: "2026-04-30T10:00:00.000Z",
        updatedAt: "2026-04-30T10:00:00.000Z",
      },
    ]);
    render(<SearchCenter />);

    await searchAndClickPage("晨间", "晨间启动 · 项目 AI 规划");

    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      expect.stringContaining("action=planning")
    );
    expect(mocks.setLocation).toHaveBeenCalledTimes(1);
  });

  it("routes AI playbook record-template search results to the prefilled record form", async () => {
    render(<SearchCenter />);

    await searchAndClickPage("补记 证据", "补记计划证据");

    const href = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.evidence_status")).toBe("partial");
    expect(screen.getByText("记录模板")).toBeTruthy();
    expect(screen.getByText(/不会自动调用 AI/)).toBeTruthy();
  });
});
