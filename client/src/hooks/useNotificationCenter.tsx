import { useCallback, useEffect, useMemo, useRef } from "react";
import type { NotificationCenterItem } from "@/lib/notificationCenter";
import { trpc } from "@/lib/trpc";
import {
  NOTIFICATION_CENTER_STATE_KEY,
  buildNotificationCenterItems,
  computeUnreadNotificationCount,
  markNotificationRead,
  markNotificationsRead,
  parseNotificationCenterState,
  pruneNotificationCenterState,
  serializeNotificationCenterState,
} from "@/lib/notificationCenter";

export function useNotificationCenter(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const utils = trpc.useUtils();
  const latestDesiredSerializedRef = useRef<string | null>(null);
  const persistQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const runs =
    trpc.ai.listRuns.useQuery(undefined, {
      enabled,
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 60_000,
      refetchIntervalInBackground: true,
    });
  const jobs =
    trpc.automation.listJobs.useQuery(undefined, {
      enabled,
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 60_000,
      refetchIntervalInBackground: true,
    });
  const evaluations =
    trpc.automation.listEvaluations.useQuery(undefined, {
      enabled,
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 60_000,
      refetchIntervalInBackground: true,
    });
  const stateQuery = trpc.settings.get.useQuery(
    { key: NOTIFICATION_CENTER_STATE_KEY },
    {
      enabled,
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const saveStateMutation = trpc.settings.set.useMutation();
  const runItems = runs.data ?? [];
  const jobItems = jobs.data ?? [];
  const evaluationItems = evaluations.data ?? [];

  const state = useMemo(
    () => parseNotificationCenterState(stateQuery.data),
    [stateQuery.data]
  );
  const items = useMemo(
    () =>
      buildNotificationCenterItems({
        runs: runItems,
        jobs: jobItems,
        evaluations: evaluationItems,
        readIds: state.readIds,
      }),
    [evaluationItems, jobItems, runItems, state.readIds]
  );
  const unreadCount = useMemo(
    () => computeUnreadNotificationCount(items),
    [items]
  );
  const isSettled =
    !enabled ||
    (runs.isSuccess || runs.isError) &&
      (jobs.isSuccess || jobs.isError) &&
      (evaluations.isSuccess || evaluations.isError) &&
      (stateQuery.isSuccess || stateQuery.isError);
  const isReady =
    enabled &&
    runs.isSuccess &&
    jobs.isSuccess &&
    evaluations.isSuccess &&
    stateQuery.isSuccess;
  const visibleItems = enabled && isSettled ? items : [];
  const visibleUnreadCount = enabled && isSettled ? unreadCount : 0;

  const readLatestState = useCallback(() => {
    return parseNotificationCenterState(
      utils.settings.get.getData({ key: NOTIFICATION_CENTER_STATE_KEY }) ??
        stateQuery.data
    );
  }, [stateQuery.data, utils.settings.get]);

  const persistState = useCallback(
    async (
      updater: (
        currentState: ReturnType<typeof parseNotificationCenterState>
      ) => { readIds: string[] }
    ) => {
      const currentState = readLatestState();
      const nextState = updater(currentState);
      const currentSerialized = serializeNotificationCenterState(currentState);
      const nextSerialized = serializeNotificationCenterState(nextState);

      if (nextSerialized === currentSerialized) {
        return nextState;
      }

      utils.settings.get.setData(
        { key: NOTIFICATION_CENTER_STATE_KEY },
        nextSerialized
      );
      latestDesiredSerializedRef.current = nextSerialized;

      const writePromise = persistQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          try {
            const result = await saveStateMutation.mutateAsync({
              key: NOTIFICATION_CENTER_STATE_KEY,
              value: nextSerialized,
            });
            if (latestDesiredSerializedRef.current === nextSerialized) {
              const latestCached =
                utils.settings.get.getData({
                  key: NOTIFICATION_CENTER_STATE_KEY,
                }) ?? null;

              if (latestCached !== nextSerialized) {
                utils.settings.get.setData(
                  { key: NOTIFICATION_CENTER_STATE_KEY },
                  nextSerialized
                );
              }
            }
            return result;
          } catch (error) {
            const latestCached =
              utils.settings.get.getData({
                key: NOTIFICATION_CENTER_STATE_KEY,
              }) ?? null;

            if (
              latestDesiredSerializedRef.current === nextSerialized &&
              latestCached === nextSerialized
            ) {
              utils.settings.get.setData(
                { key: NOTIFICATION_CENTER_STATE_KEY },
                currentSerialized
              );
            }
            await utils.settings.get.invalidate({
              key: NOTIFICATION_CENTER_STATE_KEY,
            });
            throw error;
          }
        });
      persistQueueRef.current = writePromise;
      await writePromise;
      return nextState;
    },
    [readLatestState, saveStateMutation, utils.settings.get]
  );

  useEffect(() => {
    if (!enabled || !isReady) return;
    void persistState(currentState =>
      pruneNotificationCenterState(currentState, items)
    );
  }, [enabled, isReady, items, persistState]);

  const markRead = async (notificationId: string) => {
    await persistState(currentState =>
      markNotificationRead(currentState, notificationId)
    );
  };

  const markAllRead = async (notificationIds?: string[]) => {
    await persistState(currentState =>
      markNotificationsRead(
        currentState,
        notificationIds ?? items.map(item => item.id)
      )
    );
  };

  const markManyRead = async (notificationIds: string[]) => {
    await persistState(currentState =>
      markNotificationsRead(currentState, notificationIds)
    );
  };

  return {
    items: visibleItems,
    unreadCount: visibleUnreadCount,
    isReady,
    isLoading: (enabled && !isSettled) || saveStateMutation.isPending,
    isSaving: saveStateMutation.isPending,
    markRead,
    markAllRead,
    markManyRead,
  };
}

export type { NotificationCenterItem };
