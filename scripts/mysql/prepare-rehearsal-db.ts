import { spawn } from "node:child_process";
import mysql from "mysql2/promise";
import {
  assertMysqlRehearsalDatabaseName,
  getMysqlRehearsalBaseEnv,
  getMysqlRehearsalDatabaseName,
  getMysqlRehearsalDatabaseUrl,
  getRepoRoot,
} from "./shared";

function runCommand(
  cmd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  cwd: string
) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env,
      stdio: "inherit",
    });

    child.on("error", reject);
    child.on("exit", code => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code ?? "unknown"}`));
    });
  });
}

async function ensureDatabaseExists(databaseUrl: string, databaseName: string) {
  const parsed = new URL(databaseUrl);
  const serverUrl = new URL(parsed.toString());
  serverUrl.pathname = "/";

  const connection = await mysql.createConnection(serverUrl.toString());
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName.replace(/`/g, "``")}\``
    );
  } finally {
    await connection.end();
  }
}

async function main() {
  const repoRoot = getRepoRoot();
  const databaseUrl = getMysqlRehearsalDatabaseUrl();
  const databaseName = getMysqlRehearsalDatabaseName(databaseUrl);

  assertMysqlRehearsalDatabaseName(databaseName);

  console.log(`[prepare:mysql-owner] Preparing schema ${databaseName} ...`);
  await ensureDatabaseExists(databaseUrl, databaseName);

  await runCommand(
    "pnpm",
    ["db:migrate"],
    getMysqlRehearsalBaseEnv(databaseUrl),
    repoRoot
  );

  console.log(
    `[prepare:mysql-owner] Schema ${databaseName} is ready for ownership rehearsal.`
  );
}

main().catch(error => {
  console.error("[prepare:mysql-owner] Failed:", error);
  process.exit(1);
});
