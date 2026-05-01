# 运维手册

本文档面向长期运行 YurriTime 的维护者，重点说明：

- 日常检查
- 日志与监控
- 备份与恢复
- 升级流程
- 异常处理
- 密钥与权限管理

如果你还没完成初次部署，请先看 [DEPLOYMENT.md](./DEPLOYMENT.md)。

## 适用场景

本文档适合以下角色：

- 个人自托管维护者
- 局域网部署维护者
- 小团队内部服务维护者

## 你需要知道的运行事实

YurriTime 当前的默认部署模型是：

- 一个 Express 服务统一承载前端与后端
- 本地模式和 MySQL 模式共用相同服务入口
- 本地 server 模式默认由主进程内嵌启动自动调度器
- MySQL 模式推荐额外运行独立的 automation worker
- MySQL 模式下自动化 owner 通过数据库 advisory lock 选举出来，同一时刻只允许一个实例真正执行扫描

这意味着：

- 进程是否活着很重要
- 磁盘、附件目录、备份目录、AI 连接质量都属于运维关注点
- 如果你依赖定时规则自动扫描，除了看 Web 是否在线，还要确认“当前是否存在有效 owner”
- 如果你准备切换多 worker 或怀疑 owner 切换异常，建议先用 `/operations` 做人工巡检，再使用 [MYSQL_OWNERSHIP_REHEARSAL.md](./MYSQL_OWNERSHIP_REHEARSAL.md) 里的演练脚本验证选举与接管

## 运行前检查

启动前至少确认：

- `.env` 正确
- 数据目录可写
- 上传目录可写
- 端口未被占用，或允许自动换端口
- 如果用本地 AI，模型服务已启动
- 如果用 MySQL，数据库可连接

## 日常巡检建议

## 每日检查

建议每天至少看一次：

- 服务是否在线
- 登录是否正常
- 仪表盘是否正常加载
- 待审批 AI 草稿是否长期积压
- 自动化任务是否大量失败
- 磁盘空间是否足够

## 每周检查

建议每周至少做一次：

- 创建整库备份
- 抽样验证一个备份是否可读
- 检查上传目录大小
- 检查 AI 提供方是否仍然可用
- 检查是否存在长期未处理的审批队列

## 每月检查

建议每月至少做一次：

- 做一次恢复演练
- 检查 `.env` 和密钥管理方式
- 清理无效附件和废弃部署目录
- 评估是否需要升级依赖或代码版本

## 日志与观测

## 开发态日志

如果你通过：

```bash
pnpm dev
```

启动，主要日志来自：

- 当前终端标准输出

Windows 脚本启动时还会写：

- `start.log`

## 生产态日志

如果你通过：

```bash
pnpm start
```

启动，日志来自：

- 当前终端
- 你的进程管理器，例如 `systemd`、PM2、Docker 日志

## 你应该重点关注哪些日志

- 启动失败
- 数据库连接失败
- AI 连接失败
- 文件上传失败
- 导入 / 恢复失败
- OAuth 回调失败
- 自动化任务失败
- automation worker 的 owner 获得 / 丢失日志
- worker 停机时是否完成 drain 并释放 owner
- 已登录态下的 `system.health` 返回的 `automation.runtime.owner.*`、`latestTick`、`errorUsers`、`staleUsers`
- 已登录态下的 `system.health.services.database`、`system.health.services.storage`、`system.health.services.ai`
- 无认证最小探针可使用 `system.publicHealth`
- `/operations` 页里的服务级健康卡、`24 小时 / 7 天 / 30 天` 运行趋势、最近事件时间线，以及“仅看失败/告警”过滤
- 失败/告警事件详情抽屉是否能正常打开，并把你精确带到 `/ai` 里的对应自动化子区块；带 `runId` 的任务事件还应能继续定位到运行日志，带 `sourceRecordId` 的事件还应能直接打开关联记录
- `scan-error` 详情里是否能看到更具体的扫描来源与值守状态，而不只是单条失败摘要

## 健康检查建议

YurriTime 当前最实用的健康检查方式不是复杂探针，而是以下组合：

### 最低限度

- 首页是否能返回
- 登录页是否能打开

### 业务层面

- 登录后仪表盘是否加载
- 文件页是否能上传
- 数据安全页是否能列出备份
- AI 页是否能完成一次连接测试

### 接口层面

当前存在公开的 `system.publicHealth` tRPC 路由，可用于无认证存活探测；人工巡检和登录后的详细排查则优先看 `/operations` 与 `system.health`。

建议把排查顺序固定成：

1. 先看 `/operations`
2. 再看 `system.health.automation.runtime.owner.status`
3. 然后看 `system.health.automation.latestTick`、`errorUsers`、`staleUsers`
4. 再看 `system.health.services.database` / `storage` / `ai`
5. 最后再进入 `/ai` 看规则级、任务级的细节

如果你没有专门的探针系统，至少做页面级可达性检查即可。

## 本地模式运维重点

本地 server 模式下，最重要的资产是：

- JSON 数据文件
- 上传附件目录
- 备份目录
- `.env`

### 默认路径

- `data/local-server-data.json`
- `data/uploads/`
- `data/backups/`

如果你配置了 `LOCAL_SERVER_DATA_FILE` 或 `LOCAL_UPLOAD_DIR`，请以实际路径为准。

## MySQL 模式运维重点

MySQL 模式下，最重要的资产是：

- 数据库
- 会话密钥
- `.env`
- 上传目录或外部存储配置

### 额外关注

- 数据库连通性
- 迁移是否执行成功
- 连接池与宿主机资源
- 当前是否存在活跃的 automation owner
- standby Worker 是否长期无法接管
- `/operations` 是否能稳定显示 owner 观察时间、最近扫描、异常/陈旧快照、数据库 / 存储 / AI 服务级健康，以及 `24 小时 / 7 天 / 30 天` 运行趋势/时间线
- `system.health.automation.runtime.owner.status` 是否符合预期
- `system.health.automation.latestTick` 是否持续推进
- `system.health.automation.errorUsers` / `staleUsers` 是否持续升高
- `system.health.services.database.status` / `storage.status` / `ai.status` 是否持续正常
- `/ai` 里的 diagnostics 是否显示最近一次 owner 观察时间

## 备份策略建议

## 本地模式

最少要备份：

- `data/local-server-data.json`
- `data/uploads/`
- `data/backups/`
- `.env`

### 推荐频率

- 高频个人使用：每天一次
- 局域网多人使用：每天一次 + 重大变更前手动备份

## MySQL 模式

最少要备份：

- 数据库
- 本地上传目录或对象存储配置
- `.env`

### 推荐频率

- 至少每日一次数据库备份
- 升级前再做一次即时快照

## 恢复策略建议

恢复前请先确认：

- 当前数据是否需要留存
- 是否已经额外导出最新数据
- 是否保留恢复前现场快照

### 本地模式

推荐顺序：

1. 先在应用内创建一份当前备份
2. 再执行恢复
3. 恢复后立即验证：
   - 登录
   - 首页
   - 附件
   - 数据安全页面

### MySQL 模式

恢复顺序通常是：

1. 恢复数据库
2. 恢复 `.env`
3. 恢复上传目录
4. 重启服务
5. 验证关键业务流

## 升级手册

推荐标准升级流程：

1. 创建备份
2. 记录当前版本
3. 拉取新代码
4. 安装依赖
5. 类型检查
6. 跑测试
7. 构建
8. 先重启 Web，再重启 automation worker
9. 验证关键页面、关键动作，以及新的 owner 是否已接管

示例：

```bash
pnpm install
pnpm check
pnpm test
pnpm build
sudo systemctl restart yurritime
sudo systemctl restart yurritime-automation-worker
```

如果是 MySQL 模式，并且新版本改动涉及数据库：

```bash
pnpm db:push
```

## 回滚建议

如果升级后出问题：

1. 停止服务
2. 回到上一个已知可用代码版本
3. 恢复对应数据快照
4. 先启动 Web，再启动 worker，并确认旧版本 owner 已重新接管

不要只回滚代码而不考虑数据格式变化。

## AI 运维建议

AI 功能上线后，运维不再只是“服务活着就行”，还要看质量和积压。

### 建议关注

- 待审批草稿数量
- 超过 12 小时未处理的草稿
- 自动化失败任务
- AI 提供方连接质量
- 文件分析耗时是否明显上升

### 推荐处理节奏

- 每天清一次审批队列
- 每周检查自动化规则是否仍然符合当前习惯

## 附件运维建议

重点关注：

- 上传目录容量
- 备份中是否正确包含附件
- 恢复后附件是否可访问
- 反向代理是否放行 `/uploads/*`

### 不建议做的事

- 手动批量改动 `uploads/` 目录结构
- 只删数据库记录不删附件
- 只删附件不删数据库元数据

## 安全运维建议

至少持续关注：

- `.env` 是否泄露
- `JWT_SECRET` 是否合理
- 是否误开启 `DEV_LOGIN_ENABLED=true`
- 是否把备份目录暴露给公网下载
- AI 提供方是否可信

## 事故处理手册

## 1. 服务启动失败

优先检查：

- `node_modules` 是否完整
- `.env` 是否有语法问题
- 端口是否冲突
- MySQL 是否可用

## 2. 登录异常

检查：

- 当前运行模式是否与你预期一致
- Cookie 是否正常写入
- 反向代理是否透传 `X-Forwarded-Proto`
- `JWT_SECRET` 是否缺失

## 3. 上传失败

检查：

- 目录权限
- 磁盘空间
- 代理层 body size 限制

## 4. AI 全部失败

检查：

- AI 提供方服务是否存活
- Base URL / API Key / 模型名是否变化
- 本地模型服务是否真的在运行

## 5. 备份恢复失败

检查：

- 备份文件是否完整
- 附件目录是否仍存在
- 当前权限是否允许写入目标路径

## 推荐值班式检查清单

如果这是你长期在线运行的实例，可以用下面这份最小检查清单：

- 服务在线
- 登录正常
- AI 连接正常
- 自动化无大量失败
- 审批队列未长期堆积
- 最近备份成功
- 磁盘空间正常

## 最后建议

对 YurriTime 来说，真正重要的运维目标不是“99.999% 可用性”的营销数字，而是：

- 数据别丢
- 附件别丢
- 升级别把历史记录搞坏
- AI 别悄悄污染数据

只要围绕这四点做运维，系统就会很稳。
