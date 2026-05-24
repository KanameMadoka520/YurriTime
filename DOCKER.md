# YurriTime Docker 部署指南

YurriTime 是本地优先的个人记录系统。Docker 部署面向想"开箱即用、不想自己装 Node 工具链"的本地用户和自托管者。本文档覆盖：构建、运行、持久化、备份、升级、常见问题。

> 本文档配合 Phase 1 设计合同（`.planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md`）落地，对应需求项 DOCKER-01 / DOCKER-02 / DOCKER-03。

---

## 0. 前置条件

- Docker 24+ 或 Docker Desktop 4.30+
- 支持 BuildKit（Docker 23+ 默认开启）
- 可用磁盘 ≥ 1 GB（镜像 ~250 MB + 数据卷视使用情况而定）

确认环境：

```bash
docker --version
docker compose version
```

---

## 1. 镜像构建

```bash
docker compose build
```

或：

```bash
docker build -t yurri-time:latest .
```

第一次构建大约 2–4 分钟（取决于网络和 CPU），主要时间用于 `pnpm install` 与 `vite build`。

镜像分三阶段：
1. **deps** — `node:22-alpine` + `pnpm install --frozen-lockfile`（含 dev 依赖，仅供构建）
2. **build** — `pnpm build`，产出 `dist/public/`、`dist/index.js`、`dist/automationWorker.js`
3. **runtime** — 只装 `--prod` 依赖 + 拷贝 `dist/`，以非 root `node` 用户启动

---

## 2. 启动

```bash
cp .env.example .env       # 第一次部署时
# 编辑 .env，至少把 JWT_SECRET 改成你自己的随机字符串
docker compose up -d
```

随后浏览器打开：<http://localhost:3000>

第一次访问时还没有用户，YurriTime 会引导你"创建首个管理员"。账户信息保存在数据卷里，下一次启动会保留。

---

## 3. 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | 容器内监听端口；与 `EXPOSE` 一致，不建议改 |
| `YURRI_HOST_PORT` | `3000` | 宿主映射端口；compose 用，例如改成 `18899` |
| `JWT_SECRET` | `yurri-local-dev-secret-please-change` | Cookie 签名。**生产部署务必改成强随机值**。`openssl rand -hex 32` 即可 |
| `NODE_ENV` | `production` | 影响日志/错误细节，保持默认 |
| `LOCAL_SERVER_DATA_FILE` | `/app/data/local-server-data.json` | 本地 JSON Store 主文件 |
| `AUTOMATION_SCHEDULER_EMBEDDED` | `true` | 本地模式下让自动化调度跑在主进程里。多节点 MySQL 部署需置为 `false` |
| `AUTOMATION_TICK_MS` | `60000` | 自动化轮询周期 |
| `DATABASE_URL` | _（不设置）_ | 设置后将切换到 MySQL 模式（高级），未配置即走本地 JSON |

更多 AI / S3 / OAuth 相关变量可参考 `server/_core/env.ts`，本地模式通常不需要。

---

## 4. 持久化与数据卷

YurriTime 把所有持久状态都收敛在 `/app/data`：

```
/app/data/
├── local-server-data.json   # 主数据文件（账户、记录、设置）
├── uploads/                 # 用户上传的文件
└── backups/                 # YurriTime 自身产生的备份归档
```

`docker-compose.yml` 把宿主命名卷 `yurri-data` 挂到这里：

```yaml
volumes:
  - yurri-data:/app/data
```

**只有这一个卷需要备份。** 不要把 `data/` 目录直接 bind-mount 到宿主目录（除非你清楚知道权限/路径分隔符在跨平台时的坑）。

### 4.1 查看卷内容

```bash
docker volume inspect yurri-data
docker run --rm -v yurri-data:/data alpine ls -la /data
```

### 4.2 从宿主备份卷

```bash
# 把整个数据卷打成 tar.gz，落到宿主当前目录
docker run --rm \
  -v yurri-data:/data \
  -v "$PWD:/backup" \
  alpine tar czf "/backup/yurri-data-$(date +%F).tar.gz" -C /data .
```

Windows PowerShell 等价：

```powershell
docker run --rm `
  -v yurri-data:/data `
  -v "${PWD}:/backup" `
  alpine tar czf "/backup/yurri-data-$(Get-Date -Format yyyy-MM-dd).tar.gz" -C /data .
```

### 4.3 把宿主备份恢复回去

```bash
# 注意：这会覆盖卷里的所有数据，操作前先确认你知道在做什么
docker compose down
docker run --rm \
  -v yurri-data:/data \
  -v "$PWD:/backup" \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/yurri-data-2026-05-25.tar.gz -C /data"
docker compose up -d
```

YurriTime 自身的 `数据安全 > 恢复` 流程在这一层之上：它会在恢复前先做一次内嵌快照，写到同一个卷的 `backups/` 目录里。两层备份并不冲突 — 卷级备份适合机器迁移，应用层备份适合用户日常回滚。

---

## 5. 升级

YurriTime 走 git 主分支拉取（暂未发布镜像仓库）：

```bash
git pull
docker compose build --no-cache yurri
docker compose up -d
```

升级前建议先做一次卷备份（§4.2）。

数据迁移规则：
- 本地 JSON Store 在启动时会自动检查版本号，并在必要时做一次 in-place 迁移。
- 真实环境下迁移失败会停止启动并打印错误；可以从备份恢复（§4.3），不会出现"半迁移"状态。

---

## 6. 反向代理（可选）

容器只暴露 HTTP 3000。生产部署建议在前面加一层反向代理：

- Caddy / Nginx / Traefik 任选其一
- 强制 HTTPS（YurriTime cookie 会自动 `Secure` 标记）
- 限速登录路径（建议 5 req/min/IP）— 这条目前由代理层负责，应用层登录速率限制是 Phase 2 的事
- 仅在私网/VPN 内访问的话可以省略 HTTPS，但 cookie 强度会下降

参考已有部署文档：`DEPLOYMENT.md`。

---

## 7. 常见问题

### 7.1 端口被占用

修改 `.env`：

```env
YURRI_HOST_PORT=18899
```

然后 `docker compose up -d`。容器内仍然是 3000，宿主访问改用 18899。

### 7.2 容器启动后立刻退出

```bash
docker compose logs yurri --tail=200
```

最常见的原因：JWT_SECRET 没设置（在 MySQL 模式下是必须的，本地模式 0.x 起也建议设置）。

### 7.3 数据卷想完全清空重来

```bash
docker compose down
docker volume rm yurri-data
docker compose up -d
```

⚠️ 这会**永久删除**所有用户数据。

### 7.4 容器内调试

```bash
docker compose exec yurri sh
# 容器是 alpine，无 bash
ls /app/data
node -e "console.log(process.env.LOCAL_SERVER_DATA_FILE)"
```

### 7.5 跨主机迁移

把卷打包（§4.2），拷贝到新机器，恢复（§4.3）。版本要保持一致或新机器上的 YurriTime 版本号 ≥ 旧机器，否则迁移可能反向不兼容。

---

## 8. 安全清单（自托管最小要求）

照 `SECURITY.md` 的约束，Docker 部署额外注意：

- [ ] `JWT_SECRET` 已改成强随机值
- [ ] 反向代理层启用 HTTPS（如果开放公网）
- [ ] 反向代理对 `/api/auth/*` 路径加速率限制
- [ ] 至少有一条卷级备份计划（cron + §4.2 脚本）
- [ ] AI Provider 用远程 endpoint 时知晓数据外发边界
- [ ] 如果开启了 MySQL 模式（`DATABASE_URL`），数据库账号最小权限化

---

## 9. 文件清单

| 文件 | 作用 |
|---|---|
| `Dockerfile` | 多阶段构建，alpine 运行时 |
| `docker-compose.yml` | 单服务一卷，端口/环境变量定义 |
| `.dockerignore` | 构建上下文裁剪 |
| `.env.example` | 环境变量模板 |
| `DOCKER.md` | 本文件 |

`README.md` 的"快速开始"会指回这里。
