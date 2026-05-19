import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const DISCOVERY_EXCLUDED_DIRS = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".planning",
  ".pnpm-store",
  ".next",
  ".nuxt",
  ".cache",
  "data",
  "tmp",
  "temp",
]);

const MAX_DISCOVERY_DEPTH = 5;

function safeRealpath(targetPath) {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

function fileStartsWith(filePath, prefix) {
  try {
    const file = fs.readFileSync(filePath, "utf8");
    return file.startsWith(prefix);
  } catch {
    return false;
  }
}

function isYurriTimePackage(packageJsonPath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
    return parsed?.name === "yurri-time";
  } catch {
    return false;
  }
}

function directoryLooksLikeYurriTime(dirPath) {
  const packageJsonPath = path.join(dirPath, "package.json");
  if (fs.existsSync(packageJsonPath) && isYurriTimePackage(packageJsonPath)) {
    return true;
  }

  const readmePath = path.join(dirPath, "README.md");
  return fs.existsSync(readmePath) && fileStartsWith(readmePath, "# YurriTime");
}

function parseDiscoveryRoots(rawValue) {
  if (!rawValue) return [];
  return rawValue
    .split(path.delimiter)
    .map(item => item.trim())
    .filter(Boolean);
}

export function getDefaultDiscoveryRoots(projectRoot) {
  const roots = new Set();
  const projectParent = path.resolve(projectRoot, "..");
  const projectGrandparent = path.resolve(projectRoot, "..", "..");
  const rootDir = path.parse(projectRoot).root;

  roots.add(projectParent);
  if (projectGrandparent !== rootDir) {
    roots.add(projectGrandparent);
  }

  const homeDir =
    process.env.HOME ??
    process.env.USERPROFILE ??
    (process.env.HOMEDRIVE && process.env.HOMEPATH
      ? `${process.env.HOMEDRIVE}${process.env.HOMEPATH}`
      : null);

  if (homeDir) {
    roots.add(homeDir);
  }

  if (process.platform === "win32") {
    if (projectRoot[1] === ":") {
      roots.add(`${projectRoot.slice(0, 2)}\\`);
    }
  } else {
    roots.add("/app");
    roots.add("/root");
    roots.add("/home");
    roots.add("/mnt");
    roots.add("/workspace");
    roots.add("/workspaces");
    roots.add("/tmp");
  }

  return Array.from(roots)
    .map(candidate => path.resolve(candidate))
    .filter((candidate, index, all) => all.indexOf(candidate) === index)
    .filter(candidate => fs.existsSync(candidate));
}

export function getDiscoveryRoots(projectRoot, explicitRoots = []) {
  const envRoots = parseDiscoveryRoots(process.env.YURRITIME_DISCOVERY_ROOTS);
  const combinedRoots =
    explicitRoots.length > 0
      ? explicitRoots
      : envRoots.length > 0
        ? envRoots
        : getDefaultDiscoveryRoots(projectRoot);

  return combinedRoots
    .map(candidate => path.resolve(candidate))
    .filter((candidate, index, all) => all.indexOf(candidate) === index)
    .filter(candidate => fs.existsSync(candidate));
}

export function discoverLocalYurriTimeTargets({
  projectRoot,
  roots = [],
  maxDepth = MAX_DISCOVERY_DEPTH,
}) {
  const resolvedProjectRoot = safeRealpath(projectRoot);
  const discoveryRoots = getDiscoveryRoots(projectRoot, roots);
  const visited = new Set();
  const candidates = [];

  function visitDirectory(currentDir, depth) {
    const resolvedDir = safeRealpath(currentDir);
    if (visited.has(resolvedDir)) return;
    visited.add(resolvedDir);

    if (
      resolvedDir !== resolvedProjectRoot &&
      directoryLooksLikeYurriTime(resolvedDir)
    ) {
      candidates.push(resolvedDir);
      return;
    }

    if (depth >= maxDepth) return;

    let entries = [];
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.isSymbolicLink()) continue;
      if (DISCOVERY_EXCLUDED_DIRS.has(entry.name)) continue;
      visitDirectory(path.join(resolvedDir, entry.name), depth + 1);
    }
  }

  for (const root of discoveryRoots) {
    visitDirectory(root, 0);
  }

  return {
    candidates: Array.from(new Set(candidates)).sort(),
    roots: discoveryRoots,
  };
}

export function resolveLocalYurriTimeTarget({
  projectRoot,
  explicitTarget,
  roots = [],
}) {
  const resolvedProjectRoot = safeRealpath(projectRoot);

  if (explicitTarget) {
    const targetDir = safeRealpath(explicitTarget);
    if (targetDir === resolvedProjectRoot) {
      throw new Error("源目录和目标目录相同，无需同步。");
    }
    return {
      targetDir,
      discovered: false,
      candidates: [],
      roots: [],
    };
  }

  const discoveryResult = discoverLocalYurriTimeTargets({
    projectRoot,
    roots,
  });

  if (discoveryResult.candidates.length === 1) {
    return {
      targetDir: discoveryResult.candidates[0],
      discovered: true,
      candidates: discoveryResult.candidates,
      roots: discoveryResult.roots,
    };
  }

  return {
    targetDir: null,
    discovered: true,
    candidates: discoveryResult.candidates,
    roots: discoveryResult.roots,
  };
}

export function printDiscoveryFailure({
  command,
  candidates,
  roots,
}) {
  if (candidates.length === 0) {
    console.error("[ERROR] Could not auto-discover another local YurriTime folder.");
  } else {
    console.error(
      `[ERROR] Auto-discovery found ${candidates.length} candidate folders; please choose one explicitly with --target.`
    );
  }

  if (roots.length > 0) {
    console.error(`[INFO] Discovery roots: ${roots.join(", ")}`);
  }

  if (candidates.length > 0) {
    console.error("[INFO] Candidate folders:");
    for (const candidate of candidates) {
      console.error(`  - ${candidate}`);
    }
  }

  console.error(
    `[INFO] Usage: ${command} --target <path> [--mirror] [--discover-root <path>]`
  );
  console.error(
    "[INFO] You can also set YURRITIME_SYNC_TARGET or YURRITIME_DISCOVERY_ROOTS."
  );
}
