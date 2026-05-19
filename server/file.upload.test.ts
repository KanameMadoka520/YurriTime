import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-file-upload-"));
const previousLocalServerDataFile = process.env.LOCAL_SERVER_DATA_FILE;
const previousLocalUploadDir = process.env.LOCAL_UPLOAD_DIR;
const previousStorageDriver = process.env.STORAGE_DRIVER;

process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);
process.env.LOCAL_UPLOAD_DIR = path.join(tempDir, "uploads");
process.env.STORAGE_DRIVER = "local";

const localDbPromise = import("./localDb");
const appRouterPromise = import("./routers").then(module => module.appRouter);
let uploadUser: NonNullable<TrpcContext["user"]>;

function createProtectedContext(
  user: NonNullable<TrpcContext["user"]>
): TrpcContext {
  return {
    user,
    req: {
      protocol: "http",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("file.upload", () => {
  beforeAll(
    async () => {
      const localDb = await localDbPromise;
      const { user } = await localDb.registerLocalAuthUser({
        username: "uploader",
        name: "Uploader",
        password: "secret123",
      });
      uploadUser = user;
    },
    30_000
  );

  afterAll(() => {
    if (previousLocalServerDataFile == null) {
      delete process.env.LOCAL_SERVER_DATA_FILE;
    } else {
      process.env.LOCAL_SERVER_DATA_FILE = previousLocalServerDataFile;
    }
    if (previousLocalUploadDir == null) {
      delete process.env.LOCAL_UPLOAD_DIR;
    } else {
      process.env.LOCAL_UPLOAD_DIR = previousLocalUploadDir;
    }
    if (previousStorageDriver == null) {
      delete process.env.STORAGE_DRIVER;
    } else {
      process.env.STORAGE_DRIVER = previousStorageDriver;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("stores valid uploads with normalized mime type and safe extension", async () => {
    const localDb = await localDbPromise;
    const appRouter = await appRouterPromise;
    const caller = appRouter.createCaller(createProtectedContext(uploadUser));

    const result = await caller.file.upload({
      filename: "../reports/daily-note.TXT",
      base64Data: Buffer.from("hello upload").toString("base64"),
      mimeType: " text/plain ",
      size: 12,
      category: "note",
      notes: "safe upload",
    });

    expect(result.fileKey).toMatch(
      new RegExp(`^${uploadUser.id}-files/[A-Za-z0-9_-]+\\.txt$`)
    );
    expect(
      fs.readFileSync(
        path.join(process.env.LOCAL_UPLOAD_DIR!, result.fileKey),
        "utf-8"
      )
    ).toBe("hello upload");

    const files = await localDb.getUserFiles(uploadUser.id);
    const stored = files.find(file => file.id === result.id);
    expect(stored).toMatchObject({
      filename: "../reports/daily-note.TXT",
      fileKey: result.fileKey,
      mimeType: "text/plain",
      size: 12,
      category: "note",
      notes: "safe upload",
    });
  }, 60000);

  it("rejects oversized declarations before decoding content", async () => {
    const appRouter = await appRouterPromise;
    const caller = appRouter.createCaller(createProtectedContext(uploadUser));

    await expect(
      caller.file.upload({
        filename: "too-large.txt",
        base64Data: "",
        mimeType: "text/plain",
        size: 30 * 1024 * 1024 + 1,
      })
    ).rejects.toThrow();
  }, 60000);

  it("rejects malformed, non-canonical, or size-mismatched base64 content", async () => {
    const appRouter = await appRouterPromise;
    const caller = appRouter.createCaller(createProtectedContext(uploadUser));

    await expect(
      caller.file.upload({
        filename: "bad-base64.txt",
        base64Data: "not base64",
        mimeType: "text/plain",
        size: 6,
      })
    ).rejects.toThrow("上传文件内容不是合法的 base64");

    await expect(
      caller.file.upload({
        filename: "non-canonical.bin",
        base64Data: "AAB=",
        mimeType: "application/octet-stream",
        size: 2,
      })
    ).rejects.toThrow("上传文件内容不是规范 base64");

    await expect(
      caller.file.upload({
        filename: "mismatch.txt",
        base64Data: Buffer.from("hello").toString("base64"),
        mimeType: "text/plain",
        size: 99,
      })
    ).rejects.toThrow("上传文件大小与内容不一致");
  }, 60000);

  it("falls back to bin for unsafe filename extensions", async () => {
    const localDb = await localDbPromise;
    const appRouter = await appRouterPromise;
    const caller = appRouter.createCaller(createProtectedContext(uploadUser));

    const result = await caller.file.upload({
      filename: "archive.t$xt",
      base64Data: Buffer.from("safe").toString("base64"),
      mimeType: "",
      size: 4,
    });

    expect(result.fileKey).toMatch(
      new RegExp(`^${uploadUser.id}-files/[A-Za-z0-9_-]+\\.bin$`)
    );
    const files = await localDb.getUserFiles(uploadUser.id);
    expect(files.find(file => file.id === result.id)?.mimeType).toBe(
      "application/octet-stream"
    );
  }, 60000);
});
