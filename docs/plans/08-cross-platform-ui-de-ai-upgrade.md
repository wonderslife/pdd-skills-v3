# pdd-skills 跨平台 UI「去 AI 味」升级方案（评审稿）

> 版本：v0.2（评审稿，已补全 GitHub 调研最佳实践） | 日期：2026-12-27 | 状态：**已实施（3.7.0）**
> 基线版本：pdd-skills **3.6.5**（tag v3.6.5 = `bd323e3`）
> 目标版本：**3.7.0**（minor，纯增量）
> 研究基础：[ui-de-ai-methods-github-20261227.md](../reviews/ui-de-ai-methods-github-20261227.md)（GitHub 20 个去 AI 味项目的深度分析）
> 红线声明：本方案所有改动均为 **additive**；60 个既有技能语义、REST 端点、SDK 签名、TOKO 262 测试基线零变更；未经评审通过不动手写代码。

---

## 1. 基线核验与 3.6.5 同步（需求 1）

### 1.1 版本事实核验（2026-12-27 实测）

| 项 | 结果 | 证据 |
|----|------|------|
| npm registry 最新版 | **3.6.5** | `npm view pdd-skills version` → `3.6.5` |
| GitHub 最新 tag | v3.6.5 = `bd323e3` | `git ls-remote --tags origin` |
| 本地工作区 | 3.5.0（`56b40a6`），落后 5 个 commit | `git log` |
| 3.5.0→3.6.5 差异 | 541 文件：84 新增 / 319 删除 / 113 修改 | `git diff --name-status` |
| 关键新增 | iOS 全链路（`lib/ios/` 4 模块 + `ios-toolchain` 插件 + expert-swift/swiftui/ios/ios-test 4 技能）、跨端 UI 三技能（**pdd-ui-tokens / pdd-ui-prototype / expert-ui-review**）、CI 门禁脚本（`verify-static.js` / `ci-eval-gate.js` / `ci-pack-gate.js`） | `git diff` |
| 关键删除 | 误入库的 `node_modules/`（319 个删除文件的主体） | `git diff` |
| 质量修复 | 全部 SKILL.md front matter 统一 3.6；`pdd-ba` 等非法 YAML 触发器（`- /a \| /b`）已修复为合法数组 | `git show v3.6.5:skills/core/pdd-ba/SKILL.md` |

### 1.2 同步动作（Phase 0 前置，当前环境受限）

- 当前环境 **GitHub 直连失败**（`Failed to connect to github.com port 443`），npm registry 可达。同步方案：
  1. 首选：网络恢复后 `git fetch origin && git merge --ff-only v3.6.5`；
  2. 备选：`npm pack pdd-skills@3.6.5` 取 tarball 解包对齐（会丢 git 历史，仅应急）；
  3. 同步后跑 3.6.5 全量测试基线（TOKO 262 + 3.6 新增用例）确认零回归，再进入本方案后续阶段。
- **本评审稿基于 v3.6.5 的对象内容撰写（本地已有 tag 对象，未合并工作区）**，实施前以实际合并结果为准。

---

## 2. 能力边界评估（需求 2）

### 2.1 3.6.5 已具备的跨端 UI 资产

| 资产 | 位置 | 能力 | 对「去 AI 味」的价值 |
|------|------|------|---------------------|
| 设计规范契约 | `ui/DESIGN.md` + `pdd-design-spec/scripts/check-design.js` | 校验 `colors/typography/spacing/rounded/components` 必填键、色相差/明度差阈值、状态色双编码 | **现成的单一事实源入口**，可直接扩展 |
| Token 三端转译 | `pdd-ui-tokens`（export-tokens.js） | DESIGN.md → Web CSS 变量 / Compose `DesignTokens.kt` / SwiftUI `DesignTokens.swift`，含 `{ref}` 引用展开、px→dp/CGFloat 映射 | **现成的跨端一致性管道** |
| 可交互原型 | `pdd-ui-prototype` | 单文件 HTML 原型，内置三端视口（1280 / 390×844 / 412×915）与 normal/loading/empty/error 四态切换 | **现成的渲染证据载体** |
| 静态 UI 审查 | `expert-ui-review`（audit-ui.js） | 三端硬编码色值、WCAG AA 4.5:1 对比度、alt/contentDescription/accessibilityLabel、状态完整性/热区人工清单 | **现成的规则引擎挂载点** |
| 平台探测 | `lib/project-type/`（web/android/ios） | 自动识别目标端 | 决定加载哪套原生映射规则 |
| 三端实现专家 | expert-vue3 / expert-jetpack / expert-swiftui | 各端编码规范 | 去 AI 味规则的执行端 |
| CI 门禁 | `verify-static.js` / `ci-eval-gate.js` / `ci-pack-gate.js` | 静态核验与门禁框架 | UI 质量门禁可直接挂入 |

### 2.2 能力边界缺口（对照 GitHub 调研结论）

| # | 缺口 | 现状证据 | 后果 |
|---|------|---------|------|
| G1 | **无「方向先行」协议** | DESIGN.md 无品牌形容词/反参考/签名动作字段；`pdd-design-spec` 不拦截「没想清楚就画」 | 生成物直接落入训练分布中位数（紫蓝渐变、Inter、居中 hero + 三卡片） |
| G2 | **无 AI-tell 规则目录** | audit-ui.js 只查硬编码/对比度/a11y，不查渐变紫、emoji 图标、卡片嵌套、空洞文案、假 KPI | 最明显的 AI 指纹无任何检测 |
| G3 | **审查无分级与豁免** | audit-ui 仅 warning/error 两级，无 Floor/Reflex/Finish 分层，无 ignore 机制 | 真实品牌色会被误伤，规则集难以在真实项目存活 |
| G4 | **无渲染证据闭环** | 原型能看但没有「320/768/1440 截图 + 200% 缩放 + 键盘走查」的确定性核验脚本 | 对比度裁切、遮挡、焦点顺序等只能渲染发现的问题漏检 |
| G5 | **无三端一致性 parity 校验** | export-tokens 单向导出，无「三端 token 键集合一致性」「同一 DESIGN.md 三端结构/文案一致率」校验 | 三端各自漂移无人发现 |
| G6 | **无原生反模式检查** | 无「手机里的网站」类检测（移动端 hero 区、汉堡菜单滥用、假 tab bar） | Web 思维污染移动端 |
| G7 | **Token 模型不完整** | export-tokens 覆盖 colors/spacing/radius；typography 字阶、motion、elevation、dark mode 未纳入转译 | AI 在字体/动效/暗色上自由发挥 |
| G8 | **中文 AI 文案无检测** | 无「赋能/一站式/极致丝滑/开启 AI 之旅」类规则 | 中文界面 AI 味最重的一环裸奔 |

### 2.3 可扩展性结论

**具备充分的升级潜力**，且全部可走 additive 路径，四个天然扩展点：

1. `ui/DESIGN.md` schema —— 新增可选字段（向后兼容）；
2. `export-tokens.js` —— 转译规则表扩展（新 token 组）；
3. `audit-ui.js` / 新建 `lib/quality/ui-tells/` —— 规则注册表模式天然支持增规则；
4. `skills/` —— 新增技能目录零侵入（3.6.5 已用同法新增 7 个技能）。

---

## 3. 问题根因分析模块（需求 3.1）

### 3.1 跨平台共性表现（AI 味清单）

| 层 | 表现 | 三端共性 |
|----|------|---------|
| 色彩 | 紫/靛/蓝渐变、极光光晕、渐变标题字；回避后的二阶默认（奶油底+陶土、近黑+荧光绿） | ✅ 三端同犯 |
| 字体 | Web 用 Inter/Roboto 默认；移动端不用 SF Pro / Roboto 系统栈而硬塞 Web 字体 | ✅ |
| 布局 | 居中强迫、等距留白、hero + 三卡片 + logos 的 SaaS 八股 | ✅（移动端更违和） |
| 组件 | 全场统一大圆角 + 柔和阴影、卡片套卡片、图标全 emoji 或全套 Lucide | ✅ |
| 状态 | 只有 normal 态；loading/empty/error 缺失或敷衍；假 KPI、假 testimonial | ✅ |
| 文案 | Elevate/Seamless/赋能/一站式；CTA 全是「了解更多」「Get Started」 | ✅ |
| 动效 | 每个区块 fade-up、bounce 缓动、忽略 reduced-motion / 系统减弱动效 | ✅ |

### 3.2 分端特有表现

| 端 | 特有 AI 味 | 原生规范对照 |
|----|-----------|-------------|
| Android | 不用 Material 3 组件而手写卡片；无 `dynamic color` 意识；热区 <48dp；无涟漪反馈；导航栏/返回手势冲突 | Material Design 3 / Material You |
| iOS | 不用 SF Symbols；热区 <44pt；忽略 Safe Area；无 Dynamic Type；导航用大标题滥用；模态呈现方式混乱 | Apple HIG |
| Web | Tailwind/shadcn 默认皮肤；无 `:focus-visible`；200% 缩放裁切；横向溢出 | WCAG 2.2 AA |

### 3.3 技术成因

1. **分布收敛**：无约束采样训练分布中位数 → 必须靠「方向协议 + Token 约束」在上游制造具体性（对应 G1/G7）。
2. **Web 中心偏置**：训练语料中 Web UI 占比碾压移动端 → 移动端生成物是「手机里的网站」（对应 G6）。
3. **设计规范断层**：DESIGN.md 存在但不约束生成 → 规范写完吃灰（对应 G1/G5）。
4. **无确定性反馈环**：生成后没有规则引擎+渲染证据的客观判定，「看起来还行」就收工（对应 G2/G3/G4）。
5. **文案独立于设计流程**：文案当填充物而非设计内容（对应 G8）。

---

## 4. 统一设计方法论落地规则（需求 3.2）

### 4.1 方向先行协议（堵 G1）——DESIGN.md Schema v2

新增**全部可选**字段（缺省时行为与 3.6.5 完全一致）：

```yaml
# ui/DESIGN.md front matter（v2 增量字段）
direction:
  artifact_type: "saas-dashboard"      # 落地页/dashboard/电商/工具/内容...
  audience: "企业财务分析师"
  adjectives: ["克制", "可信", "高密度"]   # 3–5 个品牌形容词
  essence: "安静的专业工具"               # 一句美学本质
  signature_move: "等宽数字栏 + 极细分隔线" # 全项目唯一签名动作
  anti_references: ["不要像营销落地页", "不要 Notion 风"]
platforms: [web, android, ios]
```

配套规则：
- **生成前 4 问拦截**（挂 `pdd-design-spec` 与三端 expert 技能入口）：artifact 类型？用户与唯一主任务？3–5 个形容词？反参考？未回答则禁止进入 UI 生成。
- **二阶默认警告**：方向命中调研报告中的二阶默认组合（奶油+陶土/近黑+荧光绿/broadsheet）时输出 `DIRECTION_SECOND_ORDER_DEFAULT` 提示并要求确认「这是 brief 的主动选择」。
- **先方案后代码**：生成整页前先给出 3 个方向（或 hero 单屏方案）并排对比，经冷评审/用户确认后才进入整页实现；禁止直接输出整页后让用户「看着改」。

### 4.2 跨平台 Token 约束标准（堵 G7）——Token Model v2

| Token 组 | Web | Android (Compose) | iOS (SwiftUI) | 状态 |
|----------|-----|-------------------|---------------|------|
| colors（语义角色 + state 双编码） | CSS var | `Color(0xFF…)` | `Color(hex:)` | ✅ 3.6.5 已有 |
| spacing / radius | px | dp | pt | ✅ 已有 |
| **typography（字阶 scale ratio + display/body 配对 + 行高）** | `font-size/line-height` | `TextStyle` | `Font.system(...)` | 🆕 新增 |
| **motion（时长/缓动 token）** | `transition` | `tween/spring` | `.animation` | 🆕 新增 |
| **elevation（阴影分级策略：描边或浮起，二选一）** | `box-shadow` | `shadow(elevation)` | `.shadow` | 🆕 新增 |
| **dark mode 语义组** | `prefers-color-scheme` | `isSystemInDarkTheme` | `colorScheme` | 🆕 新增 |
| **热区下限** | ≥24px | ≥48dp | ≥44pt | 🆕 校验规则 |

单位映射纪律：`spacing/radius` 数值单源，Web px / Android dp / iOS pt 由 export-tokens 确定性换算，禁止各端手改。

**Token 约束细则（写入 DESIGN.md 校验与 ui-tells 规则）**：

| 约束 | 规则 |
|------|------|
| 色彩空间 | 新增色值建议用 OKLCH 编写并回写 hex；中性色 + 1 个强调色，按约 60-30-10 分配；语义角色固定为 bg/surface/fg/muted/border/accent/success/warning/error |
| 圆角 | 全项目 ≤2 个圆角值；小元素 4–6 / 中元素 8–12 / 大容器 16–24，禁止全站同一 `rounded-2xl` |
| 阴影 | 只选一种策略——「明确描边」或「柔和浮起」；禁止发丝边框 + 弥散阴影叠加、彩色发光阴影 |
| 动效 | 默认 <300ms ease-out；只动画 `transform` / `opacity`；尊重 `prefers-reduced-motion` |
| 暗色模式 | 重新设计而非反色：近黑非纯黑、近白非纯白、用明度做层级、降低饱和度、语义 token 驱动 |
| 字体 | display + body 配对（≤3 家族）；明确 modular scale；禁止 Inter/Roboto/Arial 作为主字体 |
| 间距 | 基础单位 + 关系驱动节奏（组内紧、区块间松），禁止全页统一留白 |
| 签名动作 | 全项目仅保留 1 个令人记住的设计动作，其余保持安静 |

### 4.3 原生设计语言映射规则（堵 G6）

新增 `lib/quality/ui-tells/native-mapping/` 三份映射表（纯数据，JSON）：

| 维度 | Web | Android (M3) | iOS (HIG) |
|------|-----|--------------|-----------|
| 字体栈 | 品牌 display+body（禁 Inter 默认） | Roboto / `FontFamily.Default` | SF Pro（`.system`） |
| 导航 | 顶栏/侧栏按信息架构 | NavigationBar/NavigationRail + 返回手势 | TabBar/NavigationStack + 大标题规则 |
| 图标 | 单一线性体系 | Material Symbols | SF Symbols |
| 反馈 | `:hover/:focus-visible` | ripple | 按压态/触觉反馈提示 |
| 动效 | <300ms ease-out | `MotionScheme` 标准时长 | spring 默认 |
| 暗色 | media query | dynamic color 优先 | system materials/vibrancy |
| 安全区 | 视口 meta | edge-to-edge + WindowInsets | Safe Area |

**移动端反模式检测规则**（示例）：移动视口出现 hero 级大标题 + 居中 CTA → `NATIVE_WEBSITE_IN_PHONE`；移动端汉堡菜单承载主导航 → `NATIVE_HAMBURGER_PRIMARY_NAV`；假 tab bar（无路由实体的装饰栏）→ `NATIVE_FAKE_TABBAR`。

### 4.4 工艺层与文案自然度规范（堵 G2/G4/G8）

**工艺层（设计系统之外的必备质量）**：

| 维度 | 规则 |
|------|------|
| 布局 | 有意图的栅格；至少 1 个针对 brief 的布局动作；禁止全页居中单栏；留白作为自信信号 |
| 组件状态 | 完整状态矩阵：default / hover / active / focus / disabled / loading / error / selected；每屏仅 1 个主 CTA，按钮按重要性排序而非按颜色表意 |
| 表单 | 真实 label、正确 input type、inline 校验、保留用户输入；错误提示说明原因与修复方式 |
| 表格 | 文字左对齐、数字右对齐 + `tabular-nums` |
| 图标 | 统一一套网格/描边/圆角体系（Web 线性体系 / Android Material Symbols / iOS SF Symbols）；禁止 emoji 当图标 |
| 图像 | 真实产品画面 > 库存图/抽象渐变；禁止渐变球、浮空 orb、Memphis 插画、默认 Midjourney 风 |
| 暗色模式 | 按 §4.2 约束重新设计，禁止简单反色 |
| 无障碍 | WCAG 2.2 AA：对比度 ≥4.5:1、可见 focus、键盘可操作、颜色不作为唯一信号、热区达标、reduced-motion 生效 |

**文案（文案也是设计内容）**：

- 从用户视角命名：说「通知设置」，不说「webhook 配置」。
- 主动语态、具体动作：按钮写「保存修改」而非「提交」；同一动作全流程同名（发布 → 已发布）。
- 错误不道歉、不模糊：说明发生了什么、怎么修。
- 空状态是行动邀请，不是情绪表达。
- 删除自我解释的废话（「点击查看详情」解释自解释按钮）；保留格式、限制、后果类信息。
- 禁止空洞营销词：Elevate / Seamless / Powerful / 赋能 / 一站式 / 极致丝滑 / 开启 AI 之旅。

---

### 4.5 自然度优化规范（堵 G2/G3/G8）——AI-Tell 规则目录

分级模型（借鉴 Hallmark 三层门禁）：

| 级别 | 语义 | 处理 |
|------|------|------|
| **Floor（P0）** | 无障碍与诚实性硬底线：对比度 <4.5:1、无焦点可见、热区不达标、假数据/假 KPI、reduced-motion 被忽略 | `error`，CI 阻断 |
| **Reflex（P1）** | 反射性 AI 默认：紫蓝渐变、emoji 图标、卡片三层嵌套、统一大圆角、居中 hero+三卡片、空洞文案（中英）、装饰性 01/02/03 | `warning`，默认拦截、可用豁免注释覆盖 |
| **Finish（P2）** | 工艺打磨：间距节奏单一、动效时长超标、图标体系混用、表格数字未右对齐 | `info`，不阻断 |

豁免机制（堵 G3）：行内注释 `// pdd-ui-ignore NATIVE_WEBSITE_IN_PHONE: 落地页有意为之` + `DESIGN.md direction` 字段作为全局豁免源（品牌色、签名动作不误伤）。

中文文案规则样例：`智能赋能|一站式|极致丝滑|开启.{0,4}之旅|重新定义|全流程闭环` 命中 → `COPY_HYPE_ZH`（P1）；英文 `Elevate|Seamless|Supercharge|Unlock|Revolutionize` → `COPY_HYPE_EN`（P1）。

**中文语境特有 tells（补全调研 §3.3 的 C2/C3/S1–S3）**：

| ID | 规则 | 检测样例 |
|----|------|---------|
| C2 | 装饰性编号与零熵胶囊 | 巨大 `01 / 核心亮点` 标题（内容非序列）；整排相同静态 `[已装机]` 胶囊 |
| C3 | 回声与指引-现实漂移 | `[新建项目]` 旁再写「点击新建」；≥4 次重复 viewport 回声；文案颜色/方向与真实不符 |
| S1 | 等宽 eyebrow & CJK 大写 | `01 // OVERVIEW`、双语印章、CJK `uppercase` |
| S2 | PRD/上下文泄漏 | 把 PRD 争论、`AGENTS.md` 规则、原始枚举名写进界面 |
| S3 | 假遥测与空闲脉冲 | 在 `wait/idle` 上脉冲点、劫持 promo glow、静态 `READY` |

---

## 5. 分阶段升级实施路径（需求 3.3）

> 说明：遵循项目惯例以**阶段门禁（M 里程碑）**替代日历排期；每个阶段完成且验收通过方可进入下一阶段。所有阶段完成后统一发 3.7.0。

### Phase 0：基线同步（前置）

| 任务 | 交付物 | 门禁 M0 |
|------|--------|---------|
| 0.1 合并 v3.6.5（ff-only 或 tarball 对齐） | 工作区 = v3.6.5 | `git status` 干净 + `node -e version` = 3.6.5 |
| 0.2 回归 3.6.5 测试基线 | 测试日志 | 3.6.5 全量测试（TOKO 262 + 3.6 新增）全绿 |
| 0.3 登记 lessons（同步方式、node_modules 清理事实） | `.trae/rules/lessons.md` 条目 | — |

### Phase 1：核心能力改造（堵 G1/G7）

| 任务 | 交付物 | 门禁 M1 |
|------|--------|---------|
| 1.1 DESIGN.md Schema v2（direction 可选字段） | `pdd-design-spec` 模板更新 + schema 文档 | 旧 DESIGN.md（v1）经 check-design 仍通过（向后兼容用例） |
| 1.2 生成前 4 问拦截 | `pdd-design-spec` SKILL.md 流程段 + 三端 expert 入口提示词 | 拦截用例：无 direction 时输出提问而非设计稿 |
| 1.3 Token Model v2 | `export-tokens.js` 扩展 typography/motion/elevation/dark 转译 + 单测 | 三端导出物键集合一致（parity 自检函数） |
| 1.4 生成流程：3 方向/hero 并排方案 + 冷评审 | `pdd-design-spec` / `pdd-ui-prototype` 流程段更新 | 未经方案确认不得进入整页实现（流程用例） |

### Phase 2：规则引擎扩展（堵 G2/G3/G8）

| 任务 | 交付物 | 门禁 M2 |
|------|--------|---------|
| 2.1 新建 `lib/quality/ui-tells/`：规则注册表 + 分级 + 豁免解析 + Tell Score（0–100） | 模块 + 规则 JSON（首批 20–30 条高信噪比：按 Reddit 321 万帖研究排序——shadcn/Tailwind 默认 + AI 紫优先，bento/glass/aurora 靠后；后续扩至 ≥40 条） | `node --check` + 单测覆盖分级/豁免/评分 |
| 2.2 audit-ui.js 接入 ui-tells | 审计输出含级别/分数/file:line | 对 fixture 命中预期规则 |
| 2.3 检测纪律：先只读审计，再按编号确认修复；无法从代码验证的标「未验证」不当作缺陷 | audit-ui `--readonly` 模式 + 修复前编号确认流程 + `unverified` 字段 | 只读模式零文件改动；未验证项不进入 P0 阻断 |
| 2.4 CI 门禁 | `ci-eval-gate.js` 增加 UI 项：P0=0 否则 exit 1 | 本地演练通过 |

### Phase 3：跨平台适配层优化（堵 G5/G6）

| 任务 | 交付物 | 门禁 M3 |
|------|--------|---------|
| 3.1 三份 native-mapping JSON + 移动端反模式规则 | `lib/quality/ui-tells/native-mapping/` | 三端 fixture 各命中 ≥1 条预期规则 |
| 3.2 三端 parity 校验脚本：`scripts/ui-parity-check.js`（token 键集合、状态命名、文案键一致率） | 脚本 + 报告输出 | 对原型 fixture 输出一致率数值 |
| 3.3 `pdd-ui-prototype` 增强：导出三端对比视图（同屏三视口） | SKILL + 脚本更新 | 原型 HTML 含 parity 标注 |

### Phase 4：验证测试（堵 G4 + 总验收）

| 任务 | 交付物 | 门禁 M4 |
|------|--------|---------|
| 4.1 渲染证据脚本：`scripts/ui-evidence.js`（Playwright 截图 320/768/1440/1920 + 移动端视口 + 200% 缩放 + 焦点顺序 dump） | 脚本 + 证据目录约定 `ui/evidence/` | 对示例页面产出完整证据包 |
| 4.2 三端 fixture 工程：`testcases/ui-fixture/`（web vue + compose + swiftui 各一） | fixture + 快照 | 规则引擎对 fixture 输出与快照一致 |
| 4.3 before/after 保真校验：仅改设计，原有内容与接线（链接/字段/handler）不得丢失 | `ui-evidence.js --before/--kept` 比对输出 | 接线丢失数 = 0 |
| 4.4 独立新上下文复审：无「作者滤镜」的 reviewer 复检 + 遮 logo 冷评审 | 复审记录归档 `ui/evidence/review.md` | 3 人冷评审 ≥2 人通过 |
| 4.5 全量回归 + 升级前后对比报告 | `docs/reviews/review-<ts>.md` | §6 全部量化指标达成 |

**建议 dev-specs FP 拆分**：FP-UI-001 方向协议（P0）/ FP-UI-002 Token v2（P0）/ FP-UI-003 ui-tells 引擎（P0）/ FP-UI-004 native-mapping（P1）/ FP-UI-005 parity+prototype（P1）/ FP-UI-006 evidence+CI（P1）。

---

## 6. 效果验收标准（需求 3.4）

### 6.1 量化指标

| # | 指标 | 目标 | 测量方式 |
|---|------|------|---------|
| Q1 | Tell Score（同一 DESIGN.md 生成页面） | ≥85 / 100 | ui-tells 评分，升级前后对比 |
| Q2 | P0 级违例 | **0** | CI 门禁 exit code |
| Q3 | P1 级违例 | ≤3 条/页 且全部有豁免理由 | audit-ui 报告 |
| Q4 | 文本对比度达标率 | 100%（≥4.5:1） | audit-ui 对比度项 |
| Q5 | 热区达标率 | 100%（iOS 44pt / Android 48dp / Web 24px） | ui-tells + 渲染证据 |
| Q6 | 三端 token parity | 键集合一致率 100% | ui-parity-check |
| Q7 | 状态矩阵覆盖 | 核心页面 normal/loading/empty/error 四态 100% | 原型四态切换 + 代码扫描 |
| Q8 | 三端一致性 | 同一 DESIGN.md 产出三端页面的结构/状态命名/文案键一致率 ≥95% | parity 报告 + 人工抽验 |
| Q9 | 回归 | 3.6.5 全量测试基线零退化；60 个 SKILL front matter 合法率 100% | 既有测试 + verify-static |

### 6.2 AI 痕迹消除判定标准

- [ ] **遮 logo 测试**：遮住品牌标识后，界面仍能被识别为「这个产品」而非任意 AI 模板（冷评审 3 人 ≥2 人通过）；
- [ ] **tell 扫描**：紫蓝渐变 / Inter 默认 / emoji 图标 / 卡片套卡片 / 居中 hero+三卡片 / 空洞文案（中英）/ 装饰性编号 / 二阶默认组合，逐项为 0 或有豁免记录；
- [ ] **诚实性扫描**：无假 KPI、假 testimonial、假状态点、未接线表单；
- [ ] **渲染证据包**：三端断点截图 + 200% 缩放 + 键盘走查记录归档；
- [ ] **native 合规**：Android 无 Web 式 hero/汉堡主导航；iOS 热区/Safe Area/SF Symbols 合规；Web focus-visible/缩放无裁切。

---

## 7. 风险评估与回滚方案（需求 3.5）

| # | 风险 | 等级 | 应对 | 回滚 |
|---|------|------|------|------|
| R1 | 规则误报（真实品牌色/有意设计被杀） | 高 | Reflex 级默认 warning 不阻断；行内豁免注释 + direction 全局豁免；fixture 快照锁定预期 | 规则 JSON 单文件摘除 |
| R2 | DESIGN.md v2 破坏存量项目 | 高 | 新增字段全可选；check-design 对 v1 文件行为冻结（兼容用例） | 模板回退，旧文件天然不受影响 |
| R3 | 3.6.5 同步冲突 | 中 | 同步前确认工作区干净；先 ff-only 合并再开分支实施 | `git reset --hard 56b40a6`（3.5.0 tag 保留） |
| R4 | 当前环境 GitHub 直连失败 | 中 | npm tarball 应急对齐；网络恢复后补 git 历史 | — |
| R5 | 渲染证据依赖 Playwright/浏览器，CI 环境缺失 | 中 | 证据脚本失败降级为 warning；静态规则不受影响 | 移除 ci 钩子一行 |
| R6 | 反 slop 规则本身成为新模板 | 中 | 方向协议强制项目特异性（形容词/反参考/签名动作）；规则只删默认、不定风格 | — |
| R7 | 大仓扫描性能 | 低 | 文件白名单（.vue/.css/.tsx/.kt/.swift）+ 增量扫描 | — |

**总体回滚路径**：本方案所有产物为 additive（新模块 `lib/quality/ui-tells/`、新脚本 3 个、技能更新仅文档与新增脚本、DESIGN.md 新字段可选）。整体回滚 = 删除新增目录/文件 + 还原 2 处技能文档，既有行为即刻恢复 3.6.5。

---

## 8. 兼容性保证（需求 4）

| 承诺 | 验证方式 |
|------|---------|
| 60 个既有技能触发语义与流程零变更 | 既有 eval/单测全绿 + front matter diff 审计 |
| REST 端点（17 + /v1/stream）与 SDK 签名不变 | 本方案不触碰 api-server/mcp-server；回归测试 |
| DESIGN.md v1 文件继续可用 | Phase 1 兼容用例 |
| audit-ui.js 既有 7 项规则输出格式不变 | 快照测试 |
| 新增能力全部默认关闭或仅 warning | CI 门禁仅对 P0 阻断 |
| 版本号 3.7.0（minor，符合语义化） | package.json + README + lessons 同步 |

---

## 9. 后续迭代扩展点（预留，不在本期）

- Tell Score 接入 `lib/quality/scorer.js` 成为第 7 个可选维度（复用 FP-TOKO-013 的开关模式）；
- ui-tells 规则包按 MSSA 适配器模式插件化（`plugin.json` 声明 `provides: "ui-tells-pack"`）；
- 证据截图接入 CAG 工件摘要化（Tier 3 digest），供宿主 Agent 复检；
- 规则库与上游社区项目（impeccable/unslop-anything 等）建立映射，按季度同步。

---

## 10. 评审检查单

- [ ] 需求 1：3.6.5 同步路径与受限环境预案是否认可（§1.2）
- [ ] 需求 2：能力边界判断（8 项缺口 + 4 个扩展点）是否准确（§2）
- [ ] 需求 3：根因 / 方法论 / 四阶段路径 / 验收标准是否完整可落地（§3–§6）
- [ ] 需求 4：additive 红线与回滚方案是否可接受（§7–§8）
- [ ] FP 拆分与优先级（§5 末）是否符合预期
- [ ] 阶段门禁替代日历排期是否认可（§5 说明）
- [ ] 调研最佳实践覆盖度：Token 约束 / 工艺层 / 文案 / 只读审计 / 证据项 / 中文 tells / 数据驱动优先级（v0.2 已补全，§4.2–§4.5、§5）
