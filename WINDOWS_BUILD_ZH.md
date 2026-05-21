# YurriTime Windows 构建与部署指南

本文档面向在 Windows 环境下开发、构建和部署 YurriTime 的使用者。

目标：

- 解释本地 server 模式与 MySQL 模式的区别
- 给出 Windows 下可直接执行的开发/构建命令
- 明确 `pnpm db:push` 何时需要、何时不需要
- 说明生产模式下 Web 与 Automation Worker 的启动方式
- 汇总常见报错与排查步骤

## 1. 先理解两种运行模式

### 本地 server 模式

适用场景：

- 个人使用
- 想快速跑起来
- 不打算接 MySQL

特点：

- 不需要 `DATABASE_URL`
- 数据默认存到 `data/local-server-data.json`
- 上传文件默认存到 `data/uploads`
- 不需要执行 `pnpm db:push`

### MySQL 模式

适用场景：

- 你要把数据放进 MySQL
- 你需要更明确的数据库持久化和多进程部署

特点：

- 必须设置 `DATABASE_URL`
- 强烈建议同时设置 `JWT_SECRET`
- 第一次启动前需要执行 `pnpm db:push`

## 2. 环境要求

- Windows 10/11
- Node.js 20+
- PowerShell 5+ 或 PowerShell 7+
- 推荐启用 Corepack
- 推荐使用项目锁定的 `pnpm@10.4.1`

建议先确认：

```powershell
node -v
corepack --version
```

## 3. 开发模式启动

项目根目录已提供两个 Windows 启动脚本：

- `start.ps1`
- `start.bat`

### PowerShell 启动

```powershell
.\start.ps1
```

如果执行策略阻止脚本运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

### 批处理启动

```bat
start.bat
```

脚本会自动：

- 进入项目根目录
- 尝试激活 `pnpm@10.4.1`
- 如未全局安装 `pnpm`，会自动尝试使用 `corepack pnpm`
- 如无 `node_modules` 则执行 `pnpm install`
- 启动 `pnpm dev`
- 把日志写到 `start.log`

如果你需要把当前仓库同步到另一个本地 YurriTime 文件夹，可使用：

```powershell
.\scripts\sync-local-yurritime.ps1 -TargetDir "D:\YurriTime"
```

如果当前机器上只有一个可发现的 YurriTime 副本，也可以直接：

```powershell
.\scripts\sync-local-yurritime.ps1
```

或直接使用批处理包装器：

```bat
scripts\sync-local-yurritime.bat "D:\YurriTime"
```

如果你希望用跨平台 Node 方式执行，也可以：

```powershell
npm run sync:local -- --target "D:\YurriTime"
```

如果你明确希望目标目录和当前仓库完全镜像一致，可加：

```powershell
.\scripts\sync-local-yurritime.ps1 -TargetDir "D:\YurriTime" -Mirror
```

```bat
scripts\sync-local-yurritime.bat "D:\YurriTime" --mirror
```

说明：

- 默认会排除 `.git`、`node_modules`、`dist`、`.planning`、`data`、临时目录和本地 `.env`
- `-Mirror` 会删除目标目录中多余的文件，使用前先确认目标路径正确
- 如果未传 `TargetDir`，脚本会尝试自动发现唯一的 YurriTime 副本；若发现多个候选目录，会要求你显式指定路径
- 如需缩小扫描范围，可改用 Node 方式并追加 `--discover-root "D:\SomeParentDir"`

如果你希望把“有 `DATABASE_URL` 时先迁移、然后再同步代码”收敛成一步，可直接执行：

```powershell
.\scripts\finalize-local-yurritime.ps1 -TargetDir "D:\YurriTime"
```

如果当前机器上只有一个可发现的 YurriTime 副本，也可以直接：

```powershell
.\scripts\finalize-local-yurritime.ps1
```

如果当前是 MySQL 模式，也可以显式传入连接串：

```powershell
.\scripts\finalize-local-yurritime.ps1 -TargetDir "D:\YurriTime" -DatabaseUrl "mysql://root:password@127.0.0.1:3306/yurritime"
```

批处理包装器：

```bat
scripts\finalize-local-yurritime.bat "D:\YurriTime"
```

跨平台 Node 方式：

```powershell
npm run finalize:local -- --target "D:\YurriTime"
```

如果你想缩小自动发现范围，也可以：

```powershell
npm run finalize:local -- --discover-root "D:\Projects"
```

默认地址：

```text
http://localhost:18899/
```

如果端口 `18899` 被占用，服务会自动尝试后续端口，并在终端输出最终端口。

## 4. 手动开发启动

如果你不想用脚本，也可以手动执行：

```powershell
corepack enable
corepack prepare pnpm@10.4.1 --activate
pnpm install
pnpm dev
```

## 5. 本地 server 模式构建

如果你不使用 MySQL，那么构建流程很简单：

### 5.1 准备 `.env`

最小可用示例：

```env
PORT=18899
LOCAL_SERVER_DATA_FILE=./data/local-server-data.json
LOCAL_UPLOAD_DIR=./data/uploads
```

你也可以完全不写上述三项，项目会使用默认值。

### 5.2 执行构建

```powershell
pnpm build
```

### 5.3 启动生产包

```powershell
pnpm start
```

如果你还需要单独跑自动化 Worker：

```powershell
pnpm start:automation-worker
```

## 6. MySQL 模式构建

### 6.1 准备数据库

示例：

```sql
CREATE DATABASE yurritime
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 6.2 准备 `.env`

最小示例：

```env
PORT=18899
DATABASE_URL=mysql://root:password@127.0.0.1:3306/yurritime
JWT_SECRET=replace-this-with-a-long-random-secret
```

### 6.3 执行数据库迁移

```powershell
pnpm db:push
```

如果你希望在 Windows 上先做环境前置检查，再执行迁移，也可以使用：

```powershell
.\scripts\run-db-push.ps1
```

或：

```bat
scripts\run-db-push.bat
```

如果你不想先修改 `.env`，也可以直接把连接串传给 PowerShell 脚本：

```powershell
.\scripts\run-db-push.ps1 -DatabaseUrl "mysql://root:password@127.0.0.1:3306/yurritime"
```

如果你希望用跨平台 Node 方式执行，也可以：

```powershell
npm run db:push:safe -- --database-url "mysql://root:password@127.0.0.1:3306/yurritime"
```

说明：

- 只有在你启用了 MySQL 模式时才需要这一步
- 如果 `DATABASE_URL` 没配置，`drizzle.config.ts` 会直接报错，这是预期行为
- 本地 server 模式不应该执行 `pnpm db:push`

### 6.4 构建与启动

```powershell
pnpm build
pnpm start
```

如果你需要独立调度器：

```powershell
pnpm start:automation-worker
```

## 7. Windows 下的附件存储

当前支持的存储驱动：

- `local`
- `forge`
- `s3`

### 本地驱动

默认值，无需额外配置：

```env
STORAGE_DRIVER=local
LOCAL_UPLOAD_DIR=./data/uploads
```

### Forge 驱动

```env
STORAGE_DRIVER=forge
BUILT_IN_FORGE_API_URL=https://your-forge-storage-host/
BUILT_IN_FORGE_API_KEY=replace-this-with-your-storage-key
```

### S3 驱动

```env
STORAGE_DRIVER=s3
S3_BUCKET=yurritime-files
S3_REGION=ap-southeast-1
S3_ACCESS_KEY_ID=replace-this-with-your-access-key
S3_SECRET_ACCESS_KEY=replace-this-with-your-secret-key
```

可选项：

```env
S3_ENDPOINT=https://s3.example.com
S3_FORCE_PATH_STYLE=false
S3_PUBLIC_BASE_URL=https://cdn.example.com/yurritime-files
```

说明：

- 前端始终通过应用内的 `/uploads/<fileKey>` 访问文件
- 本地驱动直接读取本地目录
- 远端驱动会在服务端鉴权后再跳转到真实下载地址

## 8. 构建产物说明

执行 `pnpm build` 后，主要产物位于：

- `dist/`

其中会包含：

- `dist/index.js`：Web 进程入口
- `dist/automationWorker.js`：Automation Worker 入口
- 前端静态资源

## 9. 常见问题

### 9.1 `pnpm` 找不到

```powershell
corepack enable
corepack prepare pnpm@10.4.1 --activate
```

补充说明：

- 如果你是通过 `start.ps1` 或 `scripts\run-db-push.ps1` 启动，脚本会先尝试激活 `pnpm@10.4.1`
- 如果 `pnpm` 仍不在 PATH 中，脚本会自动回退到 `corepack pnpm`
- 因此在大多数 Windows 本机使用场景下，不需要额外手动全局安装 `pnpm`

### 9.2 `pnpm db:push` 报 `DATABASE_URL is required`

原因：

- 你在本地 server 模式下误执行了数据库迁移
- 或 `.env` 里没有配置 `DATABASE_URL`

处理：

- 如果你用的是本地 server 模式：不要执行 `pnpm db:push`
- 如果你要启用 MySQL：先补 `DATABASE_URL`

### 9.3 `node_modules` 权限错误 / EACCES

按项目内 PowerShell 脚本的建议处理：

```powershell
takeown /F node_modules /R /D Y
icacls node_modules /grant "$($env:USERNAME):(OI)(CI)F" /T
Remove-Item -Recurse -Force node_modules
pnpm install
```

### 9.4 生产模式下文件访问失败

排查顺序：

1. 检查 `STORAGE_DRIVER`
2. 检查本地目录权限或远端存储配置
3. 访问 `/operations` 或相关 system health 页面确认 storage 状态
4. 确认当前用户对 `/uploads/<fileKey>` 仍有访问权限

### 9.5 Automation Worker 是否一定要单独启动

不一定，但推荐分离：

- `pnpm start` 跑 Web
- `pnpm start:automation-worker` 跑调度

如果你明确希望把调度器嵌在 Web 进程内，可设置：

```env
AUTOMATION_SCHEDULER_EMBEDDED=1
```

## 10. 推荐落地顺序

### 最快可用路径

1. 使用本地 server 模式
2. 用 `start.ps1` 启动开发环境
3. 验证登录、记录、文件上传、AI 页面
4. 需要生产包时执行 `pnpm build` + `pnpm start`

### 更完整部署路径

1. 配置 MySQL
2. 配置 `DATABASE_URL` + `JWT_SECRET`
3. 执行 `pnpm db:push`
4. 执行 `pnpm build`
5. 启动 `pnpm start`
6. 如需自动化调度，再启动 `pnpm start:automation-worker`
