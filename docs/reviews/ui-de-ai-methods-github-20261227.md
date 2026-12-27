# GitHub「UI 去 AI 味」方法深度分析报告

> 调研日期：2026-12-27  
> 调研范围：GitHub 公开仓库（通过 GitHub Search API 按 star 排序检索，抓取 README / SKILL.md 原文）  
> 关键词：`ai slop design`、`deslop ui`、`ai slop ui`、`frontend design skill`、`ai design tells`、`ai slop linter ui`  
> 数据口径：star 数为 2026-12-27 查询快照；规则数量来自各仓库 README 自述；未逐一审计源码实现  
> 目的：提炼可复用的「UI 去 AI 味」方法论、规则库与落地路径

---

## 0. 结论先行

1. **AI 味不是审美问题，而是分布收敛问题**：模型在没有约束时采样训练分布的中位数——Inter、紫蓝渐变、`rounded-2xl + shadow-lg`、居中 hero + 三卡片。多个仓库都明确指出：**禁用具体 token（如“不要紫色”）只会把峰值挪到下一个默认**（奶油底 + 陶土色、近黑 + 荧光绿等“二阶默认”）。
2. **主流方法已经收敛为一条流水线**：  
   **方向先行（策略/形容词）→ 设计系统（Token）→ 工艺层（布局/组件状态/动效/图标/暗色/无障碍）→ 文案 → 确定性检测 → 渲染证据与复审**。
3. **两类落地形态**：
   - **生成约束型 Skill**：通过提问、设计系统文件（`DESIGN.md`）、主题/原型库，让生成前就带上约束（samber、Anthropic、Hallmark、unprompted、tastemaker）。
   - **审计/评分型 Skill + Linter**：用确定性规则扫描代码或渲染页，给出 `file:line` 证据、分数与 CI 门禁（impeccable、unslop-anything、Gesso、avoid-ai-design、ux-skill、ui-deslop）。
   - **成熟项目两者都做**（如 Hallmark：主题 + sloplint + 浏览器渲染 + 新上下文复审；unslop-anything：诊断 + 修复 + 验证）。
4. **规则数量不是关键，分层与豁免才是**：头部项目普遍把规则分成「硬底线（无障碍/功能）」「反射性默认（可申辩覆盖）」「工艺打磨（不阻断）」，并为真实品牌色、真实状态点、真实等宽字体、`DESIGN.md` 提供显式豁免，避免把真设计误杀。
5. **最有价值的反直觉数据**：一项扫描 321 万条 Reddit 帖子的研究显示，用户最常点名的 tell 是 **shadcn/Tailwind 默认外观与 AI 紫渐变**；而社区梗里最火的 **bento grid、glassmorphism、aurora 背景反而排在末尾或被证伪**。不要只按“流行吐槽”建规则。

---

## 1. 调研方法与样本

### 1.1 检索方式

- 使用 GitHub Search API（`/search/repositories`，按 stars 排序）执行多组查询。
- 对头部及细分代表仓库抓取 `README.md` / `SKILL.md` 原文，提取：定位、工作流、规则/检查项数量、豁免机制、验证方式。
- 交叉参考公开文章与论文摘要（如 *The Tells* 分类学、GIGAZINE 的 LLM UI Smells 总结）。

### 1.2 样本仓库（按 star 快照）

| 仓库 | Stars | 一句话定位 | 形态 |
|------|------:|-----------|------|
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | 131,370 | 给编码 Agent 的设计词汇：24 条命令 + 63 条确定性规则检测器 | Skill + CLI/CI + 浏览器扩展 |
| [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | 72,983 | 拒绝“看起来像 AI 生成”的设计 Skill：50 主题 + 分层门禁 + 浏览器 sloplint | Skill + 主题库 + 渲染检测 |
| [miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop) | 11,931 | 给 AI 编码 Agent 的去 slop 规则（UI/文案/无障碍/移动端/代码） | 规则集 + 多端插件 |
| [oil-oil/oil-ui](https://github.com/oil-oil/oil-ui) | 4,890 | 全生命周期 UI/UX Skill：3 方向并排对比、真实浏览器评审、`DESIGN.md` 治理 | Skill + 示例库 |
| [superdesigndev/superdesign-skill](https://github.com/superdesigndev/superdesign-skill) | 1,207 | 让编码 Agent 具备设计判断：设计系统、参考风格、画布迭代 | Skill + 画布工具 |
| [AThevon/genjutsu](https://github.com/AThevon/genjutsu) | 1,067 | 动效 + 视觉识别 + 整站生成，强调“先给方案再写代码” | Skill |
| [mocasus/unprompted](https://github.com/mocasus/unprompted) | 748 | Direction Protocol：67 检查 / 6 契约 / 7 原型 / 证据门禁 | 协议 + CLI + MCP + CI |
| [codeswithroh/tastemaker](https://github.com/codeswithroh/tastemaker) | 677 | 用真实参考图与“品味记忆”锁定风格，评分与 slop 扫描 | Skill + 评分 |
| [edisonmbli/refactoring-ui-skill](https://github.com/edisonmbli/refactoring-ui-skill) | 625 | 基于《Refactoring UI》的 151 条规则与诊断层 | Skill |
| [JCarterJohnson/vibecoded-design-tells](https://github.com/JCarterJohnson/vibecoded-design-tells) | 564 | 321 万 Reddit 帖数据研究 + `unslop-ui` Skill/扫描器 | 数据研究 + Skill |
| [samber/cc-skills · frontend-design-deslop](https://github.com/samber/cc-skills/tree/HEAD/skills/frontend-design-deslop) | 390 | 策略驱动的去 slop：形容词 → 字体/OKLCH → Token → 工艺层 → 审计 | Skill（文档非常完整） |
| [LeoStehlik/no-slop-ui](https://github.com/LeoStehlik/no-slop-ui) | 392 | 面向 dashboard/form/table 的 UI 评审 Skill：PASS/REVISE/ESCALATE | Skill + 检查清单 |
| [funboy322/avoid-ai-design](https://github.com/funboy322/avoid-ai-design) | 200 | 审计并重写 AI 前端：93 条 tells 目录（含二阶默认与产品 UI） | Skill + 扫描器 |
| [Laith0003/ux-skill](https://github.com/Laith0003/ux-skill) | 128 | 设计智能引擎：171 条反模式规则、160 品牌规范、7 轴合成 | Skill + 多工具 |
| [Gesso-Build/skills · anti-slop](https://github.com/Gesso-Build/skills) | 99 | 面向 HTML/CSS 的 73 条可执行设计规则，多数带自动修复 | 规则引擎 + Skill |
| [prathameshagrawal/design-anti-slop](https://github.com/prathameshagrawal/design-anti-slop) | 138 | 生成前 4 问拦截 + 生成后三层审计（视觉/结构/概念） | Skill |
| [oxmumu3/ui-deslop](https://github.com/oxmumu3/ui-deslop) | 8 | 只读优先的 11 类 UI smell 审计，支持中英双语 | Skill + 静态预扫描 |
| [kmaida/deslop-skills](https://github.com/kmaida/deslop-skills) | 25 | 面向 Agent 的前端 UI 与文案去 slop 技能集 | Skill |
| [anthropics/skills · frontend-design](https://github.com/anthropics/skills) | — | 官方前端设计 Skill：设计思维、字体/布局/文案原则、自查 | Skill（参考基准） |
| [erkamyaman/unslop-anything](https://github.com/erkamyaman/unslop-anything) | — | 诊断 → 治疗 → 验证闭环，57 条检测规则，覆盖移动/Web | Skill + CLI/CI |

> 说明：部分仓库（如 Anthropic 官方 skill、unslop-anything）未通过仓库搜索排序取得 star，故不列 star 数字；`samber/cc-skills` 的 star 为整个仓库快照。

---

## 2. 共识方法论：六层流水线

把 20 个仓库的 README/SKILL 对比后，去 AI 味的方法高度收敛为下面六层。头部项目（samber、unprompted、Hallmark、impeccable）几乎逐条对应。

### L0 根因模型：先理解“为什么会 AI 味”

| 机制 | 说明 | 出处共识 |
|------|------|---------|
| 分布收敛（distributional convergence） | 无约束时模型采样训练数据中位数：Inter、紫蓝渐变、圆角卡片、柔和阴影 | samber、design-anti-slop、impeccable |
| 先设计后理解 | 没先确定“这是什么产品/给谁用/什么气质”就开始写 UI，风格与产品任务冲突 | samber、Anthropic、design-anti-slop |
| 二阶默认 | 避开紫色后又撞上奶油底 + 陶土色、近黑 + 荧光绿、broadsheet 细线、全大写等宽 eyebrow | Anthropic、avoid-ai-design、ui-deslop |
| 只禁 token 不够 | 封禁具体颜色/字体会把峰值挪到下一个默认，必须在上游强制具体性 | design-anti-slop、samber、tastemaker |

### L1 方向先行：策略 → 词 → 约束

- **先分类 artifact**：landing page / SaaS app / dashboard / ecommerce / mobile / docs / portfolio / deck… 不同类型布局语法与密度完全不同（samber、unprompted）。
- **锁定 3–5 个品牌形容词 + 3 词美学本质**：字体、色彩、密度、圆角、动效都由它推导（samber、tastemaker）。
- **高信号提问**：生成前只问少数会改变设计系统的问题；`design-anti-slop` 用 **4 个定向问题**在生成前拦截。
- **反参考（anti-references）**：tastemaker 让用户给出“不要像什么”，比只说“要好看”更有效。
- **先给方案再写代码**：genjutsu 先展示“应该长什么样、怎么动”，等用户确认再实现；Hallmark 先单独做 hero 并冷评审，再做整页。
- **持久化**：写入 `DESIGN.md` / `PRODUCT.md`，成为后续所有页面的单一事实源（samber、Hallmark、impeccable、oil-ui、unprompted）。

### L2 设计系统 / Token

| 维度 | 共识做法 | 明确反模式 |
|------|----------|-----------|
| 色彩 | OKLCH 编写；中性色 + 1 个强调色；约 60-30-10 分配；语义角色（bg/surface/fg/muted/border/accent/success/warning/error） | 紫/靛/蓝渐变、极光光晕、单色相“假双色”、未改的 shadcn 默认色板、纯黑底 + 荧光色 |
| 字体 | 按气质选，display + body 配对；明确 modular scale 比例；最多 2–3 家族 | Inter/Roboto/Arial/system 当主字体；只声明不加载的字体；滥用 Space Grotesk/Geist 等“新默认” |
| 间距 | 基础单位 + 关系驱动节奏：组内紧、区块间松 | 全页统一 48px 式留白 |
| 圆角 | 最多 2 个值；小元素 4–6 / 中 8–12 / 大容器 16–24 | 所有元素同一 `rounded-2xl`；小卡片 >16px “blob 圆角” |
| 阴影 | 只选一种：明确描边 **或** 柔和浮起，不同时叠加在同一元素 | 发丝边框 + 弥散阴影叠加；彩色发光 box-shadow |
| 签名动作 | 每个项目只留 **一个** 令人记住的设计动作 | 全页平均用力、每个区块都“惊艳” |

### L3 工艺层：真正拉开差距的部分

各仓库几乎一致强调：**去 slop 不等于把界面做空**，还需要把工艺层做对。

1. **布局**：有意图的栅格、打破居中单栏反射、至少一个针对 brief 的布局动作、留白作为自信信号。
2. **组件全状态矩阵**：default / hover / active / focus / disabled / loading / error / selected；按钮按重要性排序而非按颜色表意；表单用真实 label、正确 input type、保留输入的 inline 校验；表格文字左对齐、数字右对齐 + `tabular-nums`。
3. **动效**：动效是沟通，不是装饰；默认 ease-out <300ms；只动画 `transform` / `opacity`；弹层从触发点缩放；高频操作不做动画；尊重 `prefers-reduced-motion`。
4. **图标**：一套网格、一种描边、一种圆角；不要直接拿未修改的 starter-kit 图标集当风格。
5. **图像**：真实产品画面 > 库存图/抽象渐变；避免“人指着笔记本”、渐变球、公司 Memphis 插画、默认 Midjourney 风。
6. **暗色模式**：重新设计而非反色；近黑非纯黑、近白非纯白、用明度做层级、降低饱和度、语义 token 驱动。
7. **无障碍（硬底线）**：WCAG 2.2 AA；可见 focus、键盘可操作、标签、≥24px 目标（移动端常要求 44pt）、颜色不作为唯一信号、reduced-motion。
8. **产品 UI 专有**：空状态 / 加载 / 错误必须给出方向与下一步；不要“Oops! Something went wrong”；不要假 KPI、假统计、假 testimonial、假头像。

### L4 文案：文案也是设计内容

- 从用户视角命名：说“通知设置”，不说“webhook 配置”。
- 主动语态、具体动作：按钮说 “Save changes”，不说 “Submit”；同一动作全流程同名（Publish → Published）。
- 错误不道歉、不模糊：说明发生了什么、怎么修。
- 空状态是行动邀请，不是情绪表达。
- 删除自我解释的废话（“点击查看详情”解释一个自解释按钮）；保留格式、限制、后果类信息。
- 去掉空洞营销词：Elevate / Seamless / Powerful / 赋能 / 一站式 / 极致丝滑 / 开启 AI 之旅。

### L5 确定性检测：把“品味”变成可执行规则

| 项目 | 规则数（自述） | 检测对象 | 输出/门禁 |
|------|--------------:|---------|-----------|
| ux-skill | 171 条反模式 | 设计系统 + UI 代码 | Linter |
| avoid-ai-design | 93 条 tells | 前端代码 | 扫描器 + 修复 |
| Gesso anti-slop | 73 条规则 | HTML/CSS（解析 DOM，不执行） | 精确阈值 + 幂等自动修复 |
| unprompted | 67 检查（6 契约） | 方向/结构/文案/无障碍/动效/证据 | 证据门禁 + CI |
| impeccable | 63 条规则 | 源码 + 渲染页（URL） | CLI / SARIF / GitHub Actions / 浏览器扩展 |
| unslop-anything | 57 条规则 | SwiftUI/Compose/RN/Flutter/React/Vue/Svelte/Astro/HTML/CSS/Tailwind | `--json` / SARIF / CI 退出码 |
| Hallmark sloplint | 分层门禁（Floor/Reflex/Finish） | 静态 + 真实浏览器 8 个宽度 | 阻断/告警/打磨 |
| ui-deslop | 11 类 smell | 前端文件 + 静态预扫描 | 只读报告 `file:line` + 编号确认 |
| design-anti-slop | 25 模式（V/S/C 三层） | 视觉 → 结构 → 概念 | 按影响排序的修复建议 |

**共识的检测设计原则**：

- **先只读审计，再按编号修复**：避免 Agent 一上来大改，误删真实状态点/品牌色（ui-deslop、unslop-anything）。
- **给出证据**：`file:line`；无法从代码验证的标“未验证”，不当作缺陷（unslop-anything、impeccable）。
- **分级而非一刀切**：Floor 永不发布（对比度、focus、reduced-motion、事实造假、手机布局崩坏）；Reflex 默认但可申辩覆盖；Finish 不阻断（Hallmark）。
- **可豁免**：真实品牌字体、真实 in-flight 状态点、真实终端等宽、`DESIGN.md` 记录的品牌色（impeccable 支持 ignore 注释与 `ignores add-value`；ui-deslop 有 8 类误报豁免）。
- **退出码可做门禁**：findings 用 exit code 2，CI 可阻断 PR（impeccable、unslop-anything）。

### L6 证据与验证：不靠“看起来好了”

- **渲染而非只看源码**：多个关键缺陷（低对比度、200% 缩放裁切、浮动按钮遮挡、焦点顺序、横向溢出）只有渲染/截图才能发现（unslop-anything、Hallmark、unprompted）。
- **多断点截图**：320 / 768 / 1440 / 1920（unprompted）；Hallmark 用 8 个宽度。
- **对照 before/after**：保留内容与接线，只改设计；`sloplint --before/--kept` 检查链接、字段、handler 是否丢失（Hallmark）。
- **新上下文复审**：让一个没有“作者滤镜”的 reviewer 最后看一遍（Hallmark、unprompted 的 evidence gate）。
- **可复核评分**：Tell Score / 24 分制 / Taste Score，前后对比（unslop-anything、Gesso、tastemaker）。

---

## 3. 反模式分类学（合并各仓库规则）

### 3.1 通用 AI tells

| 类别 | 高频 tells |
|------|-----------|
| **颜色** | 紫/靛/蓝渐变、渐变标题文字、极光/光晕背景、未修改的 shadcn 色板、单色相假双色、低对比度灰字、彩色发光阴影 |
| **字体** | Inter/Roboto/Arial 全局、无 display/body 配对、字体声明但未加载、全大写 label、仅一个词变色/斜体的标题 |
| **布局** | 居中 hero + 三卡片、固定 section 顺序（hero/logos/features/stats/pricing/CTA）、四列 footer、大数字当 hero、装饰性网格背景、间距全一致 |
| **组件/表面** | 所有元素 `rounded-2xl shadow-lg`、毛玻璃反射、图标放在圆角方块里、卡片套卡片套卡片、缺 focus 状态、侧边色条卡片 |
| **动效** | 每个 section 同样的 fade-up、bounce/elastic 缓动、数字 count-up、打字机标题、所有卡片 hover 上浮、自动滚动 logo、忽略 reduced-motion |
| **图标/图片** | Emoji 当图标、Lucide 全套 + sparkle 代表 AI、库存图“人指笔记本”、渐变球、浮空 orb、公司 Memphis、默认 Midjourney |
| **文案** | Elevate / Seamless / Powerful、CTA 焊死箭头 `→`、“Not X. Y.” 句式、“Trusted by 10,000+”、Sarah K. 式假 testimonial、Acme Inc / m@example.com 残留 |
| **产品 UI** | 三页 onboarding + 进度点、“No projects yet” 空状态、“Something went wrong”、过满 dashboard、“+20.1% from last month” 假 KPI、假状态点脉冲 |
| **一致性** | 页面间字体/颜色/圆角/导航/footer 漂移，无视已选设计系统 |

### 3.2 二阶默认（“反 AI 味”之后的新 AI 味）

Anthropic `frontend-design`、`avoid-ai-design`、`ui-deslop`、`impeccable` 都专门点名：

- 暖奶油底（近 `#F4F1EA`）+ 高对比衬线 + 陶土/暖陶强调色（近 `#D97757`）；
- 近黑底 + 单一酸性绿/朱红；
- 报纸/broadsheet 风：发丝线、零圆角、密栏；
- 全大写、字距拉开的 eyebrow；`A · B · C` 中点串；`WORD — fragment` 破折号句式；等宽小标签；链接/按钮尾部 `→`；
- 装饰性 `01 / 02 / 03` 编号（内容不是序列时）；
- 奶油 + 衬线 + 鼠尾草绿的“tasteful default”。

### 3.3 中文语境特有 tells（来自 `oxmumu3/ui-deslop`）

| ID | Smell | 典型表现 |
|----|-------|---------|
| C1 | 中文空洞 hype | 智能赋能 / 一站式工作台 / 极致丝滑 / 开启 AI 之旅 |
| C2 | 装饰性编号与零熵胶囊 | 巨大 `01 / 核心亮点` 标题；整排相同静态 `[已装机]` 胶囊 |
| C3 | 回声与指引-现实漂移 | `[新建项目]` 旁再写“点击新建”；≥4 次重复 viewport 回声；文案颜色/方向与真实不符 |
| S1 | 等宽 eyebrow & CJK 大写 | `01 // OVERVIEW`、双语印章、CJK `uppercase` |
| S2 | PRD/上下文泄漏 | 把 PRD 争论、`AGENTS.md` 规则、原始枚举名写进界面 |
| S3 | 假遥测与空闲脉冲 | 在 `wait/idle` 上脉冲点、劫持 promo glow、静态 `READY` |

### 3.4 数据驱动的优先级（Reddit 研究）

`JCarterJohnson/vibecoded-design-tells` 扫描 **3,214,533 帖 / 47 个 subreddit / 2020–2026**，并对 125 个 canonical 线程的 3,033 条评论做人工（模型）标注：

- 最大声的抱怨不是某个具体特征，而是“**一看就知道是 AI 做的 / 都长一个样**”（各约 13% 的 on-topic 帖）。
- 具体特征排名：**shadcn/Tailwind 默认外观** 与 **“AI 紫”渐变** 领先。
- 社区梗里最火的 **bento grid、glassmorphism、aurora 渐变** 排名靠后，其中 mesh/blob/aurora 被对抗性复核判定为关键词假阳性。
- 结论：**规则优先级应来自真实用户/评审证据，而不是设计师圈的流行吐槽**。

---

## 4. 方法流派对比

| 流派 | 代表仓库 | 核心手段 | 优点 | 风险 |
|------|----------|---------|------|------|
| **方向协议型** | samber/deslop、design-anti-slop、unprompted | 提问 → 形容词 → Token → 工艺层 → 审计；`DESIGN.md` | 直击根因；可解释；跨项目复用 | 依赖 Agent 遵守；需要较好的提问设计 |
| **主题/原型库型** | Hallmark（50 主题）、unprompted（7 原型） | 提供真实材料与成品页面参考，按任务抽主题 | 快速得到“非默认”起点 | 容易变成“换一套主题的模板” |
| **参考图/品味记忆型** | tastemaker、genjutsu、oil-ui | 参考图、反参考、3 方向并排、跨会话品味档案 | 最接近真实设计流程；避免空泛 | 需要人工选方向；成本更高 |
| **确定性检测型** | impeccable、unslop-anything、Gesso、avoid-ai-design、ux-skill | 规则/阈值扫描源码或渲染页，输出 `file:line` 与分数 | 可 CI、可量化、可回归 | 静态规则易误报；渲染检测需浏览器；规则会过时 |
| **一体化闭环** | Hallmark、impeccable、unslop-anything、unprompted | 生成约束 + 检测 + 渲染证据 + 复审 + 修复 | 覆盖全链路，效果最稳 | 工程量大；需要维护规则与豁免 |

**判断**：对单个项目，最划算的组合是 **「方向协议（轻量）+ 一套确定性规则子集 + 渲染截图抽查 + DESIGN.md」**，而不是直接上几百条规则。

---

## 5. 深层洞察与批判

1. **反 slop 的悖论**：当所有人都用同一套“去 AI 味”规则，奶油底 + 衬线 + 陶土色就成了新的 AI 味。多个仓库的应对是 **“target the convergence mechanism, not a frozen blocklist”**（samber）与 **“anti-slop 只负责移除默认，方向必须来自具体项目”**（anti-slop 的 `DESIGN.md` 强制要求）。
2. **规则检测 ≠ 设计评审**：`no-slop-ui`、`ui-deslop` 强调先问“用户的主要任务是什么”，再检查是否被装饰干扰；纯规则扫描容易漏掉“任务被埋没/表格难扫”这类结构问题。
3. **无障碍是底线，不是风格**：Hallmark 把 contrast/focus/reduced-motion/手机布局列为 **Floor**（永不发布）；unslop-anything 把“无名称控件、无 focus ring、加载失败显示为空列表、200% 缩放裁切”列为 **Critical on sight**。这类问题不应与“紫色渐变”同级讨论。
4. **静态检测的盲区**：impeccable 明确说 JSX/TSX 只跑模式规则，对比度/小字号等需要渲染页；unslop-anything 明确说“代码看不到按钮被移走、弹窗挡路、列表慢”。**必须用真实浏览器/截图补齐**。
5. **豁免机制决定可用性**：没有豁免的规则集会在真实品牌项目里被很快抛弃。成熟项目都提供：`DESIGN.md` 记录品牌决策、inline ignore 注释、品牌字体白名单、真实状态指示器豁免、只读审计先行。
6. **数据与方法透明度参差**：多数仓库只有 before/after 展示；少数提供可复现研究（Reddit 3.2M 帖研究）、对照实验（unslop-anything 的 12 次生成测试）或明确“未验证”标记。选型时应优先看**是否可复现、是否标注局限**。
7. **中文场景缺口**：绝大多数头部仓库以英文为主；`oxmumu3/ui-deslop` 是少数明确覆盖中文 AI 界面套话（赋能/一站式/极致丝滑）与中文排版问题的项目，值得作为中文项目的补充规则来源。

---

## 6. 对当前项目的落地建议（pdd-skills / `ui/DESIGN.md`）

> 当前仓库的 `pdd-implement-feature` 已要求前端实现前读取 `ui/DESIGN.md`（若存在）。可在此基础上补一层「去 AI 味」门禁，而不必引入完整第三方 Skill。

### 6.1 最小可行方案（MVP）

1. **DESIGN.md 模板化**：强制记录  
   - Artifact 类型 / 目标用户 / 主任务  
   - 3–5 个品牌形容词 + 一句美学方向 + 1 个签名动作  
   - 字体（display/body + 比例）、色彩（OKLCH + 角色 + 60-30-10）、间距节奏、圆角（≤2 值）、阴影策略  
   - 组件状态矩阵、动效 token、图标规范、暗色策略、无障碍基线  
2. **生成前 4 问拦截**（参考 design-anti-slop）：  
   - 这个界面是什么类型、给谁用？  
   - 用户来这里要完成的唯一主任务是什么？  
   - 哪 3 个形容词定义它？  
   - 有哪些明确“不要像”的反参考？  
3. **建立 3 层门禁**（参考 Hallmark）：  
   - **Floor（阻断）**：对比度、focus、键盘、reduced-motion、200% 缩放不裁切、无假数据、移动端不崩。  
   - **Reflex（默认拦截，可记录理由覆盖）**：紫蓝渐变、Inter 全局、emoji 图标、卡片套卡片、统一大圆角、居中 hero + 三卡片、假 KPI、空洞 CTA。  
   - **Finish（建议）**：间距节奏、表格对齐、动效时长/缓动、图标一致性、暗色层级。  
4. **引入确定性扫描子集**：先落 20–30 条高信噪比规则（颜色/字体/圆角/阴影/emoji/卡片嵌套/常见文案/缺失状态），输出 `file:line`，CI 用退出码告警；品牌例外写进 `DESIGN.md` 或 ignore 注释。  
5. **渲染证据抽查**：至少 320 / 768 / 1440 三档截图 + 键盘 Tab 顺序 + 200% 缩放；关键页面保留 before/after。  
6. **复审**：让无上下文的 reviewer 按“遮住 logo 还像不像这个产品”做一次冷评审。

### 6.2 建议的规则优先级（先做这些）

| 优先级 | 规则 | 理由 |
|--------|------|------|
| P0 | 对比度 < 4.5:1；无 `:focus-visible`；无键盘可达；`prefers-reduced-motion` 被忽略；200% 缩放内容裁切 | 无障碍与可用性硬底线 |
| P0 | 假数据/假 KPI/假 testimonial/未接线的表单 | 欺骗与功能缺陷 |
| P1 | 紫/靛/蓝渐变与极光光晕；渐变标题文字 | 数据与共识双第一 |
| P1 | Inter/Roboto/Arial 作为主字体；全大写 eyebrow | 最高频模板感 |
| P1 | `rounded-2xl shadow-lg` 全场统一；卡片三层嵌套 | shadcn 默认指纹 |
| P1 | Emoji 当图标；sparkle 代表 AI | 极易识别 |
| P1 | 居中 hero + 三卡片 + 固定 SaaS section 顺序 | 结构同质化 |
| P2 | 空状态/错误/加载缺失或敷衍；CTA 泛化（Get Started / 了解更多） | 产品 UI 质量 |
| P2 | 动效每个 section fade-up / bounce / 忽略 reduced-motion | 动效套路 |
| P2 | 文案空洞（Elevate / 赋能 / 一站式 / 极致丝滑） | 文案 AI 味 |
| P3 | 装饰性 01/02/03；`A · B · C` 串；`→` 焊在按钮上 | 二阶默认 |

### 6.3 可选工具接入

- **想快速获得完整能力**：评估 `pbakaus/impeccable`（63 规则 + CLI/SARIF/CI）或 `erkamyaman/unslop-anything`（57 规则、覆盖移动端/Web、诊断-修复-验证闭环）。
- **偏 HTML/CSS 确定性检查**：`Gesso-Build/skills` 的 73 条规则（含自动修复）。
- **偏方向与设计系统**：`samber/cc-skills` 的 `frontend-design-deslop`（文档结构最完整，可直接借鉴 `DESIGN.md` schema 与 slop-checklist）。
- **偏主题/快速起步**：`Nutlope/hallmark`（50 主题 + sloplint + 渲染检查）。
- **中文项目补充**：`oxmumu3/ui-deslop` 的中文 smell（C1–C3、S1）。
- 接入前核对各自 LICENSE 与依赖（部分需 Node/Chrome/Puppeteer）。

---

## 7. 附录：一页速查清单

**生成前**
- [ ] 明确 artifact 类型、用户、唯一主任务
- [ ] 锁定 3–5 个形容词 + 1 个签名动作
- [ ] 写清反参考（不要像什么）
- [ ] 读取/更新 `DESIGN.md`（Token 先行）

**视觉系统**
- [ ] 中性色 + 1 强调色；不用紫蓝渐变/极光；渐变全页 ≤1 处
- [ ] 非 Inter/Roboto/Arial 主字体；2–3 家族；明确字阶
- [ ] 间距有节奏；圆角 ≤2 值；阴影只选一种
- [ ] 图标统一线性体系；不用 emoji；图片用真实产品画面

**界面与交互**
- [ ] 每屏 1 个主 CTA；按钮按重要性排序
- [ ] 组件具备完整状态矩阵（含 loading/error/disabled）
- [ ] 表格文字左对齐、数字右对齐 + tabular-nums
- [ ] 动效 ease-out <300ms、只动 transform/opacity、尊重 reduced-motion
- [ ] 空状态/错误/加载有明确下一步

**文案**
- [ ] 主动语态、具体动作、全流程同名
- [ ] 错误说清原因与修复；不道歉、不模糊
- [ ] 删除空洞营销词与自我解释废话

**验证**
- [ ] 320 / 768 / 1440 截图检查
- [ ] 对比度 ≥4.5:1；focus 可见；键盘可走通
- [ ] 200% 缩放不裁切；无横向溢出
- [ ] 遮住 logo 仍像这个产品
- [ ] before/after 保留原有内容与接线

---

## 8. 参考链接

**GitHub 仓库**

- [pbakaus/impeccable](https://github.com/pbakaus/impeccable)
- [Nutlope/hallmark](https://github.com/Nutlope/hallmark)
- [miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop)
- [oil-oil/oil-ui](https://github.com/oil-oil/oil-ui)
- [superdesigndev/superdesign-skill](https://github.com/superdesigndev/superdesign-skill)
- [AThevon/genjutsu](https://github.com/AThevon/genjutsu)
- [mocasus/unprompted](https://github.com/mocasus/unprompted)
- [codeswithroh/tastemaker](https://github.com/codeswithroh/tastemaker)
- [edisonmbli/refactoring-ui-skill](https://github.com/edisonmbli/refactoring-ui-skill)
- [JCarterJohnson/vibecoded-design-tells](https://github.com/JCarterJohnson/vibecoded-design-tells)
- [samber/cc-skills · frontend-design-deslop](https://github.com/samber/cc-skills/tree/HEAD/skills/frontend-design-deslop)
- [LeoStehlik/no-slop-ui](https://github.com/LeoStehlik/no-slop-ui)
- [funboy322/avoid-ai-design](https://github.com/funboy322/avoid-ai-design)
- [Laith0003/ux-skill](https://github.com/Laith0003/ux-skill)
- [Gesso-Build/skills](https://github.com/Gesso-Build/skills)
- [prathameshagrawal/design-anti-slop](https://github.com/prathameshagrawal/design-anti-slop)
- [oxmumu3/ui-deslop](https://github.com/oxmumu3/ui-deslop)
- [kmaida/deslop-skills](https://github.com/kmaida/deslop-skills)
- [anthropics/skills · frontend-design](https://github.com/anthropics/skills)
- [erkamyaman/unslop-anything](https://github.com/erkamyaman/unslop-anything)

**论文 / 文章**

- [The Tells: A Measurable Taxonomy of the AI-Generated Design Look](https://labs.iovstudio.kr/papers/ai-design-tells.pdf)
- [How to Make Your UI Look Less Like AI Slop (2026 Guide)](https://www.tremoloo.com/blog/how-to-make-ui-look-less-like-ai-slop)
- [How to Fix AI-Generated UI Designs: The Anti-Patterns Guide](https://docs.bswen.com/blog/2026-03-20-ai-generated-ui-anti-patterns/)
- [How to avoid the 'AI-ness' of AI-generated UIs - GIGAZINE](https://gigazine.net/gsc_news/en/20261208-llm-ui-smells/)
