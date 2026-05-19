import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import process from "node:process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  printDiscoveryFailure,
  resolveLocalYurriTimeTarget,
} from "./local-yurritime-targets.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(projectRoot, ".env");

if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile });
}

function parseArgs(argv) {
  const result = {
    target: null,
    databaseUrl: null,
    mirror: false,
    skipDbPush: false,
    discoverRoots: [],
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (current === "--target") {
      result.target = argv[index + 1] ?? null;
      index += 1;
      continue;
    }
    if (current === "--database-url") {
      result.databaseUrl = argv[index + 1] ?? null;
      index += 1;
      continue;
    }
    if (current === "--mirror") {
      result.mirror = true;
      continue;
    }
    if (current === "--skip-db-push") {
      result.skipDbPush = true;
      continue;
    }
    if (current === "--discover-root") {
      const discoverRoot = argv[index + 1] ?? null;
      if (discoverRoot) {
        result.discoverRoots.push(discoverRoot);
      }
      index += 1;
    }
  }

  return result;
}

function printUsage() {
  console.error(
    "Usage: node scripts/finalize-local-yurritime.mjs --target <path> [--mirror] [--skip-db-push] [--database-url <url>] [--discover-root <path>]"
  );
  console.error(
    "You can also omit --target and let the script auto-discover a unique local YurriTime folder."
  );
}

function runNodeScript(scriptName, args, extraEnv = {}) {
  const scriptPath = path.join(projectRoot, "scripts", scriptName);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd: projectRoot,
      stdio: "inherit",
      env: {
        ...process.env,
        ...extraEnv,
      },
    });

    child.on("error", reject);
    child.on("exit", code => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${scriptName} exited with code ${code ?? 1}`));
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const databaseUrl = args.databaseUrl ?? process.env.DATABASE_URL ?? "";
  const target = args.target ?? process.env.YURRITIME_SYNC_TARGET ?? null;

  let resolution;
  try {
    resolution = resolveLocalYurriTimeTarget({
      projectRoot,
      explicitTarget: target,
      roots: args.discoverRoots,
    });
  } catch (error) {
    console.error("");
    console.error(
      `[ERROR] ${error instanceof Error ? error.message : String(error)}`
    );
    printUsage();
    process.exit(1);
  }

  if (!resolution.targetDir) {
    console.error("");
    printDiscoveryFailure({
      command: "node scripts/finalize-local-yurritime.mjs",
      candidates: resolution.candidates,
      roots: resolution.roots,
    });
    process.exit(1);
  }

  const targetDir = resolution.targetDir;

  console.log("");
  console.log("============================================================");
  console.log("  YurriTime - Finalize Local Delivery");
  console.log(`  Project: ${projectRoot}`);
  console.log(`  Target:  ${targetDir}`);
  console.log(`  Mirror:  ${args.mirror ? "Yes" : "No"}`);
  console.log("============================================================");
  console.log("");

  if (resolution.discovered) {
    console.log(`[INFO] Auto-discovered target folder: ${targetDir}`);
  }

  if (args.skipDbPush) {
    console.log("[STEP 1/2] Skipping db:push because --skip-db-push was provided.");
  } else if (!databaseUrl) {
    console.log(
      "[STEP 1/2] DATABASE_URL not found. Skipping db:push because local server mode does not require migrations."
    );
  } else {
    console.log("[STEP 1/2] Running safe db:push ...");
    await runNodeScript("run-db-push.mjs", ["--database-url", databaseUrl], {
      DATABASE_URL: databaseUrl,
    });
  }

  console.log("[STEP 2/2] Syncing source files to the target folder ...");
  const syncArgs = ["--target", targetDir];
  if (args.mirror) {
    syncArgs.push("--mirror");
  }
  await runNodeScript("sync-local-yurritime.mjs", syncArgs, {
    YURRITIME_SYNC_TARGET: targetDir,
  });

  console.log("");
  console.log("[INFO] Local finalize flow completed.");
}

main().catch(error => {
  console.error("");
  console.error(`[ERROR] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
