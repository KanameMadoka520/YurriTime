import * as ai from "./ai";
import * as db from "./db";
import { getStorageSystemHealth } from "./storage";
import {
  systemAiHealthSchema,
  systemServicesHealthSchema,
  type SystemServiceStatus,
  type SystemServicesHealth,
} from "../shared/system";

function getSystemServiceStatusRank(status: SystemServiceStatus) {
  switch (status) {
    case "degraded":
      return 3;
    case "unknown":
      return 2;
    case "not-configured":
      return 1;
    case "ok":
    default:
      return 0;
  }
}

function mergeServiceStatuses(
  ...statuses: SystemServiceStatus[]
): SystemServiceStatus {
  return statuses.reduce<SystemServiceStatus>((current, candidate) => {
    return getSystemServiceStatusRank(candidate) >
      getSystemServiceStatusRank(current)
      ? candidate
      : current;
  }, "ok");
}

export async function getServicesSystemHealth(): Promise<SystemServicesHealth> {
  const database = await db.getDatabaseSystemHealth();
  let userIds: number[] = [];

  if (!(database.mode === "database" && database.status === "degraded")) {
    try {
      userIds = await db.listUserIds();
    } catch (error) {
      console.warn("[SystemHealth] Failed to list users for AI health:", error);
    }
  }

  const aiHealth =
    userIds.length > 0 || database.mode === "local-server"
      ? await ai.getAiSystemHealth(userIds)
      : systemAiHealthSchema.parse({
          status: database.mode === "database" ? "unknown" : "not-configured",
          checkedAt: new Date().toISOString(),
          enabledUsers: 0,
          validConfigUsers: 0,
          invalidConfigUsers: 0,
          unverifiedUsers: 0,
          connectionVerifiedUsers: 0,
          workflowProvenUsers: 0,
          degradedUsers: 0,
          staleUsers: 0,
          latestActivityAt: null,
        });
  const storage = getStorageSystemHealth();

  return systemServicesHealthSchema.parse({
    status: mergeServiceStatuses(
      database.status,
      storage.status,
      aiHealth.status
    ),
    database,
    storage,
    ai: aiHealth,
  });
}
