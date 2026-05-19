import path from "node:path";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { authenticateIncomingRequest } from "./context";
import { getUploadsPublicRoot, storageGet } from "../storage";

function decodeUploadRequestPath(requestPath: string): string | null {
  const rawPath = requestPath.split("?")[0]?.replace(/^\/+/, "") ?? "";
  if (!rawPath) return null;

  try {
    return decodeURIComponent(rawPath);
  } catch {
    return null;
  }
}

export function getLocalUploadKeyFromRequestPath(
  requestPath: string
): string | null {
  const decodedPath = decodeUploadRequestPath(requestPath);
  if (!decodedPath) return null;

  const normalizedSeparators = decodedPath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");
  if (!normalizedSeparators || normalizedSeparators.includes("\0")) {
    return null;
  }

  const collapsedSeparators = normalizedSeparators.replace(/\/+/g, "/");
  const normalized = path.posix.normalize(collapsedSeparators);
  if (
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../") ||
    normalized.includes("/../") ||
    path.posix.isAbsolute(normalized)
  ) {
    return null;
  }

  if (normalized !== collapsedSeparators) {
    return null;
  }

  return normalized;
}

export async function canAccessLocalUpload(
  user: Pick<User, "id"> | null,
  requestPath: string
) {
  if (!user) return false;

  const uploadKey = getLocalUploadKeyFromRequestPath(requestPath);
  if (!uploadKey) return false;

  if (!uploadKey.startsWith(`${user.id}-files/`)) return false;

  return Boolean(await db.getUserFileByKey(uploadKey, user.id));
}

export async function requireLocalUploadAccess(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const user = await authenticateIncomingRequest(req);
  if (!user) {
    res.status(401).end();
    return;
  }

  if (!(await canAccessLocalUpload(user, req.path))) {
    res.status(403).end();
    return;
  }

  const uploads = getUploadsPublicRoot();
  if (uploads.driver !== "local") {
    const uploadKey = getLocalUploadKeyFromRequestPath(req.path);
    if (!uploadKey) {
      res.status(404).end();
      return;
    }

    try {
      const { url } = await storageGet(uploadKey);
      res.redirect(302, url);
    } catch {
      res.status(404).end();
    }
    return;
  }

  next();
}

export function registerUploadRoutes(app: Express, localDir?: string) {
  app.use("/uploads", requireLocalUploadAccess);
  if (localDir) {
    app.use(
      "/uploads",
      express.static(localDir, { dotfiles: "deny", fallthrough: false })
    );
  }
}

export const registerLocalUploadRoutes = registerUploadRoutes;
