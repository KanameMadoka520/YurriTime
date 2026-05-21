import { z } from "zod";
import { automationSystemHealthSchema } from "./automation";

export const systemServiceStatusSchema = z.enum([
  "ok",
  "degraded",
  "not-configured",
  "unknown",
]);
export type SystemServiceStatus = z.infer<typeof systemServiceStatusSchema>;

export const systemDatabaseHealthSchema = z.object({
  status: systemServiceStatusSchema.default("unknown"),
  mode: z.enum(["local-server", "database"]).default("local-server"),
  canConnect: z.boolean().nullable().default(null),
  checkedAt: z.string().nullable().default(null),
});
export type SystemDatabaseHealth = z.infer<typeof systemDatabaseHealthSchema>;

export const systemStorageHealthSchema = z.object({
  status: systemServiceStatusSchema.default("unknown"),
  driver: z.enum(["local", "forge", "s3"]).default("local"),
  writable: z.boolean().nullable().default(null),
  probeMode: z.enum(["filesystem", "configuration-only"]).default("filesystem"),
  checkedAt: z.string().nullable().default(null),
});
export type SystemStorageHealth = z.infer<typeof systemStorageHealthSchema>;

export const systemAiHealthSchema = z.object({
  status: systemServiceStatusSchema.default("not-configured"),
  checkedAt: z.string().nullable().default(null),
  enabledUsers: z.number().int().min(0).default(0),
  validConfigUsers: z.number().int().min(0).default(0),
  invalidConfigUsers: z.number().int().min(0).default(0),
  unverifiedUsers: z.number().int().min(0).default(0),
  connectionVerifiedUsers: z.number().int().min(0).default(0),
  workflowProvenUsers: z.number().int().min(0).default(0),
  degradedUsers: z.number().int().min(0).default(0),
  staleUsers: z.number().int().min(0).default(0),
  latestActivityAt: z.string().nullable().default(null),
});
export type SystemAiHealth = z.infer<typeof systemAiHealthSchema>;

export const systemServicesHealthSchema = z.object({
  status: systemServiceStatusSchema.default("unknown"),
  database: systemDatabaseHealthSchema,
  storage: systemStorageHealthSchema,
  ai: systemAiHealthSchema,
});
export type SystemServicesHealth = z.infer<typeof systemServicesHealthSchema>;

export const systemLocalAccessAddressSchema = z.object({
  label: z.string().trim().min(1),
  url: z.string().trim().min(1),
  host: z.string().trim().min(1),
  port: z.number().int().positive().nullable().default(null),
  family: z.enum(["IPv4", "IPv6"]).default("IPv4"),
  scope: z.enum(["loopback", "lan", "current"]).default("lan"),
  secureContext: z.boolean().default(false),
});
export type SystemLocalAccessAddress = z.infer<
  typeof systemLocalAccessAddressSchema
>;

export const systemLocalAccessInfoSchema = z.object({
  currentOrigin: z.string().trim().min(1),
  currentHost: z.string().trim().min(1),
  protocol: z.enum(["http", "https"]).default("http"),
  port: z.number().int().positive().nullable().default(null),
  secureContext: z.boolean().default(false),
  serviceWorkerLikelyAvailable: z.boolean().default(false),
  loopbackUrl: z.string().trim().min(1),
  lanUrls: z.array(systemLocalAccessAddressSchema).default([]),
  warnings: z.array(z.string().trim().min(1)).default([]),
});
export type SystemLocalAccessInfo = z.infer<
  typeof systemLocalAccessInfoSchema
>;

export const systemLocalRuntimeInfoSchema = z.object({
  localServerMode: z.boolean().default(false),
  storageDriver: z.enum(["local", "forge", "s3"]).default("local"),
  dataFile: z.string().trim().min(1).nullable().default(null),
  backupDir: z.string().trim().min(1).nullable().default(null),
  uploadsDir: z.string().trim().min(1).nullable().default(null),
  notes: z.array(z.string().trim().min(1)).default([]),
});
export type SystemLocalRuntimeInfo = z.infer<
  typeof systemLocalRuntimeInfoSchema
>;

export const publicSystemHealthSchema = z.object({
  ok: z.literal(true),
  serverTime: z.string(),
  automation: automationSystemHealthSchema,
  services: systemServicesHealthSchema,
});
export type PublicSystemHealth = z.infer<typeof publicSystemHealthSchema>;
