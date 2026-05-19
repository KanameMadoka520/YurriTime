import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  send: vi.fn(async (_command: unknown) => ({})),
  getSignedUrl: vi.fn(async () => "https://signed.example.com/object.txt"),
  clientConfigs: [] as unknown[],
  putInputs: [] as unknown[],
  getInputs: [] as unknown[],
  deleteInputs: [] as unknown[],
}));

vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    constructor(config: unknown) {
      mocks.clientConfigs.push(config);
    }

    send(command: unknown) {
      return mocks.send(command);
    }
  },
  PutObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
      mocks.putInputs.push(input);
    }
  },
  GetObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
      mocks.getInputs.push(input);
    }
  },
  DeleteObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
      mocks.deleteInputs.push(input);
    }
  },
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: (...args: Parameters<typeof mocks.getSignedUrl>) =>
    mocks.getSignedUrl(...args),
}));

const ORIGINAL_ENV = { ...process.env };

describe("storage s3 driver", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env = {
      ...ORIGINAL_ENV,
      STORAGE_DRIVER: "s3",
      S3_BUCKET: "yurritime-files",
      S3_REGION: "ap-southeast-1",
      S3_ACCESS_KEY_ID: "test-access",
      S3_SECRET_ACCESS_KEY: "test-secret",
    };
    mocks.send.mockClear();
    mocks.getSignedUrl.mockClear();
    mocks.clientConfigs.length = 0;
    mocks.putInputs.length = 0;
    mocks.getInputs.length = 0;
    mocks.deleteInputs.length = 0;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("uploads, signs downloads, deletes objects, and reports health for s3", async () => {
    const storage = await import("./storage");

    const putResult = await storage.storagePut(
      "1-files/report.txt",
      Buffer.from("hello"),
      "text/plain"
    );
    expect(putResult).toEqual({
      key: "1-files/report.txt",
      url: "/uploads/1-files/report.txt",
    });
    expect(mocks.putInputs[0]).toMatchObject({
      Bucket: "yurritime-files",
      Key: "1-files/report.txt",
      ContentType: "text/plain",
    });

    const getResult = await storage.storageGet("1-files/report.txt");
    expect(getResult).toEqual({
      key: "1-files/report.txt",
      url: "https://signed.example.com/object.txt",
    });
    expect(mocks.getInputs[0]).toMatchObject({
      Bucket: "yurritime-files",
      Key: "1-files/report.txt",
    });
    expect(mocks.getSignedUrl).toHaveBeenCalledTimes(1);

    const deleteResult = await storage.storageDelete("1-files/report.txt");
    expect(deleteResult).toEqual({
      key: "1-files/report.txt",
      deleted: true,
    });
    expect(mocks.deleteInputs[0]).toMatchObject({
      Bucket: "yurritime-files",
      Key: "1-files/report.txt",
    });

    expect(storage.getUploadsPublicRoot()).toEqual({ driver: "s3" });
    expect(storage.getStoredUploadUrl("1-files/report.txt")).toBe(
      "/uploads/1-files/report.txt"
    );
    expect(storage.getStorageSystemHealth()).toMatchObject({
      status: "unknown",
      driver: "s3",
      writable: null,
      probeMode: "configuration-only",
    });
  });

  it("rewrites persisted file urls to the stable protected uploads route", async () => {
    const storage = await import("./storage");

    expect(
      storage.rewriteStoredFileUrls([
        {
          id: 1,
          fileKey: "1-files/legacy-remote-link.txt",
          url: "https://old-storage.example.com/legacy-remote-link.txt",
        },
      ])
    ).toEqual([
      {
        id: 1,
        fileKey: "1-files/legacy-remote-link.txt",
        url: "/uploads/1-files/legacy-remote-link.txt",
      },
    ]);
  });
});
