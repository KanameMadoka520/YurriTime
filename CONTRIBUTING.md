# 贡献指南

感谢你为 YurriTime 做贡献。

本项目当前的核心原则是：

- 本地优先
- 多用户可用
- AI 能力可审计、可确认、可撤销
- 内置模块与自定义记录并重
- 先保证可用，再扩展能力

如果你的改动会破坏这些原则，需要在变更说明中明确写出原因和权衡。

## 适用范围

本文档适用于：

- 代码贡献
- 文档贡献
- 测试补充
- 缺陷修复
- 新模块设计

## 开发环境

推荐环境：

- Node.js 20+
- Corepack
- `pnpm@10.4.1`

初始化：

```bash
corepack enable
corepack prepare pnpm@10.4.1 --activate
pnpm install
```

开发启动：

```bash
pnpm dev
```

类型检查：

```bash
pnpm check
```

测试：

```bash
pnpm test
```

构建：

```bash
pnpm build
```

## 先理解项目，再动手

开始改代码前，建议至少理解：

- [README.md](./README.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [SECURITY.md](./SECURITY.md)

尤其是以下几件事：

- 本地 server 模式和 MySQL 模式并存
- 许多功能默认要兼容本地多用户
- AI 写入链路不是直接落库，而是 preview / confirm / undo
- 附件已经纳入导出 / 导入 / 备份语义

## 贡献前的基本判断

请先判断你的改动属于哪类：

### 1. 文档或纯前端文案

通常风险最低，但仍要确认：

- 文案是否与代码行为一致
- README / CHANGELOG 是否需要同步更新

### 2. 普通业务功能

例如：

- 仪表盘
- 自定义记录
- 趋势页
- 命令面板

要求：

- 不破坏现有页面入口
- 不让本地模式失效
- 有明显用户价值

### 3. 高风险改动

例如：

- 认证与会话
- AI 写入逻辑
- 文件存储
- 本地数据格式
- 导入 / 导出 / 备份 / 恢复
- 自动化调度

要求：

- 必须补测试
- 必须考虑兼容性
- 必须同步更新文档
- 必须明确写出风险与回滚思路

## 代码风格与工程约束

### 通用原则

- 保持 TypeScript 类型清晰，不要用大面积 `any`
- 优先复用已有抽象，而不是绕过当前层次直接写“捷径”
- 不要把只适用于某一种运行模式的逻辑偷偷写成全局默认
- 不要把高风险写入做成不可撤销黑盒

### 前端约束

- 前端页面放在 `client/src/pages/`
- 可复用 UI 放在 `client/src/components/`
- 页面级参数、深链和状态逻辑优先收敛到 `client/src/lib/`
- 用户可见功能改动应考虑命令面板、Dashboard、AI 深链的一致性

### 后端约束

- 服务入口在 `server/_core/index.ts`
- 路由汇总在 `server/routers.ts`
- 数据访问优先经由 `server/db.ts`
- 本地模式语义在 `server/localDb.ts`
- AI 行为统一收敛到 `server/ai.ts`
- 自动化调度统一收敛到 `server/automation.ts`

## 数据兼容性约束

如果你修改以下任一项，必须考虑历史兼容：

- 本地 JSON Store 结构
- 用户导出格式
- 本地备份档案结构
- AI Run 结构
- 自动化规则结构
- 自定义记录模板结构

原则：

- 优先向后兼容
- 导入逻辑要尽量做降级兼容
- 恢复逻辑要能识别旧备份格式

## 测试要求

以下类型改动原则上必须补测试：

- 缺陷修复
- 数据格式修改
- 安全相关改动
- AI 行为改动
- 自动化 / 调度改动
- 导入导出 / 备份恢复改动

测试位置建议：

- 前端纯逻辑：`client/src/lib/*.test.ts`
- 后端行为：`server/*.test.ts`

最低要求：

- `pnpm check`
- `pnpm test`

高影响改动建议额外验证：

- `pnpm build`

## 文档要求

以下情况必须同步更新文档：

### 更新 README

如果改动影响：

- 安装与启动方式
- 环境变量
- 用户可见功能清单
- AI 支持协议
- 数据路径或部署方式

### 更新 SECURITY

如果改动影响：

- 认证
- 会话
- 权限
- 存储
- 上传
- 备份 / 恢复
- AI 数据外发边界

### 更新 CHANGELOG

如果改动属于：

- 新功能
- 行为变更
- 修复
- 安全修复
- 文档体系升级

## 提交建议

建议把一个提交控制在“一个清晰目标”内，例如：

- `feat(ai): add auto-run deep links for review and memory query`
- `fix(local-db): preserve attachment bundle during import`
- `docs: rewrite README and add security policy`

不是强制使用 Conventional Commits，但建议做到：

- 标题短
- 目的单一
- 能看出影响面

## Pull Request 建议内容

建议在 PR 描述中写清楚：

- 这次改了什么
- 为什么要改
- 风险点在哪里
- 如何验证
- 是否影响本地 server 模式
- 是否影响导入 / 导出 / 备份 / AI 兼容性

## 新功能设计建议

新增功能前请先回答：

1. 它是否同时兼容本地模式和服务端模式？
2. 它是否需要进入命令面板、Dashboard 或搜索中心？
3. 它是否会产生新的数据结构、导入导出语义或权限边界？
4. 它是否会把更多数据发送给 AI / 第三方服务？
5. 它是否需要趋势统计或复盘入口？

如果至少有两个答案是“是”，说明这不是小改动，应先做设计说明。

## 高风险区域特别说明

### 认证与会话

涉及文件：

- `server/localDb.ts`
- `server/_core/cookies.ts`
- `server/_core/devAuth.ts`
- `server/_core/oauth.ts`

要求：

- 不降低 Cookie 安全属性
- 不在公网默认启用开发登录
- 不破坏本地多用户隔离

### AI

涉及文件：

- `server/ai.ts`
- `client/src/pages/AIAssistant.tsx`
- `client/src/lib/ai*`

要求：

- 优先保留 preview / confirm / undo
- 不把危险写入变成不可审查黑盒
- 新协议或新提供方要说明兼容边界

### 数据安全

涉及文件：

- `server/localDb.ts`
- `server/db.ts`
- `client/src/pages/DataSafety.tsx`

要求：

- 不能悄悄破坏旧备份
- 不能丢附件
- 导入前快照和恢复前快照语义不能被绕过

## 对 Issue 的建议

提问题时请尽量包含：

- 使用模式：本地 server / MySQL
- 启动方式：`pnpm dev` / `pnpm start`
- 是否启用 AI
- 是否涉及上传附件
- 复现步骤
- 实际结果
- 预期结果

## 行为底线

请不要提交：

- 真实生产密钥
- 真实生产数据库连接串
- 真实用户数据导出包
- 包含敏感附件的测试样本

如果你需要复现问题，请构造最小化的匿名样本。

## 最后说明

YurriTime 不是一个“只做页面堆砌”的项目。

如果你的贡献会影响：

- 本地可用性
- 多用户隔离
- 数据安全
- AI 审批链路

请把工程质量放在速度前面。
