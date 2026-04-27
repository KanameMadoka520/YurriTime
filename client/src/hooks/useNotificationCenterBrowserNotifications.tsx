import { useCallback, useEffect, useRef, useState } from "react";
import type { NotificationCenterItem } from "@/lib/notificationCenter";
import {
  formatNotificationCenterDocumentTitle,
  listNewUnreadNotificationCenterItems,
} from "@/lib/notificationCenter";

export function useNotificationCenterBrowserNotifications(input: {
  items: NotificationCenterItem[];
  unreadCount: number;
  enabled: boolean;
  ready?: boolean;
  titleBase?: string;
}) {
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >(() =>
    typeof window === "undefined" || !("Notification" in window)
      ? "unsupported"
      : Notification.permission
  );
  const baseTitleRef = useRef<string>(
    typeof document === "undefined"
      ? input.titleBase ?? "YurriTime"
      : document.title
  );
  const hasHydratedSeenIdsRef = useRef(false);
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }

    const syncPermission = () => {
      setPermission(Notification.permission);
    };

    syncPermission();
    window.addEventListener("focus", syncPermission);
    document.addEventListener("visibilitychange", syncPermission);

    return () => {
      window.removeEventListener("focus", syncPermission);
      document.removeEventListener("visibilitychange", syncPermission);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      baseTitleRef.current =
        input.titleBase ?? baseTitleRef.current ?? document.title;
    }
  }, [input.titleBase]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = formatNotificationCenterDocumentTitle({
      baseTitle: baseTitleRef.current,
      unreadCount:
        input.enabled && input.ready !== false ? input.unreadCount : 0,
    });

    return () => {
      document.title = baseTitleRef.current;
    };
  }, [input.enabled, input.ready, input.unreadCount]);

  useEffect(() => {
    if (input.enabled) return;
    hasHydratedSeenIdsRef.current = false;
    seenNotificationIdsRef.current = new Set();
  }, [input.enabled]);

  useEffect(() => {
    if (!input.enabled) return;
    if (input.ready === false) return;

    const currentIds = new Set(input.items.map(item => item.id));

    if (!hasHydratedSeenIdsRef.current) {
      seenNotificationIdsRef.current = currentIds;
      hasHydratedSeenIdsRef.current = true;
      return;
    }

    const newUnreadItems = listNewUnreadNotificationCenterItems({
      items: input.items,
      seenIds: seenNotificationIdsRef.current,
    });
    seenNotificationIdsRef.current = currentIds;
    const currentPermission =
      typeof window === "undefined" || !("Notification" in window)
        ? permission
        : Notification.permission;

    if (currentPermission !== permission && currentPermission !== "unsupported") {
      setPermission(currentPermission);
    }

    if (
      newUnreadItems.length === 0 ||
      currentPermission !== "granted" ||
      typeof window === "undefined" ||
      !("Notification" in window)
    ) {
      return;
    }

    const shouldNotify =
      document.visibilityState === "hidden" || document.hasFocus() === false;
    if (!shouldNotify) return;

    const latestItem = newUnreadItems[0]!;
    const notification = new Notification(latestItem.title, {
      body: latestItem.body,
      tag: `notification-center-${latestItem.id}`,
    });
    notification.onclick = () => {
      window.focus();
      window.history.pushState({}, "", latestItem.href);
      window.dispatchEvent(new PopStateEvent("popstate"));
      notification.close();
    };

    window.setTimeout(() => notification.close(), 8_000);
  }, [input.enabled, input.items, input.ready, permission]);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return "unsupported" as const;
    }

    const nextPermission = await Notification.requestPermission();
    setPermission(nextPermission);
    return nextPermission;
  }, []);

  return {
    permission,
    supported: permission !== "unsupported",
    requestPermission,
  };
}
