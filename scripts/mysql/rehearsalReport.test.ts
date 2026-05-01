import { describe, expect, it } from "vitest";
import {
  MYSQL_OWNER_REHEARSAL_REPORT_PREFIX,
  buildMysqlDatabaseReport,
  buildMysqlDatabaseReportSafe,
  extractMysqlOwnerMachineReport,
  redactDatabaseUrl,
} from "./rehearsalReport";

describe("rehearsalReport helpers", () => {
  it("redacts database credentials and derives stable database metadata", () => {
    expect(
      redactDatabaseUrl(
        "mysql://yurri_rehearsal:super-secret@127.0.0.1:3306/yurritime_owner_rehearsal"
      )
    ).toBe("mysql://yurri_rehearsal:***@127.0.0.1:3306/yurritime_owner_rehearsal");

    expect(
      buildMysqlDatabaseReport(
        "mysql://yurri_rehearsal:super-secret@127.0.0.1:3306/yurritime_owner_rehearsal"
      )
    ).toEqual({
      name: "yurritime_owner_rehearsal",
      host: "127.0.0.1",
      port: 3306,
      urlRedacted:
        "mysql://yurri_rehearsal:***@127.0.0.1:3306/yurritime_owner_rehearsal",
    });
  });

  it("extracts the embedded machine report from mixed command output", () => {
    const report = {
      reportVersion: 1,
      kind: "mysql-owner-rehearsal",
      mode: "direct-db",
      ok: true,
      startedAt: "2026-04-17T00:00:00.000Z",
      finishedAt: "2026-04-17T00:00:02.000Z",
      durationMs: 2000,
      database: {
        name: "yurritime_owner_rehearsal",
        host: "127.0.0.1",
        port: 3306,
        urlRedacted:
          "mysql://yurri_rehearsal:***@127.0.0.1:3306/yurritime_owner_rehearsal",
      },
      stages: [],
      metrics: {
        tickMs: 1000,
        handoffLatencyMs: 2400,
      },
      observations: {
        lockName: "lock",
        initialOwnerConnectionId: "11",
        failoverOwnerConnectionId: "12",
      },
      owners: {
        initialOwner: "worker-a",
        failoverOwner: "worker-b",
      },
      workerLogTails: {},
      matchedOwnershipLines: {},
      warnings: [],
      error: null,
    } as const;

    const mixedOutput = [
      "[worker-a] ready",
      `${MYSQL_OWNER_REHEARSAL_REPORT_PREFIX}${JSON.stringify(report)}`,
      "[worker-b] cleanup",
    ].join("\n");

    expect(extractMysqlOwnerMachineReport(mixedOutput)).toEqual(report);
  });

  it("builds a safe fallback report when the database URL is missing or invalid", () => {
    expect(buildMysqlDatabaseReportSafe(null)).toEqual({
      name: "unknown",
      host: "unknown",
      port: null,
      urlRedacted: "unavailable",
    });
    expect(buildMysqlDatabaseReportSafe("not-a-valid-url")).toEqual({
      name: "unknown",
      host: "unknown",
      port: null,
      urlRedacted: "invalid-dsn",
    });
  });
});
