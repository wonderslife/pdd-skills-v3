---
name: expert-ui-review
description: "Web/iOS/Android UI 视觉与规范审查专家，自动检测硬编码色值、WCAG 对比度不足、无障碍标签缺失与边界态遗漏。当用户需要审查 UI 实现、检查设计规范一致性或做界面可用性体检时调用。"
license: MIT
compatibility: 支持 Web (.vue/.css/.scss/.tsx/.jsx)、Android (.kt) 与 iOS (.swift) 源码静态审计
metadata:
  author: "PDD Team"
  version: "3.7.0"
  stack: ["web", "ios", "android"]
  triggers:
    - "/ui-review"
    - "UI审查"
    - "界面审查"
    - "设计走查"
    - "视觉审计"
    - "对比度检查"
    - "硬编码色值"
---

# UI 视觉与规范审查专家 / Cross-Platform UI Review Expert

## 1. 技能概述

对照 `ui/DESIGN.md`、WCAG AA 对比度及移动端人机交互规范（HIG / Material 3），对 **Web / Android / iOS** 三端 UI 实现代码执行静态走查与人工审查。

## 2. 确定性审计脚本

```bash
# pdd run-skill-script 会在项目技能目录（.pdd/config.yaml 的 ide.skills_dir，或 .trae/.claude/.cursor/.codex/.skills）
# 与 pdd 安装目录中自动定位本技能的脚本；未安装 pdd CLI 时可改用 node <本技能目录>/scripts/audit-ui.js 直接执行
pdd run-skill-script expert-ui-review scripts/audit-ui.js \
  --dir . \
  --contrast "#1D2129:#FFFFFF"
```

自动检测项：
| 规则 | 端侧 | 级别 | 说明 |
|---|---|---|---|
| `UI_HARDCODED_HEX` | Web | warning | CSS/Vue/TSX 中直接写死 `#xxxxxx` 色值（排除 `:root` 与 `tokens.css`） |
| `UI_HARDCODED_COMPOSE_COLOR` | Android | warning | Compose 中直接写死 `Color(0x...)`（排除 `DesignTokens.kt`） |
| `UI_HARDCODED_SWIFT_COLOR` | iOS | warning | SwiftUI/UIKit 中直接写死 `Color(red:...)` / `UIColor(red:...)`（排除 `DesignTokens.swift`） |
| `UI_WEB_IMG_MISSING_ALT` | Web | warning | `<img>` 缺少 `alt` 属性 |
| `UI_ANDROID_MISSING_CONTENT_DESC` | Android | info | `Image(` 调用缺少 `contentDescription` |
| `UI_IOS_MISSING_A11Y_ID` | iOS | info | SwiftUI `Button` 缺少 `accessibilityIdentifier` / `accessibilityLabel` |
| `UI_CONTRAST_LOW` | 通用 | error | `--contrast fg:bg` 对比度低于 WCAG AA 4.5:1 |

### 2.1 AI-Tell 规则引擎（3.7.0 新增，`lib/quality/ui-tells/`）

`audit-ui.js` 的 `tells` 字段输出规则引擎结果（既有 7 项规则输出格式不变）：

- **分级**：`Floor`（P0，error，CI 阻断）/ `Reflex`（P1，warning，默认提示）/ `Finish`（P2，info，不阻断）
- **Tell Score**：0–100，`100 - 15×Floor - 5×Reflex - 2×Finish`（豁免与未验证项不计罚分）
- **豁免**：行内注释 `// pdd-ui-ignore RULE_ID: 理由`（同行或下一行生效）+ `ui/DESIGN.md` 的 `direction.waivers` 全局豁免
- **检测纪律**：默认 `--readonly` 只读审计、不修改任何文件；修复必须先按编号确认（`--fix --confirm RULE_ID[,RULE_ID]`，未确认退出码 2）；无法从代码验证的规则标记 `unverified`，不计入 P0 阻断
- **三端原生反模式**：`NATIVE_WEBSITE_IN_PHONE` / `NATIVE_HAMBURGER_PRIMARY_NAV` / `NATIVE_FAKE_TABBAR` / `NATIVE_ANDROID_M2_IMPORT` / `NATIVE_IOS_IGNORE_SAFE_AREA`，映射表见 `lib/quality/ui-tells/native-mapping/{web,android,ios}.json`

```bash
# 只读审计 + AI-Tell 评分
pdd run-skill-script expert-ui-review scripts/audit-ui.js --dir . --readonly --design ui/DESIGN.md
```

## 3. 人工走查补充清单

- **状态完整性**：列表/详情页是否同时实现 `loading` / `empty` / `error` / `normal`。
- **热区尺寸**：iOS 点击热区 `>= 44×44pt`，Android `>= 48×48dp`，Web `>= 24px`。
- **颜色非唯一编码**：业务状态是否同时配齐颜色 + 图标或文字标签。
- **深色模式与动态字号**：避免硬编码固定高度截断多行文本。
- **去 AI 味验收**：Tell Score ≥85、P0=0、P1 ≤3 条/页且全部有豁免理由；遮 logo 冷评审仍能识别为「这个产品」；三端 token parity 100%、结构/状态/文案键一致率 ≥95%（`scripts/ui-parity-check.js`）；渲染证据包（320/768/1440/1920 + 移动视口 + 200% 缩放 + 焦点顺序）由 `scripts/ui-evidence.js` 产出。

## 4. 与其他技能协作

- 上游：`pdd-design-spec`、`pdd-ui-tokens`、`pdd-ui-prototype`
- 并行：`pdd-code-reviewer`、`expert-vue3`、`expert-jetpack`、`expert-swiftui`
