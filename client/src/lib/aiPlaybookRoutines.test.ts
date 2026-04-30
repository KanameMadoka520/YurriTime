import { describe, expect, it, vi } from "vitest";
import { buildAiPlaybookActions } from "./aiActionRegistry";
import {
  AI_PLAYBOOK_ROUTINE_TEMPLATES,
  completeAiPlaybookRoutineStep,
  deleteAiPlaybookRoutine,
  duplicateAiPlaybookRoutine,
  findAiPlaybookRoutineLabelsForAction,
  getAiPlaybookRoutineCadenceLabel,
  getAiPlaybookRoutineCategoryLabel,
  getAiPlaybookRoutineHealthItems,
  getAiPlaybookRoutineMaintenancePlans,
  getAiPlaybookRoutineMaintenanceSignals,
  getAiPlaybookRoutineMomentum,
  getAiPlaybookRoutinePriorityLabel,
  getAiPlaybookRoutineProgressSummaries,
  getAiPlaybookRoutineScheduleItems,
  listAiPlaybookRoutineDiagnostics,
  listEnabledAiPlaybookRoutines,
  mergeAiPlaybookRoutines,
  moveAiPlaybookRoutine,
  parseAiPlaybookRoutineProgress,
  parseAiPlaybookRoutines,
  previewAiPlaybookRoutinesImport,
  resetAiPlaybookRoutineProgressForDate,
  serializeAiPlaybookRoutineProgress,
  serializeAiPlaybookRoutines,
  toggleAiPlaybookRoutine,
  toggleAiPlaybookRoutineArchived,
  upsertAiPlaybookRoutine,
} from "./aiPlaybookRoutines";

const NOW = "2026-04-30T10:00:00.000Z";
const LATER = "2026-04-30T11:00:00.000Z";
const VALID_IDS = ["quick-ai-memory", "quick-project-plan", "quick-ai-review"];

describe("aiPlaybookRoutines", () => {
  it("parses only valid routines and keeps action order", () => {
    const raw = JSON.stringify([
      {
        id: "routine-1",
        label: "  晨间启动  ",
        description: "  先趋势再规划  ",
        actionIds: [
          "quick-ai-memory",
          "missing-action",
          "quick-project-plan",
          "quick-ai-memory",
        ],
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: "routine-empty",
        label: "bad",
        actionIds: ["missing-action"],
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);

    expect(parseAiPlaybookRoutines(raw, { validIds: VALID_IDS })).toEqual([
      {
        id: "routine-1",
        label: "晨间启动",
        description: "先趋势再规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);
  });

  it("preserves metadata, duplicates routines, and hides archived routines from enabled lists", () => {
    const raw = JSON.stringify([
      {
        id: "routine-metadata",
        label: "晨间启动",
        description: "先趋势再规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
        enabled: true,
        category: "daily",
        cadence: "weekdays",
        priority: "high",
        archived: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: "routine-invalid-metadata",
        label: "坏元数据",
        description: "",
        actionIds: ["quick-ai-review"],
        enabled: true,
        category: "unknown",
        cadence: "hourly",
        priority: "urgent",
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);

    const parsed = parseAiPlaybookRoutines(raw, { validIds: VALID_IDS });
    expect(parsed[0]).toMatchObject({
      id: "routine-metadata",
      category: "daily",
      cadence: "weekdays",
      priority: "high",
      archived: true,
    });
    expect(parsed[1]).toEqual({
      id: "routine-invalid-metadata",
      label: "坏元数据",
      description: "",
      actionIds: ["quick-ai-review"],
      enabled: true,
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(getAiPlaybookRoutineCategoryLabel(parsed[0].category)).toBe("日常");
    expect(getAiPlaybookRoutineCadenceLabel(parsed[0].cadence)).toBe("工作日");
    expect(getAiPlaybookRoutinePriorityLabel(parsed[0].priority)).toBe(
      "高优先级"
    );
    expect(
      listEnabledAiPlaybookRoutines(parsed, buildAiPlaybookActions()).map(
        routine => routine.id
      )
    ).toEqual(["routine-invalid-metadata"]);

    const restored = toggleAiPlaybookRoutineArchived(
      parsed,
      "routine-metadata",
      {
        validIds: VALID_IDS,
        now: LATER,
      }
    );
    expect(restored[0]).toMatchObject({
      id: "routine-metadata",
      category: "daily",
      cadence: "weekdays",
      priority: "high",
      updatedAt: LATER,
    });
    expect(restored[0]).not.toHaveProperty("archived");

    const copied = duplicateAiPlaybookRoutine(parsed, "routine-metadata", {
      validIds: VALID_IDS,
      now: LATER,
    });
    expect(copied[0]).toMatchObject({
      label: "晨间启动 副本",
      actionIds: ["quick-ai-memory", "quick-project-plan"],
      enabled: true,
      category: "daily",
      cadence: "weekdays",
      priority: "high",
      createdAt: LATER,
      updatedAt: LATER,
    });
    expect(copied[0].id).not.toBe("routine-metadata");
    expect(copied[0]).not.toHaveProperty("archived");
  });

  it("upserts, serializes, toggles, and deletes routines safely", () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue(
      "12345678-1234-4234-9234-123456789abc"
    );

    const created = upsertAiPlaybookRoutine(
      [],
      {
        label: "晨间启动",
        description: "趋势和规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
      },
      { validIds: VALID_IDS, now: NOW }
    );

    expect(created).toEqual([
      {
        id: "ai-routine-molbbr40-12345678",
        label: "晨间启动",
        description: "趋势和规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);
    expect(serializeAiPlaybookRoutines(created, { validIds: VALID_IDS })).toBe(
      JSON.stringify(created)
    );

    const updated = upsertAiPlaybookRoutine(
      created,
      {
        id: created[0].id,
        label: "周复盘",
        description: "复盘后规划",
        actionIds: ["quick-ai-review", "quick-project-plan"],
        enabled: false,
      },
      { validIds: VALID_IDS, now: LATER }
    );

    expect(updated[0]).toMatchObject({
      id: created[0].id,
      label: "周复盘",
      actionIds: ["quick-ai-review", "quick-project-plan"],
      enabled: false,
      createdAt: NOW,
      updatedAt: LATER,
    });
    const withMetadata = upsertAiPlaybookRoutine(
      updated,
      {
        id: created[0].id,
        label: "周复盘",
        description: "复盘后规划",
        actionIds: ["quick-ai-review", "quick-project-plan"],
        enabled: true,
        category: "weekly",
        cadence: "weekly",
        priority: "high",
      },
      { validIds: VALID_IDS, now: LATER }
    );
    expect(withMetadata[0]).toMatchObject({
      category: "weekly",
      cadence: "weekly",
      priority: "high",
    });
    const clearedMetadata = upsertAiPlaybookRoutine(
      withMetadata,
      {
        id: created[0].id,
        label: "周复盘",
        description: "复盘后规划",
        actionIds: ["quick-ai-review", "quick-project-plan"],
        enabled: true,
        category: "",
        cadence: "",
        priority: "normal",
      },
      { validIds: VALID_IDS, now: LATER }
    );
    expect(clearedMetadata[0]).not.toHaveProperty("category");
    expect(clearedMetadata[0]).not.toHaveProperty("cadence");
    expect(clearedMetadata[0]).toMatchObject({ priority: "normal" });
    expect(
      toggleAiPlaybookRoutine(updated, created[0].id, {
        validIds: VALID_IDS,
        now: LATER,
      })[0]
    ).toMatchObject({ enabled: true, updatedAt: LATER });
    expect(
      deleteAiPlaybookRoutine(updated, created[0].id, {
        validIds: VALID_IDS,
      })
    ).toEqual([]);
  });

  it("previews imports, merges routines, exposes templates, and lists enabled routines", () => {
    const existing = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-existing",
          label: "趋势",
          description: "",
          actionIds: ["quick-ai-memory"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const incoming = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-imported",
          label: "项目",
          description: "",
          actionIds: ["quick-project-plan"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const preview = previewAiPlaybookRoutinesImport(JSON.stringify(incoming), {
      validIds: VALID_IDS,
    });

    expect(preview).toMatchObject({ status: "valid", routines: incoming });
    expect(
      previewAiPlaybookRoutinesImport("{bad", { validIds: VALID_IDS }).status
    ).toBe("invalid");
    expect(
      mergeAiPlaybookRoutines(existing, incoming, { validIds: VALID_IDS }).map(
        routine => routine.id
      )
    ).toEqual(["routine-imported", "routine-existing"]);
    expect(AI_PLAYBOOK_ROUTINE_TEMPLATES.map(template => template.id)).toEqual([
      "morning-start",
      "weekly-close",
      "file-triage",
    ]);
    expect(
      listEnabledAiPlaybookRoutines(
        mergeAiPlaybookRoutines(existing, incoming, { validIds: VALID_IDS }),
        buildAiPlaybookActions()
      ).map(routine => routine.actions.map(action => action.id))
    ).toEqual([["quick-project-plan"], ["quick-ai-memory"]]);
  });

  it("tracks routine step progress by local day without changing action hrefs", () => {
    const actions = buildAiPlaybookActions();
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-morning",
          label: "晨间启动",
          description: "",
          actionIds: ["quick-ai-memory", "quick-project-plan"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const enabledRoutines = listEnabledAiPlaybookRoutines(routines, actions);
    const progress = completeAiPlaybookRoutineStep(
      [],
      "routine-morning",
      "quick-ai-memory",
      {
        validIds: VALID_IDS,
        routines,
        now: "2026-04-30T08:30:00.000Z",
      }
    );

    expect(progress).toEqual([
      {
        routineId: "routine-morning",
        actionId: "quick-ai-memory",
        localDate: "2026-04-30",
        completedAt: "2026-04-30T08:30:00.000Z",
      },
    ]);
    expect(
      serializeAiPlaybookRoutineProgress(progress, {
        validIds: VALID_IDS,
        routines,
        now: "2026-04-30T09:00:00.000Z",
      })
    ).toBe(JSON.stringify(progress));
    expect(
      getAiPlaybookRoutineProgressSummaries(enabledRoutines, progress, {
        now: "2026-04-30T09:00:00.000Z",
      })[0]
    ).toMatchObject({
      completedActionIds: ["quick-ai-memory"],
      completedCount: 1,
      totalCount: 2,
      isComplete: false,
      nextAction: expect.objectContaining({ id: "quick-project-plan" }),
    });
    expect(
      resetAiPlaybookRoutineProgressForDate(progress, {
        routineId: "routine-morning",
        now: "2026-04-30T10:00:00.000Z",
        validIds: VALID_IDS,
        routines,
      })
    ).toEqual([]);
  });

  it("moves routines without changing action ids or href semantics", () => {
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-a",
          label: "A",
          description: "",
          actionIds: ["quick-ai-memory"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: "routine-b",
          label: "B",
          description: "",
          actionIds: ["quick-project-plan"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );

    expect(
      moveAiPlaybookRoutine(routines, "routine-b", "up", {
        validIds: VALID_IDS,
        now: LATER,
      }).map(routine => routine.id)
    ).toEqual(["routine-b", "routine-a"]);
    expect(
      moveAiPlaybookRoutine(routines, "routine-a", "up", {
        validIds: VALID_IDS,
        now: LATER,
      }).map(routine => routine.id)
    ).toEqual(["routine-a", "routine-b"]);
  });

  it("builds weekly routine momentum and streaks from completed steps", () => {
    const actions = buildAiPlaybookActions();
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-morning",
          label: "晨间启动",
          description: "",
          actionIds: ["quick-ai-memory", "quick-project-plan"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const enabledRoutines = listEnabledAiPlaybookRoutines(routines, actions);
    const progress = parseAiPlaybookRoutineProgress(
      JSON.stringify([
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-04-28",
          completedAt: "2026-04-28T08:00:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "quick-project-plan",
          localDate: "2026-04-28",
          completedAt: "2026-04-28T08:05:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-04-29",
          completedAt: "2026-04-29T08:00:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "quick-project-plan",
          localDate: "2026-04-29",
          completedAt: "2026-04-29T08:05:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-04-30",
          completedAt: "2026-04-30T08:00:00.000Z",
        },
      ]),
      { validIds: VALID_IDS, routines, now: "2026-04-30T09:00:00.000Z" }
    );

    expect(
      getAiPlaybookRoutineMomentum(enabledRoutines, progress, {
        now: "2026-04-30T09:00:00.000Z",
        days: 3,
      })[0]
    ).toMatchObject({
      completedDays: 2,
      completionRate: 2 / 3,
      currentStreakDays: 0,
      bestStreakDays: 2,
      days: [
        { localDate: "2026-04-28", completedCount: 2, isComplete: true },
        { localDate: "2026-04-29", completedCount: 2, isComplete: true },
        { localDate: "2026-04-30", completedCount: 1, isComplete: false },
      ],
    });
  });

  it("builds due schedule items and maintenance signals without executing actions", () => {
    const actions = buildAiPlaybookActions();
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-weekly",
          label: "周复盘收束",
          description: "",
          actionIds: ["quick-ai-review"],
          enabled: true,
          cadence: "weekly",
          priority: "high",
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: "routine-weekday",
          label: "工作日规划",
          description: "",
          actionIds: ["quick-project-plan"],
          enabled: true,
          cadence: "weekdays",
          priority: "low",
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: "routine-manual",
          label: "按需问答",
          description: "",
          actionIds: ["quick-ai-memory"],
          enabled: true,
          cadence: "manual",
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: "routine-daily",
          label: "每日趋势",
          description: "",
          actionIds: ["quick-ai-memory"],
          enabled: true,
          cadence: "daily",
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const enabledRoutines = listEnabledAiPlaybookRoutines(routines, actions);
    const progress = parseAiPlaybookRoutineProgress(
      JSON.stringify([
        {
          routineId: "routine-daily",
          actionId: "quick-ai-memory",
          localDate: "2026-05-01",
          completedAt: "2026-05-01T08:00:00.000Z",
        },
      ]),
      { validIds: VALID_IDS, routines, now: "2026-05-01T10:00:00.000Z" }
    );
    const summaries = getAiPlaybookRoutineProgressSummaries(
      enabledRoutines,
      progress,
      { now: "2026-05-01T10:00:00.000Z" }
    );
    const scheduleItems = getAiPlaybookRoutineScheduleItems(summaries, {
      now: "2026-05-01T10:00:00.000Z",
    });

    expect(
      scheduleItems.map(item => [
        item.routine.id,
        item.dueState,
        item.dueLabel,
      ])
    ).toEqual([
      ["routine-weekly", "due", "今日应处理"],
      ["routine-weekday", "due", "今日应处理"],
      ["routine-manual", "manual", "手动按需"],
      ["routine-daily", "complete", "今日已完成"],
    ]);
    expect(scheduleItems[0].nextAction?.href).toContain("action=review");

    const momentum = getAiPlaybookRoutineMomentum(
      enabledRoutines,
      progress,
      { now: "2026-05-01T10:00:00.000Z", days: 7 }
    );
    const maintenanceSignals = getAiPlaybookRoutineMaintenanceSignals(
      scheduleItems,
      momentum
    );
    expect(
      maintenanceSignals.map(signal => [signal.routineId, signal.label])
    ).toContainEqual(["routine-weekly", "高优先级未开始"]);
    expect(
      maintenanceSignals.map(signal => [signal.routineId, signal.label])
    ).toContainEqual(["routine-weekday", "近期未完成"]);
  });

  it("scores routine health as read-only maintenance metadata", () => {
    const actions = buildAiPlaybookActions();
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-stable",
          label: "稳定例程",
          description: "",
          actionIds: ["quick-ai-memory"],
          enabled: true,
          cadence: "daily",
          priority: "normal",
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: "routine-stale",
          label: "停滞例程",
          description: "",
          actionIds: ["quick-project-plan"],
          enabled: true,
          cadence: "daily",
          priority: "high",
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: "routine-manual",
          label: "按需例程",
          description: "",
          actionIds: ["quick-ai-review"],
          enabled: true,
          cadence: "manual",
          priority: "low",
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const enabledRoutines = listEnabledAiPlaybookRoutines(routines, actions);
    const progress = parseAiPlaybookRoutineProgress(
      JSON.stringify(
        [
          "2026-04-27",
          "2026-04-28",
          "2026-04-29",
          "2026-04-30",
          "2026-05-01",
        ].map(localDate => ({
          routineId: "routine-stable",
          actionId: "quick-ai-memory",
          localDate,
          completedAt: `${localDate}T08:00:00.000Z`,
        }))
      ),
      {
        validIds: VALID_IDS,
        routines,
        now: "2026-05-01T10:00:00.000Z",
      }
    );
    const summaries = getAiPlaybookRoutineProgressSummaries(
      enabledRoutines,
      progress,
      { now: "2026-05-01T10:00:00.000Z" }
    );
    const scheduleItems = getAiPlaybookRoutineScheduleItems(summaries, {
      now: "2026-05-01T10:00:00.000Z",
    });
    const momentum = getAiPlaybookRoutineMomentum(
      enabledRoutines,
      progress,
      { now: "2026-05-01T10:00:00.000Z", days: 7 }
    );
    const maintenanceSignals = getAiPlaybookRoutineMaintenanceSignals(
      scheduleItems,
      momentum
    );
    const healthItems = getAiPlaybookRoutineHealthItems(
      scheduleItems,
      momentum,
      maintenanceSignals
    );
    const maintenancePlans = getAiPlaybookRoutineMaintenancePlans(
      healthItems,
      { includeStable: true }
    );
    const healthById = new Map(
      healthItems.map(item => [item.routine.id, item])
    );
    const stableHealth = healthById.get("routine-stable");
    const staleHealth = healthById.get("routine-stale");
    const manualHealth = healthById.get("routine-manual");
    const staleSchedule = scheduleItems.find(
      item => item.routine.id === "routine-stale"
    );

    expect(healthItems.map(item => item.routine.id)[0]).toBe("routine-stale");
    expect(stableHealth).toMatchObject({
      level: "excellent",
      levelLabel: "稳定运行",
    });
    expect(stableHealth?.score).toBeGreaterThanOrEqual(85);
    expect(staleHealth).toMatchObject({
      level: "stale",
      levelLabel: "建议精简",
    });
    expect(staleHealth?.reasons).toEqual(
      expect.arrayContaining(["今日应处理", "高优先级未开始", "近期未完成"])
    );
    expect(staleHealth?.suggestions.join(" ")).toContain("先完成今日下一步");
    expect(manualHealth?.suggestions.join(" ")).toContain(
      "手动例程适合按上下文保留"
    );
    expect(staleSchedule?.nextAction?.href).toContain("action=planning");
    expect(staleHealth).not.toHaveProperty("nextAction");
    expect(staleHealth).not.toHaveProperty("href");
    expect(maintenancePlans[0]).toMatchObject({
      routineId: "routine-stale",
      routineLabel: "停滞例程",
      severity: "critical",
      severityLabel: "高优先维护",
      action: "trim",
      actionLabel: "拆短或改手动",
    });
    expect(maintenancePlans[0].checklist.join(" ")).toContain(
      "保留 1-2 个最常用步骤"
    );
    expect(maintenancePlans.find(plan => plan.routineId === "routine-stable"))
      .toMatchObject({ severity: "stable", action: "keep" });
    expect(maintenancePlans[0]).not.toHaveProperty("nextAction");
    expect(maintenancePlans[0]).not.toHaveProperty("href");
  });

  it("counts a fully complete momentum window as the current streak", () => {
    const actions = buildAiPlaybookActions();
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-morning",
          label: "晨间启动",
          description: "",
          actionIds: ["quick-ai-memory"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const enabledRoutines = listEnabledAiPlaybookRoutines(routines, actions);
    const progress = parseAiPlaybookRoutineProgress(
      JSON.stringify([
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-04-29",
          completedAt: "2026-04-29T08:00:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-04-30",
          completedAt: "2026-04-30T08:00:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-05-01",
          completedAt: "2026-05-01T08:00:00.000Z",
        },
      ]),
      { validIds: VALID_IDS, routines, now: "2026-05-01T09:00:00.000Z" }
    );

    expect(
      getAiPlaybookRoutineMomentum(enabledRoutines, progress, {
        now: "2026-05-01T09:00:00.000Z",
        days: 3,
      })[0]
    ).toMatchObject({
      completedDays: 3,
      completionRate: 1,
      currentStreakDays: 3,
      bestStreakDays: 3,
    });
  });

  it("filters invalid progress and diagnoses routine action drift", () => {
    const actions = buildAiPlaybookActions();
    const routines = parseAiPlaybookRoutines(
      JSON.stringify([
        {
          id: "routine-morning",
          label: "晨间启动",
          description: "",
          actionIds: ["quick-ai-memory", "missing-action"],
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ])
    );
    const progress = parseAiPlaybookRoutineProgress(
      JSON.stringify([
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: "2026-04-30",
          completedAt: "2026-04-30T08:30:00.000Z",
        },
        {
          routineId: "routine-morning",
          actionId: "missing-action",
          localDate: "2026-04-30",
          completedAt: "2026-04-30T08:40:00.000Z",
        },
      ]),
      { validIds: VALID_IDS, routines, now: "2026-04-30T09:00:00.000Z" }
    );

    expect(progress.map(item => item.actionId)).toEqual(["quick-ai-memory"]);
    expect(listAiPlaybookRoutineDiagnostics(routines, actions)).toEqual([
      expect.objectContaining({
        routineId: "routine-morning",
        status: "warning",
        missingActionIds: ["missing-action"],
        availableActionCount: 1,
        totalActionCount: 2,
      }),
    ]);
    expect(
      findAiPlaybookRoutineLabelsForAction(
        "quick-ai-memory",
        listEnabledAiPlaybookRoutines(routines, actions)
      )
    ).toEqual(["晨间启动"]);
  });
});
