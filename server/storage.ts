// Preconfigured storage helpers for Manus WebDev templates
// Uses the Biz-provided storage proxy (Authorization: Bearer <token>)

import fs from "node:fs";
import path from "node:path";
import { ENV } from "./_core/env";
import {
  systemStorageHealthSchema,
  type SystemStorageHealth,
} from "../shared/system";

type StorageConfig = { baseUrl: string; apiKey: string };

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

type StorageDriver = "forge" | "local";

function getStorageDriver(): StorageDriver {
  const configured = Boolean(ENV.forgeApiUrl && ENV.forgeApiKey);
  const forced = process.env.STORAGE_DRIVER;
  if (forced === "forge") return "forge";
  if (forced === "local") return "local";
  return configured ? "forge" : "local";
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
      : new Blob([data as any], { type: contentType });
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
  const url = (await response.json()).url;
  return { key, url };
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
    typeof data === "string"
      ? Buffer.from(data)
      : Buffer.from(data as any);
  fs.writeFileSync(absPath, buffer);

  const url = `/uploads/${key}`;
  return { key, url };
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
  return storagePutLocal(relKey, data, contentType);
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
  return { key, url: `/uploads/${key}` };
}

export async function storageDelete(
  relKey: string
): Promise<{ key: string; deleted: boolean }> {
  const driver = getStorageDriver();
  const key = assertSafeKey(relKey);
  if (driver === "forge") {
    // The built-in storage proxy does not expose a stable delete endpoint in this template.
    // Keep the DB metadata deletion behavior without hard-failing.
    return { key, deleted: false };
  }

  const uploadsRoot = getLocalUploadsRoot();
  const absPath = path.join(uploadsRoot, key);
  try {
    fs.unlinkSync(absPath);
    return { key, deleted: true };
  } catch {
    return { key, deleted: false };
  }
}

export function getUploadsPublicRoot(): { driver: StorageDriver; localDir?: string } {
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

export function getStorageSystemHealth(): SystemStorageHealth {
  const checkedAt = new Date().toISOString();
  const driver = getStorageDriver();

  if (driver === "forge") {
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
