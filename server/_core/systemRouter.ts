import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./trpc";
import * as automation from "../automation";
import { buildSystemLocalAccessInfo } from "../localAccess";
import { buildSystemLocalRuntimeInfo } from "../localRuntime";
import * as systemHealth from "../systemHealth";
import {
  publicSystemHealthSchema,
  systemLocalAccessInfoSchema,
  systemLocalRuntimeInfoSchema,
} from "../../shared/system";

export const systemRouter = router({
  publicHealth: publicProcedure
    .input(
      z
        .object({
          timestamp: z.number().min(0, "timestamp cannot be negative"),
        })
        .optional()
    )
    .output(
      z.object({
        ok: z.literal(true),
        serverTime: z.string(),
      })
    )
    .query(async () => ({
      ok: true,
      serverTime: new Date().toISOString(),
    })),

  health: protectedProcedure
    .input(
      z
        .object({
          timestamp: z.number().min(0, "timestamp cannot be negative"),
        })
        .optional()
    )
    .output(publicSystemHealthSchema)
    .query(async () => {
      const [automationHealth, services] = await Promise.all([
        automation.getAutomationSystemHealth(),
        systemHealth.getServicesSystemHealth(),
      ]);

      return {
        ok: true,
        serverTime: new Date().toISOString(),
        automation: automationHealth,
        services,
      };
    }),

  localAccess: protectedProcedure
    .output(systemLocalAccessInfoSchema)
    .query(({ ctx }) =>
      buildSystemLocalAccessInfo({
        request: {
          protocol: ctx.req.protocol,
          host: ctx.req.headers.host,
          forwardedProto: ctx.req.headers["x-forwarded-proto"],
          forwardedHost: ctx.req.headers["x-forwarded-host"],
        },
      })
    ),

  localRuntime: protectedProcedure
    .output(systemLocalRuntimeInfoSchema)
    .query(() => buildSystemLocalRuntimeInfo()),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),
});
