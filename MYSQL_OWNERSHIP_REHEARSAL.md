# MySQL Owner 演练

本文档用于验证 YurriTime 在 MySQL 模式下的自动化 owner 选举与故障切换。

它不是日常 `pnpm test` 的一部分，而是面向真实部署前后的运维演练。

## 适用场景

- 你已经切到 MySQL 模式
- 你准备长期运行独立 `automation-worker`
- 你想确认多实例下只有一个 owner 真正执行调度
- 你想演练 owner 挂掉后，standby worker 能否接管

## 重要安全要求

必须使用独立的演练数据库，不要直接对正式库运行。

推荐数据库名：

- `yurritime_owner_rehearsal`
- `yurritime_test`

当前脚本会拒绝连接到不以 `_rehearsal` 或 `_test` 结尾的数据库。

## 本地 Debian 容器一键演练

如果你就在本地 Debian 容器里工作，可以直接运行：

```bash
pnpm rehearse:mysql-owner:local
```

它会在需要时安装、初始化并启动 MariaDB，然后自动创建本地演练用户与演练库，最后顺序执行：

```bash
pnpm prepare:mysql-owner
pnpm rehearse:mysql-owner
```

这个一键路径不会读取正式 `.env` 里的 `DATABASE_URL`，而是强制使用隔离的本地 rehearsal 数据库。
它会根据 `MYSQL_LOCAL_REHEARSAL_HOST / PORT / DATABASE / USER / PASSWORD` 组合出本地 DSN，并忽略 `MYSQL_REHEARSAL_DATABASE_URL` 里的远端目标，避免误操作到外部数据库。

如果你希望保留一份结构化演练报告，可以直接这样运行：

```bash
MYSQL_REHEARSAL_REPORT_FILE=logs/mysql-owner/local-latest.json pnpm rehearse:mysql-owner:local
```

## 手动演练前置条件

1. 目标 MySQL 已启动。
2. 你已经配置好 `MYSQL_REHEARSAL_DATABASE_URL`。
3. 该库允许创建表并运行迁移。

例如：

```bash
export MYSQL_REHEARSAL_DATABASE_URL='mysql://root:password@127.0.0.1:3306/yurritime_owner_rehearsal'
```

## 第一步：准备演练库

```bash
pnpm prepare:mysql-owner
```

手动路径会：

- 校验数据库名是否安全
- 必要时创建数据库
- 使用 `DATABASE_URL=<MYSQL_REHEARSAL_DATABASE_URL>` 执行 `pnpm db:migrate`

## 第二步：执行 owner 演练

```bash
pnpm rehearse:mysql-owner
```

默认行为：

- 启动两个 `automation-worker` 候选实例
- 强制 `AUTOMATION_SCHEDULER_EMBEDDED=0`
- 强制较短的 `AUTOMATION_TICK_MS` 以加快切换
- 观察 MySQL advisory lock
- 校验只有一个 owner 出现
- 杀掉当前 owner
- 等待 standby worker 接管
- 最后停止全部 worker，并确认 lock 已释放

这套演练验证的就是后续线上会暴露到 `/operations`、Dashboard badge 与 `system.health.automation.runtime.owner.*` 的同一套值守/接管模型。

如果你在改 owner 演练脚本本身，建议先跑脚本级测试再做真实演练：

```bash
pnpm exec vitest run scripts/mysql/rehearse-automation-ownership-runner.test.ts scripts/mysql/rehearsalScripts.test.ts
```

其中：

- `rehearse-automation-ownership-runner.test.ts` 主要覆盖 `wait-failover` 超时、owner 日志延迟与阶段传播等故障注入路径
- `rehearsalScripts.test.ts` 主要覆盖 CLI 外壳的失败报告输出与 DSN 脱敏

## 常用环境变量

### 通用演练变量

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `MYSQL_REHEARSAL_DATABASE_URL` | 无 | 必填，演练专用 MySQL DSN |
| `MYSQL_REHEARSAL_TICK_MS` | `1000` | 演练期间 worker 的扫描间隔 |
| `MYSQL_REHEARSAL_TIMEOUT_MS` | `20000` | 等待 owner 出现、切换、释放的超时 |
| `MYSQL_REHEARSAL_REPORT_FILE` | 空 | 可选，把成功或失败的结构化报告写入指定 JSON 文件 |

### 本地 Debian 容器一键演练变量

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `MYSQL_LOCAL_REHEARSAL_SOCKET` | `/run/mysqld/mysqld.sock` | 本地 MariaDB Socket 路径 |
| `MYSQL_LOCAL_REHEARSAL_PORT` | `3306` | 本地 MariaDB 端口 |
| `MYSQL_LOCAL_REHEARSAL_HOST` | `127.0.0.1` | 生成本地 rehearsal DSN 时使用的主机名 |
| `MYSQL_LOCAL_REHEARSAL_DATABASE` | `yurritime_owner_rehearsal` | 本地演练数据库名 |
| `MYSQL_LOCAL_REHEARSAL_USER` | `yurri_rehearsal` | 本地演练数据库用户名 |
| `MYSQL_LOCAL_REHEARSAL_PASSWORD` | `yurri_rehearsal_pass` | 本地演练数据库密码 |
| `MYSQL_LOCAL_REHEARSAL_TIMEOUT_MS` | `30000` | 本地 MariaDB 启动与等待超时 |
| `MYSQL_LOCAL_REHEARSAL_AUTO_INSTALL` | `1` | 缺少 MariaDB 时是否自动 `apt-get install mariadb-server` |
| `MYSQL_LOCAL_REHEARSAL_KEEP_SERVER` | `never` | 本地脚本结束后是否保留 MariaDB；支持 `never`、`on-failure`、`always`，也兼容 `0/1` |
| `MYSQL_LOCAL_REHEARSAL_MODE` | `all` | 本地一键脚本运行模式；支持 `all`、`prepare`、`rehearse` |
| `MYSQL_LOCAL_REHEARSAL_REPORT_FILE` | 继承 `MYSQL_REHEARSAL_REPORT_FILE` | 只为本地一键脚本指定单独的报告输出文件 |

## 预期输出

运行成功时，你会看到类似：

```text
[worker-a] [Automation Worker] Running background automation scheduler.
[worker-a] [Automation] Scheduler ownership acquired by scheduler-...
[worker-b] [Automation Worker] Running background automation scheduler.
{
  "ok": true,
  "databaseName": "yurritime_owner_rehearsal",
  "tickMs": 1000,
  "initialOwner": "worker-a",
  "failoverOwner": "worker-b",
  "handoffLatencyMs": 2xxx
}
```

演练成功后，你应该也能在线上通过 `/operations`，以及 Dashboard badge 或 `system.health` 观察到同样的 owner 切换语义。

如果你设置了 `MYSQL_REHEARSAL_REPORT_FILE`，还会得到一份结构化 JSON 报告。直接演练的报告大致类似：

```json
{
  "reportVersion": 1,
  "kind": "mysql-owner-rehearsal",
  "mode": "direct-db",
  "ok": true,
  "database": {
    "name": "yurritime_owner_rehearsal",
    "urlRedacted": "mysql://yurri_rehearsal:***@127.0.0.1:3306/yurritime_owner_rehearsal"
  },
  "metrics": {
    "tickMs": 1000,
    "handoffLatencyMs": 2400
  }
}
```

本地容器一键演练的报告会额外包含：

- `local`：自动安装、保留 MariaDB 策略、是否复用了现有服务、当前运行模式
- `commands.prepare` / `commands.rehearse`：命令退出码、耗时、stdout/stderr tail
- `mariadbLogTail`：MariaDB 启动日志 tail
- `ownershipReport`：内嵌的 direct-db owner 演练报告

失败时报告同样会落盘，`error.stage` 会标记失败阶段，例如：

- `ensure-mariadb-installed`
- `prepare-schema`
- `rehearse-ownership`
- `wait-initial-owner`
- `wait-failover`

## 常见失败原因

### 1. 提示数据库名不安全

说明你正在尝试对正式库运行。请改用独立演练库。

### 2. 提示缺少 `users` 表

说明演练库还没迁移完，请先执行：

```bash
pnpm prepare:mysql-owner
```

### 3. 一直没有 owner

检查：

- MySQL 是否真的可连接
- `MYSQL_REHEARSAL_DATABASE_URL` 是否正确
- worker 日志里是否出现数据库连接错误

### 4. owner 被停掉后没有接管

检查：

- standby worker 是否还活着
- `AUTOMATION_TICK_MS` 是否过大
- 是否有旧进程仍占着 lock

### 5. 一键脚本失败后想保留 MariaDB 现场

可以这样运行：

```bash
MYSQL_LOCAL_REHEARSAL_KEEP_SERVER=on-failure pnpm rehearse:mysql-owner:local
```

这样只有失败时才会保留脚本拉起的本地 MariaDB，方便继续排查。

## 如何收集报告文件

直接演练：

```bash
MYSQL_REHEARSAL_REPORT_FILE=logs/mysql-owner/direct-latest.json pnpm rehearse:mysql-owner
```

本地 Debian 容器一键演练：

```bash
MYSQL_REHEARSAL_REPORT_FILE=logs/mysql-owner/local-latest.json pnpm rehearse:mysql-owner:local
```

快速核验：

```bash
jq '.ok, .error.stage, .metrics.handoffLatencyMs' logs/mysql-owner/direct-latest.json
```

如果是一键演练报告，可改为：

```bash
jq '.ok, .error.stage, .ownershipReport.metrics.handoffLatencyMs' logs/mysql-owner/local-latest.json
```

## 建议怎么用

推荐在以下时机执行一遍：

- 第一次切到 MySQL 模式之前
- 引入新 worker 部署方式之后
- 升级自动化调度逻辑之后
- 发现线上 owner 切换异常之后

演练完成后，建议再回到 `/operations` 做一次上线后的实际观测，并用 `system.health` 做脚本探测，确认值守 owner 与最近扫描持续推进。
