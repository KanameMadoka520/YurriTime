import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";
import { sdk } from "./sdk";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

function getSafeRedirectPath(value: string | undefined): string {
  if (!value) return "/";
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//")) return "/";
  return value;
}

export function registerDevAuthRoutes(app: Express) {
  const enabled =
    process.env.DEV_LOGIN_ENABLED === "true" ||
    process.env.NODE_ENV === "development";

  if (!enabled) return;

  app.get("/api/dev/login", async (req: Request, res: Response) => {
    if (process.env.NODE_ENV === "production" && process.env.DEV_LOGIN_ENABLED !== "true") {
      res.status(404).end();
      return;
    }

    const openId = getQueryParam(req, "openId") ?? "local-dev";
    const name = getQueryParam(req, "name") ?? "Local Dev";
    const email = getQueryParam(req, "email") ?? null;
    const redirect = getSafeRedirectPath(getQueryParam(req, "redirect"));

    if (ENV.useLocalServerData) {
      res.redirect(302, redirect);
      return;
    }

    if (!ENV.cookieSecret) {
      res.status(500).json({
        error: "JWT_SECRET is required for /api/dev/login",
      });
      return;
    }

    const database = await db.getDb();
    if (!database) {
      res.status(500).json({
        error: "DATABASE_URL is required for /api/dev/login",
      });
      return;
    }

    await db.upsertUser({
      openId,
      name: name || null,
      email,
      loginMethod: "dev",
      lastSignedIn: new Date(),
    });

    const sessionToken = await sdk.createSessionToken(openId, { name });
    const cookieOptions = getSessionCookieOptions(req);
    res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
    res.redirect(302, redirect);
  });
}
