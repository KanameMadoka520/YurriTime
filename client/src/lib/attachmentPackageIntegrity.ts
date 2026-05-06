import { formatBytes } from "./formatBytes";
import type { UserFileImportPackage } from "./filePackages";
import { sha256Bytes } from "./browserSha256";

export type AttachmentPackageIntegrityFileStatus =
  | "ok"
  | "invalid-base64"
  | "size-mismatch"
  | "hash-mismatch";

export type AttachmentPackageIntegrityReport = {
  schema: "yurritime.attachmentPackageIntegrity.v1";
  status: "ok" | "warning" | "action";
  statusLabel: string;
  statusDescription: string;
  totalFiles: number;
  validFiles: number;
  invalidBase64Files: number;
  sizeMismatchFiles: number;
  hashMismatchFiles: number;
  declaredBytes: number;
  decodedBytes: number;
  largestDecodedFile: { filename: string; size: number } | null;
  files: Array<{
    filename: string;
    mimeType: string | null;
    category: string | null;
    declaredSize: number;
    decodedSize: number | null;
    declaredSha256: string | null;
    actualSha256: string | null;
    status: AttachmentPackageIntegrityFileStatus;
    hasNotes: boolean;
  }>;
  advice: string[];
};

const LARGE_ATTACHMENT_BYTES = 25 * 1024 * 1024;

function decodeBase64Strict(value: string) {
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    return null;
  }

  try {
    const decoded = atob(value);
    if (btoa(decoded) !== value) return null;
    const bytes = new Uint8Array(decoded.length);
    for (let index = 0; index < decoded.length; index += 1) {
      bytes[index] = decoded.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

function formatStatus(input: {
  invalidBase64Files: number;
  sizeMismatchFiles: number;
  hashMismatchFiles: number;
  largestDecodedFile: { filename: string; size: number } | null;
}) {
  if (
    input.invalidBase64Files > 0 ||
    input.sizeMismatchFiles > 0 ||
    input.hashMismatchFiles > 0
  ) {
    return {
      status: "action" as const,
      statusLabel: "内容异常",
      statusDescription:
        "附件包存在无法严格解码、声明大小不一致或 SHA-256 指纹不匹配的文件，恢复前应重新导出。",
    };
  }

  if (
    input.largestDecodedFile &&
    input.largestDecodedFile.size >= LARGE_ATTACHMENT_BYTES
  ) {
    return {
      status: "warning" as const,
      statusLabel: "大文件复核",
      statusDescription:
        "附件包内容可解码，但存在较大文件，恢复前建议确认磁盘空间。",
    };
  }

  return {
    status: "ok" as const,
    statusLabel: "内容正常",
    statusDescription:
      "附件包内容可严格解码，声明大小与 SHA-256 指纹均通过检查。",
  };
}

export function buildAttachmentPackageIntegrityReport(
  importedPackage: UserFileImportPackage
): AttachmentPackageIntegrityReport {
  const files = importedPackage.files.map(file => {
    const decodedBytes = decodeBase64Strict(file.contentBase64);
    const decodedSize = decodedBytes?.length ?? null;
    const actualSha256 = decodedBytes ? sha256Bytes(decodedBytes) : null;
    const status: AttachmentPackageIntegrityFileStatus =
      decodedBytes == null
        ? "invalid-base64"
        : decodedSize !== file.size
          ? "size-mismatch"
          : file.sha256 && actualSha256 !== file.sha256
            ? "hash-mismatch"
          : "ok";

    return {
      filename: file.filename,
      mimeType: file.mimeType ?? null,
      category: file.category ?? null,
      declaredSize: file.size,
      decodedSize,
      declaredSha256: file.sha256 ?? null,
      actualSha256,
      status,
      hasNotes: Boolean(file.notes?.trim()),
    };
  });
  const validFiles = files.filter(file => file.status === "ok").length;
  const invalidBase64Files = files.filter(
    file => file.status === "invalid-base64"
  ).length;
  const sizeMismatchFiles = files.filter(
    file => file.status === "size-mismatch"
  ).length;
  const hashMismatchFiles = files.filter(
    file => file.status === "hash-mismatch"
  ).length;
  const decodedFiles = files.filter(
    (file): file is typeof file & { decodedSize: number } =>
      file.decodedSize != null
  );
  const largestDecodedFile =
    [...decodedFiles].sort(
      (left, right) =>
        right.decodedSize - left.decodedSize ||
        left.filename.localeCompare(right.filename)
    )[0] ?? null;
  const status = formatStatus({
    invalidBase64Files,
    sizeMismatchFiles,
    hashMismatchFiles,
    largestDecodedFile: largestDecodedFile
      ? {
          filename: largestDecodedFile.filename,
          size: largestDecodedFile.decodedSize,
        }
      : null,
  });
  const advice = [
    invalidBase64Files > 0
      ? `有 ${invalidBase64Files} 个附件无法严格解码，建议从原设备重新导出附件包。`
      : null,
    sizeMismatchFiles > 0
      ? `有 ${sizeMismatchFiles} 个附件声明大小与实际内容不一致，恢复后可能污染文件元数据。`
      : null,
    hashMismatchFiles > 0
      ? `有 ${hashMismatchFiles} 个附件 SHA-256 指纹不一致，内容可能被替换或损坏。`
      : null,
    largestDecodedFile && largestDecodedFile.decodedSize >= LARGE_ATTACHMENT_BYTES
      ? `最大附件 ${largestDecodedFile.filename} 约 ${formatBytes(largestDecodedFile.decodedSize)}，恢复前确认本地附件目录空间。`
      : null,
    invalidBase64Files === 0 &&
    sizeMismatchFiles === 0 &&
    hashMismatchFiles === 0
      ? "内容自检通过，可以继续按恢复计划执行。"
      : null,
  ].filter((item): item is string => Boolean(item));

  return {
    schema: "yurritime.attachmentPackageIntegrity.v1",
    ...status,
    totalFiles: files.length,
    validFiles,
    invalidBase64Files,
    sizeMismatchFiles,
    hashMismatchFiles,
    declaredBytes: files.reduce((sum, file) => sum + file.declaredSize, 0),
    decodedBytes: files.reduce(
      (sum, file) => sum + (file.decodedSize ?? 0),
      0
    ),
    largestDecodedFile: largestDecodedFile
      ? {
          filename: largestDecodedFile.filename,
          size: largestDecodedFile.decodedSize,
        }
      : null,
    files,
    advice,
  };
}
