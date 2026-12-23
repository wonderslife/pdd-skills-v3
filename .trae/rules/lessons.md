# Lessons Learned

## Guidelines

### Format

```markdown
## YYYY-MM-DD: Issue Title

### Problem
Description of the issue.

### Root Cause
Root cause analysis.

### Solution
How it was resolved.

### Prevention
How to prevent recurrence.
```

### How to Use

1. When encountering a new issue, create a new entry
2. When updating the solution, update with solution details
3. Before starting similar work, check this file for relevant lessons

---

## 2026-11-21: npm 发布记录与包名勘误

### Problem
发布时发现 lessons 中记录的包名 `pdd-skills-v3` 有误——npm registry 上实际发布的包名是 `pdd-skills`（maintainer: wonderqi）。旧 token 失效导致 E401，需重新配置。

### Solution
**npm Token**: 请通过项目根目录 `.npmrc` 的 `_authToken` 或 `npm config set //registry.npmjs.org/:_authToken <token>` 配置（勿明文记录）

**发布包名**: `pdd-skills`（⚠️ 不是 pdd-skills-v3，pdd-skills-v3 在 registry 上不存在）
**当前版本**: `3.4.0`（2026-11-21 发布：Kotlin 原生 Android 支持，53 个技能）

**发布命令**:
```bash
npm whoami        # 先验证 token 有效性
npm publish --access public
```

### Prevention
1. 发布前先 `npm whoami` 验证 token，再 `npm view <pkg> version` 核对包名与版本
2. 发布后更新 `package.json` 版本号遵循语义化版本；主版本迭代时同步更新 README 计数
3. 3.4.0 发布内容：Kotlin 原生 Android 全链路支持（探测器/lib/android 四模块/4专家技能/android-toolchain插件/ADB测试框架），详见 docs/plans/04-kotlin-android-capability-enhancement.md

---

## 2026-11-25: lib/quality 子树潜伏语法缺陷批量修复（3.5.0 发版核验期间发现）

### Problem
FP-TOKO-013（quality-cost-score）实现期间发现 `lib/quality/` 全子树自 3.4.x 起不可导入——4 处模块级 SyntaxError：
1. `scorer.js` `_loadRules` 非 async 方法内使用 `await`（`await import()`，顶层 await 不可用于类方法）
2. `rules/performance.js` L152-153 括号配平错误（多余闭括号使 `||` 落到语句级）+ 字符串引号残句
3. `rules/robustness.js` L396 正则中 `??` 未转义（`/\?\?/` 写成 `/??/` 解析失败）
4. `rules/security.js` L77 正则中 `knex(...)` 括号未转义（字符组内裸括号）

### Root Cause
与 2026-11-21 budget-alert.js 缺陷同根因：这些模块**无任何 importer、无测试覆盖**，语法错误从未在运行时暴露。3.4.x 发布时仅靠 `node --check` 也不足以拦截（部分缺陷在 check 通过的形态下仍存在——如引号残句恰构成合法表达式）。

### Solution
按已批准先例（budget-alert.js 同类缺陷循例修复）全部修复：scorer.js 规则集改静态导入+构造期同步载入（语义不变）；performance.js 括号/引号配平；robustness.js `??` 转义；security.js 括号转义。修复后 31 条内置规则首次实际加载，TOKO 全量回归 262/262 通过，发版核验 8 项承诺全绿。

### Prevention
1. 新增 lib/ 子树时至少配套一个 `node --check` 级冒烟测试（即使模块暂无 importer）
2. 发布前核验脚本应覆盖"全 lib 可导入性"而非仅既有调用链（本窗口 verify-release-350.js 已含关键模块动态导入核验）
3. 3.5.0 发布内容：Token 优化与流式模型适配（CAG/PSE/MSSA/预算闭环/质量 cost 子项），详见 docs/plans/05-token-optimization-and-streaming-model-adaptation.md

---

## 2026-12-22: Phase 1 止血修复——npm 资产/隐私泄漏、沙箱假安全、语法断链、假绿灯评估器、frontmatter YAML 硬错误

### Problem
外部审计（Gemini）对 v3.6.0 的源码核查与实测暴露一组 P0 问题，本次逐项复现并确认：
1. `npm pack` 77MB，98.6% 为非软件资产（5 个商业字体 .TTC/.TTF、6.84MB PDF、误提交 .zip、.pyc）；16 个文件含真实人员姓名/凭据示例
2. `lib/plugin/sandbox.js`：`extname` 未导入、`isAbsolute` 导入未用（越界检查可绕过）、审计日志传布尔值但计数器比对 `'denied'`（拒绝计数恒 0）、Proxy trap 误写 `hasProperty`
3. 6 处 SyntaxError（charts.js 3 处、auto-fixer、auto-reviewer 2 层、data-sync 1 个字符级 `]}` 错位）+ 9 条断链相对导入
4. `cso-analyzer.js` 两个满分 50 的分项相加后再除 2（满分只能 50）；CLI 暴露未实现的 `--fix`/`--token-analyze`
5. `eval-runner.js` 对未实现测试类型默认 `pass: true`（fail-open）、`hasTriggers` 算了不校验
6. 门禁首次全量扫描又发现：19 个 SKILL.md frontmatter 用 `- "/a" | "/b"` 拼接，标准 YAML 解析器直接报错；9 处相对链接指向不存在的文档

### Root Cause
- **没有机械门禁**：语法/断链/frontmatter 全靠人工偶然发现；`node --check` 每文件只报首错，修完首错会暴露第二层（charts.js L213→L387→L836）
- **npm `files` 白名单优先于 `.npmignore`**：`files` 含 `"skills/"` 时，`.npmignore` 的排除规则对该目录完全无效（已实测证伪）
- 评估器"宁绿勿红"的默认值（未实现→pass）把 15 个从未实现的 `quality`/`cso` 用例伪装成通过
- 3.6.0 新增 7 个技能后，TOKO 测试仍按 53 技能/旧 Tier 0 预算断言，发版前未重跑

### Solution
- `package.json#files` 改为显式列举 `skills/<cat>/<name>/`，排除 official-doc-writer 与 traffic-accident-assessor；复测 unpacked 4.4MB / packed 1.4MB / 58 个 SKILL.md / 字体-PDF-zip-pyc 泄漏 0
- 隐私信息统一替换为 `your_username`/`your_password`/`张三`/`zhangsan` 占位（内部域名 `uniportal.sjjk.com.cn` 非个人信息，保留并提示用户）
- sandbox.js 修复 4 处 + 加固非字符串路径拒绝，行为测试 `denied=5/7` 且 `has` trap 生效；文档定性保持"同进程 Proxy 封装"
- 语法与断链全部修复，3 个示例插件 / StateStore / 4 个引擎桥接模块真实 `import` 成功
- cso 公式去掉 `/2`：平均分 48.4→96.8（全 A 源于评分规则宽松，属 Phase 3 范围，本次只修标尺）；`--token-analyze` 接入 `analyzeTokenEfficiency`，删除 `--fix`
- eval 改 fail-closed：通过率 81.3%→70.1%，新暴露的 15 个失败全部是幽灵通过，缺触发词失败 0
- mcp-server.js 6 个 stub 返回文本与路由表均标注 `[实验性 stub]`
- 新增 `scripts/verify-static.js`（`npm run verify:static`）：全库 `node --check` / 相对导入存在性（剥离注释、跳过计算式说明符）/ SKILL.md 相对链接 / frontmatter YAML 解析 / `files` 覆盖每个技能目录；自检注入坏文件可准确报错
- 19 个 frontmatter 机械拆分为合法列表项（脚本转换，解析器复验）；死链接改为明文说明（不编造文档），3 处 `./pdd-pr-create` 改为 `../`
- TOKO 回归：258 tests / 231 pass / 27 fail，与改动前基线（`git worktree` 检出 HEAD）逐条一致 → 零回归

### Prevention
1. 提交/发版前必跑 `npm run verify:static`；建议接入 CI 或 `prepublishOnly`（仓库目前无 `.github/workflows`）
2. 新增技能目录必须进入 `files` 白名单或 `verify-static.js` 的 `NPM_EXCLUDED`，否则门禁红
3. 评估器原则：未实现的测试类型必须 fail-closed；新增技能后同步更新 TOKO 中"53 技能"与 Tier 预算断言（当前 27 个既有失败待处理）
4. 统计 `npm pack --dry-run` 文本输出时先去掉行尾 `\r`，否则 `$` 锚定的正则会得到假 0
5. `node_modules` 目前有 311 个文件被 git 跟踪且无 `.gitignore`，建议后续清理
6. 沙箱若要执行不可信插件，须改为独立子进程/Worker + 权限模型，当前 Proxy 封装不应宣称隔离

---

## 2026-12-22: Phase 2 去重、统一契约与瘦身（规格目录/frontmatter/私有泄漏/双语/统计漂移）

### Problem
外部审计（Gemini）指出的 Phase 2 层问题：规格路径三处打架（dev-specs/ vs specs/features/ vs .pdd/config.yaml）；SKILL.md frontmatter 6 种键签名、7 个技能顶层 version 与 metadata.version 重复且 53 个停留在"3.6"；README 同时出现 v3.6.0/v3.2.1、60/53 Skills、14/18 Bug 模式（实际 24）、7 条阻断规则（实际 12）；4 个技能硬编码 `node skills/<cat>/<skill>/scripts/…` 在消费者项目必然失效；pdd-implement-feature 后端写死 Java、微验证却写 Python/FastAPI、要求每方法 try-catch；pdd-verify-feature "有条件通过"与 Critical 一票否决自相矛盾、只检 16/24 条 Bug 模式；pdd-main 维护模式与 INPUT-PDD-003 矛盾；ZCCZ/Asset-Management-Platform 等私有硬编码散布 8 个技能；4 个 SKILL.md 中英双语逐段重复（doc-change 17.4KB/2 倍 token）。

### Root Cause
- .pdd/config.yaml 只被 init 写入、无任何代码读取，"单一真相源"名存实亡；config-manager.js 读的是另一套（config/config.yaml、.pddrc.*）
- frontmatter 无 schema 约束、无机械校验；README 数字全部人工维护
- 技能正文按最初的单项目（Java+FastAPI 混合）实践写成，未随多栈支持（Kotlin/Swift）回改
- 私有项目案例直接内联进技能正文与 evals fixture，无 examples 外置层

### Solution
- 新增 lib/utils/project-config.js（readPddConfig/getFeaturesDir/getSkillsDir/resolveSpecFile）：CLI generate 默认规格改为配置驱动（回退 specs/features/spec.md）；report.js、config-manager.js 默认值对齐；7 个 SKILL.md 的 dev-specs 引用全部改为配置驱动表述（pdd verify 无 -s 的"通用验证"模式保留不强制）
- 新增 `pdd run-skill-script <skill> <script> [args...]`（lib/run-skill-script.js）：项目技能目录（.pdd/config.yaml ide.skills_dir → .trae/.claude/.cursor/.codex/.skills）→ pdd 安装目录两级定位，防路径越界（拒绝绝对路径与 .. 逃逸）、allowUnknownOption 透传参数；消费者项目副本缺 node_modules 依赖时（ERR_MODULE_NOT_FOUND）自动回退安装目录重试（实测 fs-extra 解析成功）；4 个 SKILL.md + 2 个脚本用法注释改用该命令
- 新增 scripts/gen-docs-stats.js（npm run docs:stats）：从 package.json / skills/ / config/*.yaml 机械统计并写入 README stats 标记块，--check 模式漂移即红；手工修正 README 14 处当前态数字（changelog 历史行不动），PRD 阻断规则实测 12 条而非 7
- frontmatter 归一：7 个技能顶层 author/version/triggers 移入 metadata（对齐 Agent Skills 规范），60 个 metadata.version 同步为 3.6.0；init.js ide.type 由 "claude code" 修正为 "claude"
- pdd-implement-feature：规格路径配置驱动、后端/微验证/注释按栈中立并按栈委派 expert-*（新增 springcloud/vue3/kotlin/swift 等委派项）、删除"每 public 方法必须 try-catch"反模式（改为统一异常处理）、TransferApplyController 等私有名通用化
- pdd-verify-feature：结论只保留 通过(Critical=0)/不通过 两态；Bug 模式改为"以 config/bug-patterns.yaml 全量为准"；新增 DESIGN.md 对齐检查项（缺失 Suggestion/未对齐 Warning）
- pdd-main：INPUT-PDD-003 标注维护模式豁免（Bug 描述即有效输入）
- 私有案例抽离：新建 examples/ruoyi-asset-demo/（README + code-structure-example.md，不在 package.json#files 不随 npm 分发）；pdd-main/references/code-structure.md 改写为通用模板+指向示例；pdd-task-manager 参考文档 ZCCZ→DEMO 机械替换；expert-activiti 失效的私有仓库链接改为官方文档；init.js 模板示例 DEMO 化
- 双语单语化：doc-change 351→179 行(17.4K→4.8K chars)、doc-gardener 249→153 行(10.5K→6.2K)、expert-vue3 177→147、expert-springcloud 137→95；围栏感知脚本删 🇺🇸 段/解包 🇨🇳 包装/标题去英文副段（防误删代码块内伪标题）

### Verification
npm run verify:static PASS（162 js/60 SKILL.md）；TOKO 258/231/27 与基线逐条一致零回归；eval 94/19/21(70.1%) 与基线一致（_meta.json 触发词改动无影响）；cso 60 技能/96.8 分与基线一致；npm pack 1.4MB/4.4MB/552 文件、58 SKILL.md、无 examples/official-doc-writer/traffic-accident 泄漏；消费者模拟 init(-t generic -i claude) 验证 type:claude、skills_dir、specs/features 及 run-skill-script 项目定位+依赖回退全链路；README stats --check exit 0。

### Prevention
1. "单一真相源"必须有读取方：写了 config 文件就要有 lib 读取入口（project-config.js），否则只是摆设
2. 改 frontmatter/批量删段时先检测 EOL：CRLF 文件用 (.*)$ 提取标题会静默失败（本次标题改写第一遍全部未生效，靠复查标题清单发现）；围栏内伪标题必须围栏感知
3. README 手工数字一律迁入 gen-docs-stats 统计块；新增可统计指标时扩该脚本而非加硬编码
4. 技能内脚本调用一律走 run-skill-script，不得硬编码仓库相对路径；新增依赖脚本时确认消费者侧依赖回退路径存在
5. evals/evals.json 与 testcase fixtures 中的 ZCCZ 示例为路由测试数据，本次有意保留（改动会翻转 fail-closed 基线），Phase 3 做真实模型评测时再随消融一起清理
6. lib/ 中 api-routes/grpc-routes/vm-scanner 仍有 dev-specs 默认值残留（CLI 未直达），Phase 3 与 VM 重构一并处理

---

## 2026-12-23: Phase 3 P0 资产污染与合规风险处置（73MB 非软件资产出清）

### Problem
Gemini 审计 P0 项在仓库内完整存在：skills/core/official-doc-writer 捆绑 5 个商业字体（SIMSUN.TTC/方正小标宋GBK.TTF/SIMKAI/SIMFANG/SIMHEI，共 ~62MB，商业字体再分发有授权合规风险）；traffic-accident-assessor 内 6.84MB 测试样本 PDF；skills/core/traffic-accident-assessor.zip 5.6MB 误提交压缩包；__pycache__/.pyc 字节码。npm 侧虽被 Phase 1 的 files 白名单挡住，但 git 仓库仍携带 73.2MB，且 git-checkout 用户的 `pdd init` 会把这些全量复制进每个消费者项目。

### Root Cause
- 字体工作流本就设计为"从系统获取"（install_fonts.py 的 copy_fonts_from_system()，文档也写明 4 个宋体系字体 Windows 自带、方正小标宋需购买授权），捆绑字体从最初就是冗余的
- 无 .gitignore，zip/pyc 等垃圾可被随手提交；无任何体积类门禁

### Solution
- 两个非软件技能整体移出技能体系：skills/core/{official-doc-writer,traffic-accident-assessor} → extensions/（用户决策）；删除 zip、5 个字体、高尔夫说明书.pdf、__pycache__（用户决策：PDF 直接删不换样本）
- skills/ 总体积 73.2MB → 1.04MB；copySkills 无需改动即不再复制这两个技能（按 skills/ 目录遍历自然消失）
- verify-static.js：NPM_EXCLUDED 清空（常态应为空，登记制）；新增 assets 门禁——skills/ 内单文件 >1MB 即红；gen-docs-stats.js NPM_EXCLUDED 同步清空、"随 npm 分发"行改为条件渲染
- 新增 .gitignore（node_modules/__pycache__/*.pyc 及 skills/ 内 zip/ttf/ttc/otf/pdf）
- official-doc-writer SKILL.md/README 字体章节改为"字体不随仓库分发 + install_fonts.py 从系统获取"；traffic 3 个脚本硬编码绝对路径（c:\Users\wonder\trae-projects\skills\...）与车牌（辽A87FG5）改为相对 output\ 路径
- README 同步：核心技能表移除两行并加注、目录树加 extensions/ 分支、统计块自动更新为 58

### Verification
verify:static PASS（162 js/58 SKILL.md，assets 门禁首跑通过）；npm pack 1.4MB/4.4MB/552 文件与 Phase 2 一致（extensions 从未进包，无泄漏）；gen-docs-stats --check exit 0；新基线：cso 58 技能/96.6 分/A:58，eval 125 测试/87 过/17 败/21 跳（69.6%，减少的 9 用例即两技能 fixture），list 58/5 类；TOKO 258/231/27 与基线逐条一致零回归；PDF 在 extensions/ 内无残留引用。

### Prevention
1. 体积门禁（assets >1MB）已入 verify:static，非软件资产进 skills/ 会直接红
2. 捆绑二进制资产前先回答"运行时从哪获取"：能从系统/官方渠道获取的一律不进仓库（字体即典型）
3. extensions/ 是唯一合法的非软件技能存放地；若技能要回归技能体系，必须先过 assets 门禁与 npm files 登记
4. git 摘技能时同步排查脚本内硬编码绝对路径与真实业务标识（车牌/项目代号），移出 skills/ 不等于泄漏清理完成

---

## 2026-12-23: Phase 3 其余大项——TOKO 清零、CAG 接线、轨道 B 消融 harness、lib 可达性审计、dev-specs 残留清零

### Problem
Gemini 审计 Phase 3 剩余四项：① TOKO 27 个既有失败（3.4.x 的"53 技能/7100 阈值/expert 池 18"断言未随 58 技能现实更新）；② context-assembly 系列模块"只被单测引用"无生产入口；③ 评估体系缺模型行为消融（轨道 A 只验静态契约，无法证明"技能让模型变好"）；④ lib/ 存在无消费者模块与 dev-specs 默认值残留（api-routes×4/grpc-routes×3/vm-scanner）。另发现 tests/.env.test 自称模板却含真实 DeepSeek API key。

### Root Cause
- Tier 0 阈值 7100 是 48 技能基线推算值，R6 本身约定"复标回写"，但 3.6.0 加 7 技能时没人重跑 B2 实测；测试断言硬编码 53/18 而非语义化计数
- plugin-manager.js `await import(绝对路径)` 在 Windows 下 ESM loader 只认 file:// 协议——8 个流式适配器插件在 Windows 全部加载失败（loadAll 吞错后 instances=0），这类环境缺陷因模块 test-only 而从未暴露
- vm/dashboard static 浏览器资源、scripts 中的字符串路径引用（vm-test.js 的 hooks 清单）构成 import 图分析的误报源

### Solution
- **TOKO 清零（262/262）**：TIER0_TOKEN_LIMIT 按 R6 复标 7800（58 技能 8 家族实测 6397~7411，最劣+5%，复标记录写入 lib 注释）；三处"53"改技能树动态计数（语义"全覆盖"不变）；expert_pool before 断言改随包 expert 实数（18→23，白名单仍收敛到 4/目标 3–4）；plugin-manager 动态 import 改 pathToFileURL（Windows 真实缺陷）。测试名清单 diff 确认零丢失（262=258+4 个原被 suite 级失败折叠的子测试）
- **CAG 接线**：新增 `pdd assemble` 子命令（lib/assemble-cli.js）：--phase 必填/--project-type 注入阶段白名单（FP-TOKO-011）/--triggered/--tier2/--artifact ref=file + --digest 三 Profile 摘要化进 Tier 3/--plan-out/--manifest-out/--json；lib 错误（PHASE_UNKNOWN/TIER_OVERFLOW/SKILL_NOT_FOUND）原样透传 stderr 退出码 1，fail-closed
- **轨道 B**：evals/track-b/cases.json（schema track-b/1.0，4 个核心技能用例，criteria 全机械判定禁模型自评）+ scripts/eval-track-b.js（A=裸任务/B=SKILL.md Tier 1 注入，成功率/合规率/token 消耗消融报告）；无端点（未配 LLM_MODEL 或 /models 探测失败）→ 全部显式 SKIP 绝不假绿；arm B 失败退出码 1；mock 端点全链路实测（A 0% vs B 25% 消融方向正确）。npm run eval:ab；last-report.json 入 .gitignore
- **lib 可达性**：新增 scripts/lib-reachability.js（npm run audit:reach，双入口双色遍历，static 资源豁免+字符串引用兜底）。结论：unreachable 19 个全部是 README 文档承诺未接线的能力模块（android/ios 引擎、gRPC、OpenClaw 双模块、插件体系、JS SDK），**无争议删除项为 0**——删除会推翻文档承诺，正确动作是登记"承诺-接线缺口"待后续接线
- **dev-specs 清零**：api-routes（curl 示例/outputDir/spec 默认值/quickCounts 四处）与 grpc-routes 三处改 project-config 驱动（getFeaturesDir/resolveSpecFile，读 .pdd/config.yaml 回退 specs/features）；vm/scanner.js DEFAULT_CONFIG.specDir 改 specs/features 且构造器经 getFeaturesDir(projectRoot)；report/reconciler 建议文案、TUI/Dashboard 资产展示同步；.env.test 真实 key 替换占位符（该 key 已入 git 历史，建议轮换）

### Verification
verify:static PASS（165 js/58 SKILL.md）；TOKO 262/262 全绿；eval 125/87/17/0/21（69.6%）与基线逐项一致零漂移；cso 58 技能/96.6 分零漂移；npm pack 555 文件（+3 新脚本）；gen-docs-stats --check exit 0；pdd assemble 四条路径实测（白名单装配/digest 指针降级/PHASE_UNKNOWN exit 1/预算闭环 TIER_OVERFLOW 可达）。

### Prevention
1. 技能增减后必跑三件套：cag-assembly B2（Tier 0 八家族实测回写 TIER0_TOKEN_LIMIT）、tier-metadata B1（动态计数已免疫）、`npm run audit:reach`（承诺-接线缺口复查）
2. 动态 import 一律 pathToFileURL(绝对路径).href——Windows 绝对路径直接进 import() 是必炸陷阱，与 Phase 1 sandbox 越界检查同类
3. 测试断言优先"随包实数/动态计数"而非硬编码（53/18 两次翻车）；suite 级失败会折叠子测试计数，清零后用测试名清单 diff 证明无测试丢失
4. 消融 harness 原则：criteria 只写机械判定项（子串/段落数），不写对解法的猜测（AB-004 曾误含"JOIN"）；未执行的评测必须显式 SKIP 并与通过口径隔离
5. tests/.env.test 类"模板"文件与真实凭据共存过，凭据轮换提上日程；新模板一律占位符

---

## 2026-12-23: Phase 4——CI 门禁固化、MCP stub 下线、eval 清零、cso 标尺收紧、承诺-接线缺口归零

### Problem
Gemini 审计脉络的 Phase 4（仓库无审计原文，按 Phase 1~3 遗留项与 Prevention 待办裁决范围）：① 仓库无 CI，机械门禁全靠人工跑；node_modules 311 个文件被 git 跟踪且无 .gitignore（已补）；② mcp-server 6 个工具均为"仅回显入参"的实验性 stub；③ eval 17 个真实失败（quality/cso 测试类型未实现 + 2 个损坏 JSON 被静默吞掉 + 3 个技能缺行为塑造章节）；④ cso 评分标尺宽松（58 技能全 A/96.6，触发词过多仅 info 零扣分）；⑤ lib 19 个 unreachable 模块对应 README 已承诺的能力（承诺-接线缺口）。

### Root Cause
- eval-runner 只实现了 structure/content 两类，quality/cso 用例落到 fail-closed 兜底（Phase 1 把假绿灯改为显式失败是正确止血，但"补实现"拖到了 Phase 4）
- loadTestCases 的 `catch {}` 静默吞 JSON 解析错误——testcase-agent/modeler 的 default-evals.json 各缺一个闭合括号（`}→}}`），整个用例文件无声消失并回退默认用例
- cso 的宽松源于：中文描述必含"触发"轻松拿满 + 触发词过多无扣分 + 无同质化检测 + A 门槛 80 过低
- MCP stub 暴露假能力的根源是 verify.js 等实现为 CLI 导向（console 输出 + process.exit），无法从服务端安全调用

### Solution
- **CI 固化**：新增 .github/workflows/ci.yml（static/toko/eval/pack 四 job）+ scripts/ci-eval-gate.js（eval 清零后改严格门禁 fail=0 && error=0）+ scripts/ci-pack-gate.js（packed≤2MB/unpacked≤5MB/files≤600/泄漏正则零命中）；package.json 接 prepublishOnly（verify:static + docs:stats --check）；git rm -r --cached node_modules（工作区保留，.gitignore 已防回流）。坑：Windows npm 是 npm.cmd（spawnSync 裸 npm ENOENT）；Node 20.12+/22 因 CVE-2024-27980 要求 .cmd 必须 shell:true；npm notice 全走 stderr 必须 stdout+stderr 合并后再解析
- **MCP stub 下线**：6 个 stub 整体移除（PDD_TOOLS=[]，恢复条件三选一写入注释：lib 层非 CLI 导向实现/子进程适配封装/CLI 已覆盖不重复暴露）；callTool 对未知工具 isError 天然 fail-closed；PDD_RESOURCES 5 项保留（TOKO 测试引用）
- **eval 清零（87→104/125，69.6%→83.2%）**：runner 实装 quality 类型（contains AND 语义）与 cso 类型（triggers ≥minTriggers 且过泛词≤maxGeneric）；修 2 个损坏 JSON（各补一个闭合括号）；loader 解析失败改为告警不静默；5 个技能补行为塑造三段章节（doc-change/doc-gardener/vm/testcase-modeler 全新增，testcase-agent 标题 `## 五条 Iron Law 铁律` 改标准 `## Iron Law / 核心铁律` + 补 Rationalization/Red Flags）
- **cso 收紧（96.6 全 A → 93.9 / A:56 B:2）**：D003 描述过长 -10→-20（Tier 0 常驻索引成本）；T003 触发词过多 info→warn 扣 -(n-8)×3（19 个技能命中却零扣分的历史首次被量化）；新增 D006 描述同质化检测（前 60 字符相同 -15，当前 0 命中作防回归）；A 门槛 80→85
- **承诺-接线归零**：sdk-js/sdk-base（零外部依赖）经 index.js 导出面接线，README"JS SDK"承诺转真实；其余 17 个 unreachable 模块登记 EXEMPT 豁免清单（逐项理由：插件体系待沙箱信任模型、android/ios 引擎随插件接线、gRPC 待 CLI 暴露、OpenClaw 扩展件待生态接入），README 降级 gRPC/沙箱插件承诺为实验性；`npm run audit:reach` 从此 unreachable=0，exit 0

### Verification
verify:static PASS（167 js/58 SKILL.md）；TOKO 262/262 零回归；eval 严格门禁 PASS（104/125=83.2%，fail=0）；pack 557 文件/1.40MB/零泄漏；docs-stats --check 绿；audit:reach exit 0（reachable 81/test-only 15/exempted 17/unreachable 0）；MCP server 实测 tools=0、未知工具 isError、resources=5。

### Prevention
1. spawnSync 调 npm.cmd：Windows 必须用 npm.cmd 且 shell:true；解析 npm 输出必须合并 stdout+stderr（notice 走 stderr）
2. 评估器新增测试类型时必须同版本实现执行器——fail-closed 兜底是止血不是归宿，"未实现"状态要在下一版本闭环
3. JSON 配置文件的 catch {} 一律改告警日志；本次两个损坏文件各静默存活了至少一个版本
4. 行为塑造三段（Iron Law/Rationalization Table/Red Flags）是技能结构约定：标题必须用标准 `## Iron Law`（`## 五条 Iron Law 铁律` 这类变体不满足校验正则）
5. README 能力承诺与 lib 实际接线必须经 audit:reach 对照——先承诺后实现的能力在 README 用 🧪 实验性标注，豁免登记制保证每个"不可达但保留"都有书面理由与解除条件

---

## 2026-12-23: v3.6.5 发布记录——GitHub 推送、staged 延迟与 .npmrc 防护

### Problem
发版流程中三个新坑：① git push 直连 github.com 被 Connection reset（本机代理注册表写着 10808 但出口实际不通）；② npm publish 返回成功（+ pdd-skills@3.6.5、exit 0）但 registry 查询持续返回 3.5.0，一度误判"发布失败"；③ token 由会话中提供，项目根目录 .npmrc 新建时未防入 git。

### Root Cause
- GFW 对 GitHub 直连的 reset 是**间歇性**的：第一次失败、隔一次重试即成功——连续重试有价值，不应一次失败就判死
- npmjs 新版发布流程是 **staged → public** 两阶段：PUT 返回 201（npm 显示成功）后版本先 staged，CDN/源站 packument 需数分钟才可见；期间重发同一版本得到 `409 Cannot publish over previously staged version`，**该错误恰恰证明首次发布成功**，不是故障
- .gitignore 此前无 .npmrc 规则

### Solution
- 版本同步：package.json/README 7 处/58 个 SKILL.md frontmatter → 3.6.5（gen-docs-stats --check 绿）；git 提交 bd323e3、推送 main、打推 tag v3.6.5
- npm publish --access public 成功；约 5 分钟后 dist-tags.latest = 3.6.5
- .gitignore 增加 `.npmrc`/`.env.local`（token 一旦入 git 历史即视为泄漏须轮换）
- registry 状态验证口径：curl 直查 `registry.npmjs.org/<pkg>?cb=<ts>` 绕本地与 CDN 缓存，不依赖 `npm view`（有本地缓存且可能命中旧 CDN 节点）

### Prevention
1. `npm publish` 成功后立即查不到属正常（staged），判定标准 = 409 staged 或等待 3~5 分钟复查，勿在 1 分钟内反复重发
2. 对 GitHub 的 git 操作失败时先重试 1~2 次再怀疑网络/代理；系统代理注册表 ProxyEnable=1 不代表代理进程真的在转发
3. `.npmrc` 永远不进 git；会话中出现的 token 用完即视为已暴露于聊天记录，建议在 npmjs 后台轮换
4. registry 上 pdd-skills 的 3.6.0 当时未发布（版本历史 3.2.5→3.4.0→3.5.0→3.6.5），"bump version"与"npm publish"是两件事，发版核验必须以 `npm view <pkg> version`/packument 为准
---

## 2026-12-27: v3.7.0 跨平台 UI 去 AI 味升级（方案 08 实施）

### Problem
跨平台（Web/Android/iOS）UI 生成「AI 味过重」：无方向先行协议导致生成物落入训练分布中位数（紫蓝渐变 / Inter / 居中 hero + 三卡片）；无 AI-Tell 规则目录，最明显指纹无检测；审查无分级与豁免；无渲染证据闭环与三端 parity 校验；Token 模型缺 typography/motion/elevation/dark；移动端原生反模式与中文 AI 文案无规则。

### Solution
按 docs/plans/08-cross-platform-ui-de-ai-upgrade.md 四阶段全部 additive 实施：
- **Phase 1**：`check-design.js` 支持可选 Schema v2（direction 4 问字段 / platforms / 二阶默认 `DIRECTION_SECOND_ORDER_DEFAULT`，v1 行为冻结）；`export-tokens.js` 扩展 typography/motion/elevation/colors-dark 三端转译 + `collectTokenKeys` / `verifyTokenParity`；`pdd-design-spec` / `pdd-ui-tokens` / `pdd-ui-prototype` / `expert-ui-review` 与三端 expert 技能补 4 问拦截与方案先行。
- **Phase 2**：新建 `lib/quality/ui-tells/`（引擎 + 4 份规则 JSON 共 44 条：Floor 8 / Reflex 21 / Finish 10 / Native 5；分级、行内 `pdd-ui-ignore` 与 `direction.waivers` 豁免、Tell Score、unverified 不计 P0、只读审计）；`audit-ui.js` 接入 tells（既有 7 项输出不变，`--fix` 需 `--confirm`）；`ci-eval-gate.js` 追加可选 UI 门禁（P0=0，否则 exit 1）。
- **Phase 3**：`native-mapping/{web,android,ios}.json`；`scripts/ui-parity-check.js`（token parity + 视口/状态/文案键覆盖 → consistency）；`gen-prototype-shell.js` 三端并排对比 + data-copy-key + parity 标注 + reduced-motion/focus-visible。
- **Phase 4**：`scripts/ui-evidence.js`（Playwright 可选，缺失降级 static-fallback；320/768/1440/1920 + 移动视口 + 200% 缩放 + 焦点顺序 + `--before/--kept` 接线保真）；`testcases/ui-fixture/{web,android,ios}` + DESIGN v1/v2 样例；`tests/ui-de-ai.test.js` 25 用例；复审模板 `expert-ui-review/references/ui-review-template.md`；版本 3.7.0（58 SKILL.md 同步 + README 统计块 + 版本历史）。

### Prevention
1. 规则引擎文件级 `pattern + missingPattern` 语义必须是「命中 pattern 且缺失 missingPattern 才报」——首版误写为 `else if (missingPattern)` 导致无表格/无 tabbar 的干净文件全部误报，fixture 干净样例（score=100）是必要护栏
2. 自生成产物也要过自己的规则：prototype 骨架首版因提示文案含 "PRD 第 4 章" 命中 `REFLEX_PRD_LEAK`、`0.2s` 被秒级正则误匹配，均已修正；新产物一律跑 `scanUiTells` 自检
3. 技能脚本被 `pdd init` 拍平复制后无法相对导入仓库 `lib/`：audit-ui 采用多候选路径加载 ui-tells，且 `init.js#copySkills` 同步复制 `lib/quality/ui-tells → <skillsDir>/_shared/ui-tells`
4. 发版前必跑：`node --test tests/toko/*.test.js tests/ui-de-ai.test.js`、`npm run verify:static`、`node scripts/gen-docs-stats.js --check`、`node scripts/ci-eval-gate.js`
