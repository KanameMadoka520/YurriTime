# 架构说明

本文档描述 YurriTime 当前代码库的主要结构、运行模式和关键数据流，帮助你在修改代码前建立正确的全局模型。

## 设计目标

YurriTime 当前的架构不是为了做“拆得很细的微服务”，而是为了让以下目标同时成立：

- 本地优先可用
- 单机部署简单
- 多用户可用
- AI 工作流能落地
- 数据可导出、可恢复、可迁移
- 前后端共享类型，减少契约漂移

因此当前采用的是“单仓库 + 单入口服务 + 分层模块”的架构。

## 顶层结构

```text
YurriTime/
├─ client/      React 前端
├─ server/      Express + tRPC 后端
├─ shared/      前后端共享类型
├─ drizzle/     数据库相关配置
├─ data/        本地模式数据、上传、备份
├─ dist/        构建产物
└─ patches/     第三方依赖补丁
```

## 运行时拓扑

### 开发模式

入口：

- `server/_core/index.ts`

行为：

- 启动 Express
- 注册开发登录、OAuth、AI 流式接口、tRPC 路由
- 开发模式下挂接 Vite
- 自动选择可用端口，默认从 `18899` 开始

也就是说，开发时不是“前端一个端口 + 后端一个端口”双开，而是由同一个 Express 服务统一承载。

### 生产模式

构建流程：

- `vite build` 输出前端产物到 `dist/public/`
- `esbuild` 打包 `server/_core/index.ts` 到 `dist/index.js`

启动：

- `pnpm start`

## 两种数据模式

### 1. 本地 server 模式

触发条件：

- 未设置 `DATABASE_URL`

实现核心：

- `server/localDb.ts`
- `server/db.ts`

特点：

- 业务数据保存在本地 JSON Store
- 本地账户和会话也保存在本地 Store
- 附件默认写入本地目录
- 导出 / 导入 / 备份 / 恢复语义完整

默认路径：

- 数据文件：`data/local-server-data.json`
- 上传目录：`data/uploads/`
- 备份目录：数据文件同级的 `backups/`

### 2. MySQL 模式

触发条件：

- 设置 `DATABASE_URL`

实现核心：

- `server/db.ts`
- Drizzle + MySQL

特点：

- 结构化数据走数据库
- 会话和用户语义可配合 OAuth 使用
- 本地导出 / 导入 / 备份工具默认不作为主路径

## 服务端分层

### `_core/`

职责：

- 服务入口
- 环境变量
- Cookie 策略
- tRPC Context
- OAuth 回调
- 开发登录
- Vite 接入
- AI 流式 HTTP 端点

关键文件：

- `server/_core/index.ts`
- `server/_core/env.ts`
- `server/_core/cookies.ts`
- `server/_core/context.ts`
- `server/_core/devAuth.ts`
- `server/_core/oauth.ts`

### `routers.ts`

职责：

- 汇总 tRPC 路由
- 做输入校验和权限分发

当前主要路由：

- `dataSafety`
- `auth`
- `ai`
- `contest`
- `problem`
- `customRecord`
- `dailyGoal`
- `schedule`
- `pomodoro`
- `sleep`
- `file`
- `automation`
- `settings`

### `db.ts`

职责：

- 提供统一的数据访问接口
- 在本地模式和 MySQL 模式之间做抽象

原则：

- 业务代码尽量通过 `db.ts` 访问数据
- 不要在普通业务代码中直接同时写两套模式判断

### `localDb.ts`

职责：

- 本地 JSON Store 的真实实现
- 本地多用户注册 / 登录
- 本地会话存储
- 用户导出 / 导入
- 备份 / 恢复
- 本地附件归档与回放

这是当前最敏感的模块之一，任何修改都要考虑兼容性和数据安全。

### `storage.ts`

职责：

- 抽象文件上传、获取、删除
- 支持 `local` 与 `forge` 两种驱动

特点：

- 本地模式下附件直接落盘
- `forge` 模式依赖外部存储代理

### `ai.ts`

职责：

- AI 配置存储
- 各类 AI 运行
- Preview / Confirm / Undo
- 文件分析、文件问答、文件工作流
- AI 复盘、规划、Alerts、Memory Q&A
- AI Run 保存为记录

它既是 AI 适配层，也是“AI 写入业务语义”的聚合层。

### `automation.ts`

职责：

- 自动化规则
- 自动化任务队列
- 自动化触发评估历史
- 调度扫描
- 定时与手动触发 AI 行为

## 前端分层

### `client/src/pages/`

页面级入口，负责：

- 路由对应的主界面
- 页面级状态组合
- 页面级深链解析

典型页面：

- `Dashboard.tsx`
- `AIAssistant.tsx`
- `CustomRecords.tsx`
- `DataSafety.tsx`
- `Files.tsx`
- `Time.tsx`（番茄钟 / 日程 / 睡眠 三联标签外壳）

### `client/src/components/`

职责：

- 通用 UI primitives（`components/ui/`，shadcn new-york + neutral，已 vendored 53 件）
- 应用 shell：`AppLayout.tsx`（侧边栏 + 移动 drawer + 命令面板挂载点）
- AI 专项组件：`components/ai/`
- 图表组件：`components/charts/`
- 其他领域组件：`components/dataSafety/`、`components/operations/` 等

`AppLayout.tsx` 是前端的唯一应用骨架；6+1 信息架构与可折叠 sidebar 的状态机都在这里。

### `client/src/lib/`

职责：

- 业务工具函数
- 页面间复用的状态与解析逻辑
- 趋势计算、搜索聚合、AI 工作台逻辑

这是前端复杂逻辑的主要承载层。

### `shared/`

职责：

- 前后端共享类型
- Schema
- 常量

例如：

- AI Provider 类型
- AI Run 结构
- 自动化规则 / 任务 / 触发评估结构
- 常量与错误消息

## UI 设计系统

YurriTime 前端有一份成文的设计合同，所有视觉决策都从那里派生：

- 设计 token 与色板：`client/src/index.css` 顶部 `@theme inline` + `:root` / `.dark` 块（warm-neutral 60/30/10 + 单 ink-blue accent + 三档语义色 success/warning/destructive）。
- 字体：Inter（自托管，`@fontsource-variable/inter`）+ Noto Sans SC + JetBrains Mono；4 档 type scale，仅允许 400/500/600 三种字重。
- Primitives：仅使用 `client/src/components/ui/` 下已 vendored 的 shadcn new-york (neutral) 53 件，禁止引入第三方 block 库或替换 UI 框架。
- 主题切换：`contexts/ThemeContext.tsx` 提供 `system | light | dark` 三态，per-user trpc settings 持久化；`<html>` 同步 `class="dark"` 与 `data-theme`。
- 应用 shell：`components/AppLayout.tsx` 6 主入口 + Advanced disclosure 折叠 6 项；移动端通过 framer-motion drawer 复用同一导航。
- 命令面板：`components/GlobalCommandPalette.tsx`，`Cmd/Ctrl+K` 全局触发。
- 反模式（禁止）：玻璃态（glassmorphism / backdrop-blur）、per-section 多彩 accent、渐变光晕、emoji 装饰。

完整合同与可执行清单见 [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)，更详细的 token / 组件 / 拷贝规范见 `.planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md`（设计阶段产物，可作为下一轮 UI 工作的输入）。

## 关键数据流

### 1. 本地多用户登录流

流程：

1. 前端访问 `/login`
2. 本地模式下调用 `trpc.auth.localRegister` 或 `trpc.auth.localLogin`
3. 服务端在 `localDb.ts` 中创建或验证凭据
4. 生成本地会话，写入 `app_session_id` Cookie
5. 后续受保护接口根据 Cookie 识别用户

特点：

- 第一个本地账户自动成为管理员
- 用户隔离依赖用户 ID 与 openId 绑定

### 2. AI 写入流

默认流程：

1. 用户输入自然语言或触发 AI 功能
2. 服务端生成 AI Run
3. 如果是写入型任务，先产生 preview 草稿
4. 前端展示待确认草稿
5. 用户确认后才真正写入业务数据
6. 最近一次写入支持 undo

这条链路是整个项目最重要的安全设计之一。

### 3. 文件智能流

流程：

1. 用户上传附件
2. `storage.ts` 负责存储
3. `file` 路由写入文件元数据
4. `ai.ts` 读取附件文本或进行 OCR / PDF 提取
5. 提供文件分析、文件问答、文件工作流

### 4. 数据安全流

导出：

- 读取当前用户业务数据
- 在本地存储模式下尽量嵌入附件二进制内容

导入：

- 导入前先创建 `pre-import` 备份
- 支持 merge / replace
- 回放结构化数据与附件

恢复：

- 恢复前先创建 `pre-restore` 备份
- 恢复整库 Store 与附件目录

### 5. 自动化流

流程：

1. 用户配置自动化规则
2. 调度器定期扫描是否到点，或用户手动立即运行某条规则
3. 生成任务前先写入一条触发评估记录，用于说明这次是已入队、被跳过还是其他状态
4. 任务进入队列后调用对应 AI 逻辑
5. 结果进入待审批、已完成或失败队列
6. 前端把触发评估与任务历史一起展示，用来诊断规则健康与项目自动化状态

补充说明：

- 定时扫描并不一定创建任务；规则被停用、条件不满足或当前槽位重复时，会只留下触发评估记录
- 手动立即运行会写入 `manual` 来源的触发评估与任务记录，时间语义是“触发时间”而不是“计划槽位”
- 项目来源自动化会把 `sourceKind` / `sourceRecordId` / `sourceRuleKind` 继续带进规则、任务与触发评估，用于项目页诊断与深链

## 命令面板与深链

YurriTime 当前把“入口层”作为重要架构部件处理，而不是简单按钮堆叠。

这意味着：

- 命令面板可以触发实际业务动作
- Dashboard 可以深链到 AI 工作流
- AI 页面可通过 URL 参数预填上下文甚至自动执行

当前相关逻辑主要集中在：

- `client/src/components/GlobalCommandPalette.tsx`
- `client/src/lib/aiAssistantRoute.ts`
- `client/src/pages/AIAssistant.tsx`

## 为什么不拆成更多服务

当前不拆微服务的原因很实际：

- 本地优先部署需要简单
- 单入口更利于同源登录与 Cookie 语义
- 前后端共享类型成本更低
- AI / 文件 / 自动化 / 数据安全彼此耦合较深

在现阶段，把抽象做好比把进程拆散更重要。

## 扩展建议

新增功能时，优先判断应该放在哪一层：

- 纯页面交互：`client/src/pages/` 或 `components/`
- 前端复用逻辑：`client/src/lib/`
- 权限与路由输入：`server/routers.ts`
- 业务行为：`server/ai.ts` / `automation.ts` / 其他业务模块
- 数据模式兼容：`server/db.ts` 与 `server/localDb.ts`
- 共享契约：`shared/`

## 对维护者最重要的提醒

修改以下区域时请非常谨慎：

- `server/localDb.ts`
- `server/storage.ts`
- `server/ai.ts`
- `server/automation.ts`
- `server/_core/cookies.ts`
- `server/_core/devAuth.ts`
- `server/routers.ts`

因为这些文件分别控制：

- 数据安全
- 文件安全
- AI 写入语义
- 自动化执行
- 会话安全
- 高风险入口

## 总结

YurriTime 当前架构的关键，不在于“技术栈多新”，而在于这几个约束同时成立：

- 单机可直接跑
- 数据可本地落地
- AI 可真正参与工作流
- 记录系统足够通用
- 高风险写入可审查、可撤销

只要后续迭代不破坏这几个约束，项目就能持续扩展。
