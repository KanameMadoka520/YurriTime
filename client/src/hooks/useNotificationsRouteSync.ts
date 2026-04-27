import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  buildNotificationsHref,
  parseNotificationPageScope,
  parseNotificationProjectId,
  type NotificationPageScope,
} from "@/lib/notificationsRoute";
import { usePersistFn } from "./usePersistFn";

function getCurrentPathWithSearch() {
  return `${window.location.pathname}${window.location.search}`;
}

export function useNotificationsRouteSync() {
  const [location] = useLocation();
  const [scope, setScope] = useState<NotificationPageScope>("all");
  const [projectFilterId, setProjectFilterId] = useState<number | null>(null);
  const [highlightNotificationId, setHighlightNotificationId] = useState<
    string | null
  >(null);
  const [hasHydratedRoute, setHasHydratedRoute] = useState(false);

  const syncFromUrl = usePersistFn(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const scopeParam = parseNotificationPageScope(params.get("scope"));
    const projectIdParam = parseNotificationProjectId(params.get("projectId"));
    const notificationId = params.get("notificationId");

    setScope(scopeParam ?? "all");
    setProjectFilterId(projectIdParam);
    if (notificationId) {
      setHighlightNotificationId(notificationId);
    }

    const canonicalHref = buildNotificationsHref({
      scope: scopeParam,
      projectId: projectIdParam,
    });
    if (notificationId && getCurrentPathWithSearch() !== canonicalHref) {
      window.history.replaceState({}, "", canonicalHref);
    }

    setHasHydratedRoute(true);
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, [location, syncFromUrl]);

  useEffect(() => {
    if (typeof window === "undefined" || !hasHydratedRoute) return;

    const nextHref = buildNotificationsHref({
      scope,
      projectId: projectFilterId,
    });
    if (getCurrentPathWithSearch() === nextHref) return;

    window.history.replaceState({}, "", nextHref);
  }, [hasHydratedRoute, projectFilterId, scope]);

  return {
    scope,
    setScope,
    projectFilterId,
    setProjectFilterId,
    highlightNotificationId,
    setHighlightNotificationId,
  };
}
