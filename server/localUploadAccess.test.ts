import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticatedUser: null as null | { id: number },
  userFileKeys: new Set<string>(),
  uploadsRoot: { driver: "local" as const, localDir: "/tmp/uploads" },
  remoteUrl: "https://signed.example.com/report.txt",
}));

vi.mock("./_core/context", () => ({
  authenticateIncomingRequest: vi.fn(async () => mocks.authenticatedUser),
}));

vi.mock("./db", () => ({
  getUserFileByKey: vi.fn(async (fileKey: string, userId: number) =>
    mocks.userFileKeys.has(`${userId}:${fileKey}`)
      ? { id: 1, userId, fileKey }
      : null
  ),
}));

vi.mock("./storage", () => ({
  getUploadsPublicRoot: vi.fn(() => mocks.uploadsRoot),
  storageGet: vi.fn(async (_fileKey: string) => ({
    key: _fileKey,
    url: mocks.remoteUrl,
  })),
}));

type MiddlewareResult = {
  nextCalled: boolean;
  statusCode: number | null;
  ended: boolean;
  redirectedTo: string | null;
};

async function runUploadAccessMiddleware(input: {
  requestPath: string;
  user?: { id: number } | null;
}): Promise<MiddlewareResult> {
  mocks.authenticatedUser = input.user ?? null;
  const { requireLocalUploadAccess } = await import("./_core/uploads");
  let nextCalled = false;
  let statusCode: number | null = null;
  let ended = false;
  let redirectedTo: string | null = null;
  const req = {
    path: input.requestPath,
    headers: {},
  } as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    end() {
      ended = true;
      return this;
    },
    redirect(_status: number, url: string) {
      redirectedTo = url;
      return this;
    },
  } as Response;
  const next: NextFunction = () => {
    nextCalled = true;
  };

  await requireLocalUploadAccess(req, res, next);

  return { nextCalled, statusCode, ended, redirectedTo };
}

describe("local upload access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authenticatedUser = null;
    mocks.userFileKeys.clear();
    mocks.uploadsRoot = { driver: "local", localDir: "/tmp/uploads" };
    mocks.remoteUrl = "https://signed.example.com/report.txt";
  });

  it("requires a login before serving local uploads", async () => {
    const result = await runUploadAccessMiddleware({
      requestPath: "/1-files/report.txt",
    });

    expect(result).toEqual({
      nextCalled: false,
      statusCode: 401,
      ended: true,
      redirectedTo: null,
    });
  });

  it("allows a user to access only their own upload prefix", async () => {
    mocks.userFileKeys.add("1:1-files/report.txt");

    await expect(
      runUploadAccessMiddleware({
        requestPath: "/1-files/report.txt",
        user: { id: 1 },
      })
    ).resolves.toEqual({
      nextCalled: true,
      statusCode: null,
      ended: false,
      redirectedTo: null,
    });

    await expect(
      runUploadAccessMiddleware({
        requestPath: "/1-files/report.txt",
        user: { id: 2 },
      })
    ).resolves.toEqual({
      nextCalled: false,
      statusCode: 403,
      ended: true,
      redirectedTo: null,
    });
  });

  it("rejects same-prefix uploads that are missing from user file metadata", async () => {
    await expect(
      runUploadAccessMiddleware({
        requestPath: "/1-files/orphan.txt",
        user: { id: 1 },
      })
    ).resolves.toEqual({
      nextCalled: false,
      statusCode: 403,
      ended: true,
      redirectedTo: null,
    });

    mocks.userFileKeys.add("2:2-files/report.txt");
    await expect(
      runUploadAccessMiddleware({
        requestPath: "/2-files/report.txt",
        user: { id: 1 },
      })
    ).resolves.toEqual({
      nextCalled: false,
      statusCode: 403,
      ended: true,
      redirectedTo: null,
    });
  });

  it("redirects authorized remote uploads through a signed download url", async () => {
    mocks.uploadsRoot = { driver: "s3" };
    mocks.userFileKeys.add("1:1-files/report.txt");

    await expect(
      runUploadAccessMiddleware({
        requestPath: "/1-files/report.txt",
        user: { id: 1 },
      })
    ).resolves.toEqual({
      nextCalled: false,
      statusCode: null,
      ended: false,
      redirectedTo: "https://signed.example.com/report.txt",
    });
  });

  it("rejects traversal, malformed, and wrong-prefix upload paths", async () => {
    const { canAccessLocalUpload, getLocalUploadKeyFromRequestPath } =
      await import("./_core/uploads");
    const alice = { id: 1 };

    await expect(
      canAccessLocalUpload(alice, "/1-files/../2-files/a.txt")
    ).resolves.toBe(false);
    await expect(
      canAccessLocalUpload(alice, "/1-files/%2e%2e/2-files/a.txt")
    ).resolves.toBe(false);
    await expect(
      canAccessLocalUpload(alice, "/../1-files/a.txt")
    ).resolves.toBe(false);
    await expect(canAccessLocalUpload(alice, "/2-files/a.txt")).resolves.toBe(
      false
    );
    await expect(canAccessLocalUpload(alice, "/%E0%A4%A")).resolves.toBe(false);
    expect(getLocalUploadKeyFromRequestPath("/1-files%2fa.txt")).toBe(
      "1-files/a.txt"
    );
  });
});
