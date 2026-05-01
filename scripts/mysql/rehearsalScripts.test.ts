import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { extractMysqlOwnerMachineReport } from "./rehearsalReport";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-mysql-rehearsal-scripts-")
);

function runScript(
  scriptPath: string,
  env: NodeJS.ProcessEnv
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", ["exec", "tsx", scriptPath], {
      cwd: "/app/YurriTime",
      env: {
        ...process.env,
        ...env,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", chunk => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", chunk => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("exit", code => {
      resolve({ code, stdout, stderr });
    });
  });
}

describe("mysql rehearsal scripts", () => {
  afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it(
    "writes a failure report when direct ownership rehearsal is missing MYSQL_REHEARSAL_DATABASE_URL",
    async () => {
      const reportFile = path.join(tempDir, "missing-dsn-report.json");
      const result = await runScript(
        "scripts/mysql/rehearse-automation-ownership.ts",
        {
          MYSQL_REHEARSAL_DATABASE_URL: "",
          MYSQL_REHEARSAL_REPORT_FILE: reportFile,
        }
      );

      expect(result.code).toBe(1);
      expect(fs.existsSync(reportFile)).toBe(true);

      const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
      expect(report).toEqual(
        expect.objectContaining({
          ok: false,
          mode: "direct-db",
          error: expect.objectContaining({
            stage: "resolve-database-url",
          }),
          database: expect.objectContaining({
            urlRedacted: "unavailable",
          }),
        })
      );
    },
    20_000
  );

  it(
    "writes a redacted bootstrap-failure report for malformed rehearsal DSNs",
    async () => {
      const reportFile = path.join(tempDir, "invalid-dsn-report.json");
      const result = await runScript(
        "scripts/mysql/rehearse-automation-ownership.ts",
        {
          MYSQL_REHEARSAL_DATABASE_URL: "not-a-valid-url",
          MYSQL_REHEARSAL_REPORT_FILE: reportFile,
        }
      );

      expect(result.code).toBe(1);
      expect(fs.existsSync(reportFile)).toBe(true);

      const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
      expect(report).toEqual(
        expect.objectContaining({
          ok: false,
          mode: "direct-db",
          error: expect.objectContaining({
            stage: "resolve-database-url",
          }),
          database: expect.objectContaining({
            urlRedacted: "invalid-dsn",
          }),
        })
      );
    },
    20_000
  );

  it(
    "emits a machine-readable failure report when requested",
    async () => {
      const result = await runScript(
        "scripts/mysql/rehearse-automation-ownership.ts",
        {
          MYSQL_REHEARSAL_DATABASE_URL: "not-a-valid-url",
          MYSQL_REHEARSAL_EMIT_MACHINE_REPORT: "1",
        }
      );

      expect(result.code).toBe(1);

      const report = extractMysqlOwnerMachineReport(result.stdout);
      expect(report).toEqual(
        expect.objectContaining({
          ok: false,
          mode: "direct-db",
          error: expect.objectContaining({
            stage: "resolve-database-url",
          }),
          database: expect.objectContaining({
            urlRedacted: "invalid-dsn",
          }),
        })
      );
    },
    20_000
  );
});
