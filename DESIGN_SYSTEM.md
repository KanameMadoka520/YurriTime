# YurriTime 设计系统

本文件是 YurriTime 前端贡献者的速查手册：在动手改 UI 之前，请先读它。它**不是**完整的设计合同，而是一份"动手前要先知道的事"。

完整的设计合同（含每个 token 的精确数值、每个页面的布局规则、每条文案的语调约束）保留在仓库本地的 `.planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md`。

---

## 设计意图

> 安静的、可长期信任的本地优先记录系统。

YurriTime 不是 SaaS Dashboard，不是 AI 聊天壳。视觉与文案应让用户感到这是一个**乐器化、留得住的工具**：

- 类型驱动层级（type-driven hierarchy），而不是图标或颜色驱动
- 单一点缀色（ink-blue），不要 per-section 多彩
- 平面 + 1px 边框为主，elevation 极少使用
- 文案直白、第二人称、绝不夸张

## 反模式（禁止）

| 禁用 | 原因 |
|---|---|
| `glass-card` / `backdrop-blur-*` 玻璃态 | 已读作 2021 SaaS hype，与"档案级、可信赖"反向 |
| `glow-indigo` / `glow-emerald` / `glow-amber` 渐变光晕 | 同上 |
| 给主导航或卡片标题用 `text-indigo-500` / `text-violet-500` 等装饰色 | 单点缀色合同；多彩等于"AI 生成的 demo dashboard" |
| `font-bold`（700+）、`italic` 段落、ALL UPPERCASE 标题 | 字重只允许 400 / 500 / 600 |
| 表情符号开头的 heading（如 `🚀 快速开始`） | 用 lucide 图标 |
| 自造圆角 `rounded-3xl`、自造阴影 `shadow-2xl` | 圆角 / 阴影只有有限几档 |
| 引入第三方 block 库（Mantine / Chakra / Ant 等） | 合同锁定 shadcn + Radix |

被动检查方法：grep 仓库 `glass-card\|glow-\|text-(indigo\|emerald\|amber\|sky\|violet\|rose\|cyan\|teal)-500` 不应出现在新 PR 的 diff 里（语义状态色除外，见下文）。

## 颜色

### Token 层

所有颜色都通过 CSS 变量在 `client/src/index.css` 暴露。**不要硬编码 hex/oklch**，永远用 `bg-primary / text-foreground / text-muted-foreground / bg-card` 这种语义类。

变量族：

- `--background / --foreground` — 应用底色与正文色
- `--card / --popover` — 平面卡片与悬浮层
- `--primary / --primary-foreground` — 单点缀色（ink-blue），仅用于激活态、主按钮、focus ring
- `--secondary / --muted / --accent` — 三档中性灰
- `--destructive / --success / --warning` — 语义状态色
- `--border / --input / --ring`
- `--chart-1..5` — 单色 mono-tints（不要把图表分类映射成多彩）

### 状态色 ≠ 装饰色

下面这些**保留**使用，因为它们传达语义而不是装饰：

- 失败 / 错误：`text-destructive` 或 lucide `AlertCircle`
- 警告 / 待处理：`text-warning` / `--warning`
- 成功 / 已完成：`text-success` / `--success`
- 表格里"已通过 / 失败 / 跳过"列：仍可用 emerald/amber/rose 配合图标

但**装饰用的页面标题图标**、**卡片标题图标**、**侧边栏 nav 图标**——一律 `text-muted-foreground`。

## 字体与字号

`--font-sans` 已绑定 Inter Variable（自托管，已通过 `@fontsource-variable/inter` 安装）+ Noto Sans SC（中文回退）。

允许的字号（Tailwind class）：

| Class | px | 用途 |
|---|---|---|
| `text-xs` | 12 | 表格 meta、面包屑、辅助说明 |
| `text-sm` | 14 | 默认正文、表单 label |
| `text-base` | 16 | 长文阅读、AI 草稿预览 |
| `text-lg` | 18 | 段落标题、对话框标题 |
| `text-2xl` | 24 | 页面 H1 |
| `text-3xl` | 30 | 仅在大型仪表盘 hero 数字使用，配 `tabular-nums` |

字重：`font-normal`(400) / `font-medium`(500) / `font-semibold`(600)。**禁用 `font-bold`/`font-extrabold`**。

需要数字对齐的位置（计数、时间、文件大小）用 `tabular-nums` 类或 `[data-numeric="true"]`。

## 间距、圆角、阴影

间距（4-pt）：`0 / 1 / 2 / 3 / 4 / 6 / 8 / 12 / 16`，对应 0–64px。**不要用 `p-5 / p-7 / p-9` 这种**（除非命中触摸目标 ≥44px 的特例，比如 `h-11`）。

圆角：`--radius` 基线 = 0.5rem (8px)。

- `rounded-sm` (4px) — badge、tag
- `rounded-md` (6px) — input、button
- `rounded-lg` (8px) — card、popover、dialog
- `rounded-xl` (12px) — large dialog、drawer
- `rounded-full` 仅 status dot 与 avatar

阴影：三档，**禁用更夸张**。卡片默认是 1px border + 无阴影。

- `shadow-xs` — input/border 微妙
- `shadow-sm` — popover、dropdown
- `shadow-md` — dialog、drawer

## 信息架构

主导航锁定为 6 主项 + 1 Advanced disclosure：

```
仪表盘 / 记录 / 时间 / 文件 / AI 工作台 / 数据安全
更多 · ADVANCED ▾
  通知中心 · 运行健康 · 统计复盘 · 项目目标 · 算法训练 · 搜索中心
```

新增页面前请先问：**它能不能并入现有 6 项之一？** 如果回答模糊，那就放进 Advanced。不要扩张主导航。

时间集群（番茄钟 / 日程 / 睡眠）共用 `pages/Time.tsx` 标签外壳，URL 保留 `/pomodoro|/schedule|/sleep` 不动以兼容现有深链。

## 组件库

只用 `client/src/components/ui/` 下的 shadcn primitives（53 件）。不允许：

- 引入新的 UI 框架
- 把 Radix primitives 重新包装出第二份 `client/src/widgets/` 副本
- 直接调用 `@radix-ui/react-*` 而绕过 vendored wrapper

需要新原子？先检查 vendored 文件，再考虑给 shadcn 新加一件（`pnpm dlx shadcn@latest add xxx`）；不要手写一个并发的版本。

## 动效

只允许这些时长：

- `120ms` — hover、focus 渐变
- `180ms` — popover/dropdown/page route 切换
- `260ms` — dialog enter、drawer slide

**页面切换是 opacity-only**，已经在 `AppLayout.tsx` 写死。不要给 main content 加 vertical/horizontal slide。

`prefers-reduced-motion: reduce` 在 `index.css` 的 `@layer base` 里已统一短路；如需 framer-motion 自定义 reduced motion，请用 `MotionConfig reducedMotion="user"`。

## 文案语调

- 第二人称（你），present tense，简短
- 禁词：`极速 / 智能 / 强大 / 革命 / 一键 / 立刻 / 全新 / AI 加持`
- 错误信息三段：**原因 → 影响 → 恢复动作**

  > 导出失败：磁盘空间不足。没有数据被修改。**[释放空间后重试]**

CTA 动词建议（不强求统一，但不要混用）：

- 创建 → "新建"
- 保存 → "保存"
- 确认 AI 写入 → "确认写入"
- 撤销 → "撤销"
- 删除 → "删除"
- 导出 / 创建备份 / 恢复 → 保留语义动词，不要换成 "立即导出" "一键恢复"

## 我应该改哪里？

| 改动 | 位置 |
|---|---|
| 新增 / 改设计 token | `client/src/index.css` 顶部 `@theme inline` 与 `:root` / `.dark` |
| 新增 UI primitive | `client/src/components/ui/<name>.tsx`（用 shadcn CLI 添加，不要手写）|
| 改主导航 | `client/src/components/AppLayout.tsx`（请先确认你真的要进 6 主项，否则放 Advanced）|
| 改全局命令面板 | `client/src/components/GlobalCommandPalette.tsx` |
| 改主题切换行为 | `client/src/contexts/ThemeContext.tsx` 与 `client/src/lib/themePreferences.ts` |
| 新增页面 | `client/src/pages/<Name>.tsx`，并在 `App.tsx` 注册 lazy route |

## 提交前自检

- `pnpm check` 通过
- `pnpm build` 通过
- 新增/改动的 className 不命中反模式 grep
- 不引入新 UI 框架依赖
- 不在主导航加第 7 项
- 颜色用语义类（`bg-card / text-foreground / text-muted-foreground` 等），不硬编码 hex
- 装饰用的图标颜色不是 `text-indigo-500` / `text-violet-500` 这类多彩点缀

## 参考

- [ARCHITECTURE.md](./ARCHITECTURE.md) UI 设计系统段
- [README.md](./README.md) 信息架构表
- 完整设计合同（仓库本地）：`.planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md`
