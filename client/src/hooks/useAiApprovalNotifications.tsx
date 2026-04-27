import { useCallback, useEffect, useRef, useState } from "react";
import type { AiRunRecord } from "@shared/ai";
import { formatFeatureLabel } from "@/lib/aiDisplay";

type PendingRun = Pick<
  AiRunRecord,
  "id" | "feature" | "summary" | "updatedAt" | "operations"
>;

export function useAiApprovalNotifications(input: {
  pendingPreviewRuns: PendingRun[];
  enabled: boolean;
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
      ? (input.titleBase ?? "YurriTime")
      : document.title
  );
  const hasHydratedSeenIdsRef = useRef(false);
  const seenPendingIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof document !== "undefined") {
      baseTitleRef.current =
        input.titleBase ?? baseTitleRef.current ?? document.title;
    }
  }, [input.titleBase]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const nextTitle =
      input.enabled && input.pendingPreviewRuns.length > 0
        ? `(${input.pendingPreviewRuns.length}) ${baseTitleRef.current}`
        : baseTitleRef.current;
    document.title = nextTitle;

    return () => {
      document.title = baseTitleRef.current;
    };
  }, [input.enabled, input.pendingPreviewRuns.length]);

  useEffect(() => {
    if (!input.enabled) return;

    const pendingIds = new Set(input.pendingPreviewRuns.map(run => run.id));

    if (!hasHydratedSeenIdsRef.current) {
      seenPendingIdsRef.current = pendingIds;
      hasHydratedSeenIdsRef.current = true;
      return;
    }

    const newRuns = input.pendingPreviewRuns.filter(
      run => !seenPendingIdsRef.current.has(run.id)
    );
    seenPendingIdsRef.current = pendingIds;

    if (
      newRuns.length === 0 ||
      permission !== "granted" ||
      typeof window === "undefined" ||
      !("Notification" in window)
    ) {
      return;
    }

    const shouldNotify =
      document.visibilityState === "hidden" || document.hasFocus() === false;
    if (!shouldNotify) return;

    const latestRun = newRuns[0]!;
    const notification = new Notification("YurriTime 待审批草稿", {
      body:
        latestRun.summary ||
        `${formatFeatureLabel(latestRun.feature)} · ${latestRun.operations.length} 条待确认操作`,
      tag: `ai-approval-${latestRun.id}`,
    });

    window.setTimeout(() => notification.close(), 8_000);
  }, [input.enabled, input.pendingPreviewRuns, permission]);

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
