import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import {
  adminProcedure,
  publicProcedure,
  protectedProcedure,
  router,
} from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { rewriteStoredFileUrls, storageDelete, storagePut } from "./storage";
import { nanoid } from "nanoid";
import { ENV } from "./_core/env";
import {
  aiConfigMutationInputSchema,
  aiProviderConfigImportModeSchema,
  aiConfigTestInputSchema,
  aiPreviewSchema,
  learningAutomationRecommendationApplyInputSchema,
  learningAutomationRecommendationUndoInputSchema,
  learningGovernanceActionResolutionInputSchema,
  learningPlanActivationInputSchema,
  learningPlanApprovalInputSchema,
  learningPlanGenerationInputSchema,
  learningPlanReplayInputSchema,
  learningPlanUndoInputSchema,
} from "../shared/ai";
import { automationRulesInputSchema } from "../shared/automation";

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;
const MAX_UPLOAD_BASE64_CHARS = Math.ceil(MAX_UPLOAD_BYTES / 3) * 4;
const STRICT_BASE64_RE =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

let aiModulePromise: Promise<typeof import("./ai")> | null = null;
let automationModulePromise: Promise<typeof import("./automation")> | null =
  null;

function getSafeUploadExtension(filename: string) {
  const basename = filename.replace(/\\/g, "/").split("/").pop() ?? "";
  const dotIndex = basename.lastIndexOf(".");
  if (dotIndex === -1 || dotIndex === basename.length - 1) {
    return "bin";
  }

  const ext = basename.slice(dotIndex + 1).toLowerCase();
  return /^[a-z0-9_-]{1,24}$/.test(ext) ? ext : "bin";
}

function normalizeUploadMimeType(mimeType: string) {
  const normalized = mimeType.trim();
  return normalized.length > 0 ? normalized : "application/octet-stream";
}

function decodeStrictUploadBase64(input: { base64Data: string; size: number }) {
  if (input.base64Data.length > MAX_UPLOAD_BASE64_CHARS) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "文件过大：请上传 30MB 以内的文件",
    });
  }

  if (input.base64Data.length > 0 && !STRICT_BASE64_RE.test(input.base64Data)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "上传文件内容不是合法的 base64",
    });
  }

  const buffer = Buffer.from(input.base64Data, "base64");
  if (buffer.length !== input.size) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "上传文件大小与内容不一致",
    });
  }

  if (buffer.toString("base64") !== input.base64Data) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "上传文件内容不是规范 base64",
    });
  }

  return buffer;
}

function parseProblemTags(value: string | null) {
  if (!value) return [] as string[];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function parseStringArray(value: string | null) {
  if (!value) return [] as string[];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function getAiModule() {
  if (!aiModulePromise) {
    aiModulePromise = import("./ai");
  }
  return aiModulePromise;
}

function getAutomationModule() {
  if (!automationModulePromise) {
    automationModulePromise = import("./automation");
  }
  return automationModulePromise;
}

async function withAi<T>(
  callback: (aiModule: typeof import("./ai")) => Promise<T> | T
) {
  const aiModule = await getAiModule();
  return callback(aiModule);
}

async function withAutomation<T>(
  callback: (
    automationModule: typeof import("./automation")
  ) => Promise<T> | T
) {
  const automationModule = await getAutomationModule();
  return callback(automationModule);
}

export const appRouter = router({
  system: systemRouter,

  dataSafety: router({
    exportMine: protectedProcedure.mutation(async ({ ctx }) => {
      if (!ENV.useLocalServerData) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Data safety tools are currently available in local server mode only",
        });
      }

      return db.exportUserData(ctx.user.id);
    }),
    currentUserImportCounts: protectedProcedure.query(async ({ ctx }) => {
      if (!ENV.useLocalServerData) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Data safety tools are currently available in local server mode only",
        });
      }

      return db.getUserImportCounts(ctx.user.id);
    }),
    importMine: protectedProcedure
      .input(
        z.object({
          payload: z.any(),
          mode: z.enum(["merge", "replace"]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Data safety tools are currently available in local server mode only",
          });
        }

        db.validateUserDataImportPayload(input.payload);
        const preImportBackup = await db.createLocalBackup("pre-import");
        const result = await db.importUserData(
          ctx.user.id,
          input.payload,
          input.mode
        );
        return {
          ...result,
          mode: input.mode,
          importedAt: new Date().toISOString(),
          preImportBackup,
        };
      }),
    listBackups: adminProcedure.query(async () => {
      if (!ENV.useLocalServerData) return [];
      return db.listLocalBackups();
    }),
    auditBackups: adminProcedure.mutation(async () => {
      if (!ENV.useLocalServerData) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Local backups are only available in local server mode",
        });
      }

      return db.auditLocalBackups();
    }),
    inspectBackup: adminProcedure
      .input(z.object({ filename: z.string().min(1) }))
      .query(async ({ input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Local backups are only available in local server mode",
          });
        }

        return db.inspectLocalBackup(input.filename);
      }),
    exportBackup: adminProcedure
      .input(z.object({ filename: z.string().min(1) }))
      .mutation(async ({ input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Local backups are only available in local server mode",
          });
        }

        return db.exportLocalBackupPayload(input.filename);
      }),
    importBackup: adminProcedure
      .input(
        z.object({
          payload: z.any(),
          label: z.string().max(80).optional(),
        })
      )
      .mutation(async ({ input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Local backups are only available in local server mode",
          });
        }

        return db.importLocalBackupPayload(input.payload, input.label);
      }),
    createBackup: adminProcedure
      .input(z.object({ label: z.string().max(80).optional() }).optional())
      .mutation(async ({ input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Local backups are only available in local server mode",
          });
        }
        return db.createLocalBackup(input?.label);
      }),
    deleteBackup: adminProcedure
      .input(z.object({ filename: z.string().min(1) }))
      .mutation(async ({ input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Local backups are only available in local server mode",
          });
        }

        return db.deleteLocalBackup(input.filename);
      }),
    restoreBackup: adminProcedure
      .input(z.object({ filename: z.string().min(1) }))
      .mutation(async ({ input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Local backups are only available in local server mode",
          });
        }

        await db.createLocalBackup("pre-restore");
        await db.restoreLocalBackup(input.filename);
        return { success: true } as const;
      }),
  }),

  auth: router({
    mode: publicProcedure.query(() => ({
      localServerMode: ENV.useLocalServerData,
    })),
    me: publicProcedure.query(opts => opts.ctx.user),
    localUsers: publicProcedure.query(async () => {
      if (!ENV.useLocalServerData) return [];
      return db.listLocalAuthUsers();
    }),
    localRegister: publicProcedure
      .input(
        z.object({
          username: z.string().min(3).max(32),
          name: z.string().trim().min(1).max(64).optional(),
          password: z.string().min(6).max(128),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Local multi-user auth is only available in local server mode",
          });
        }

        const { token, user } = await db.registerLocalAuthUser(input);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });
        return { user };
      }),
    localLogin: publicProcedure
      .input(
        z.object({
          username: z.string().min(3).max(32),
          password: z.string().min(6).max(128),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ENV.useLocalServerData) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Local multi-user auth is only available in local server mode",
          });
        }

        const { token, user } = await db.loginLocalAuthUser(input);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });
        return { user };
      }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      if (ENV.useLocalServerData) {
        await db.logoutLocalRequest(ctx.req);
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  ai: router({
    getConfig: protectedProcedure.query(({ ctx }) =>
      withAi(ai => ai.getAiConfigState(ctx.user.id))
    ),
    exportConfigPackage: protectedProcedure
      .input(z.object({ includeSecrets: z.boolean().optional() }).optional())
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.exportAiProviderConfigPackage(ctx.user.id, {
          includeSecrets: input?.includeSecrets,
          })
        )
      ),
    importConfigPackage: protectedProcedure
      .input(
        z.object({
          payload: z.any(),
          mode: aiProviderConfigImportModeSchema.default("replace"),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.importAiProviderConfigPackage(
            ctx.user.id,
            input.payload,
            input.mode
          )
        )
      ),
    setConfig: protectedProcedure
      .input(aiConfigMutationInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.saveAiConfig(ctx.user.id, input))
      ),
    testConnection: protectedProcedure
      .input(aiConfigTestInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.testAiConnection(ctx.user.id, input))
      ),
    listRuns: protectedProcedure.query(({ ctx }) =>
      withAi(ai => ai.listAiRuns(ctx.user.id))
    ),
    previewInbox: protectedProcedure
      .input(
        z.object({
          text: z.string().trim().min(1).max(4000),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.createAiPreviewFromText(ctx.user.id, input.text))
      ),
    previewFileRecords: protectedProcedure
      .input(
        z.object({
          fileId: z.number().int().positive(),
          prompt: z.string().trim().max(1000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.createAiPreviewFromFile(ctx.user.id, input))
      ),
    updatePreviewRun: protectedProcedure
      .input(
        z.object({
          runId: z.string().min(1).max(64),
          preview: aiPreviewSchema,
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.updateAiPreviewRun(ctx.user.id, input.runId, input.preview)
        )
      ),
    generateReview: protectedProcedure
      .input(
        z.object({
          period: z.enum(["week", "month"]),
          focus: z.string().trim().max(500).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.generateAiReview(ctx.user.id, input))
      ),
    generatePlan: protectedProcedure
      .input(
        z.object({
          goal: z.string().trim().min(1).max(2000),
          horizon: z.enum(["day", "week"]),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.generateAiPlan(ctx.user.id, input))
      ),
    askMemory: protectedProcedure
      .input(
        z.object({
          question: z.string().trim().min(1).max(2000),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.askAiMemoryQuestion(ctx.user.id, input.question))
      ),
    generateAlerts: protectedProcedure.mutation(({ ctx }) =>
      withAi(ai => ai.generateAiAlerts(ctx.user.id))
    ),
    analyzeFile: protectedProcedure
      .input(
        z.object({
          fileId: z.number().int().positive(),
          prompt: z.string().trim().max(1000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.analyzeAiFile(ctx.user.id, input))
      ),
    askFileQuestion: protectedProcedure
      .input(
        z.object({
          fileId: z.number().int().positive(),
          question: z.string().trim().min(1).max(2000),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.askAiFileQuestion(ctx.user.id, input))
      ),
    runFileWorkflow: protectedProcedure
      .input(
        z.object({
          fileId: z.number().int().positive(),
          prompt: z.string().trim().max(1000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.runAiFileWorkflow(ctx.user.id, input))
      ),
    runWorkflow: protectedProcedure
      .input(
        z.object({
          objective: z.string().trim().min(1).max(2000),
          period: z.enum(["week", "month"]),
          horizon: z.enum(["day", "week"]),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.runAiWorkflow(ctx.user.id, input))
      ),
    getLearningCenter: protectedProcedure.query(({ ctx }) =>
      withAi(ai => ai.getLearningCenterState(ctx.user.id))
    ),
    generateLearningPlanDraft: protectedProcedure
      .input(learningPlanGenerationInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.generateLearningPlanDraft(ctx.user.id, input))
      ),
    approveLearningPlanDraft: protectedProcedure
      .input(learningPlanApprovalInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.approveLearningPlanDraft(ctx.user.id, input))
      ),
    activateLearningPlanDraft: protectedProcedure
      .input(learningPlanActivationInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.activateLearningPlanDraft(ctx.user.id, input))
      ),
    replayLearningPlanDraft: protectedProcedure
      .input(learningPlanReplayInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.replayLearningPlanDraft(ctx.user.id, input))
      ),
    undoLearningPlanActivation: protectedProcedure
      .input(learningPlanUndoInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.undoLearningPlanActivation(ctx.user.id, input))
      ),
    applyLearningAutomationRecommendation: protectedProcedure
      .input(learningAutomationRecommendationApplyInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.applyLearningAutomationRecommendation(ctx.user.id, input)
        )
      ),
    undoLearningAutomationRecommendation: protectedProcedure
      .input(learningAutomationRecommendationUndoInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.undoLearningAutomationRecommendation(ctx.user.id, input)
        )
      ),
    resolveLearningGovernanceAction: protectedProcedure
      .input(learningGovernanceActionResolutionInputSchema)
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.resolveLearningGovernanceAction(ctx.user.id, input)
        )
      ),
    confirmRun: protectedProcedure
      .input(
        z.object({
          runId: z.string().min(1).max(64),
          selectedOperationIndexes: z
            .array(z.number().int().min(0).max(23))
            .max(24)
            .optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai =>
          ai.confirmAiRun(
            ctx.user.id,
            input.runId,
            input.selectedOperationIndexes
          )
        )
      ),
    confirmRunsBatch: protectedProcedure
      .input(
        z.object({
          runIds: z.array(z.string().min(1).max(64)).min(1).max(24),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.confirmAiRunsBatch(ctx.user.id, input))
      ),
    undoRun: protectedProcedure
      .input(z.object({ runId: z.string().min(1).max(64) }))
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.undoAiRun(ctx.user.id, input.runId))
      ),
    saveRunAsRecord: protectedProcedure
      .input(
        z.object({
          runId: z.string().min(1).max(64),
          title: z.string().trim().max(256).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.saveAiRunAsRecord(ctx.user.id, input))
      ),
    saveRunsAsRecordsBatch: protectedProcedure
      .input(
        z.object({
          runIds: z.array(z.string().min(1).max(64)).min(1).max(24),
        })
      )
      .mutation(({ ctx, input }) =>
        withAi(ai => ai.saveAiRunsAsRecordsBatch(ctx.user.id, input))
      ),
  }),

  // ===== Contest Routes =====
  contest: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const contests = await db.getContests(ctx.user.id);
      return contests.map(contest => ({
        ...contest,
        notes: contest.notes ?? "",
      }));
    }),
    add: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          platform: z.string(),
          type: z.string(),
          solved: z.number(),
          ratingBefore: z.number(),
          ratingAfter: z.number(),
          ratingChange: z.number(),
          notes: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        db.addContest({
          ...input,
          userId: ctx.user.id,
          notes: input.notes ?? null,
        })
      ),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          date: z.string(),
          platform: z.string(),
          type: z.string(),
          solved: z.number(),
          ratingBefore: z.number(),
          ratingAfter: z.number(),
          ratingChange: z.number(),
          notes: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) => {
        const { id, ...updates } = input;
        return db.updateContest(id, ctx.user.id, {
          ...updates,
          notes: updates.notes ?? null,
        });
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) => db.deleteContest(input.id, ctx.user.id)),
  }),

  // ===== Problem Routes =====
  problem: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const problems = await db.getProblems(ctx.user.id);
      return problems.map(problem => ({
        ...problem,
        link: problem.link ?? "",
        notes: problem.notes ?? "",
        tags: parseProblemTags(problem.tags),
      }));
    }),
    add: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          title: z.string(),
          link: z.string().optional(),
          difficulty: z.number(),
          tags: z.array(z.string()),
          status: z.string(),
          notes: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        db.addProblem({
          ...input,
          userId: ctx.user.id,
          tags: JSON.stringify(input.tags),
          link: input.link ?? null,
          notes: input.notes ?? null,
        })
      ),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          date: z.string(),
          title: z.string(),
          link: z.string().optional(),
          difficulty: z.number(),
          tags: z.array(z.string()),
          status: z.string(),
          notes: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) => {
        const { id, ...updates } = input;
        return db.updateProblem(id, ctx.user.id, {
          ...updates,
          tags: JSON.stringify(updates.tags),
          link: updates.link ?? null,
          notes: updates.notes ?? null,
        });
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) => db.deleteProblem(input.id, ctx.user.id)),
  }),

  // ===== Custom Record Routes =====
  customRecord: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const records = await db.getCustomRecords(ctx.user.id);
      return records.map(record => ({
        ...record,
        unit: record.unit ?? "",
        notes: record.notes ?? "",
        tags: parseStringArray(record.tags),
      }));
    }),
    add: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          recordType: z.string().min(1).max(64),
          title: z.string().min(1).max(256),
          value: z.number().nullable().optional(),
          unit: z.string().max(32).optional(),
          tags: z.array(z.string()).optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        db.addCustomRecord({
          ...input,
          userId: ctx.user.id,
          value: input.value ?? null,
          unit: input.unit?.trim() || null,
          tags: JSON.stringify(input.tags ?? []),
          notes: input.notes ?? null,
        })
      ),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          date: z.string(),
          recordType: z.string().min(1).max(64),
          title: z.string().min(1).max(256),
          value: z.number().nullable().optional(),
          unit: z.string().max(32).optional(),
          tags: z.array(z.string()).optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) => {
        const { id, ...updates } = input;
        return db.updateCustomRecord(id, ctx.user.id, {
          ...updates,
          value: updates.value ?? null,
          unit: updates.unit?.trim() || null,
          tags: JSON.stringify(updates.tags ?? []),
          notes: updates.notes ?? null,
        });
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) =>
        db.deleteCustomRecord(input.id, ctx.user.id)
      ),
  }),

  // ===== Daily Goal Routes =====
  dailyGoal: router({
    list: protectedProcedure.query(({ ctx }) => db.getDailyGoals(ctx.user.id)),
    set: protectedProcedure
      .input(z.object({ date: z.string(), target: z.number() }))
      .mutation(({ ctx, input }) =>
        db.upsertDailyGoal(ctx.user.id, input.date, input.target)
      ),
    increment: protectedProcedure
      .input(z.object({ date: z.string() }))
      .mutation(({ ctx, input }) =>
        db.incrementDailyGoalCompleted(ctx.user.id, input.date)
      ),
  }),

  // ===== Schedule Block Routes =====
  schedule: router({
    list: protectedProcedure.query(({ ctx }) =>
      db.getScheduleBlocks(ctx.user.id)
    ),
    add: protectedProcedure
      .input(
        z.object({
          title: z.string(),
          category: z.string(),
          dayOfWeek: z.number(),
          startHour: z.number(),
          startMinute: z.number(),
          endHour: z.number(),
          endMinute: z.number(),
          color: z.string(),
        })
      )
      .mutation(({ ctx, input }) =>
        db.addScheduleBlock({ ...input, userId: ctx.user.id })
      ),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          title: z.string().optional(),
          category: z.string().optional(),
          dayOfWeek: z.number().optional(),
          startHour: z.number().optional(),
          startMinute: z.number().optional(),
          endHour: z.number().optional(),
          endMinute: z.number().optional(),
          color: z.string().optional(),
        })
      )
      .mutation(({ ctx, input }) => {
        const { id, ...updates } = input;
        return db.updateScheduleBlock(id, ctx.user.id, updates);
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) =>
        db.deleteScheduleBlock(input.id, ctx.user.id)
      ),
  }),

  // ===== Pomodoro Session Routes =====
  pomodoro: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const sessions = await db.getPomodoroSessions(ctx.user.id);
      return sessions.map(session => ({
        ...session,
        taskNote: session.taskNote ?? "",
      }));
    }),
    add: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          startTime: z.string(),
          duration: z.number(),
          category: z.string(),
          taskNote: z.string().optional(),
          completed: z.boolean(),
        })
      )
      .mutation(({ ctx, input }) =>
        db.addPomodoroSession({
          ...input,
          userId: ctx.user.id,
          taskNote: input.taskNote ?? null,
        })
      ),
  }),

  // ===== Sleep Record Routes =====
  sleep: router({
    list: protectedProcedure.query(({ ctx }) =>
      db.getSleepRecords(ctx.user.id)
    ),
    add: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          bedTime: z.string(),
          wakeTime: z.string(),
          napMinutes: z.number(),
          quality: z.number(),
        })
      )
      .mutation(({ ctx, input }) =>
        db.addSleepRecord({ ...input, userId: ctx.user.id })
      ),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          date: z.string(),
          bedTime: z.string(),
          wakeTime: z.string(),
          napMinutes: z.number(),
          quality: z.number(),
        })
      )
      .mutation(({ ctx, input }) => {
        const { id, ...updates } = input;
        return db.updateSleepRecord(id, ctx.user.id, updates);
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) =>
        db.deleteSleepRecord(input.id, ctx.user.id)
      ),
  }),

  // ===== File Storage Routes =====
  file: router({
    list: protectedProcedure.query(async ({ ctx }) =>
      rewriteStoredFileUrls(await db.getUserFiles(ctx.user.id))
    ),
    upload: protectedProcedure
      .input(
        z.object({
          filename: z.string().min(1).max(255),
          base64Data: z.string().max(MAX_UPLOAD_BASE64_CHARS),
          mimeType: z.string().max(120),
          size: z.number().int().min(0).max(MAX_UPLOAD_BYTES),
          category: z.string().optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const buffer = decodeStrictUploadBase64(input);
        const ext = getSafeUploadExtension(input.filename);
        const fileKey = `${ctx.user.id}-files/${nanoid()}.${ext}`;
        const mimeType = normalizeUploadMimeType(input.mimeType);
        const { url } = await storagePut(fileKey, buffer, mimeType);
        const result = await db.addUserFile({
          userId: ctx.user.id,
          filename: input.filename,
          fileKey,
          url,
          mimeType,
          size: input.size,
          category: input.category ?? null,
          notes: input.notes ?? null,
        });
        return { id: result.id, url, fileKey };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const file = await db.getUserFileById(input.id, ctx.user.id);
        await db.deleteUserFile(input.id, ctx.user.id);
        if (file?.fileKey) {
          await storageDelete(file.fileKey).catch(() => undefined);
        }
        return { success: true } as const;
      }),
  }),

  automation: router({
    listRules: protectedProcedure.query(({ ctx }) =>
      withAutomation(automation => automation.listAutomationRules(ctx.user.id))
    ),
    saveRules: protectedProcedure
      .input(automationRulesInputSchema)
      .mutation(({ ctx, input }) =>
        withAutomation(automation =>
          automation.saveAutomationRules(ctx.user.id, input)
        )
      ),
    listJobs: protectedProcedure.query(({ ctx }) =>
      withAutomation(automation => automation.listAutomationJobs(ctx.user.id))
    ),
    listEvaluations: protectedProcedure.query(({ ctx }) =>
      withAutomation(automation =>
        automation.listAutomationEvaluations(ctx.user.id)
      )
    ),
    getDiagnostics: protectedProcedure.query(({ ctx }) =>
      withAutomation(automation =>
        automation.getAutomationDiagnostics(ctx.user.id)
      )
    ),
    runRuleNow: protectedProcedure
      .input(z.object({ ruleId: z.string().min(1).max(64) }))
      .mutation(({ ctx, input }) =>
        withAutomation(automation =>
          automation.enqueueAutomationRuleNow(ctx.user.id, input.ruleId)
        )
      ),
    tickNow: protectedProcedure.mutation(({ ctx }) =>
      withAutomation(automation =>
        automation.processAutomationForUser(
          ctx.user.id,
          new Date(),
          "manual-scan"
        )
      )
    ),
  }),

  // ===== User Settings Routes =====
  settings: router({
    get: protectedProcedure
      .input(z.object({ key: z.string() }))
      .query(({ ctx, input }) => db.getUserSetting(ctx.user.id, input.key)),
    set: protectedProcedure
      .input(z.object({ key: z.string(), value: z.string() }))
      .mutation(({ ctx, input }) =>
        db.setUserSetting(ctx.user.id, input.key, input.value)
      ),
  }),
});

export type AppRouter = typeof appRouter;
