import { describe, expect, it } from "vitest";
import {
  getLocalRehearsalConfig,
  parseLocalRehearsalKeepServerMode,
  parseLocalRehearsalMode,
  shouldKeepLocalMariaDbServer,
} from "./localRehearsalHelpers";

describe("localRehearsalHelpers", () => {
  it("parses keep-server aliases and cleanup behavior", () => {
    expect(parseLocalRehearsalKeepServerMode(undefined)).toBe("never");
    expect(parseLocalRehearsalKeepServerMode("1")).toBe("always");
    expect(parseLocalRehearsalKeepServerMode("true")).toBe("always");
    expect(parseLocalRehearsalKeepServerMode("on-failure")).toBe(
      "on-failure"
    );
    expect(parseLocalRehearsalKeepServerMode("0")).toBe("never");

    expect(
      shouldKeepLocalMariaDbServer({
        keepServerMode: "never",
        runOk: true,
        startedByScript: true,
      })
    ).toBe(false);
    expect(
      shouldKeepLocalMariaDbServer({
        keepServerMode: "on-failure",
        runOk: false,
        startedByScript: true,
      })
    ).toBe(true);
    expect(
      shouldKeepLocalMariaDbServer({
        keepServerMode: "always",
        runOk: true,
        startedByScript: true,
      })
    ).toBe(true);
    expect(
      shouldKeepLocalMariaDbServer({
        keepServerMode: "never",
        runOk: true,
        startedByScript: false,
      })
    ).toBe(true);
  });

  it("parses local rehearsal mode and config overrides", () => {
    expect(parseLocalRehearsalMode(undefined)).toBe("all");
    expect(parseLocalRehearsalMode("prepare")).toBe("prepare");
    expect(parseLocalRehearsalMode("rehearse")).toBe("rehearse");

    const config = getLocalRehearsalConfig({
      MYSQL_LOCAL_REHEARSAL_KEEP_SERVER: "on-failure",
      MYSQL_LOCAL_REHEARSAL_MODE: "prepare",
      MYSQL_LOCAL_REHEARSAL_PORT: "3307",
      MYSQL_REHEARSAL_REPORT_FILE: "logs/mysql-owner/local.json",
      MYSQL_LOCAL_REHEARSAL_AUTO_INSTALL: "0",
      MYSQL_REHEARSAL_DATABASE_URL:
        "mysql://should:not-be-used@remote-host:3306/remote_rehearsal",
    });

    expect(config.keepServerMode).toBe("on-failure");
    expect(config.mode).toBe("prepare");
    expect(config.port).toBe(3307);
    expect(config.autoInstall).toBe(false);
    expect(config.reportFile).toBe("logs/mysql-owner/local.json");
    expect(config.databaseUrl).toBe(
      "mysql://yurri_rehearsal:yurri_rehearsal_pass@127.0.0.1:3307/yurritime_owner_rehearsal"
    );
  });
});
