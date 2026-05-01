# API 说明

本文档描述 YurriTime 当前版本的服务接口形态、鉴权方式、主要路由分组和典型调用语义。

YurriTime 当前不是“公开 REST 平台优先”的项目，主接口协议是：

- `tRPC`：主业务接口
- `SSE`：AI 流式输出
- 少量传统 HTTP 路由：开发登录、OAuth 回调、静态上传文件

如果你准备做：

- 第三方集成
- 反向代理规则
- 自动化脚本
- 二次开发前后端分离

建议先把本文档看完。

## 总览

## 服务入口

默认入口：

```text
http://localhost:18899/
```

主要接口路径：

- `POST /api/trpc/<path>` 或 tRPC 客户端调用
- `POST /api/ai/stream`
- `GET /api/dev/login`
- `GET /api/oauth/callback`
- `GET /uploads/*`

## 接口风格

### 1. tRPC

YurriTime 的主业务接口通过 tRPC 暴露。

前端当前就是通过 tRPC 调这些路由：

- `system.*`
- `dataSafety.*`
- `auth.*`
- `ai.*`
- `contest.*`
- `problem.*`
- `customRecord.*`
- `dailyGoal.*`
- `schedule.*`
- `pomodoro.*`
- `sleep.*`
- `file.*`
- `automation.*`
- `settings.*`

### 2. SSE

AI 流式输出使用：

```text
POST /api/ai/stream
```

返回 `text/event-stream`，事件类型包括：

- `delta`
- `done`
- `error`

### 3. 少量传统 HTTP 路由

- `/api/dev/login`
- `/api/oauth/callback`
- `/uploads/*`

## 鉴权模型

## 会话来源

当前服务通过 Cookie 会话识别用户。

Cookie：

- 名称：`app_session_id`
- 类型：`HttpOnly`

### 本地 server 模式

- 用户通过本地注册 / 登录获得会话
- 会话保存在本地 Store

### MySQL / OAuth 模式

- 用户通过 OAuth 或开发登录辅助入口获得会话

## 权限等级

当前接口大致分为三类：

### 1. `publicProcedure`

无需登录即可访问。

例如：

- `auth.mode`
- `auth.me`
- `auth.localUsers`
- `system.publicHealth`
- `system.health`

注意：

- `auth.me` 是 public，但未登录时会返回 `null`

### 2. `protectedProcedure`

要求已登录。

绝大多数业务接口都属于这一类。

### 3. `adminProcedure`

要求管理员权限。

典型场景：

- 列出整库备份
- 创建整库备份
- 恢复整库备份
- 系统通知所有者

## 接口分组

## `system`

当前公开的 `system.publicHealth` 会返回：

- `ok`
- `serverTime`

当前登录后可用的 `system.health` 会返回：

- `ok`
- `serverTime`
- `automation`
- `services`

其中 `automation` 是公共的全局自动化摘要，包含：

- `runtime`：当前实例看到的自动化运行态，`runtime.owner.*` 用于描述值守 owner
- `latestTick`：最近一次扫描的用户快照摘要
- `trackedUsers` / `errorUsers` / `staleUsers` 等全局计数

其中 `services` 是公共的服务级健康摘要，包含：

- `database`：当前是本地模式还是 MySQL 模式，以及轻量连接探测结果
- `storage`：当前是本地附件目录还是 Forge 存储，以及轻量可写性 / 配置探测结果
- `ai`：当前启用用户数、已验证用户数、待验证用户数、降级用户数等聚合结果

### `system.publicHealth`

类型：

- public
- query

输入：

```ts
{ timestamp?: number } | undefined
```

返回：

```ts
{
  ok: true
  serverTime: string
}
```

用途：

- 无认证的存活探测
- 反向代理、容器或外部脚本的最小健康检查

### `system.health`

类型：

- protected
- query

输入：

```ts
{ timestamp?: number } | undefined
```

返回：

```ts
{
  ok: true
  serverTime: string
  automation: {
    runtime: {
      embeddedEnabled: boolean
      started: boolean
      busy: boolean
      tickIntervalMs: number
      storageMode: "local-server" | "database"
      owner: {
        status: "self" | "other" | "none" | "unknown"
        source: "embedded-local" | "embedded-server" | "worker" | "manual-scan" | "unknown" | null
        observedAt: string | null
        label: string | null
        connectionId: string | null
      }
      ownershipStatus: "self" | "other" | "none" | "unknown"
      ownerSource: "embedded-local" | "embedded-server" | "worker" | "manual-scan" | "unknown" | null
      ownerObservedAt: string | null
      ownerLabel: string | null
    }
    totalUsers: number
    trackedUsers: number
    okUsers: number
    errorUsers: number
    idleUsers: number
    neverScannedUsers: number
    staleUsers: number
    latestTick: {
      userId: number | null
      source: "embedded-local" | "embedded-server" | "worker" | "manual-scan" | "unknown"
      status: "idle" | "ok" | "error"
      completedAt: string | null
      updatedAt: string | null
    } | null
    activity: {
      windows: Array<{
        key: "24h" | "7d" | "30d"
        title: string
        granularity: "hour" | "day"
        buckets: Array<{
          bucketStartAt: string
          granularity: "hour" | "day"
          activeUsers: number
          scanOkCount: number
          scanErrorCount: number
          enqueuedEvaluations: number
          skippedEvaluations: number
          completedJobs: number
          failedJobs: number
        }>
      }>
      recentEvents: Array<{
        id: string
        kind: "scan-ok" | "scan-error" | "job-completed" | "job-failed" | "evaluation-enqueued" | "evaluation-skipped"
        severity: "info" | "success" | "warning" | "error"
        userId: number | null
        label: string
        summary: string
        occurredAt: string
      }>
    }
  }
  services: {
    status: "ok" | "degraded" | "not-configured" | "unknown"
    database: {
      status: "ok" | "degraded" | "not-configured" | "unknown"
      mode: "local-server" | "database"
      canConnect: boolean | null
      checkedAt: string | null
    }
    storage: {
      status: "ok" | "degraded" | "not-configured" | "unknown"
      driver: "local" | "forge"
      writable: boolean | null
      probeMode: "filesystem" | "configuration-only"
      checkedAt: string | null
    }
    ai: {
      status: "ok" | "degraded" | "not-configured" | "unknown"
      checkedAt: string | null
      enabledUsers: number
      validConfigUsers: number
      invalidConfigUsers: number
      unverifiedUsers: number
      connectionVerifiedUsers: number
      workflowProvenUsers: number
      degradedUsers: number
      staleUsers: number
      latestActivityAt: string | null
    }
  }
}
```

用途：

- 登录后运维健康检查
- `/operations` 运维健康页的数据源
- Dashboard 与全局顶部的自动化状态 badge
- 快速判断当前是“当前实例值守 / 其他实例值守 / 当前无人值守 / 待确认”
- 快速判断数据库 / 存储 / AI 是否正常、降级、待配置或待确认
- 为 `/operations` 提供 `24 小时 / 7 天 / 30 天` 自动化运行趋势、最近事件时间线，以及失败/告警详情抽屉的基础数据；事件里还会携带 rule / job / evaluation / run / sourceRecord 级标识，以及 scan source / owner status 上下文，供前端做精确 drill-down

### `system.notifyOwner`

类型：

- admin
- mutation

输入：

```ts
{
  title: string
  content: string
}
```

返回：

```ts
{ success: boolean }
```

## `dataSafety`

这组接口只在本地 server 模式下有实际意义。

### `dataSafety.exportMine`

类型：

- protected
- mutation

作用：

- 导出当前用户的数据

说明：

- 在本地存储驱动下会尽量嵌入附件内容

### `dataSafety.importMine`

类型：

- protected
- mutation

输入：

```ts
{
  payload: unknown
  mode: "merge" | "replace"
}
```

行为：

- 导入前自动创建 `pre-import` 备份

### `dataSafety.listBackups`

类型：

- admin
- query

作用：

- 列出本地整库备份

### `dataSafety.createBackup`

类型：

- admin
- mutation

作用：

- 创建整库备份

### `dataSafety.restoreBackup`

类型：

- admin
- mutation

输入：

```ts
{ filename: string }
```

行为：

- 恢复前自动创建 `pre-restore` 备份

## `auth`

## `auth.mode`

类型：

- public
- query

返回：

```ts
{ localServerMode: boolean }
```

用途：

- 前端决定显示本地登录还是 OAuth / 开发登录入口

## `auth.me`

类型：

- public
- query

返回：

- 当前用户对象
- 或 `null`

## `auth.localUsers`

类型：

- public
- query

说明：

- 仅本地模式有效

## `auth.localRegister`

类型：

- public
- mutation

输入：

```ts
{
  username: string
  name?: string
  password: string
}
```

约束：

- 用户名 3 到 32 位
- 密码至少 6 位

副作用：

- 设置登录 Cookie

## `auth.localLogin`

类型：

- public
- mutation

输入：

```ts
{
  username: string
  password: string
}
```

副作用：

- 设置登录 Cookie

## `auth.logout`

类型：

- public
- mutation

作用：

- 清除会话 Cookie

## `ai`

这是当前最复杂也最重要的一组接口。

## 配置与连接

### `ai.getConfig`

- protected
- query

作用：

- 获取当前用户的 AI 配置状态

### `ai.setConfig`

- protected
- mutation

输入使用共享 schema `aiConfigInputSchema`，核心字段包括：

- `enabled`
- `providerType`
- `providerLabel`
- `baseUrl`
- `apiKey`
- `model`
- `anthropicVersion`
- `extraHeadersJson`
- `systemPrompt`
- `temperature`

### `ai.testConnection`

- protected
- mutation

作用：

- 测试 AI 提供方是否可用

## AI Run 与草稿

### `ai.listRuns`

- protected
- query

作用：

- 列出当前用户的 AI Run

### `ai.previewInbox`

- protected
- mutation

输入：

```ts
{ text: string }
```

作用：

- 把自然语言输入转成可审批草稿

### `ai.previewFileRecords`

- protected
- mutation

输入：

```ts
{
  fileId: number
  prompt?: string
}
```

作用：

- 基于文件生成记录草稿

### `ai.updatePreviewRun`

- protected
- mutation

输入：

```ts
{
  runId: string
  preview: AiPreview
}
```

作用：

- 修改待确认草稿

## 复盘 / 规划 / 问答 / 文件智能

### `ai.generateReview`

- protected
- mutation

输入：

```ts
{
  period: "week" | "month"
  focus?: string
}
```

### `ai.generatePlan`

- protected
- mutation

输入：

```ts
{
  goal: string
  horizon: "day" | "week"
}
```

### `ai.askMemory`

- protected
- mutation

输入：

```ts
{ question: string }
```

### `ai.generateAlerts`

- protected
- mutation

输入：

- 无

### `ai.analyzeFile`

- protected
- mutation

输入：

```ts
{
  fileId: number
  prompt?: string
}
```

### `ai.askFileQuestion`

- protected
- mutation

输入：

```ts
{
  fileId: number
  question: string
}
```

### `ai.runFileWorkflow`

- protected
- mutation

输入：

```ts
{
  fileId: number
  prompt?: string
}
```

### `ai.runWorkflow`

- protected
- mutation

输入：

```ts
{
  objective: string
  period: "week" | "month"
  horizon: "day" | "week"
}
```

## 草稿确认、撤销、保存

### `ai.confirmRun`

- protected
- mutation

输入：

```ts
{
  runId: string
  selectedOperationIndexes?: number[]
}
```

作用：

- 确认某个 AI 草稿
- 支持部分确认

### `ai.confirmRunsBatch`

- protected
- mutation

输入：

```ts
{
  runIds: string[]
}
```

### `ai.undoRun`

- protected
- mutation

输入：

```ts
{ runId: string }
```

### `ai.saveRunAsRecord`

- protected
- mutation

输入：

```ts
{
  runId: string
  title?: string
}
```

作用：

- 将 AI Run 保存为自定义记录

### `ai.saveRunsAsRecordsBatch`

- protected
- mutation

输入：

```ts
{
  runIds: string[]
}
```

## `contest`

提供算法竞赛记录的增删改查：

- `contest.list`
- `contest.add`
- `contest.update`
- `contest.delete`

核心字段：

- `date`
- `platform`
- `type`
- `solved`
- `ratingBefore`
- `ratingAfter`
- `ratingChange`
- `notes`

## `problem`

提供题目记录的增删改查：

- `problem.list`
- `problem.add`
- `problem.update`
- `problem.delete`

核心字段：

- `date`
- `title`
- `link`
- `difficulty`
- `tags`
- `status`
- `notes`

## `customRecord`

提供通用记录的增删改查：

- `customRecord.list`
- `customRecord.add`
- `customRecord.update`
- `customRecord.delete`

核心字段：

- `date`
- `recordType`
- `title`
- `value`
- `unit`
- `tags`
- `notes`

这组接口是 YurriTime 走向“泛记录系统”的关键基础。

## `dailyGoal`

- `dailyGoal.list`
- `dailyGoal.set`
- `dailyGoal.increment`

适合算法每日目标等场景。

## `schedule`

- `schedule.list`
- `schedule.add`
- `schedule.update`
- `schedule.delete`

核心字段：

- `title`
- `category`
- `dayOfWeek`
- `startHour`
- `startMinute`
- `endHour`
- `endMinute`
- `color`

## `pomodoro`

- `pomodoro.list`
- `pomodoro.add`

核心字段：

- `date`
- `startTime`
- `duration`
- `category`
- `taskNote`
- `completed`

## `sleep`

- `sleep.list`
- `sleep.add`
- `sleep.update`
- `sleep.delete`

核心字段：

- `date`
- `bedTime`
- `wakeTime`
- `napMinutes`
- `quality`

## `file`

## `file.list`

- protected
- query

作用：

- 列出当前用户的文件元数据

## `file.upload`

- protected
- mutation

输入：

```ts
{
  filename: string
  base64Data: string
  mimeType: string
  size: number
  category?: string
  notes?: string
}
```

返回：

```ts
{
  id: number
  url: string
  fileKey: string
}
```

## `file.delete`

- protected
- mutation

输入：

```ts
{ id: number }
```

## `automation`

提供自动化规则与任务管理：

- `automation.listRules`
- `automation.saveRules`
- `automation.listJobs`
- `automation.listEvaluations`
- `automation.getDiagnostics`
- `automation.runRuleNow`
- `automation.tickNow`

说明：

- `saveRules` 使用共享 schema `automationRulesSchema`
- `listJobs` 返回真正进入任务队列后的执行记录
- `listEvaluations` 返回触发评估历史，用于区分已入队、被跳过、手动触发、定时触发等前置状态
- `getDiagnostics` 返回当前用户最近一次自动化扫描快照，以及当前实例看到的深入运行态；`system.health` 负责 `/operations` 总览，`getDiagnostics` 则继续负责 `/ai` 的 drill-down
- `runRuleNow` 会立即为该规则写入一条 `triggerSource: "manual"` 的触发评估，并创建对应任务
- `tickNow` 会立刻扫描当前用户的自动化规则，写入定时触发相关的触发评估，并在需要时创建任务

`getDiagnostics.runtime` 当前包含：

- `embeddedEnabled` / `started` / `busy`：当前实例自己的调度循环状态
- `storageMode` / `tickIntervalMs`：当前部署模式与扫描间隔
- `owner.status` / `owner.source` / `owner.observedAt` / `owner.label` / `owner.connectionId`：当前实例看到的 owner 摘要
- `ownershipStatus` / `ownerSource` / `ownerObservedAt` / `ownerLabel`：为现有前端保留的兼容镜像字段

前端还约定了 `/operations -> /ai` 的自动化 drill-down query 参数，用于把时间线事件直接带到对应排查区块：

- `section=ai-automation-operations`
- `section=ai-automation-rules`
- `section=ai-automation-evaluations`
- `section=ai-automation-jobs`
- `automationEvaluationScope=all|skipped|enqueued|project`
- `automationJobStatus=all|pending|running|completed|failed`
- `automationJobSource=all|project|other`
- `automationSearch=<关键词>`

这些参数不属于 tRPC 输入，而是前端深链接协议，主要服务 `/operations` 里的事件详情抽屉和 `/ai` 自动化面板之间的跳转。

## `settings`

提供用户级 KV 设置存取：

- `settings.get`
- `settings.set`

输入：

```ts
{ key: string }
```

和：

```ts
{
  key: string
  value: string
}
```

这组接口当前被大量用于：

- AI 资产
- 草稿持久化
- 自定义记录模板
- 通知中心状态

## AI 流式接口

## 路径

```text
POST /api/ai/stream
```

## 鉴权

- 需要已登录用户
- 未登录返回 `401`

## 支持的 `feature`

当前支持：

- `review`
- `memory-query`
- `alerts`
- `file-analysis`
- `file-query`

## 请求体示例

### Review

```json
{
  "feature": "review",
  "period": "week",
  "focus": "睡眠与训练恢复"
}
```

### Memory Q&A

```json
{
  "feature": "memory-query",
  "question": "我最近两周最值得复盘的变化是什么？"
}
```

### Alerts

```json
{
  "feature": "alerts"
}
```

### File Analysis

```json
{
  "feature": "file-analysis",
  "fileId": 12,
  "prompt": "总结这份文件并提炼记录方向"
}
```

### File Query

```json
{
  "feature": "file-query",
  "fileId": 12,
  "question": "这份资料里最值得转成记录的 3 个信息是什么？"
}
```

## SSE 事件

### `delta`

```json
{ "text": "..." }
```

### `done`

```json
{
  "runId": "xxx",
  "summary": "..."
}
```

### `error`

```json
{
  "message": "..."
}
```

## 其他 HTTP 路由

## `GET /api/dev/login`

用途：

- 开发环境登录辅助

风险：

- 生产环境不要随意启用

常见查询参数：

- `openId`
- `name`
- `email`
- `redirect`

## `GET /api/oauth/callback`

用途：

- OAuth 登录回调

查询参数：

- `code`
- `state`

## `GET /uploads/*`

用途：

- 本地存储驱动下的静态附件访问

注意：

- 只有在 `local` 存储驱动且上传目录可用时才由 Express 提供本地静态访问

## 调用建议

如果你是前端调用方，优先：

- 直接复用现有 tRPC 客户端

如果你是集成方或外部脚本：

- 优先调用稳定的 tRPC 路由分组
- 谨慎依赖 UI 私有状态语义
- 对 AI Run、自动化规则、自定义模板这类结构保持向后兼容预期

## 兼容性说明

当前接口以“仓库内前后端同步演进”为主，不承诺长期冻结的第三方公开 API 稳定性。

这意味着：

- 二次开发可以做
- 但升级时你需要审阅变更

如果未来要把 YurriTime 做成更正式的外部平台，建议再单独抽一层稳定 API 契约。
