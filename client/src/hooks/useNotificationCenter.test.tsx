import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type SourceQueryState = {
  data: unknown[] | undefined;
  isSuccess: boolean;
  isError: boolean;
};

type SettingsQueryState = {
  data: string | null | undefined;
  isSuccess: boolean;
  isError: boolean;
  isLoading: boolean;
};

function createDeferred() {
  let resolve: (() => void) | undefined;
  let reject: ((error: unknown) => void) | undefined;
  const promise = new Promise<void>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });

  return {
    promise,
    resolve: () => resolve?.(),
    reject: (error: unknown) => reject?.(error),
  };
}

const settingsCache = new Map<string, string | null | undefined>();
const mockSetData = vi.fn();
const mockGetData = vi.fn();
const mockInvalidate = vi.fn();
const mockMutate = vi.fn();
const mockMutateAsync = vi.fn();
const mockUseUtils = vi.fn(() => ({
  settings: {
    get: {
      setData: mockSetData,
      getData: mockGetData,
      invalidate: mockInvalidate,
    },
  },
}));
const mockRunsUseQuery = vi.fn();
const mockJobsUseQuery = vi.fn();
const mockEvaluationsUseQuery = vi.fn();
const mockSettingsGetUseQuery = vi.fn();
const mockSettingsSetUseMutation = vi.fn(() => ({
  isPending: false,
  mutate: mockMutate,
  mutateAsync: mockMutateAsync,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => mockUseUtils(),
    ai: {
      listRuns: {
        useQuery: (...args: unknown[]) => mockRunsUseQuery(...args),
      },
    },
    automation: {
      listJobs: {
        useQuery: (...args: unknown[]) => mockJobsUseQuery(...args),
      },
      listEvaluations: {
        useQuery: (...args: unknown[]) => mockEvaluationsUseQuery(...args),
      },
    },
    settings: {
      get: {
        useQuery: (...args: unknown[]) => mockSettingsGetUseQuery(...args),
      },
      set: {
        useMutation: () => mockSettingsSetUseMutation(),
      },
    },
  },
}));

import { useNotificationCenter } from "./useNotificationCenter";

describe("useNotificationCenter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settingsCache.clear();
    mockSetData.mockImplementation(
      ({ key }: { key: string }, value: string | null | undefined) => {
        settingsCache.set(key, value);
      }
    );
    mockGetData.mockImplementation(({ key }: { key: string }) =>
      settingsCache.get(key)
    );
    mockInvalidate.mockResolvedValue(undefined);
    mockMutateAsync.mockResolvedValue(undefined);
  });

  it("does not prune persisted read ids before notification sources are ready", async () => {
    let runsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: false,
    };
    let jobsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: false,
    };
    let evaluationsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: false,
    };
    let settingsQuery: SettingsQueryState = {
      data: JSON.stringify({ readIds: ["approval:run_1"] }),
      isSuccess: true,
      isError: false,
      isLoading: false,
    };
    settingsCache.set(
      "notification-center-state-v1",
      settingsQuery.data
    );

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result, rerender } = renderHook(() => useNotificationCenter());

    expect(result.current.isReady).toBe(false);
    expect(result.current.isLoading).toBe(true);
    expect(mockMutateAsync).not.toHaveBeenCalled();

    runsQuery = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    jobsQuery = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    evaluationsQuery = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    rerender();

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    expect(mockMutateAsync).toHaveBeenCalledWith({
      key: "notification-center-state-v1",
      value: JSON.stringify({ readIds: [] }),
    });
  });

  it("keeps loading true until runs, jobs, and persisted state are all ready", () => {
    let runsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: false,
    };
    let jobsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: false,
    };
    let evaluationsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: false,
    };
    let settingsQuery: SettingsQueryState = {
      data: null,
      isSuccess: false,
      isError: false,
      isLoading: true,
    };

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result, rerender } = renderHook(() => useNotificationCenter());

    expect(result.current.isReady).toBe(false);
    expect(result.current.isLoading).toBe(true);

    settingsQuery = {
      data: JSON.stringify({ readIds: [] }),
      isSuccess: true,
      isError: false,
      isLoading: false,
    };
    rerender();

    expect(result.current.isReady).toBe(false);
    expect(result.current.isLoading).toBe(true);

    runsQuery = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    jobsQuery = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    evaluationsQuery = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    rerender();

    expect(result.current.isReady).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it("stops reporting loading once all queries have settled, even on error", () => {
    const runsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: true,
    };
    const jobsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: true,
    };
    const evaluationsQuery: SourceQueryState = {
      data: undefined,
      isSuccess: false,
      isError: true,
    };
    const settingsQuery: SettingsQueryState = {
      data: null,
      isSuccess: false,
      isError: true,
      isLoading: false,
    };

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result } = renderHook(() => useNotificationCenter());

    expect(result.current.isReady).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });

  it("hides notification items and unread count until notification state is ready", () => {
    const runsQuery: SourceQueryState = {
      data: [
        {
          id: "run_1",
          status: "preview_ready",
          summary: "待审批",
          operations: [],
          updatedAt: "2026-04-15T08:00:00.000Z",
          feature: "inbox",
        },
      ],
      isSuccess: true,
      isError: false,
    };
    const jobsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const evaluationsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const settingsQuery: SettingsQueryState = {
      data: null,
      isSuccess: false,
      isError: false,
      isLoading: true,
    };

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result } = renderHook(() => useNotificationCenter());

    expect(result.current.isReady).toBe(false);
    expect(result.current.items).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it("hides cached notification items when the hook is disabled", () => {
    const runsQuery: SourceQueryState = {
      data: [
        {
          id: "run_1",
          status: "preview_ready",
          summary: "待审批",
          operations: [],
          updatedAt: "2026-04-15T08:00:00.000Z",
          feature: "inbox",
        },
      ],
      isSuccess: true,
      isError: false,
    };
    const jobsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const evaluationsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const settingsQuery: SettingsQueryState = {
      data: JSON.stringify({ readIds: [] }),
      isSuccess: true,
      isError: false,
      isLoading: false,
    };

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result } = renderHook(() => useNotificationCenter({ enabled: false }));

    expect(result.current.isReady).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.items).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it("queues concurrent read writes from the latest cached state", async () => {
    const runsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const jobsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const evaluationsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const settingsQuery: SettingsQueryState = {
      data: JSON.stringify({ readIds: [] }),
      isSuccess: true,
      isError: false,
      isLoading: false,
    };
    settingsCache.set("notification-center-state-v1", settingsQuery.data);
    const firstDeferred = createDeferred();
    const secondDeferred = createDeferred();
    mockMutateAsync
      .mockImplementationOnce(() => firstDeferred.promise)
      .mockImplementationOnce(() => secondDeferred.promise);

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result } = renderHook(() => useNotificationCenter());

    const firstWrite = result.current.markRead("approval:run_1");
    const secondWrite = result.current.markRead("approval:run_2");

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mockMutateAsync).toHaveBeenNthCalledWith(1, {
      key: "notification-center-state-v1",
      value: JSON.stringify({ readIds: ["approval:run_1"] }),
    });

    firstDeferred.resolve();
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(2);
    });
    expect(mockMutateAsync).toHaveBeenNthCalledWith(2, {
      key: "notification-center-state-v1",
      value: JSON.stringify({
        readIds: ["approval:run_1", "approval:run_2"],
      }),
    });

    secondDeferred.resolve();
    await Promise.all([firstWrite, secondWrite]);
  });

  it("rolls back optimistic notification state when persistence fails", async () => {
    const runsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const jobsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const evaluationsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const settingsQuery: SettingsQueryState = {
      data: JSON.stringify({ readIds: [] }),
      isSuccess: true,
      isError: false,
      isLoading: false,
    };
    settingsCache.set("notification-center-state-v1", settingsQuery.data);
    mockMutateAsync.mockRejectedValueOnce(new Error("persist failed"));

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result } = renderHook(() => useNotificationCenter());
    const failingWriteExpectation = expect(
      result.current.markRead("approval:run_1")
    ).rejects.toThrow("persist failed");

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });
    await failingWriteExpectation;

    expect(settingsCache.get("notification-center-state-v1")).toBe(
      JSON.stringify({ readIds: [] })
    );
    expect(mockInvalidate).toHaveBeenCalledWith({
      key: "notification-center-state-v1",
    });
  });

  it("reapplies the latest desired cache state when an earlier queued write fails", async () => {
    const runsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const jobsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const evaluationsQuery: SourceQueryState = {
      data: [],
      isSuccess: true,
      isError: false,
    };
    const settingsQuery: SettingsQueryState = {
      data: JSON.stringify({ readIds: [] }),
      isSuccess: true,
      isError: false,
      isLoading: false,
    };
    settingsCache.set("notification-center-state-v1", settingsQuery.data);
    const firstDeferred = createDeferred();
    const secondDeferred = createDeferred();
    mockMutateAsync
      .mockImplementationOnce(() => firstDeferred.promise)
      .mockImplementationOnce(() => secondDeferred.promise);

    mockRunsUseQuery.mockImplementation(() => runsQuery);
    mockJobsUseQuery.mockImplementation(() => jobsQuery);
    mockEvaluationsUseQuery.mockImplementation(() => evaluationsQuery);
    mockSettingsGetUseQuery.mockImplementation(() => settingsQuery);

    const { result } = renderHook(() => useNotificationCenter());
    const firstFailureExpectation = expect(
      result.current.markRead("approval:run_1")
    ).rejects.toThrow("first write failed");
    const secondWrite = result.current.markRead("approval:run_2");

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });

    firstDeferred.reject(new Error("first write failed"));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(2);
    });

    secondDeferred.resolve();
    await Promise.all([firstFailureExpectation, secondWrite]);

    expect(settingsCache.get("notification-center-state-v1")).toBe(
      JSON.stringify({
        readIds: ["approval:run_1", "approval:run_2"],
      })
    );
  });
});
