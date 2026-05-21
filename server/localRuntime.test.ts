import { beforeEach, describe, expect, it, vi } from "vitest";

describe("buildSystemLocalRuntimeInfo", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.DATABASE_URL;
    delete process.env.LOCAL_SERVER_DATA_FILE;
    delete process.env.LOCAL_UPLOAD_DIR;
    delete process.env.STORAGE_DRIVER;
  });

  it("reports local paths when local server mode uses local storage", async () => {
    process.env.LOCAL_SERVER_DATA_FILE = "/tmp/yurritime/local-server-data.json";
    process.env.LOCAL_UPLOAD_DIR = "/tmp/yurritime/uploads";
    process.env.STORAGE_DRIVER = "local";

    const { buildSystemLocalRuntimeInfo } = await import("./localRuntime");
    const info = buildSystemLocalRuntimeInfo();

    expect(info).toMatchObject({
      localServerMode: true,
      storageDriver: "local",
      dataFile: "/tmp/yurritime/local-server-data.json",
      backupDir: "/tmp/yurritime/backups",
      uploadsDir: "/tmp/yurritime/uploads",
    });
    expect(info.notes.join("\n")).toContain("当前使用本地 server 模式");
  });

  it("omits local json paths in mysql mode and explains remote storage", async () => {
    process.env.DATABASE_URL = "mysql://root:password@127.0.0.1:3306/yurritime";
    process.env.STORAGE_DRIVER = "s3";

    const { buildSystemLocalRuntimeInfo } = await import("./localRuntime");
    const info = buildSystemLocalRuntimeInfo();

    expect(info).toMatchObject({
      localServerMode: false,
      storageDriver: "s3",
      dataFile: null,
      backupDir: null,
      uploadsDir: null,
    });
    expect(info.notes.join("\n")).toContain("MySQL / 服务端模式");
    expect(info.notes.join("\n")).toContain("附件不会写入本地 uploads 目录");
  });
});
