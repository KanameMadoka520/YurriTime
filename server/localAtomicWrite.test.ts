import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeJsonFileAtomic, writeTextFileAtomic } from "./localAtomicWrite";

const tempDirs: string[] = [];

function createTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-atomic-write-"));
  tempDirs.push(dir);
  return dir;
}

function listTempFiles(dir: string) {
  return fs.readdirSync(dir).filter(filename => filename.endsWith(".tmp"));
}

describe("local atomic write", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("writes text through a temporary file and leaves no tmp files", () => {
    const dir = createTempDir();
    const target = path.join(dir, "store.json");

    writeTextFileAtomic(target, "first");
    writeTextFileAtomic(target, "second");

    expect(fs.readFileSync(target, "utf-8")).toBe("second");
    expect(listTempFiles(dir)).toEqual([]);
  });

  it("serializes json payloads with stable indentation", () => {
    const dir = createTempDir();
    const target = path.join(dir, "backup.json");

    writeJsonFileAtomic(target, { version: 1, records: [{ id: 1 }] });

    expect(fs.readFileSync(target, "utf-8")).toBe(
      JSON.stringify({ version: 1, records: [{ id: 1 }] }, null, 2)
    );
  });

  it("attempts to fsync the parent directory after the final rename", () => {
    const dir = createTempDir();
    const target = path.join(dir, "store.json");
    const openSpy = vi.spyOn(fs, "openSync");
    const fsyncSpy = vi.spyOn(fs, "fsyncSync");

    writeTextFileAtomic(target, "durable");

    const dirOpenIndex = openSpy.mock.calls.findIndex(
      ([targetPath, flags]) => targetPath === dir && flags === "r"
    );
    expect(dirOpenIndex).toBeGreaterThanOrEqual(0);

    const dirOpenResult = openSpy.mock.results[dirOpenIndex];
    if (dirOpenResult?.type === "return") {
      expect(fsyncSpy).toHaveBeenCalledWith(dirOpenResult.value);
    }
  });

  it("can write atomically without overwriting an existing target", () => {
    const dir = createTempDir();
    const target = path.join(dir, "backup.json");

    writeTextFileAtomic(target, "first", { overwrite: false });

    expect(() =>
      writeTextFileAtomic(target, "second", { overwrite: false })
    ).toThrow();
    expect(fs.readFileSync(target, "utf-8")).toBe("first");
    expect(listTempFiles(dir)).toEqual([]);
  });

  it("keeps the original file when the final rename fails", () => {
    const dir = createTempDir();
    const target = path.join(dir, "store.json");
    fs.writeFileSync(target, "original", "utf-8");

    vi.spyOn(fs, "renameSync").mockImplementation(() => {
      throw new Error("rename failed");
    });

    expect(() => writeTextFileAtomic(target, "replacement")).toThrow(
      "rename failed"
    );
    expect(fs.readFileSync(target, "utf-8")).toBe("original");
    expect(listTempFiles(dir)).toEqual([]);
  });
});
