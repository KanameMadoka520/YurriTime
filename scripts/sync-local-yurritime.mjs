import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const EXCLUDED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
  ".planning",
  "data",
  "tmp",
  "temp",
]);

const EXCLUDED_FILES = new Set([
  ".env",
  ".env.local",
  ".env.development.local",
  ".env.test.local",
  ".env.production.local",
  "start.log",
]);

function parseArgs(argv) {
  const result = {
    target: null,
    mirror: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (current === "--target") {
      result.target = argv[index + 1] ?? null;
      index += 1;
      continue;
    }
    if (current === "--mirror") {
      result.mirror = true;
    }
  }

  return result;
}

function shouldExclude(relativePath) {
  const normalized = relativePath.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  if (segments.some(segment => EXCLUDED_DIRS.has(segment))) {
    return true;
  }
  const base = path.basename(normalized);
  return EXCLUDED_FILES.has(base);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function listIncludedEntries(rootDir, currentRelative = "") {
  const absDir = path.join(rootDir, currentRelative);
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const relativePath = currentRelative
      ? path.join(currentRelative, entry.name)
      : entry.name;

    if (shouldExclude(relativePath)) continue;

    if (entry.isDirectory()) {
      files.push(...listIncludedEntries(rootDir, relativePath));
      continue;
    }

    if (entry.isFile()) {
      files.push(relativePath);
    }
  }

  return files;
}

function copyIncludedFiles(sourceDir, targetDir) {
  const files = listIncludedEntries(sourceDir);
  for (const relativePath of files) {
    const sourcePath = path.join(sourceDir, relativePath);
    const targetPath = path.join(targetDir, relativePath);
    ensureDir(path.dirname(targetPath));
    fs.copyFileSync(sourcePath, targetPath);
  }
  return files;
}

function removeExtraneousFiles(targetDir, allowedFiles) {
  const allowed = new Set(allowedFiles.map(file => file.replace(/\\/g, "/")));

  function walk(currentDir, currentRelative = "") {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const relativePath = currentRelative
        ? path.join(currentRelative, entry.name)
        : entry.name;
      const normalized = relativePath.replace(/\\/g, "/");

      if (shouldExclude(relativePath)) continue;

      const absPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(absPath, relativePath);
        const remaining = fs.readdirSync(absPath);
        if (remaining.length === 0) {
          fs.rmdirSync(absPath);
        }
        continue;
      }

      if (entry.isFile() && !allowed.has(normalized)) {
        fs.rmSync(absPath, { force: true });
      }
    }
  }

  walk(targetDir);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const target = args.target ?? process.env.YURRITIME_SYNC_TARGET ?? null;

  if (!target) {
    console.error(
      "Usage: node scripts/sync-local-yurritime.mjs --target <path> [--mirror]"
    );
    console.error(
      "You can also set YURRITIME_SYNC_TARGET instead of passing --target."
    );
    process.exit(1);
  }

  const targetDir = path.resolve(target);
  if (targetDir === projectRoot) {
    console.error("源目录和目标目录相同，无需同步。");
    process.exit(1);
  }

  ensureDir(targetDir);

  console.log("");
  console.log("============================================================");
  console.log("  YurriTime - Sync Local Folder");
  console.log(`  Source: ${projectRoot}`);
  console.log(`  Target: ${targetDir}`);
  console.log(`  Mode:   ${args.mirror ? "Mirror" : "Copy/Update"}`);
  console.log("============================================================");
  console.log("");

  const copiedFiles = copyIncludedFiles(projectRoot, targetDir);
  if (args.mirror) {
    removeExtraneousFiles(targetDir, copiedFiles);
  }

  console.log(`[INFO] Synced ${copiedFiles.length} files.`);
  console.log(
    `[INFO] Excluded dirs: ${Array.from(EXCLUDED_DIRS).join(", ")}; excluded files: ${Array.from(EXCLUDED_FILES).join(", ")}`
  );
}

main();
