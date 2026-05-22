import fs from "node:fs";
import path from "node:path";
import { ENV } from "./_core/env";
import {
  systemStorageHealthSchema,
  type SystemStorageHealth,
} from "../shared/system";

type StorageConfig = { baseUrl: string; apiKey: string };

type S3StorageConfig = {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string | null;
  publicBaseUrl: string | null;
  forcePathStyle: boolean;
};

type StorageDriver = "forge" | "local" | "s3";

type S3Sdk = {
  DeleteObjectCommand: typeof import("@aws-sdk/client-s3").DeleteObjectCommand;
  GetObjectCommand: typeof import("@aws-sdk/client-s3").GetObjectCommand;
  PutObjectCommand: typeof import("@aws-sdk/client-s3").PutObjectCommand;
  S3Client: typeof import("@aws-sdk/client-s3").S3Client;
  getSignedUrl: typeof import("@aws-sdk/s3-request-presigner").getSignedUrl;
};

let s3SdkPromise: Promise<S3Sdk> | null = null;

function getStorageConfig(): StorageConfig {
  const baseUrl = ENV.forgeApiUrl;
  const apiKey = ENV.forgeApiKey;

  if (!baseUrl || !apiKey) {
    throw new Error(
      "Storage proxy credentials missing: set BUILT_IN_FORGE_API_URL and BUILT_IN_FORGE_API_KEY"
    );
  }

  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

function hasS3Config() {
  return Boolean(
    ENV.s3Bucket &&
      ENV.s3Region &&
      ENV.s3AccessKeyId &&
      ENV.s3SecretAccessKey
  );
}

function getS3StorageConfig(): S3StorageConfig {
  if (!hasS3Config()) {
    throw new Error(
      "S3 storage configuration missing: set S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY"
    );
  }

  return {
    bucket: ENV.s3Bucket,
    region: ENV.s3Region,
    accessKeyId: ENV.s3AccessKeyId,
    secretAccessKey: ENV.s3SecretAccessKey,
    endpoint: ENV.s3Endpoint ? ENV.s3Endpoint.replace(/\/+$/, "") : null,
    publicBaseUrl: ENV.s3PublicBaseUrl
      ? ENV.s3PublicBaseUrl.replace(/\/+$/, "")
      : null,
    forcePathStyle: ENV.s3ForcePathStyle,
  };
}

async function getS3Sdk(): Promise<S3Sdk> {
  if (!s3SdkPromise) {
    s3SdkPromise = Promise.all([
      import("@aws-sdk/client-s3"),
      import("@aws-sdk/s3-request-presigner"),
    ]).then(([clientS3, presigner]) => ({
      DeleteObjectCommand: clientS3.DeleteObjectCommand,
      GetObjectCommand: clientS3.GetObjectCommand,
      PutObjectCommand: clientS3.PutObjectCommand,
      S3Client: clientS3.S3Client,
      getSignedUrl: presigner.getSignedUrl,
    }));
  }
  return s3SdkPromise;
}

async function createS3Client(config: S3StorageConfig) {
  const { S3Client } = await getS3Sdk();
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint ?? undefined,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

function getStorageDriver(): StorageDriver {
  const configuredForge = Boolean(ENV.forgeApiUrl && ENV.forgeApiKey);
  const configuredS3 = hasS3Config();
  const forced = process.env.STORAGE_DRIVER;
  if (forced === "forge") return "forge";
  if (forced === "s3") return "s3";
  if (forced === "local") return "local";
  if (configuredForge) return "forge";
  if (configuredS3) return "s3";
  return "local";
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function assertSafeKey(relKey: string): string {
  const key = normalizeKey(relKey).replace(/\\/g, "/");
  const normalized = path.posix.normalize(key);
  if (
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../") ||
    normalized.includes("/../")
  ) {
    throw new Error(`Unsafe storage key: ${relKey}`);
  }
  return normalized.replace(/^\/+/, "");
}

function buildStoredUploadUrl(relKey: string) {
  return `/uploads/${assertSafeKey(relKey)}`;
}

function buildUploadUrl(baseUrl: string, relKey: string): URL {
  const url = new URL("v1/storage/upload", ensureTrailingSlash(baseUrl));
  url.searchParams.set("path", normalizeKey(relKey));
  return url;
}

async function buildDownloadUrl(
  baseUrl: string,
  relKey: string,
  apiKey: string
): Promise<string> {
  const downloadApiUrl = new URL(
    "v1/storage/downloadUrl",
    ensureTrailingSlash(baseUrl)
  );
  downloadApiUrl.searchParams.set("path", normalizeKey(relKey));
  const response = await fetch(downloadApiUrl, {
    method: "GET",
    headers: buildAuthHeaders(apiKey),
  });
  return (await response.json()).url;
}

function getLocalUploadsRoot(): string {
  const configured = process.env.LOCAL_UPLOAD_DIR;
  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), "data", "uploads");
}

function resolveLocalUploadPath(relKey: string): string {
  return path.join(getLocalUploadsRoot(), assertSafeKey(relKey));
}

function toFormData(
  data: Buffer | Uint8Array | string,
  contentType: string,
  fileName: string
): FormData {
  const blob =
    typeof data === "string"
      ? new Blob([data], { type: contentType })
      : new Blob([data as BlobPart], { type: contentType });
  const form = new FormData();
  form.append("file", blob, fileName || "file");
  return form;
}

function buildAuthHeaders(apiKey: string): HeadersInit {
  return { Authorization: `Bearer ${apiKey}` };
}

async function storagePutForge(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType: string
) {
  const { baseUrl, apiKey } = getStorageConfig();
  const key = assertSafeKey(relKey);
  const uploadUrl = buildUploadUrl(baseUrl, key);
  const formData = toFormData(data, contentType, key.split("/").pop() ?? key);
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: buildAuthHeaders(apiKey),
    body: formData,
  });

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(
      `Storage upload failed (${response.status} ${response.statusText}): ${message}`
    );
  }

  await response.json().catch(() => null);
  return { key, url: buildStoredUploadUrl(key) };
}

async function storagePutS3(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType: string
) {
  const config = getS3StorageConfig();
  const { PutObjectCommand } = await getS3Sdk();
  const client = await createS3Client(config);
  const key = assertSafeKey(relKey);
  const body =
    typeof data === "string" ? Buffer.from(data) : Buffer.from(data as Uint8Array);
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );
  return { key, url: buildStoredUploadUrl(key) };
}

async function storagePutLocal(
  relKey: string,
  data: Buffer | Uint8Array | string,
  _contentType: string
) {
  const key = assertSafeKey(relKey);
  const uploadsRoot = getLocalUploadsRoot();
  const absPath = path.join(uploadsRoot, key);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });

  const buffer =
    typeof data === "string" ? Buffer.from(data) : Buffer.from(data as Uint8Array);
  fs.writeFileSync(absPath, buffer);

  return { key, url: buildStoredUploadUrl(key) };
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const driver = getStorageDriver();
  if (driver === "forge") {
    return storagePutForge(relKey, data, contentType);
  }
  if (driver === "s3") {
    return storagePutS3(relKey, data, contentType);
  }
  return storagePutLocal(relKey, data, contentType);
}

async function storageGetS3(
  relKey: string
): Promise<{ key: string; url: string }> {
  const config = getS3StorageConfig();
  const key = assertSafeKey(relKey);
  if (config.publicBaseUrl) {
    return {
      key,
      url: `${config.publicBaseUrl}/${key}`,
    };
  }

  const { GetObjectCommand, getSignedUrl } = await getS3Sdk();
  const client = await createS3Client(config);
  const url = await getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
    { expiresIn: 3600 }
  );
  return { key, url };
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  const driver = getStorageDriver();
  const key = assertSafeKey(relKey);
  if (driver === "forge") {
    const { baseUrl, apiKey } = getStorageConfig();
    return {
      key,
      url: await buildDownloadUrl(baseUrl, key, apiKey),
    };
  }
  if (driver === "s3") {
    return storageGetS3(key);
  }
  return { key, url: buildStoredUploadUrl(key) };
}

async function storageDeleteS3(
  relKey: string
): Promise<{ key: string; deleted: boolean }> {
  const config = getS3StorageConfig();
  const { DeleteObjectCommand } = await getS3Sdk();
  const client = await createS3Client(config);
  const key = assertSafeKey(relKey);
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    })
  );
  return { key, deleted: true };
}

export async function storageDelete(
  relKey: string
): Promise<{ key: string; deleted: boolean }> {
  const driver = getStorageDriver();
  const key = assertSafeKey(relKey);
  if (driver === "forge") {
    return { key, deleted: false };
  }
  if (driver === "s3") {
    return storageDeleteS3(key);
  }

  const absPath = path.join(getLocalUploadsRoot(), key);
  try {
    fs.unlinkSync(absPath);
    return { key, deleted: true };
  } catch {
    return { key, deleted: false };
  }
}

export function getUploadsPublicRoot(): {
  driver: StorageDriver;
  localDir?: string;
} {
  const driver = getStorageDriver();
  if (driver === "local") {
    return { driver, localDir: getLocalUploadsRoot() };
  }
  return { driver };
}

export function getLocalUploadsRootPath(): string {
  return getLocalUploadsRoot();
}

export function getLocalUploadAbsolutePath(relKey: string): string {
  return resolveLocalUploadPath(relKey);
}

export function getStoredUploadUrl(relKey: string) {
  return buildStoredUploadUrl(relKey);
}

export function rewriteStoredFileUrls<
  T extends {
    fileKey: string;
    url: string;
  },
>(files: readonly T[]) {
  return files.map(file => ({
    ...file,
    url: buildStoredUploadUrl(file.fileKey),
  }));
}

export function getStorageSystemHealth(): SystemStorageHealth {
  const checkedAt = new Date().toISOString();
  const driver = getStorageDriver();

  if (driver === "forge" || driver === "s3") {
    return systemStorageHealthSchema.parse({
      status: "unknown",
      driver,
      writable: null,
      probeMode: "configuration-only",
      checkedAt,
    });
  }

  try {
    const uploadsRoot = getLocalUploadsRoot();
    fs.mkdirSync(uploadsRoot, { recursive: true });
    fs.accessSync(uploadsRoot, fs.constants.R_OK | fs.constants.W_OK);

    return systemStorageHealthSchema.parse({
      status: "ok",
      driver,
      writable: true,
      probeMode: "filesystem",
      checkedAt,
    });
  } catch (error) {
    console.warn("[Storage] Local uploads probe failed:", error);
    return systemStorageHealthSchema.parse({
      status: "degraded",
      driver,
      writable: false,
      probeMode: "filesystem",
      checkedAt,
    });
  }
}
