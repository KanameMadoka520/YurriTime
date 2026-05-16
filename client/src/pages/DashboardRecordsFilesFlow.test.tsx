import * as React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_ASSISTANT_ASSETS_KEY,
  getDefaultAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  getStarterCustomRecordTemplates,
  serializeCustomRecordTemplates,
} from "@/lib/customRecordTemplates";
import Dashboard from "./Dashboard";
import FileManager from "./FileManager";
import CustomRecords from "./CustomRecords";

const mocks = vi.hoisted(() => ({
  contests: [] as unknown[],
  problems: [] as unknown[],
  pomodoros: [] as unknown[],
  sleepRecords: [] as unknown[],
  dailyGoals: [] as unknown[],
  scheduleBlocks: [] as unknown[],
  customRecords: [] as unknown[],
  files: [] as unknown[],
  aiRuns: [] as unknown[],
  systemHealth: null as unknown,
  aiAssetsRaw: null as string | null,
  invalidateFiles: vi.fn(),
  invalidateCustomRecords: vi.fn(),
  invalidateRuns: vi.fn(),
  settingsSetData: vi.fn(),
  uploadMutateAsync: vi.fn(),
  deleteFileMutateAsync: vi.fn(),
  runFileWorkflowMutateAsync: vi.fn(),
  customRecordAddMutateAsync: vi.fn(),
  customRecordUpdateMutateAsync: vi.fn(),
  customRecordDeleteMutateAsync: vi.fn(),
  settingsSetMutateAsync: vi.fn(),
  setLocation: vi.fn(),
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

function omitMotionProps(
  props: React.HTMLAttributes<HTMLElement> & Record<string, unknown>
) {
  const {
    initial: _initial,
    animate: _animate,
    transition: _transition,
    exit: _exit,
    whileInView: _whileInView,
    viewport: _viewport,
    ...rest
  } = props;

  return rest;
}

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
  useSearch: () => window.location.search,
  useLocation: () => [window.location.pathname, mocks.setLocation] as const,
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get: (_target, tag) =>
        ({
          children,
          ...props
        }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) =>
          React.createElement(
            tag as string,
            omitMotionProps(props),
            children
          ),
    }
  ),
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/DashboardCharts", () => ({
  __esModule: true,
  default: () => <div>dashboard-charts</div>,
}));

vi.mock("@/components/charts/CustomRecordsCharts", () => ({
  default: () => <div>custom-records-charts</div>,
}));

vi.mock("@/components/charts/CustomRecordFieldAnalytics", () => ({
  default: () => <div>custom-record-field-analytics</div>,
}));

vi.mock("@/components/ai/AiApprovalCenterCard", () => ({
  AiApprovalCenterCard: () => <div>approval-center-card</div>,
}));

vi.mock("@/components/ai/AutomationSystemHealthStrip", () => ({
  AutomationSystemHealthStrip: () => <div>automation-system-health</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      file: {
        list: {
          invalidate: mocks.invalidateFiles,
        },
      },
      customRecord: {
        list: {
          invalidate: mocks.invalidateCustomRecords,
        },
      },
      ai: {
        listRuns: {
          invalidate: mocks.invalidateRuns,
        },
        getLearningCenter: {
          invalidate: vi.fn(),
        },
      },
      settings: {
        get: {
          setData: mocks.settingsSetData,
        },
      },
    }),
    contest: {
      list: {
        useQuery: () => ({ data: mocks.contests }),
      },
    },
    problem: {
      list: {
        useQuery: () => ({ data: mocks.problems }),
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
    dailyGoal: {
      list: {
        useQuery: () => ({ data: mocks.dailyGoals }),
      },
    },
    schedule: {
      list: {
        useQuery: () => ({ data: mocks.scheduleBlocks }),
      },
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
      add: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordAddMutateAsync,
        }),
      },
      update: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordUpdateMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.customRecordDeleteMutateAsync,
        }),
      },
    },
    file: {
      list: {
        useQuery: () => ({ data: mocks.files }),
      },
      upload: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.uploadMutateAsync,
        }),
      },
      delete: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.deleteFileMutateAsync,
        }),
      },
    },
    ai: {
      listRuns: {
        useQuery: () => ({ data: mocks.aiRuns }),
      },
      getConfig: {
        useQuery: () => ({ data: null }),
      },
      getLearningCenter: {
        useQuery: () => ({ data: null }),
      },
      setConfig: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: vi.fn(),
        }),
      },
      runFileWorkflow: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.runFileWorkflowMutateAsync,
        }),
      },
    },
    system: {
      health: {
        useQuery: () => ({ data: mocks.systemHealth, isPending: false }),
      },
    },
    settings: {
      get: {
        useQuery: ({ key }: { key?: string }) => ({
          isSuccess: true,
          data:
            key === CUSTOM_RECORD_TEMPLATES_KEY
              ? serializeCustomRecordTemplates(getStarterCustomRecordTemplates())
              : key === AI_ASSISTANT_ASSETS_KEY
                ? serializeAiWorkspaceAssets(getDefaultAiWorkspaceAssets())
                : mocks.aiAssetsRaw,
        }),
      },
      set: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mocks.settingsSetMutateAsync,
        }),
      },
    },
  },
}));

describe("DashboardRecordsFilesFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
    mocks.contests = [];
    mocks.problems = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.dailyGoals = [];
    mocks.scheduleBlocks = [];
    mocks.customRecords = [];
    mocks.files = [];
    mocks.aiRuns = [];
    mocks.systemHealth = null;
    mocks.aiAssetsRaw = null;
  });

  afterEach(() => {
    cleanup();
  });

  it("hands off the dashboard file-manager quick action into the upload dialog and consumes the query", () => {
    render(<Dashboard />);

    const uploadHref = screen
      .getByRole("link", { name: /整理资料附件/ })
      .getAttribute("href");
    expect(uploadHref).toBe("/files?upload=1");

    cleanup();
    window.history.replaceState({}, "", uploadHref ?? "/files");

    render(<FileManager />);

    expect(window.location.search).toBe("");
    expect(screen.getByRole("heading", { name: "上传文件" })).toBeTruthy();
  });

  it("hands off the dashboard custom-record quick action into the create dialog and consumes the query", () => {
    render(<Dashboard />);

    const recordHref = screen
      .getByRole("link", { name: /添加自定义记录/ })
      .getAttribute("href");
    expect(recordHref).toBe("/records?new=1");

    cleanup();
    window.history.replaceState({}, "", recordHref ?? "/records");

    render(<CustomRecords />);

    expect(window.location.search).toBe("");
    expect(screen.getByText("添加自定义记录")).toBeTruthy();
  });
});
