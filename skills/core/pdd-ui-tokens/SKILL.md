---
name: pdd-ui-tokens
description: "跨端 Design Token 转译技能，读取 ui/DESIGN.md 的 YAML front matter，一键生成 Web CSS 变量、Android Compose DesignTokens.kt 与 iOS SwiftUI DesignTokens.swift。当用户需要同步设计 token、导出多端样式变量或桥接 DESIGN.md 与前端/移动端代码时调用。"
license: MIT
compatibility: 需要 ui/DESIGN.md（含 YAML front matter 中的 colors / spacing / radius 等语义 token）
metadata:
  author: "PDD Team"
  version: "3.7.0"
  parent: pdd-main
  stack: ["web", "ios", "android"]
  triggers:
    - "/ui-tokens"
    - "UI token"
    - "Design Token"
    - "token转译"
    - "同步设计变量"
    - "导出CSS变量"
    - "DesignTokens"
---

# PDD UI Tokens - 跨端 Design Token 转译技能

## 1. 技能概述

把 `ui/DESIGN.md` 中的 YAML front matter 语义 token（如 `colors.primary`、`colors.state-rejected`、`spacing.md`、`radius.sm`）**确定性地转译**为三端可直接消费的代码文件，解决“设计规范写完就吃灰、多端色值各自硬编码”的断层问题。

```
ui/DESIGN.md ──→ pdd-ui-tokens (export-tokens.js)
                    ├─ Web:     ui/tokens/tokens.css
                    ├─ Android: ui/tokens/DesignTokens.kt   (Jetpack Compose)
                    └─ iOS:     ui/tokens/DesignTokens.swift (SwiftUI)
```

## 2. 执行方式

```bash
# pdd run-skill-script 自动在项目技能目录与 pdd 安装目录中定位脚本；未安装 pdd CLI 时可改用 node <本技能目录>/scripts/export-tokens.js
pdd run-skill-script pdd-ui-tokens scripts/export-tokens.js \
  --input ui/DESIGN.md \
  --out ui/tokens \
  --platforms web,android,ios
```

参数说明：
- `--input`：设计规范路径（默认 `ui/DESIGN.md`）
- `--out`：输出目录（默认 `ui/tokens`）
- `--platforms`：目标平台，逗号分隔（默认 `web,android,ios`）

## 3. 转译规则

1. **解析 `{ref}` 引用**：自动递归展开如 `"{colors.primary}"` 的语义引用（带循环引用防护）。
2. **命名映射**：
   - Web CSS：`colors.state-rejected` → `--color-state-rejected`
   - Android Compose：`colors.state-rejected` → `DesignTokens.Colors.stateRejected`（`Color(0xFF...)`）
   - iOS SwiftUI：`colors.state-rejected` → `DesignTokens.Colors.stateRejected`（`Color(hex: 0x...)`）
3. **尺寸单位**：`spacing` / `radius`（兼容 `rounded`）中的 `px` 数值自动映射到 Web `px`、Android `.dp`、iOS `CGFloat`。
4. **深色模式**：`colors-dark` 语义组会同时导出到三端（Web `[data-theme="dark"]`、Android `ColorsDark`、iOS `ColorsDark`），键名与 `colors` 一一对应。
5. **Token Model v2（可选组，存在才输出）**：
   - `typography`：字阶（`size` / `lineHeight` / `weight` / `letterSpacing` / `family`）→ Web `--font-*` / Android `Typography` / iOS `Typography`
   - `motion`：`duration-*`（ms）与 `ease-*` → Web `--motion-*` / Android `Motion` / iOS `Motion`
   - `elevation`：阴影分级 → Web `--elevation-*` / Android `Elevation` / iOS `Elevation`
6. **Parity 自检**：导出结果包含 `parity` 字段（`ok` / `parity` / `total` / `missing`），校验三端键集合一致率必须 100%；也可调用 `verifyTokenParity(tokens)` 单独校验。

## 4. 与其他技能协作

- 上游：`pdd-design-spec`（产出 `ui/DESIGN.md`）
- 下游：`pdd-ui-prototype`（复用 `tokens.css`）、`pdd-implement-feature`、`expert-vue3`、`expert-jetpack`、`expert-swiftui`
- 审计：`expert-ui-review`（检查源码是否绕过 token 硬编码色值）
