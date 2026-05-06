import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function buildTempPath(filePath: string) {
  const dir = path.dirname(filePath);
  const basename = path.basename(filePath);
  return path.join(
    dir,
    `.${basename}.${process.pid}.${Date.now()}.${randomBytes(6).toString(
      "hex"
    )}.tmp`
  );
}

function fsyncDirectoryBestEffort(dir: string) {
  let fd: number | null = null;
  try {
    fd = fs.openSync(dir, "r");
    fs.fsyncSync(fd);
  } catch {
    // Some platforms/filesystems do not support directory fsync; the file
    // itself is still fsynced before rename, so this is a durability upgrade.
  } finally {
    if (fd != null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Best effort cleanup after directory sync attempts.
      }
    }
  }
}

export function writeTextFileAtomic(filePath: string, content: string) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tempPath = buildTempPath(filePath);
  let fd: number | null = null;

  try {
    fd = fs.openSync(tempPath, "w");
    fs.writeFileSync(fd, content, "utf-8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tempPath, filePath);
    fsyncDirectoryBestEffort(dir);
  } catch (error) {
    if (fd != null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Best effort cleanup after failed writes.
      }
    }
    fs.rmSync(tempPath, { force: true });
    throw error;
  }
}

export function writeJsonFileAtomic(filePath: string, payload: unknown) {
  writeTextFileAtomic(filePath, JSON.stringify(payload, null, 2));
}
