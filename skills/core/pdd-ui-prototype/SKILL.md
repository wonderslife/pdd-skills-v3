---
name: pdd-ui-prototype
description: "Web/iOS/Android 可交互原型预览生成技能，读取 PRD 与 ui/DESIGN.md，生成支持三端视口切换与状态切换的单文件 HTML 原型。当用户需要画 UI 原型、预览界面效果或做交互评审时调用。"
license: MIT
compatibility: 建议提供 ui/DESIGN.md（缺省使用内置语义色板），输出纯静态 HTML 可直接用浏览器打开
metadata:
  author: "PDD Team"
  version: "3.7.0"
  parent: pdd-main
  stack: ["web", "ios", "android"]
  triggers:
    - "/ui-proto"
    - "UI原型"
    - "交互原型"
    - "原型预览"
    - "多端原型"
    - "HTML原型"
    - "线框预览"
---

# PDD UI Prototype - Web / iOS / Android 可交互原型生成技能

## 1. 技能概述

补足 `pdd-design-spec`（明确不负责原型图绘制）的空白：在编写正式业务代码之前，产出**单文件、零构建依赖、可直接浏览器打开**的交互式 HTML 原型到 `ui/prototypes/`，挂接在 `pdd-main` 的人工审核节点。

核心特性：
- **三端视口切换**：内置 `Web (1280px)` / `iOS (390×844)` / `Android (412×915)` 预览框一键切换。
- **三端并排对比**：工具栏「三端并排」模式同屏展示三视口，并带 token parity 标注。
- **四态切换栏**：内置 `normal` / `loading` / `empty` / `error` 交互态预览，避免实现阶段遗漏边界态。
- **Token 对齐**：自动复用 `ui/DESIGN.md` 中的 CSS 变量（含 typography / motion / elevation / dark）。
- **方案先行**：进入整页实现前，先输出 3 个方向（或 hero 单屏方案）并排对比，经冷评审/用户确认后再落整页。

## 2. 执行步骤

### Step 1. 生成原型骨架

```bash
# pdd run-skill-script 自动在项目技能目录与 pdd 安装目录中定位脚本；未安装 pdd CLI 时可改用 node <本技能目录>/scripts/gen-prototype-shell.js
pdd run-skill-script pdd-ui-prototype scripts/gen-prototype-shell.js \
  --title "用户列表" \
  --design ui/DESIGN.md \
  --out ui/prototypes/user-list.html
```

### Step 2. 填充业务页面内容与交互

在骨架中按 PRD 第 4 章和 `ui/DESIGN.md` 填充：
- 真实字段、业务状态标签与操作按钮
- Web 端：表格/筛选栏/分页密度遵循后台规范
- iOS / Android 端：遵循安全区留白、底部主操作与 44pt/48dp 最小点击热区
- `loading`、`empty`、`error` 三个边界态必须真实可点击切换

### Step 3. 人工审核与闭环

将生成的 `ui/prototypes/<slug>.html` 交由用户浏览器预览确认后再进入 `pdd-implement-feature`。

## 3. 与其他技能协作

- 上游：`pdd-design-spec`、`pdd-ui-tokens`
- 下游：`pdd-implement-feature`、`expert-ui-review`
