# YurriTime

YurriTime 是一个面向个人学习、健康、项目节奏和 AI 辅助复盘的本地优先工具。

它不是只服务于"算法训练"的单一应用，而是一个可扩展的个人记录与行动系统，支持：

- 学习与竞赛：算法训练、比赛记录、题目记录、每日目标。
- 时间与健康：番茄钟、日程时间块、睡眠记录。
- 通用记录：自定义记录、模板化记录、项目节点、阅读、体重、习惯、开销等。
- AI / Agentic：AI 复盘、AI 规划、AI Alerts、Memory Q&A、文件分析、文件问答、自动化规则、审批流、可撤销写入。
- 数据安全：本地多用户、导出 / 导入、整库备份、附件随导出与备份一起归档。

## 快速开始

最快路径（Docker，推荐本地优先用户）：

```bash
cp .env.example .env       # 至少把 JWT_SECRET 改成你自己的随机字符串
docker compose up -d
# 浏览器打开 http://localhost:3000
```

完整 Docker 用法、持久化、备份恢复参见 [DOCKER.md](./DOCKER.md)。

或者本机直接跑（需要 Node 22 + pnpm 10）：

```bash
pnpm install
pnpm build
pnpm start:built
```

## 信息架构

主导航收敛为 6 个核心入口 + 1 个高级折叠区：

| 主导航 | 范围 |
|---|---|
| 仪表盘 | 今日概览、AI 草稿待审批、快速捕获、最近活动 |
| 记录 | 自定义记录、算法训练（作为模板形态） |
| 时间 | 番茄钟 / 日程 / 睡眠 三联 |
| 文件 | 上传、文件→记录、AI 文件分析入口 |
| AI 工作台 | 默认简化闭环（输入 → 草稿 → 审批 → 运行记录），高级能力折叠 |
| 数据安全 | 导出 / 导入 / 备份 / 恢复，附 4 步信任流程 |

折叠到 **更多 · ADVANCED**：通知中心、运行健康、统计复盘、项目目标、搜索中心。

YurriTime 采用单仓库结构：

- 前端：React 19 + TypeScript + Vite + Tailwind 4 + shadcn (Radix)
- 后端：Express + tRPC
- 数据层：本地 JSON Store 或 MySQL + Drizzle
- AI：本地模型与远程模型统一接入

## 文档导航

- 总览：当前文件 [README.md](./README.md)
- 架构说明：[ARCHITECTURE.md](./ARCHITECTURE.md)
- 设计系统速查：[DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)
- AI 使用指南：[AI_GUIDE.md](./AI_GUIDE.md)
- API 说明：[API.md](./API.md)
- 部署指南：[DEPLOYMENT.md](./DEPLOYMENT.md)
- Docker 部署：[DOCKER.md](./DOCKER.md)
- 运维手册：[OPERATIONS.md](./OPERATIONS.md)
- MySQL owner 演练：[MYSQL_OWNERSHIP_REHEARSAL.md](./MYSQL_OWNERSHIP_REHEARSAL.md)
- 常见问题：[FAQ.md](./FAQ.md)
- 路线图：[ROADMAP.md](./ROADMAP.md)
- 安全策略：[SECURITY.md](./SECURITY.md)
- 贡献指南：[CONTRIBUTING.md](./CONTRIBUTING.md)
- 变更记录：[CHANGELOG.md](./CHANGELOG.md)
- 环境模板：[.env.example](./.env.example)

## 功能稳定度

YurriTime 当前处于 Pre-Alpha 收敛期。下表帮你判断哪些能力可以放心日常使用，哪些是实验性入口或暂不推荐公开使用的高级能力。

| 能力 | 稳定度 | 说明 |
|---|---|---|
| 本地多用户登录与首位管理员 | 稳定 | 个人/家用机推荐，附 scrypt + session cookie |
| Dashboard 今日概览 | 稳定 | 6+1 信息架构主入口 |
| 自定义记录（含算法训练作为模板） | 稳定 | 长期沉淀的核心模块 |
| 时间集群（番茄 / 日程 / 睡眠） | 稳定 | 共用 `pages/Time.tsx` 标签外壳 |
| 文件上传 + 文件→记录 | 稳定 | 包含 30MB 限制、用户隔离 |
| AI 草稿 + Preview → Confirm → Undo | 稳定 | 项目最关键安全护城河 |
| AI Provider 配置（OpenAI / Anthropic / Ollama / 兼容协议） | 稳定 | 远程 endpoint 写入会有外发提示 |
| 数据安全：导出 / 导入 / 备份 / 恢复 | 稳定 | 含 pre-import / pre-restore 快照 |
| Docker 单容器部署 | 稳定 | 一卷一服务，详见 [DOCKER.md](./DOCKER.md) |
| AI 自动化规则 / 定时执行 | 实验 | 默认折叠在 AI 工作台高级区，不作为新用户首屏 |
| AI 例程 / Playbook / 健康分 | 实验 | 概念多，体验仍在打磨 |
| AI 学习计划 / Governance 全量流程 | 实验 | 适合高级学习场景，非 MVP 主线 |
| 自动化推荐诊断 / Provider 路由 | 实验 | 为多 Provider 高级用户准备 |
| 通知中心 / 运行健康 / 统计复盘 / 项目目标 / 算法训练 / 搜索中心 | 实验 | 收纳在主导航的「更多 · ADVANCED」折叠组中 |
| MySQL 模式 + Drizzle | 实验 | 高级自托管能力；本地优先用户不需要 |
| 公网 SaaS / 多租户 / 云同步 / 移动 App / 插件市场 | 不在范围 | 见 [ROADMAP.md](./ROADMAP.md) Out of Scope |

发布门禁：每次合并入主分支前必须通过 `pnpm check`、`pnpm test`、`pnpm build`。CTO Review 列出的预先存在的测试欠债见 `.planning/phases/01-frontend-experience-rebuild-docker-runtime/VERIFICATION.md`（local-only）。

## 核心能力

### 1. 本地优先、多用户可用

- 未配置 `DATABASE_URL` 时，默认进入本地 server 模式。
- 本地 server 模式支持多用户注册与登录，第一个账户自动成为管理员。
- 数据默认落盘到 `data/local-server-data.json`。
- 上传附件默认保存到 `data/uploads/`。
- 备份默认保存在数据文件同级目录的 `backups/` 中。

### 2. 内置模块 + 自定义记录并存

内置模块覆盖高频学习生活场景：

- 仪表盘
- 算法训练
- 番茄钟
- 睡眠记录
- 日程安排
- 文件管理
- 数据安全
- 通知中心
- 搜索中心
- 周 / 月趋势复盘

同时提供“自定义记录”能力，适合长期沉淀非结构化或半结构化数据，例如：

- 阅读进度
- 体重 / 健康指标
- 习惯打卡
- 项目节点
- 支出
- 任何自定义模板字段记录

### 3. AI 与 Agentic 工作流

当前已支持：

- 自然语言生成结构化草稿
- Preview -> Confirm -> Undo 安全写入链路
- 批量审批与批量保存
- AI 工作台 / Inbox / 运行日志
- AI 复盘、AI 规划、AI Alerts
- Memory Q&A
- 文件分析、文件问答、文件工作流
- 自动化规则、定时执行、手动触发与触发评估
- 命令面板与 AI 深链入口
- 智能行动中心、Dashboard AI 推荐、自定义推荐规则、推荐隐藏/反馈/调试
- AI 例程：把多个已有 AI 动作组织成安全的日常/周例检查清单，并记录今日逐步点击进度
- AI 例程可在 Dashboard、命令面板和搜索中心发现；每次点击仍只打开单个原始 AI 动作入口
- AI 例程支持编辑、动作槽扩展、排序、近 7 天完成率和连续完成天数，便于长期维护固定流程
- AI 例程支持分类、节奏、优先级、复制、归档和按元数据筛选；Dashboard 会提示“今日优先下一步”，但仍只打开单个原始动作入口
- AI 例程会根据每天、工作日、每周或手动节奏显示“今日应处理 / 本周稍后 / 手动按需”等状态，并给出近期未完成、完成率偏低、连续稳定等维护建议
- AI 例程会生成只读健康分，按“稳定运行 / 正常 / 需要关注 / 建议精简”提示哪些流程值得保留、拆短或调整；健康分不会自动运行任何 AI 动作
- AI 例程维护队列会把低健康分例程排到前面，给出“先恢复节奏 / 拆短或改手动”等下一步建议；队列只读，不会修改例程或启动动作

支持的 AI 协议：

- `openai-responses`
- `openai-chat-completions`
- `openai-completions`
- `openai-compatible-chat`
- `anthropic-messages`
- `ollama-chat`
- `ollama-openai-chat`

### 4. 数据安全与迁移

- 用户级导出 / 导入
- 整库备份 / 恢复
- 导出与备份会尽可能嵌入本地附件内容
- 导入前自动创建 `pre-import` 快照
- 恢复前自动创建 `pre-restore` 快照

## 运行模式

### 本地 server 模式

适合：

- 自己在本机或局域网内使用
- 需要本地多用户
- 不想先搭 MySQL
- 希望通过本地模型直接使用 AI

特点：

- 零数据库前置依赖
- 本地账户体系
- 数据和附件一起保存在本机
- “数据安全”页面可直接完成导出 / 导入 / 备份

启用方式：

- 不设置 `DATABASE_URL`
- 执行 `pnpm dev` 或 `pnpm start`

### MySQL 服务端模式

适合：

- 需要标准数据库持久化
- 需要 OAuth 登录
- 计划部署到长期在线环境

特点：

- 使用 Drizzle + MySQL
- 会话能力依赖 `JWT_SECRET`
- 支持 OAuth 回调和开发者登录辅助入口

启用方式：

- 设置 `DATABASE_URL`
- 建议同时设置 `JWT_SECRET`

## 快速开始

### 环境要求

- Node.js 20 及以上
- 推荐使用 Corepack 管理 `pnpm`
- 推荐 `pnpm@10.4.1`

如果你只想快速跑起来，本项目最推荐的路径是“本地 server 模式 + 本地 AI 模型”。

### Windows 一键启动

项目根目录提供：

- `start.bat`
- `start.ps1`
- [Windows 构建与部署指南（中文）](./WINDOWS_BUILD_ZH.md)

它们会：

- 默认使用端口 `18899`
- 尝试激活 `pnpm@10.4.1`
- 如未全局安装 `pnpm`，会回退到 `corepack pnpm`
- 首次运行自动执行 `pnpm install`
- 启动 `pnpm dev`
- 将日志写入 `start.log`

PowerShell 启动示例：

```powershell
.\start.ps1
```

如果执行策略阻止脚本运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

如果你要在 Windows 下执行数据库迁移，建议优先使用：

```powershell
.\scripts\run-db-push.ps1
```

跨平台场景也可以直接使用：

```bash
npm run db:push:safe -- --database-url "mysql://root:password@127.0.0.1:3306/yurritime"
```

如果你希望把“需要迁移时先迁移、然后把代码同步到另一份本地 YurriTime 目录”收敛成一步，可使用：

```powershell
.\scripts\finalize-local-yurritime.ps1 -TargetDir "D:\YurriTime"
```

如果当前机器上只有一个可发现的 YurriTime 副本，也可以直接省略目标目录，让脚本自动发现：

```powershell
.\scripts\finalize-local-yurritime.ps1
```

如果当前是 MySQL 模式，也可以直接传连接串：

```powershell
.\scripts\finalize-local-yurritime.ps1 -TargetDir "D:\YurriTime" -DatabaseUrl "mysql://root:password@127.0.0.1:3306/yurritime"
```

跨平台场景也可以：

```bash
npm run finalize:local -- --target "/path/to/YurriTime"
```

如果你希望缩小自动发现范围，也可以加：

```bash
npm run finalize:local -- --discover-root "/path/to"
```

同步当前仓库到另一份本地 YurriTime 目录时，可使用：

```bat
scripts\sync-local-yurritime.bat "D:\YurriTime"
```

如果当前机器上只有一个可发现的 YurriTime 副本，也可以直接：

```bat
scripts\sync-local-yurritime.bat
```

跨平台场景也可以：

```bash
npm run sync:local -- --target "/path/to/YurriTime"
```

说明：

- 当未传 `--target` 时，脚本会自动扫描常见根目录；若只找到一个 YurriTime 副本，就直接同步到该目录
- 如果找到 0 个或多个候选目录，脚本会列出候选项并要求你显式传 `--target`
- 也可以通过 `YURRITIME_DISCOVERY_ROOTS` 指定扫描根目录，多个路径使用系统的路径分隔符连接

### 通用开发启动

```bash
corepack enable
corepack prepare pnpm@10.4.1 --activate
pnpm install
pnpm dev
```

启动后访问：

```text
http://localhost:18899/
```

如果 `18899` 被占用，服务会自动尝试后续端口，并在控制台输出最终端口。

### 本地模式首次使用

1. 启动项目。
2. 打开 `/login`。
3. 创建本地账户。
4. 第一个本地账户会自动成为管理员。
5. 登录后即可使用全部本地功能。

本地账户规则：

- 用户名：3 到 32 位，仅允许小写字母、数字、下划线、短横线
- 密码：至少 6 位

### 本地 AI 快速接入

#### Ollama

示例配置：

- Provider 类型：`ollama-chat`
- Base URL：`http://127.0.0.1:11434`
- Model：例如 `qwen2.5:14b-instruct`

#### LM Studio / 本地 OpenAI Compatible

示例配置：

- Provider 类型：`openai-compatible-chat`
- Base URL：`http://127.0.0.1:1234/v1`
- Model：按本地服务暴露的模型名称填写

#### OpenAI / Anthropic / 其他兼容服务

在 AI 页面配置：

- 接口协议
- Base URL
- API Key
- Model
- 附加 Headers

即可接入。

## 环境变量

下表按“常用优先”的原则列出。除特别说明外，变量都可以放在根目录 `.env` 中。

完整可复制模板见 [.env.example](./.env.example)。

| 变量名 | 是否常用 | 说明 |
| --- | --- | --- |
| `PORT` | 可选 | 服务监听端口，默认 `18899`。 |
| `DATABASE_URL` | MySQL 模式必需 | 配置后切换到 MySQL 模式；未配置时默认使用本地 server 模式。 |
| `JWT_SECRET` | MySQL 模式强烈建议 | 用于会话签名与校验。 |
| `AUTOMATION_SCHEDULER_EMBEDDED` | 高级可选 | 强制把自动调度器嵌入当前 Web 进程；默认本地模式启用，MySQL 模式关闭。MySQL 模式更推荐单独启动 `automation-worker`，由数据库 advisory lock 自动选出唯一 owner。 |
| `AUTOMATION_TICK_MS` | 高级可选 | 自动调度扫描间隔，默认 `60000` 毫秒。 |
| `LOCAL_SERVER_DATA_FILE` | 可选 | 自定义本地 JSON 数据文件路径。 |
| `LOCAL_UPLOAD_DIR` | 可选 | 自定义本地上传附件目录。 |
| `STORAGE_DRIVER` | 可选 | 强制文件存储驱动，允许 `local`、`forge` 或 `s3`。 |
| `BUILT_IN_FORGE_API_URL` | 高级可选 | Forge 存储代理地址。 |
| `BUILT_IN_FORGE_API_KEY` | 高级可选 | Forge 存储代理密钥。 |
| `S3_BUCKET` | S3 模式必需 | S3 Bucket 名称。 |
| `S3_REGION` | S3 模式必需 | S3 区域。 |
| `S3_ACCESS_KEY_ID` | S3 模式必需 | S3 Access Key。 |
| `S3_SECRET_ACCESS_KEY` | S3 模式必需 | S3 Secret Key。 |
| `S3_ENDPOINT` | S3 兼容存储可选 | 自定义 S3 兼容 Endpoint，例如 MinIO / R2。 |
| `S3_PUBLIC_BASE_URL` | S3 模式可选 | 对外公开的对象访问基地址；配置后优先返回公开 URL。 |
| `S3_FORCE_PATH_STYLE` | S3 模式可选 | 强制 path-style 访问，默认 `false`。 |
| `OWNER_OPEN_ID` | 可选 | 指定管理员 OpenID。 |
| `OAUTH_SERVER_URL` | OAuth 模式可选 | 后端 OAuth 服务地址。 |
| `VITE_OAUTH_PORTAL_URL` | OAuth 模式可选 | 前端 OAuth 门户地址。 |
| `VITE_APP_ID` | OAuth 模式可选 | 前端应用标识。 |
| `DEV_LOGIN_ENABLED` | 高风险可选 | 允许生产环境启用 `/api/dev/login`。默认仅开发环境启用。 |
| `VITE_ANALYTICS_ENDPOINT` | 可选 | Umami 或类似统计脚本地址。 |
| `VITE_ANALYTICS_WEBSITE_ID` | 可选 | 对应站点 ID。 |
| `VITE_FRONTEND_FORGE_API_URL` | 高级可选 | 地图代理等前端 Forge 接口地址。 |
| `VITE_FRONTEND_FORGE_API_KEY` | 高级可选 | 前端 Forge API Key，例如地图代理。 |
| `MANUS_RUNTIME_ENABLED` | 高级可选 | 启用 Manus Runtime Vite 插件，仅在特殊环境需要。 |

### 最小本地模式 `.env` 示例

```bash
PORT=18899
LOCAL_SERVER_DATA_FILE=./data/local-server-data.json
LOCAL_UPLOAD_DIR=./data/uploads
```

### 最小 MySQL 模式 `.env` 示例

```bash
PORT=18899
DATABASE_URL=mysql://root:password@127.0.0.1:3306/yurritime
JWT_SECRET=replace-this-with-a-long-random-secret
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发环境。Express 作为统一入口，开发模式下接管 Vite。 |
| `pnpm dev:automation-worker` | 开发态单独启动自动化 Worker；可开多个候选实例，但同一时刻只会有一个 owner 真正执行定时扫描。 |
| `pnpm build` | 构建前端产物并打包服务端入口。 |
| `pnpm start` | 启动生产构建后的服务。 |
| `pnpm start:automation-worker` | 生产态单独启动自动化 Worker，适合 MySQL / 正式服务端部署；可部署一个或多个候选实例，由 MySQL advisory lock 自动选主。 |
| `pnpm rehearse:mysql-owner:local` | 在本地 Debian 容器里一键安装/启动/初始化 MariaDB，然后完成 owner 准备与故障切换演练；支持 `MYSQL_REHEARSAL_REPORT_FILE` 输出结构化报告。 |
| `pnpm prepare:mysql-owner` | 准备 MySQL owner 演练专用数据库并执行迁移。 |
| `pnpm rehearse:mysql-owner` | 启动两个 worker 候选实例，验证 owner 选举、故障切换与 lock 释放；支持 `MYSQL_REHEARSAL_REPORT_FILE` 输出结构化报告。 |
| `pnpm check` | TypeScript 类型检查。 |
| `pnpm test` | 执行 Vitest。 |
| `pnpm format` | 用 Prettier 格式化项目。 |
| `pnpm db:push` | 生成并执行 Drizzle 迁移。 |

## 目录结构

```text
YurriTime/
├─ client/                 前端应用
│  ├─ src/components/      组件与复用 UI
│  ├─ src/pages/           页面入口
│  └─ src/lib/             前端业务逻辑与工具函数
├─ server/                 Express + tRPC + 业务实现
│  ├─ _core/               服务入口、上下文、Cookie、OAuth、开发登录
│  ├─ ai.ts                AI 运行、流式响应、预览确认撤销
│  ├─ automation.ts        自动化规则与调度
│  ├─ db.ts                数据访问抽象层
│  ├─ localDb.ts           本地 JSON Store 与多用户认证
│  ├─ routers.ts           tRPC 路由汇总
│  └─ storage.ts           本地/Forge/S3 文件存储
├─ shared/                 前后端共享类型与常量
├─ drizzle/                Drizzle 相关配置
├─ scripts/mysql/          MySQL owner 演练脚本
├─ data/                   本地模式数据、附件、备份
├─ dist/                   构建产物
└─ patches/                依赖补丁
```

## 自动化值守与演练

- `/operations` 是人工巡检入口，用于集中查看值守 owner、最近扫描、异常用户、陈旧快照，以及数据库 / 存储 / AI 服务级健康
- `/operations` 还会显示自动化运行趋势与最近事件时间线，支持 `24 小时 / 7 天 / 30 天` 切换和“仅看失败/告警”过滤，适合做日常巡检和故障复盘
- `/operations` 的失败/告警事件支持直接打开详情抽屉，并精确跳到 `/ai` 对应的自动化子区块；任务事件会尽量定位到具体 job / rule，带有 `runId` 的事件还可继续定位到运行日志，带 `sourceRecordId` 的事件还可直接打开关联记录
- 仪表盘首页和全局顶部的 badge 只做快速提示；真正的规则级和任务级深入排查仍然在 `/ai`
- 如果你就在本地 Debian 容器里工作，可以优先运行 `pnpm rehearse:mysql-owner:local`
- 如果你要把演练结果留档，可以使用 `MYSQL_REHEARSAL_REPORT_FILE=logs/mysql-owner/latest.json pnpm rehearse:mysql-owner:local`
- 如果你已经有独立的演练库，再使用 `pnpm prepare:mysql-owner` 与 `pnpm rehearse:mysql-owner`

## 主要页面与功能入口

| 页面 | 作用 |
| --- | --- |
| `/` | 仪表盘，汇总今日状态、趋势摘要、AI 沉淀、自动化全局状态 badge、待审批草稿。 |
| `/algorithm` | 算法训练、题目与比赛记录。 |
| `/pomodoro` | 番茄钟与专注记录。 |
| `/sleep` | 睡眠记录与健康统计。 |
| `/schedule` | 日程时间块。 |
| `/records` | 自定义记录、模板、统计分析。 |
| `/files` | 文件上传、附件管理、AI 文件智能。 |
| `/review` | 周 / 月趋势页。 |
| `/ai` | AI Agent 主工作台，也是自动化规则、运行态势、触发评估、任务历史的深入排查页；支持从 `/operations` 深链接跳到对应子区块。 |
| `/operations` | 运行健康页，集中查看 owner、最近扫描、异常用户、陈旧快照、服务级健康，以及 `24h / 7d / 30d` 运行趋势、事件时间线和失败/告警详情抽屉。 |
| `/projects` | 项目目标看板、项目来源自动化与项目推进入口。 |
| `/data` | 导出、导入、备份、恢复。 |
| `/notifications` | 通知与批处理入口。 |
| `/search` | 全局搜索中心。 |
| `/login` | 本地多用户登录或 OAuth / 开发者登录。 |

## 数据与备份说明

### 本地数据

- 默认文件：`data/local-server-data.json`
- 默认附件目录：`data/uploads/`
- 默认备份目录：`data/backups/`

如果你配置了 `LOCAL_SERVER_DATA_FILE`，备份目录会自动切换到该数据文件所在目录下的 `backups/`。

### 导出 / 导入

- 用户级导出与导入只在本地 server 模式可用。
- 导出会尽量嵌入本地附件内容。
- 导入支持合并和替换两种模式。
- 导入前会自动创建 `pre-import` 备份。

### 整库备份 / 恢复

- 仅管理员可操作。
- 恢复前会自动创建 `pre-restore` 备份。
- 恢复会覆盖当前本地 Store 与本地附件目录。

## 部署建议

### 本机或局域网部署

最简单的方式：

```bash
pnpm install
pnpm build
pnpm start
```

然后用反向代理或内网方式访问。

### 对外暴露前必须确认

如果你计划通过 `frp`、Nginx、云主机端口映射等方式对外暴露，请至少满足：

- 使用 HTTPS
- 为反向代理增加访问控制
- 不在公网环境开启 `DEV_LOGIN_ENABLED=true`
- 妥善保存 `.env`、备份文件、附件目录
- 将 AI Base URL 指向你信任的模型服务

更具体的安全建议请看 [SECURITY.md](./SECURITY.md)。
更具体的部署步骤请看 [DEPLOYMENT.md](./DEPLOYMENT.md)。

## 故障排查

### `pnpm: command not found`

执行：

```bash
corepack enable
corepack prepare pnpm@10.4.1 --activate
```

如果你是在 Windows 上通过 `start.ps1` 或 `scripts/run-db-push.ps1` 启动，脚本也会自动尝试回退到 `corepack pnpm`，因此通常不需要单独全局安装 `pnpm`。

### 不想装 MySQL，只想本地用

不要配置 `DATABASE_URL`，直接运行 `pnpm dev` 即可。

### 登录页进不去 / 接口提示未登录

- 本地模式：先在 `/login` 创建本地账户。
- MySQL 模式：确认 `JWT_SECRET` 已设置。
- OAuth 模式：确认 `VITE_OAUTH_PORTAL_URL`、`VITE_APP_ID`、`OAUTH_SERVER_URL` 配置正确。

### 附件打不开

检查：

- 本地模式下 `LOCAL_UPLOAD_DIR` 是否可写
- 反向代理是否放行 `/uploads/*`
- 备份恢复后附件目录权限是否正确

### AI 连接失败

检查：

- AI 页面里的协议、Base URL、Model 是否匹配
- 本地模型服务是否已启动
- 远程 API Key 是否有效
- 远程服务是否允许当前请求头与来源

## 开发与协作

- AI 使用说明见 [AI_GUIDE.md](./AI_GUIDE.md)
- API 说明见 [API.md](./API.md)
- 运维手册见 [OPERATIONS.md](./OPERATIONS.md)
- 常见问题见 [FAQ.md](./FAQ.md)
- 路线图见 [ROADMAP.md](./ROADMAP.md)
- 开发流程见 [CONTRIBUTING.md](./CONTRIBUTING.md)
- 架构设计见 [ARCHITECTURE.md](./ARCHITECTURE.md)
- 安全边界见 [SECURITY.md](./SECURITY.md)
- 历史变更见 [CHANGELOG.md](./CHANGELOG.md)

## 许可证

本项目使用 `MIT` 许可证，见 `package.json`。
