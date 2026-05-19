# 部署指南

本文档面向实际部署与长期运行，重点覆盖：

- 本机单机部署
- 局域网部署
- MySQL 模式部署
- 反向代理
- `frp` 暴露
- 升级、备份与恢复

如果你只是第一次在本机跑起来，请优先看 [README.md](./README.md)。

## 部署方式总览

| 方式 | 推荐程度 | 适用场景 |
| --- | --- | --- |
| 本地 server 模式 + 本机使用 | 最推荐 | 个人长期使用、本地模型、零数据库依赖 |
| 本地 server 模式 + 局域网访问 | 推荐 | 家庭服务器、宿舍局域网、小团队内网 |
| MySQL 模式 + 反向代理 | 推荐 | 长期在线、正式服务端部署 |
| 本地 server 模式 + `frp` | 可用但需谨慎 | 临时远程访问、自托管外放 |

补充说明：

- 本地 server 模式默认由主应用进程内嵌启动自动调度器
- MySQL 模式下推荐把 Web 服务和自动化 Worker 分开运行
- MySQL 模式下可部署一个或多个 `automation-worker` 候选实例，但数据库 advisory lock 会保证同一时刻只有一个 owner 真正执行定时扫描
- MySQL 模式下自动化规则、手动运行、任务队列与触发评估都可用；若要让定时规则自动扫描，请至少启动一个 `pnpm start:automation-worker`

## 部署前检查

至少确认：

- Node.js 20+
- `pnpm` 可用
- 你知道当前要用哪种模式：
  - 本地 server 模式
  - MySQL 模式
- 如果要使用 AI，本地模型或远程模型地址已准备好
- 如果要公网暴露，已经看过 [SECURITY.md](./SECURITY.md)

## 方式一：本机单机部署

这是最简单也是最符合 YurriTime 当前定位的部署方式。

### 适用场景

- 只给自己使用
- 重点是本地数据和本地 AI
- 不想先搭数据库

### 步骤

```bash
corepack enable
corepack prepare pnpm@10.4.1 --activate
pnpm install
cp .env.example .env
pnpm build
pnpm start
```

如果你只想开发态直接跑：

```bash
pnpm dev
```

### 最小 `.env`

```bash
PORT=18899
LOCAL_SERVER_DATA_FILE=./data/local-server-data.json
LOCAL_UPLOAD_DIR=./data/uploads
```

不设置 `DATABASE_URL` 就会自动进入本地 server 模式。

### 首次使用

1. 访问 `http://localhost:18899/`
2. 打开 `/login`
3. 注册本地账户
4. 第一个账户会自动成为管理员

## 方式二：局域网部署

适合：

- 一台家用主机 / 小型 NAS / Linux 服务器
- 局域网多设备访问
- 仍然优先使用本地 server 模式

### 建议做法

1. 在服务器上完成本地单机部署。
2. 用反向代理监听局域网地址。
3. 不直接把开发模式端口裸露在整个网段。

### 访问建议

- 如果只在局域网内访问，可以先直接通过 `http://<server-ip>:18899/`
- 更推荐加一层反向代理，例如 Nginx / Caddy

### 需要注意

- 局域网中的每个用户都应使用自己的本地账户
- 备份目录和上传目录不要放在所有用户可写的共享路径

## 方式三：MySQL 模式部署

适合：

- 希望把结构化数据放进数据库
- 后续可能接 OAuth
- 需要更标准的服务端运行方式

### 步骤

1. 准备数据库。
2. 配置 `.env`。
3. 执行迁移。
4. 构建并启动服务。

如果你是在 Windows 环境下部署，建议先阅读：

- [Windows 构建与部署指南（中文）](./WINDOWS_BUILD_ZH.md)

### 示例数据库初始化

```sql
CREATE DATABASE yurritime
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### `.env` 示例

```bash
PORT=18899
DATABASE_URL=mysql://root:password@127.0.0.1:3306/yurritime
JWT_SECRET=replace-this-with-a-long-random-secret
```

### 执行迁移

```bash
pnpm db:push
```

### 启动

```bash
pnpm build
pnpm start
```

如果你需要让 MySQL 模式下的定时规则自动运行，再额外启动：

```bash
pnpm start:automation-worker
```

### 注意

- MySQL 模式下不要遗漏 `JWT_SECRET`
- 如果未来启用 OAuth，再补充 `VITE_OAUTH_PORTAL_URL`、`VITE_APP_ID`、`OAUTH_SERVER_URL`
- 当前推荐的线上结构是 `pnpm start` 跑 Web，`pnpm start:automation-worker` 跑后台调度
- `pnpm start:automation-worker` 是 Worker 进程入口，不要求“只能有一个实例”；多个实例会竞争同一把 scheduler owner 锁，最终只会有一个实例实际执行扫描
- 如果你明确希望把调度器直接嵌进 Web 进程，可以设置 `AUTOMATION_SCHEDULER_EMBEDDED=1`；即使这样，多实例下也仍然只会有一个 owner
- 如果你同时运行了 Web 内嵌调度和独立 Worker，也不会重复扫描同一轮任务，但运维上仍更推荐“Web 提供接口 + Worker 负责调度”的分层方式
- 调度间隔可通过 `AUTOMATION_TICK_MS` 调整，默认 `60000`
- 如果你要在正式上线前演练 owner 选举与故障切换，可使用 `pnpm prepare:mysql-owner` 与 `pnpm rehearse:mysql-owner`，详见 [MYSQL_OWNERSHIP_REHEARSAL.md](./MYSQL_OWNERSHIP_REHEARSAL.md)

## 反向代理部署

YurriTime 当前是单入口 Express 服务，前端和后端都走同一个端口，因此代理配置相对简单。

## Nginx 示例

以下示例假设应用运行在：

- `127.0.0.1:18899`

### HTTP 反向代理示例

```nginx
server {
    listen 80;
    server_name yurritime.local;

    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:18899;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
    }
}
```

### HTTPS 场景建议

如果你要对外访问，强烈建议 HTTPS。因为：

- Cookie 在 HTTPS 下会自动走更严格的 `Secure` 语义
- 更适合后续外部访问和代理层控制

## Caddy 示例

```caddy
yurritime.example.com {
    reverse_proxy 127.0.0.1:18899
    request_body {
        max_size 100MB
    }
}
```

## `frp` 暴露

如果你后期要通过 `frp` 暴露 YurriTime，推荐把 `frp` 放在反向代理后面，而不是直接把应用裸露出去。

推荐链路：

```text
YurriTime -> Nginx/Caddy -> frpc -> frps
```

而不是：

```text
YurriTime -> frpc -> frps
```

### 最小 `frpc.toml` 示例

```toml
serverAddr = "your-frps-host"
serverPort = 7000

[[proxies]]
name = "yurritime-web"
type = "http"
localIP = "127.0.0.1"
localPort = 18899
customDomains = ["yurritime.example.com"]
```

### `frp` 暴露前的硬性建议

- 一定开启 HTTPS
- 一定禁用生产环境的开发登录
- 一定确认 `JWT_SECRET` 已设置
- 一定确认备份目录不暴露在公网下载路径下
- 一定确认 AI 服务地址与上传目录的权限

## 生产运行建议

## Linux + systemd 示例

假设项目目录为 `/srv/YurriTime`，Node 已安装。

Web 服务示例：

```ini
[Unit]
Description=YurriTime
After=network.target

[Service]
Type=simple
WorkingDirectory=/srv/YurriTime
Environment=NODE_ENV=production
ExecStart=/usr/bin/env pnpm start
Restart=always
RestartSec=5
User=yurritime
Group=yurritime

[Install]
WantedBy=multi-user.target
```

Worker 服务示例：

```ini
[Unit]
Description=YurriTime Automation Worker
After=network.target

[Service]
Type=simple
WorkingDirectory=/srv/YurriTime
Environment=NODE_ENV=production
ExecStart=/usr/bin/env pnpm start:automation-worker
Restart=always
RestartSec=5
User=yurritime
Group=yurritime

[Install]
WantedBy=multi-user.target
```

启用：

```bash
sudo systemctl daemon-reload
sudo systemctl enable yurritime
sudo systemctl enable yurritime-automation-worker
sudo systemctl start yurritime
sudo systemctl start yurritime-automation-worker
sudo systemctl status yurritime
sudo systemctl status yurritime-automation-worker
```

如果你部署了多个 Worker 副本，只有持有 owner 锁的实例会真正执行扫描；其他副本会保持 standby。

### 更稳妥的做法

部署前先执行：

```bash
pnpm check
pnpm test
pnpm build
```

## 升级流程建议

推荐升级流程：

1. 先创建备份。
2. 拉取新代码。
3. 安装依赖。
4. 如果使用 MySQL，执行迁移。
5. 执行类型检查、测试、构建。
6. 先重启 Web，再重启 automation worker。
7. 检查新的 owner 是否已经接管调度。

示例：

```bash
pnpm install
pnpm check
pnpm test
pnpm build
sudo systemctl restart yurritime
sudo systemctl restart yurritime-automation-worker
```

如果你在本地 server 模式下运行，升级前强烈建议先在“数据安全”页面：

- 导出当前用户数据
- 创建整库备份

## 备份与恢复建议

### 本地 server 模式

重点备份：

- `data/local-server-data.json`
- `data/uploads/`
- `data/backups/`
- `.env`

如果你配置了自定义路径，则备份对应的实际目录。

### MySQL 模式

重点备份：

- 数据库
- `.env`
- 本地上传目录或外部存储配置

## 部署后验证清单

部署完成后建议逐项检查：

- 能打开首页
- `/login` 行为符合当前运行模式
- 新建本地账户或正常登录成功
- 仪表盘加载正常
- AI 页面可以打开
- 文件上传可用
- 数据安全页面可打开
- 备份能创建
- 反向代理后 Cookie 正常生效
- HTTPS 场景下登录态稳定
- 如果是 MySQL 模式，先打开 `/operations`，确认 owner 状态、`latestTick`、异常/陈旧快照看起来合理
- 如果是 MySQL 模式，登录后查看 `system.health` 返回的 `automation.runtime.owner.status`、`latestTick`、`errorUsers`、`staleUsers` 看起来正常，同时 `services.database` / `services.storage` / `services.ai` 没有明显降级
- 如果是 MySQL 模式，`/ai` 的“运行态势”里能看到最近一次扫描记录
- 如果是 MySQL 模式，确认只有一个实例持有 scheduler owner，standby Worker 不会重复扫描
- 如果是 MySQL 模式，停掉当前 owner 后，其他 Worker 能在后续轮询中自动接管
- 如果你在上线前做过 owner 演练，建议把 `MYSQL_REHEARSAL_REPORT_FILE` 产出的 JSON 报告和部署变更一起保存

## 常见部署错误

### 1. 页面能打开，但接口全报未登录

检查：

- 是否缺少 `JWT_SECRET`
- 反向代理是否透传了 `Host` 和 `X-Forwarded-Proto`
- 前后端是否被错误拆成了跨域部署

### 2. 生产环境误开开发登录

检查：

- 是否设置了 `DEV_LOGIN_ENABLED=true`
- 是否在公网环境暴露了 `/api/dev/login`

### 3. 上传后文件打不开

检查：

- `LOCAL_UPLOAD_DIR` 是否可写
- 反向代理是否允许 `/uploads/*`
- 本地文件权限是否正确

### 4. 切到 MySQL 模式后服务报错

检查：

- `DATABASE_URL` 是否正确
- 数据库是否可连接
- 是否执行过 `pnpm db:push`
- 是否执行过 `pnpm prepare:mysql-owner` / `pnpm rehearse:mysql-owner` 做过 owner 演练
- 是否至少启动了一个 `pnpm start:automation-worker`
- 如果 Worker 在线但没有扫描，检查是否存在 owner 锁争用或旧实例未退出
- 如果你同时开启了 `AUTOMATION_SCHEDULER_EMBEDDED=1` 和独立 Worker，确认这是你有意为之
- 先查看 `/operations`，再用 `system.publicHealth` 做无认证脚本探测，必要时登录后查看 `system.health`，最后再进入 `/ai` 做更深排查

### 5. AI 配置保存了但运行失败

检查：

- Provider 类型和 Base URL 是否匹配
- 远程 API Key 是否可用
- 本地模型服务是否真的启动

## 推荐实践总结

如果你问“现在最稳的部署方式是什么”，答案是：

1. 单机或局域网内优先使用本地 server 模式。
2. 通过本地 AI 服务接入 Ollama 或 LM Studio。
3. 用反向代理托管，而不是直接裸露应用端口。
4. 真要公网暴露，再加 HTTPS、鉴权、审计和备份策略。

YurriTime 现在最强的点是“本地优先 + AI 工作流 + 数据安全闭环”，部署策略也应围绕这三点服务，而不是反过来牺牲它们。
