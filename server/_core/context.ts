import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { ENV } from "./env";
import { sdk } from "./sdk";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function authenticateIncomingRequest(
  req: CreateExpressContextOptions["req"]
): Promise<User | null> {
  let user: User | null = null;

  if (ENV.useLocalServerData) {
    user = await db.authenticateLocalRequest(req);
  } else {
    try {
      user = await sdk.authenticateRequest(req);
    } catch (error) {
      // Authentication is optional for public procedures.
      user = null;
    }
  }

  return user;
}

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  const user = await authenticateIncomingRequest(opts.req);

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
