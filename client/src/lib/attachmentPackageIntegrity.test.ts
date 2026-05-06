import { describe, expect, it } from "vitest";
import { buildAttachmentPackageIntegrityReport } from "./attachmentPackageIntegrity";

describe("attachmentPackageIntegrity", () => {
  it("reports a valid package without leaking content or notes", () => {
    const report = buildAttachmentPackageIntegrityReport({
      source: "bundle",
      exportedAt: "2026-05-05T10:00:00.000Z",
      files: [
        {
          filename: "note.md",
          mimeType: "text/markdown",
          size: 4,
          category: "notes",
          notes: "private note",
          createdAt: "2026-05-05T09:00:00.000Z",
          contentBase64: "dGVzdA==",
        },
      ],
    });

    expect(report).toMatchObject({
      schema: "yurritime.attachmentPackageIntegrity.v1",
      status: "ok",
      statusLabel: "内容正常",
      totalFiles: 1,
      validFiles: 1,
      invalidBase64Files: 0,
        sizeMismatchFiles: 0,
        hashMismatchFiles: 0,
        declaredBytes: 4,
        decodedBytes: 4,
        files: [
        {
          filename: "note.md",
          decodedSize: 4,
          actualSha256:
            "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
          status: "ok",
          hasNotes: true,
        },
      ],
    });
    expect(JSON.stringify(report)).not.toContain("dGVzdA==");
    expect(JSON.stringify(report)).not.toContain("private note");
  });

  it("flags non-canonical base64 and size mismatches", () => {
    const report = buildAttachmentPackageIntegrityReport({
      source: "bundle",
      exportedAt: "2026-05-05T10:00:00.000Z",
      files: [
        {
          filename: "bad-base64.bin",
          mimeType: "application/octet-stream",
          size: 2,
          category: null,
          notes: null,
          createdAt: null,
          contentBase64: "AAB=",
        },
        {
          filename: "bad-size.txt",
          mimeType: "text/plain",
          size: 99,
          category: "notes",
          notes: null,
          createdAt: null,
          contentBase64: "dGVzdA==",
        },
      ],
    });

    expect(report).toMatchObject({
      status: "action",
      statusLabel: "内容异常",
      totalFiles: 2,
      validFiles: 0,
      invalidBase64Files: 1,
      sizeMismatchFiles: 1,
      hashMismatchFiles: 0,
      decodedBytes: 4,
      files: [
        {
          filename: "bad-base64.bin",
          decodedSize: null,
          status: "invalid-base64",
        },
        {
          filename: "bad-size.txt",
          decodedSize: 4,
          status: "size-mismatch",
        },
      ],
    });
    expect(report.advice.join("\n")).toContain("无法严格解码");
    expect(report.advice.join("\n")).toContain("声明大小与实际内容不一致");
  });

  it("blocks packages when declared SHA-256 fingerprints do not match decoded content", () => {
    const report = buildAttachmentPackageIntegrityReport({
      source: "bundle",
      exportedAt: "2026-05-05T10:00:00.000Z",
      files: [
        {
          filename: "tampered.txt",
          mimeType: "text/plain",
          size: 4,
          category: "notes",
          notes: null,
          createdAt: null,
          sha256: "0".repeat(64),
          contentBase64: "dGVzdA==",
        },
      ],
    });

    expect(report).toMatchObject({
      status: "action",
      statusLabel: "内容异常",
      totalFiles: 1,
      validFiles: 0,
      invalidBase64Files: 0,
      sizeMismatchFiles: 0,
      hashMismatchFiles: 1,
      files: [
        {
          filename: "tampered.txt",
          declaredSha256: "0".repeat(64),
          actualSha256:
            "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
          status: "hash-mismatch",
        },
      ],
    });
    expect(report.advice.join("\n")).toContain("SHA-256 指纹不一致");
  });
});
