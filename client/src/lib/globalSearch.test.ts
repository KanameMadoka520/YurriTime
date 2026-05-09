import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  buildStructuredCustomRecordNotes,
  getStarterCustomRecordTemplates,
} from "./customRecordTemplates";
import { buildGlobalSearchSections } from "./globalSearch";

function createRun(id: string, feature = "review"): AiRunRecord {
  return {
    id,
    feature: feature as AiRunRecord["feature"],
    status: "completed",
    createdAt: "2026-04-12T12:00:00.000Z",
    updatedAt: "2026-04-12T12:00:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "week:睡眠波动",
    summary: "本周复盘总结",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: "建议下周把作息拉回 7 小时以上",
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
  };
}

describe("buildGlobalSearchSections", () => {
  it("returns recent sections when query is empty", () => {
    const sections = buildGlobalSearchSections({
      query: "",
      runs: [createRun("run_1")],
      aiRunLogPresets: [
        {
          id: "preset-plan-failed",
          label: "规划失败",
          sourceLabel: "计划生成",
          sourceType: "route-scope",
          pinned: true,
          usageCount: 3,
          lastOpenedAt: "2026-04-12T09:00:00.000Z",
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "planning",
          scope: "has-error",
          createdAt: "2026-04-12T09:00:00.000Z",
          updatedAt: "2026-04-12T09:00:00.000Z",
        },
      ],
      customRecords: [
        {
          id: 7,
          date: "2026-04-11",
          createdAt: "2026-04-11T08:00:00.000Z",
          title: "体重记录",
          recordType: "weight",
          value: 63.2,
          unit: "kg",
          tags: ["health"],
          notes: "",
        },
      ],
      files: [
        {
          id: 3,
          filename: "review-notes.md",
          mimeType: "text/markdown",
          category: "notes",
          notes: "weekly notes",
          createdAt: "2026-04-10T09:00:00.000Z",
        },
      ],
      problems: [],
      contests: [],
    });

    expect(sections.map(section => section.key)).toEqual([
      "pages",
      "recent-runs",
      "recent-ai-run-presets",
      "recent-records",
      "recent-files",
    ]);
  });

  it("matches records, files, and ai runs for a text query", () => {
    const sections = buildGlobalSearchSections({
      query: "睡眠",
      runs: [createRun("run_1")],
      customRecords: [
        {
          id: 7,
          date: "2026-04-11",
          createdAt: "2026-04-11T08:00:00.000Z",
          title: "睡眠债观察",
          recordType: "health",
          value: null,
          unit: "",
          tags: ["sleep"],
          notes: "最近一周睡眠波动比较大",
        },
      ],
      files: [
        {
          id: 3,
          filename: "sleep-review.md",
          mimeType: "text/markdown",
          category: "notes",
          notes: "睡眠复盘",
          createdAt: "2026-04-10T09:00:00.000Z",
        },
      ],
      problems: [],
      contests: [],
    });

    expect(sections.some(section => section.key === "records")).toBe(true);
    expect(sections.some(section => section.key === "files")).toBe(true);
    expect(sections.some(section => section.key === "runs")).toBe(true);
  });

  it("matches saved ai run-log presets and builds their deep links", () => {
    const sections = buildGlobalSearchSections({
      query: "计划生成",
      runs: [],
      aiRunLogPresets: [
        {
          id: "preset-plan-failed",
          label: "规划失败",
          sourceLabel: "计划生成",
          sourceType: "route-scope",
          pinned: true,
          usageCount: 3,
          lastOpenedAt: "2026-04-12T09:00:00.000Z",
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "planning",
          scope: "has-error",
          createdAt: "2026-04-12T09:00:00.000Z",
          updatedAt: "2026-04-12T09:00:00.000Z",
        },
      ],
      customRecords: [],
      files: [],
      problems: [],
      contests: [],
    });

    expect(sections.find(section => section.key === "ai-run-presets")?.items).toEqual([
      expect.objectContaining({
        id: "ai-run-preset:preset-plan-failed",
        kind: "ai-run-preset",
        title: "规划失败",
        subtitle: "能力域 · 计划生成 · 已保存的 AI 运行日志筛选视图",
        href: expect.stringContaining("runLogFeature=planning"),
        badge: "日志预设",
      }),
    ]);
    expect(
      sections.find(section => section.key === "ai-run-presets")?.items[0]?.href
    ).toContain("runLogScope=has-error");
  });

  it("matches AI runs by traceable ids, artifacts, operations, and errors", () => {
    const run = createRun("run_source_123");
    const traceableRun: AiRunRecord = {
      ...run,
      summary: "",
      inputText: "review:普通输入",
      responseText: "",
      error: "provider timeout",
      artifacts: [
        {
          title: "traceable artifact",
          content: "artifact body",
        },
      ],
      operations: [
        {
          kind: "addCustomRecord",
          data: {
            date: "2026-04-12",
            recordType: "source",
            title: "source record title",
            value: null,
            unit: "",
            tags: ["traceable"],
            notes: "operation note",
          },
        },
      ],
    };

    for (const query of [
      "run_source_123",
      "traceable artifact",
      "source record title",
      "provider timeout",
    ]) {
      const sections = buildGlobalSearchSections({
        query,
        runs: [traceableRun],
        customRecords: [],
        files: [],
        problems: [],
        contests: [],
      });

      expect(sections.find(section => section.key === "runs")?.items).toEqual([
        expect.objectContaining({
          id: "run:run_source_123",
          kind: "ai-run",
          href: expect.stringContaining("section=ai-run-log"),
        }),
      ]);
      expect(
        sections.find(section => section.key === "runs")?.items[0]?.href
      ).toContain("runId=run_source_123");
    }
  });

  it("adds AI analysis actions for file search results", () => {
    const sections = buildGlobalSearchSections({
      query: "review",
      runs: [],
      customRecords: [],
      files: [
        {
          id: 3,
          filename: "review-notes.md",
          mimeType: "text/markdown",
          category: "notes",
          notes: "weekly notes",
          createdAt: "2026-04-10T09:00:00.000Z",
        },
      ],
      problems: [],
      contests: [],
    });

    const fileItem = sections.find(section => section.key === "files")
      ?.items[0];
    expect(fileItem).toMatchObject({
      id: "file:3",
      href: "/files?fileId=3",
      actions: [
        expect.objectContaining({
          label: "打开文件分析",
          href: expect.stringContaining("action=file-analysis"),
        }),
        expect.objectContaining({
          label: "提炼记录草稿",
          href: expect.stringContaining("action=file-record-preview"),
        }),
        expect.objectContaining({
          label: "生成文件工作流",
          href: expect.stringContaining("action=file-workflow"),
        }),
      ],
    });
  });

  it("matches custom record templates by category, fields, and scenario text", () => {
    const sections = buildGlobalSearchSections({
      query: "学习 摘录",
      runs: [],
      customRecords: [],
      templates: getStarterCustomRecordTemplates(),
      files: [],
      problems: [],
      contests: [],
    });

    expect(
      sections.find(section => section.key === "templates")?.items
    ).toEqual([
      expect.objectContaining({
        id: "template:starter_reading_note",
        kind: "template",
        title: "阅读笔记",
        href: "/records?templateId=starter_reading_note",
        badge: "模板",
        actions: [
          {
            label: "按模板录入",
            href: "/records?templateId=starter_reading_note",
          },
          expect.objectContaining({
            label: "AI 生成草稿",
            href: expect.stringContaining("action=inbox-preview"),
          }),
          expect.objectContaining({
            label: "AI 优化模板",
            href: expect.stringContaining("action=inbox-preview"),
          }),
        ],
      }),
    ]);
  });

  it("adds a project center action for project custom records", () => {
    const sections = buildGlobalSearchSections({
      query: "项目目标页",
      runs: [],
      customRecords: [
        {
          id: 21,
          date: "2026-04-12",
          createdAt: "2026-04-12T08:00:00.000Z",
          title: "项目目标页",
          recordType: "project",
          value: null,
          unit: "",
          tags: ["project", "doing"],
          notes: "继续推进",
        },
      ],
      files: [],
      problems: [],
      contests: [],
    });

    expect(sections.find(section => section.key === "records")?.items).toEqual([
      expect.objectContaining({
        id: "record:21",
        actions: [
          expect.objectContaining({
            label: "AI 复盘",
            href: expect.stringContaining("action=memory-query"),
          }),
          {
            label: "打开项目中心",
            href: "/projects?projectId=21",
          },
        ],
      }),
    ]);
  });

  it("matches custom records by structured template field values", () => {
    const sections = buildGlobalSearchSections({
      query: "commit abc123",
      runs: [],
      customRecords: [
        {
          id: 9,
          date: "2026-04-12",
          createdAt: "2026-04-12T08:00:00.000Z",
          title: "AI 执行证据",
          recordType: "ai-plan-evidence",
          value: 95,
          unit: "%",
          tags: ["ai", "plan-evidence"],
          notes: buildStructuredCustomRecordNotes(
            {
              id: "starter_ai_plan_evidence",
              name: "AI 计划执行证据",
              description: "",
              recordType: "ai-plan-evidence",
              defaultTitle: "AI 执行证据",
              defaultUnit: "%",
              defaultTags: ["ai", "plan-evidence"],
              fields: [],
            },
            {
              verification_method: "Vitest 通过",
              artifact_ref: "commit abc123 / evidence-report.md",
            },
            "普通备注里不重复写产物。"
          ),
        },
      ],
      files: [],
      problems: [],
      contests: [],
    });

    expect(sections.find(section => section.key === "records")?.items).toEqual([
      expect.objectContaining({
        id: "record:9",
        title: "AI 执行证据",
        href: "/records?recordId=9",
      }),
    ]);
  });

  it("matches AI plan evidence records by derived support status", () => {
    const sections = buildGlobalSearchSections({
      query: "缺产物",
      runs: [],
      customRecords: [
        {
          id: 10,
          date: "2026-04-12",
          createdAt: "2026-04-12T08:00:00.000Z",
          title: "AI 执行证据：算法训练",
          recordType: "ai-plan-evidence",
          value: 70,
          unit: "%",
          tags: ["ai", "plan-evidence"],
          notes: buildStructuredCustomRecordNotes(
            {
              id: "starter_ai_plan_evidence",
              name: "AI 计划执行证据",
              description: "",
              recordType: "ai-plan-evidence",
              defaultTitle: "AI 执行证据",
              defaultUnit: "%",
              defaultTags: ["ai", "plan-evidence"],
              fields: [],
            },
            {
              verification_method: "Vitest 通过",
              artifact_ref: "",
            },
            "普通备注里不写缺口关键词。"
          ),
        },
      ],
      files: [],
      problems: [],
      contests: [],
    });

    const recordItems = sections.find(
      section => section.key === "records"
    )?.items;
    expect(recordItems).toEqual([
      expect.objectContaining({
        id: "record:10",
        title: "AI 执行证据：算法训练",
        subtitle: expect.stringContaining("带验证 / 缺产物"),
        href: "/records?recordId=10",
      }),
    ]);

    expect(recordItems?.[0]?.actions?.[0]).toEqual(
      expect.objectContaining({
        label: "AI 复盘",
        href: expect.stringContaining("action=memory-query"),
      })
    );

    const action = recordItems?.[0]?.actions?.find(
      item => item.label === "补齐证据"
    );
    expect(action).toEqual(
      expect.objectContaining({
        label: "补齐证据",
      })
    );

    const actionHref = new URL(action?.href ?? "", "https://example.test");
    expect(actionHref.pathname).toBe("/records");
    expect(actionHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(actionHref.searchParams.get("field.evidence_status")).toBe(
      "partial"
    );
    expect(actionHref.searchParams.get("field.evidence_score")).toBe("70");
    expect(actionHref.searchParams.get("field.verification_method")).toBe(
      "Vitest 通过"
    );
    expect(actionHref.searchParams.get("field.artifact_ref")).toContain(
      "请填写能回溯的产物引用"
    );
    expect(actionHref.searchParams.get("field.next_gap")).toContain(
      "缺少证据产物"
    );
    expect(actionHref.searchParams.get("notes")).toContain(
      "缺少字段：证据产物"
    );
  });

  it("matches incomplete AI plan evidence records by generic evidence gap", () => {
    const sections = buildGlobalSearchSections({
      query: "证据缺口",
      runs: [],
      customRecords: [
        {
          id: 11,
          date: "2026-04-12",
          createdAt: "2026-04-12T08:00:00.000Z",
          title: "AI 执行证据：缺验证",
          recordType: "ai-plan-evidence",
          value: 65,
          unit: "%",
          tags: ["ai", "plan-evidence"],
          notes: buildStructuredCustomRecordNotes(
            {
              id: "starter_ai_plan_evidence",
              name: "AI 计划执行证据",
              description: "",
              recordType: "ai-plan-evidence",
              defaultTitle: "AI 执行证据",
              defaultUnit: "%",
              defaultTags: ["ai", "plan-evidence"],
              fields: [],
            },
            {
              verification_method: "",
              artifact_ref: "evidence-report.md",
            },
            ""
          ),
        },
        {
          id: 12,
          date: "2026-04-12",
          createdAt: "2026-04-12T09:00:00.000Z",
          title: "AI 执行证据：完整",
          recordType: "ai-plan-evidence",
          value: 95,
          unit: "%",
          tags: ["ai", "plan-evidence"],
          notes: buildStructuredCustomRecordNotes(
            {
              id: "starter_ai_plan_evidence",
              name: "AI 计划执行证据",
              description: "",
              recordType: "ai-plan-evidence",
              defaultTitle: "AI 执行证据",
              defaultUnit: "%",
              defaultTags: ["ai", "plan-evidence"],
              fields: [],
            },
            {
              verification_method: "人工验收通过",
              artifact_ref: "commit abc123",
            },
            ""
          ),
        },
      ],
      files: [],
      problems: [],
      contests: [],
    });

    expect(sections.find(section => section.key === "records")?.items).toEqual([
      expect.objectContaining({
        id: "record:11",
        title: "AI 执行证据：缺验证",
        subtitle: expect.stringContaining("缺验证 / 带产物"),
      }),
    ]);
  });

  it("matches pomodoro, sleep, schedule, and notifications", () => {
    const sections = buildGlobalSearchSections({
      query: "睡眠",
      runs: [],
      customRecords: [],
      files: [],
      problems: [],
      contests: [],
      pomodoros: [
        {
          id: 1,
          date: "2026-04-12",
          startTime: "09:00:00",
          duration: 25,
          category: "research",
          taskNote: "睡眠论文精读",
          completed: true,
        },
      ],
      sleepRecords: [
        {
          id: 2,
          date: "2026-04-11",
          bedTime: "23:30",
          wakeTime: "07:30",
          napMinutes: 20,
          quality: 4,
        },
      ],
      scheduleBlocks: [
        {
          id: 3,
          title: "睡眠恢复",
          category: "sleep",
          dayOfWeek: 1,
          startHour: 23,
          startMinute: 0,
          endHour: 7,
          endMinute: 0,
        },
      ],
      notifications: [
        {
          id: "approval:run_1",
          title: "AI 睡眠复盘待审批",
          body: "需要确认本周睡眠复盘",
          sourceLabel: "AI 草稿",
          createdAt: "2026-04-12T12:00:00.000Z",
          kind: "approval",
        },
        {
          id: "automation-failed:job_21",
          title: "睡眠项目目标页失败",
          body: "睡眠模型调用失败",
          sourceLabel: "自动化任务",
          createdAt: "2026-04-12T12:30:00.000Z",
          kind: "automation-failed",
          sourceRecordId: 21,
        },
      ],
    });

    expect(sections.some(section => section.key === "pomodoro")).toBe(true);
    expect(sections.some(section => section.key === "sleep")).toBe(true);
    expect(sections.some(section => section.key === "schedule")).toBe(true);
    expect(sections.some(section => section.key === "notifications")).toBe(
      true
    );
    const notificationsSection = sections.find(
      section => section.key === "notifications"
    );
    expect(
      notificationsSection?.items.some(
        item =>
          item.href ===
          "/notifications?scope=failed&notificationId=automation-failed%3Ajob_21&projectId=21"
      )
    ).toBe(true);
    expect(
      notificationsSection?.items.some(
        item =>
          item.href ===
          "/notifications?scope=approvals&notificationId=approval%3Arun_1"
      )
    ).toBe(true);
  });

  it("builds deep links for algorithm contest and problem results", () => {
    const sections = buildGlobalSearchSections({
      query: "path",
      runs: [],
      customRecords: [],
      files: [],
      problems: [
        {
          id: 8,
          date: "2026-04-19",
          title: "Longest Path",
          difficulty: 1600,
          tags: ["DP"],
          status: "AC",
          notes: "状态设计清晰",
        },
      ],
      contests: [
        {
          id: 7,
          date: "2026-04-18",
          platform: "codeforces",
          type: "Div.2",
          notes: "状态稳定",
          solved: 3,
          ratingChange: 26,
        },
      ],
    });

    const algorithmSection = sections.find(
      section => section.key === "algorithm"
    );
    expect(algorithmSection?.items).toContainEqual(
      expect.objectContaining({
        id: "problem:8",
        href: "/algorithm?tab=problems&problemId=8",
      })
    );

    const contestSections = buildGlobalSearchSections({
      query: "div.2",
      runs: [],
      customRecords: [],
      files: [],
      problems: [],
      contests: [
        {
          id: 7,
          date: "2026-04-18",
          platform: "codeforces",
          type: "Div.2",
          notes: "状态稳定",
          solved: 3,
          ratingChange: 26,
        },
      ],
    });
    const contestAlgorithmSection = contestSections.find(
      section => section.key === "algorithm"
    );
    expect(contestAlgorithmSection?.items).toContainEqual(
      expect.objectContaining({
        id: "contest:7",
        href: "/algorithm?tab=contests&contestId=7",
      })
    );
  });

  it("matches every primary app-shell page entry with Chinese and English aliases", () => {
    const cases = [
      { queries: ["仪表盘", "dashboard"], title: "仪表盘", href: "/" },
      { queries: ["搜索", "search"], title: "搜索中心", href: "/search" },
      { queries: ["算法", "problem"], title: "算法训练", href: "/algorithm" },
      { queries: ["日程", "schedule"], title: "日程管理", href: "/schedule" },
      { queries: ["番茄", "pomodoro"], title: "番茄钟", href: "/pomodoro" },
      { queries: ["睡眠", "sleep"], title: "睡眠健康", href: "/sleep" },
      { queries: ["记录", "records"], title: "自定义记录", href: "/records" },
      { queries: ["项目", "project"], title: "项目目标", href: "/projects" },
      { queries: ["AI", "agent"], title: "AI Agent", href: "/ai" },
      {
        queries: ["运行", "operations"],
        title: "运行健康",
        href: "/operations",
      },
      {
        queries: ["通知", "notifications"],
        title: "通知中心",
        href: "/notifications",
      },
      { queries: ["复盘", "review"], title: "统计复盘", href: "/review" },
      {
        queries: ["数据", "backup", "frp", "本地 server", "附件恢复"],
        title: "数据安全",
        href: "/data",
      },
      { queries: ["文件", "files"], title: "文件管理", href: "/files" },
      { queries: ["ollama", "responses"], title: "AI Agent", href: "/ai" },
    ];

    for (const testCase of cases) {
      for (const query of testCase.queries) {
        const sections = buildGlobalSearchSections({
          query,
          runs: [],
          customRecords: [],
          files: [],
          problems: [],
          contests: [],
        });
        const pageSection = sections.find(section => section.key === "pages");

        expect(pageSection?.items).toContainEqual(
          expect.objectContaining({
            title: testCase.title,
            href: testCase.href,
            badge: "页面",
          })
        );
      }
    }
  });

  it("matches enabled AI routine step entries without creating batch routes", () => {
    const sections = buildGlobalSearchSections({
      query: "晨间",
      runs: [],
      customRecords: [],
      files: [],
      problems: [],
      contests: [],
      aiRoutines: [
        {
          id: "routine-morning",
          label: "晨间启动",
          description: "先趋势再规划",
          actions: [
            {
              id: "quick-project-plan",
              label: "项目 AI 规划",
              description: "生成下一步安排",
              href: "/ai?action=planning&autoRun=1",
              keywords: ["规划"],
            },
          ],
        },
      ],
    });

    expect(
      sections.find(section => section.key === "ai-routines")?.items
    ).toEqual([
      expect.objectContaining({
        kind: "ai-routine",
        title: "晨间启动 · 项目 AI 规划",
        href: "/ai?action=planning&autoRun=1",
        badge: "AI例程",
      }),
    ]);
  });

  it("matches AI playbook actions with launch mode labels", () => {
    const sections = buildGlobalSearchSections({
      query: "补记 证据",
      runs: [],
      customRecords: [],
      files: [],
      problems: [],
      contests: [],
      aiActions: [
        {
          id: "quick-ai-plan-evidence",
          label: "补记计划证据",
          description: "打开 AI 计划执行证据模板",
          href: "/records?templateId=starter_ai_plan_evidence",
          autoRun: false,
          launchKind: "record-template",
          keywords: ["计划", "证据", "补记"],
        },
      ],
    });

    expect(
      sections.find(section => section.key === "ai-actions")?.items
    ).toEqual([
      expect.objectContaining({
        kind: "ai-action",
        title: "补记计划证据",
        href: "/records?templateId=starter_ai_plan_evidence",
        badge: "记录模板",
      }),
    ]);
    expect(
      sections.find(section => section.key === "ai-actions")?.items[0]?.subtitle
    ).toContain("不会自动调用 AI");
  });
});
