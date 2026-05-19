import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import process from "node:process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(projectRoot, ".env");

if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile });
}

function parseArgs(argv) {
  const result = {
    databaseUrl: null,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (current === "--database-url") {
      result.databaseUrl = argv[index + 1] ?? null;
      index += 1;
    }
  }

  return result;
}

const args = parseArgs(process.argv.slice(2));
const databaseUrl = args.databaseUrl ?? process.env.DATABASE_URL ?? "";

if (!databaseUrl) {
  console.error("[ERROR] DATABASE_URL is missing.");
  console.error(
    "本地 server 模式不需要执行 db:push；如果你要启用 MySQL，请先在 .env 中配置 DATABASE_URL，或通过 --database-url 直接传入。"
  );
  process.exit(1);
}

console.log("[INFO] DATABASE_URL detected.");
console.log("[INFO] Running npm exec pnpm db:push ...");

const child = spawn("npm", ["exec", "pnpm", "db:push"], {
  cwd: projectRoot,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    DATABASE_URL: databaseUrl,
  },
});

child.on("exit", code => {
  process.exit(code ?? 1);
});
