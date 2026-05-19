import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  getDefaultDiscoveryRoots,
  resolveLocalYurriTimeTarget,
} from "./local-yurritime-targets.mjs";

const tempDirs: string[] = [];

function makeTempDir() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurritime-discovery-test-"));
  tempDirs.push(tempDir);
  return tempDir;
}

function makeYurriTimeDir(dirPath: string) {
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(
    path.join(dirPath, "package.json"),
    JSON.stringify({ name: "yurri-time" }, null, 2)
  );
  fs.writeFileSync(path.join(dirPath, "README.md"), "# YurriTime\n");
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const current = tempDirs.pop();
    if (current && fs.existsSync(current)) {
      fs.rmSync(current, { recursive: true, force: true });
    }
  }
  delete process.env.YURRITIME_DISCOVERY_ROOTS;
});

describe("local-yurritime-targets", () => {
  it("auto-discovers a unique candidate from explicit roots", () => {
    const root = makeTempDir();
    const projectRoot = path.join(root, "source", "YurriTime");
    const targetRoot = path.join(root, "deliveries");
    const targetDir = path.join(targetRoot, "YurriTime");

    makeYurriTimeDir(projectRoot);
    makeYurriTimeDir(targetDir);

    const resolution = resolveLocalYurriTimeTarget({
      projectRoot,
      explicitTarget: null,
      roots: [targetRoot],
    });

    expect(resolution.targetDir).toBe(targetDir);
    expect(resolution.discovered).toBe(true);
    expect(resolution.candidates).toEqual([targetDir]);
  });

  it("refuses implicit sync when multiple candidates are discovered", () => {
    const root = makeTempDir();
    const projectRoot = path.join(root, "source", "YurriTime");
    const targetRoot = path.join(root, "deliveries");
    const targetA = path.join(targetRoot, "YurriTime-A");
    const targetB = path.join(targetRoot, "YurriTime-B");

    makeYurriTimeDir(projectRoot);
    makeYurriTimeDir(targetA);
    makeYurriTimeDir(targetB);

    const resolution = resolveLocalYurriTimeTarget({
      projectRoot,
      explicitTarget: null,
      roots: [targetRoot],
    });

    expect(resolution.targetDir).toBeNull();
    expect(resolution.discovered).toBe(true);
    expect(resolution.candidates).toEqual([targetA, targetB]);
  });

  it("rejects an explicit target that points to the source project", () => {
    const root = makeTempDir();
    const projectRoot = path.join(root, "source", "YurriTime");
    makeYurriTimeDir(projectRoot);

    expect(() =>
      resolveLocalYurriTimeTarget({
        projectRoot,
        explicitTarget: projectRoot,
        roots: [],
      })
    ).toThrow("源目录和目标目录相同，无需同步。");
  });

  it("does not scan the filesystem root by default", () => {
    const defaultRoots = getDefaultDiscoveryRoots("/app/YurriTime");

    expect(defaultRoots).not.toContain("/");
    expect(defaultRoots).toContain("/app");
  });
});
