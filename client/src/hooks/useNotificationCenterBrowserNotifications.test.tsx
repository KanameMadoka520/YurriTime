import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationCenterBrowserNotifications } from "./useNotificationCenterBrowserNotifications";
import type { NotificationCenterItem } from "@/lib/notificationCenter";

function createNotificationItem(
  overrides?: Partial<NotificationCenterItem>
): NotificationCenterItem {
  return {
    id: "approval:run_1",
    kind: "approval",
    title: "AI 草稿待审批",
    body: "有 1 条新草稿等待确认",
    href: "/ai?runId=run_1",
    createdAt: "2026-04-15T08:00:00.000Z",
    severity: "info",
    unread: true,
    sourceLabel: "AI 草稿",
    runId: "run_1",
    ruleId: null,
    ...overrides,
  };
}

describe("useNotificationCenterBrowserNotifications", () => {
  const originalNotification = globalThis.Notification;
  const originalTitle = document.title;
  const notificationClose = vi.fn();
  let latestNotificationInstance:
    | { onclick: (() => void) | null; close: typeof notificationClose }
    | null = null;
  const notificationCtor = vi.fn<
    (title: string, options?: NotificationOptions) => { close: typeof notificationClose }
  >(() => ({
    close: notificationClose,
  }));

  beforeEach(() => {
    vi.clearAllMocks();
    latestNotificationInstance = null;

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.hasFocus = vi.fn(() => false);
    document.title = "YurriTime";
    window.focus = vi.fn();

    class NotificationMock {
      static permission: NotificationPermission = "granted";
      static requestPermission = vi.fn(async () => "granted" as const);
      onclick: (() => void) | null = null;

      close = notificationClose;

      constructor(title: string, options?: NotificationOptions) {
        notificationCtor(title, options);
        latestNotificationInstance = this;
      }
    }

    globalThis.Notification = NotificationMock as unknown as typeof Notification;
  });

  afterEach(() => {
    globalThis.Notification = originalNotification;
    document.title = originalTitle;
  });

  it("updates document title and notifies only for newly seen unread items", () => {
    const initialItems = [createNotificationItem()];
    const { rerender } = renderHook(
      ({ items, unreadCount }) =>
        useNotificationCenterBrowserNotifications({
          items,
          unreadCount,
          enabled: true,
          ready: true,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          items: initialItems,
          unreadCount: 1,
        },
      }
    );

    expect(document.title).toBe("(1) YurriTime");
    expect(notificationCtor).not.toHaveBeenCalled();

    const nextItems = [
      createNotificationItem({
        id: "automation-failed:job_1",
        kind: "automation-failed",
        title: "每日提醒执行失败",
        body: "模型调用失败",
        severity: "warning",
        sourceLabel: "自动化任务",
        runId: null,
        ruleId: "rule_1",
        createdAt: "2026-04-15T09:00:00.000Z",
      }),
      ...initialItems,
    ];
    rerender({
      items: nextItems,
      unreadCount: 2,
    });

    expect(document.title).toBe("(2) YurriTime");
    expect(notificationCtor).toHaveBeenCalledWith("每日提醒执行失败", {
      body: "模型调用失败",
      tag: "notification-center-automation-failed:job_1",
    });
  });

  it("keeps the document title clean until notification data is ready", () => {
    const { rerender } = renderHook(
      ({ unreadCount, ready }) =>
        useNotificationCenterBrowserNotifications({
          items: [],
          unreadCount,
          enabled: true,
          ready,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          unreadCount: 3,
          ready: false,
        },
      }
    );

    expect(document.title).toBe("YurriTime");

    rerender({
      unreadCount: 3,
      ready: true,
    });

    expect(document.title).toBe("(3) YurriTime");
  });

  it("notifies new unread items after permission becomes granted mid-session", async () => {
    class NotificationMock {
      static permission: NotificationPermission = "default";
      static requestPermission = vi.fn(async () => "granted" as const);

      close = notificationClose;

      constructor(title: string, options?: NotificationOptions) {
        notificationCtor(title, options);
      }
    }

    globalThis.Notification = NotificationMock as unknown as typeof Notification;

    const initialItems = [createNotificationItem()];
    const { result, rerender } = renderHook(
      ({ items, unreadCount }) =>
        useNotificationCenterBrowserNotifications({
          items,
          unreadCount,
          enabled: true,
          ready: true,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          items: initialItems,
          unreadCount: 1,
        },
      }
    );

    expect(result.current.permission).toBe("default");
    expect(notificationCtor).not.toHaveBeenCalled();

    NotificationMock.permission = "granted";

    rerender({
      items: [
        createNotificationItem({
          id: "automation-completed:job_2",
          kind: "automation-completed",
          title: "每日摘要执行完成",
          body: "已生成可查看的 AI 结果",
          severity: "success",
          sourceLabel: "自动化任务",
          runId: "run_2",
          ruleId: "rule_2",
          createdAt: "2026-04-15T10:00:00.000Z",
        }),
        ...initialItems,
      ],
      unreadCount: 2,
    });

    await waitFor(() => {
      expect(result.current.permission).toBe("granted");
    });

    expect(notificationCtor).toHaveBeenCalledWith("每日摘要执行完成", {
      body: "已生成可查看的 AI 结果",
      tag: "notification-center-automation-completed:job_2",
    });
  });

  it("syncs permission when the window regains focus", async () => {
    class NotificationMock {
      static permission: NotificationPermission = "default";
      static requestPermission = vi.fn(async () => "granted" as const);

      close = notificationClose;

      constructor(title: string, options?: NotificationOptions) {
        notificationCtor(title, options);
      }
    }

    globalThis.Notification = NotificationMock as unknown as typeof Notification;

    const { result } = renderHook(() =>
      useNotificationCenterBrowserNotifications({
        items: [createNotificationItem()],
        unreadCount: 1,
        enabled: true,
        ready: true,
        titleBase: "YurriTime",
      })
    );

    expect(result.current.permission).toBe("default");

    NotificationMock.permission = "granted";
    window.dispatchEvent(new Event("focus"));

    await waitFor(() => {
      expect(result.current.permission).toBe("granted");
    });
  });

  it("hydrates seen ids only after notification data is ready", () => {
    const initialItem = createNotificationItem();
    const { rerender } = renderHook(
      ({ items, unreadCount, ready }) =>
        useNotificationCenterBrowserNotifications({
          items,
          unreadCount,
          enabled: true,
          ready,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          items: [] as NotificationCenterItem[],
          unreadCount: 0,
          ready: false,
        },
      }
    );

    rerender({
      items: [initialItem],
      unreadCount: 1,
      ready: true,
    });

    expect(notificationCtor).not.toHaveBeenCalled();

    rerender({
      items: [
        createNotificationItem({
          id: "automation-failed:job_3",
          kind: "automation-failed",
          title: "夜间检查执行失败",
          body: "首次加载后新增的真正提醒",
          severity: "warning",
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_3",
          createdAt: "2026-04-15T11:00:00.000Z",
        }),
        initialItem,
      ],
      unreadCount: 2,
      ready: true,
    });

    expect(notificationCtor).toHaveBeenCalledWith("夜间检查执行失败", {
      body: "首次加载后新增的真正提醒",
      tag: "notification-center-automation-failed:job_3",
    });
  });

  it("resets seen ids when notifications are disabled and re-enabled", () => {
    const initialItem = createNotificationItem();
    const { rerender } = renderHook(
      ({ items, unreadCount, enabled, ready }) =>
        useNotificationCenterBrowserNotifications({
          items,
          unreadCount,
          enabled,
          ready,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          items: [initialItem],
          unreadCount: 1,
          enabled: true,
          ready: true,
        },
      }
    );

    rerender({
      items: [],
      unreadCount: 0,
      enabled: false,
      ready: false,
    });
    rerender({
      items: [initialItem],
      unreadCount: 1,
      enabled: true,
      ready: false,
    });
    rerender({
      items: [initialItem],
      unreadCount: 1,
      enabled: true,
      ready: true,
    });

    expect(notificationCtor).not.toHaveBeenCalled();

    rerender({
      items: [
        createNotificationItem({
          id: "automation-completed:job_4",
          kind: "automation-completed",
          title: "重新登录后的新提醒",
          body: "这条才应该被视为新消息",
          severity: "success",
          sourceLabel: "自动化任务",
          runId: "run_4",
          ruleId: "rule_4",
          createdAt: "2026-04-15T12:00:00.000Z",
        }),
        initialItem,
      ],
      unreadCount: 2,
      enabled: true,
      ready: true,
    });

    expect(notificationCtor).toHaveBeenCalledWith("重新登录后的新提醒", {
      body: "这条才应该被视为新消息",
      tag: "notification-center-automation-completed:job_4",
    });
  });

  it("suppresses browser notifications while the page is visible and focused", () => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.hasFocus = vi.fn(() => true);

    const initialItems = [createNotificationItem()];
    const { rerender } = renderHook(
      ({ items, unreadCount }) =>
        useNotificationCenterBrowserNotifications({
          items,
          unreadCount,
          enabled: true,
          ready: true,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          items: initialItems,
          unreadCount: 1,
        },
      }
    );

    rerender({
      items: [
        createNotificationItem({
          id: "automation-failed:job_5",
          kind: "automation-failed",
          title: "可见页面不应弹通知",
          body: "用户已经在前台页面内",
          severity: "warning",
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_5",
          createdAt: "2026-04-15T13:00:00.000Z",
        }),
        ...initialItems,
      ],
      unreadCount: 2,
    });

    expect(notificationCtor).not.toHaveBeenCalled();
  });

  it("routes back into the app when the browser notification is clicked", () => {
    const pushStateSpy = vi.spyOn(window.history, "pushState");
    const dispatchEventSpy = vi.spyOn(window, "dispatchEvent");

    const initialItems = [createNotificationItem()];
    const { rerender } = renderHook(
      ({ items, unreadCount }) =>
        useNotificationCenterBrowserNotifications({
          items,
          unreadCount,
          enabled: true,
          ready: true,
          titleBase: "YurriTime",
        }),
      {
        initialProps: {
          items: initialItems,
          unreadCount: 1,
        },
      }
    );

    rerender({
      items: [
        createNotificationItem({
          id: "automation-failed:job_7",
          kind: "automation-failed",
          title: "夜间检查执行失败",
          body: "点击后应返回站内失败任务",
          href: "/notifications?scope=failed&notificationId=automation-failed%3Ajob_7",
          severity: "warning",
          sourceLabel: "自动化任务",
          runId: null,
          ruleId: "rule_7",
          createdAt: "2026-04-15T14:00:00.000Z",
        }),
        ...initialItems,
      ],
      unreadCount: 2,
    });

    expect(typeof latestNotificationInstance?.onclick).toBe("function");

    latestNotificationInstance?.onclick?.();

    expect(window.focus).toHaveBeenCalled();
    expect(pushStateSpy).toHaveBeenCalledWith(
      {},
      "",
      "/notifications?scope=failed&notificationId=automation-failed%3Ajob_7"
    );
    expect(dispatchEventSpy).toHaveBeenCalled();
    expect(notificationClose).toHaveBeenCalled();
  });
});
