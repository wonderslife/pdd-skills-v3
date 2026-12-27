# 验收报告：跨平台 UI「去 AI 味」升级（v3.7.0）

> 日期：2026-12-27 | 基线：v3.6.5（`bd323e3`） | 交付版本：**v3.7.0**（minor，纯增量）
> 方案：[08-cross-platform-ui-de-ai-upgrade.md](../plans/08-cross-platform-ui-de-ai-upgrade.md) | 调研：[ui-de-ai-methods-github-20261227.md](ui-de-ai-methods-github-20261227.md)
> 状态：Phase 0–4 实施完成；自动化验收全绿；**冷评审（遮 logo / 3 人 ≥2 通过）为人工环节，待执行**。

---

## 1. 实施清单（按阶段）

| 阶段 | 交付物 | 状态 |
|------|--------|------|
| Phase 0 | `git merge --ff-only v3.6.5`；TOKO 262 基线全绿 | ✅ |
| Phase 1.1 | `check-design.js` Schema v2：`direction` 4 问字段 / `platforms` / 二阶默认 `DIRECTION_SECOND_ORDER_DEFAULT`；v1 文件行为冻结 | ✅ |
| Phase 1.2/1.4 | `pdd-design-spec` / `pdd-ui-tokens` / `pdd-ui-prototype` / `expert-ui-review` / `expert-vue3` / `expert-jetpack` / `expert-swiftui` 补 4 问拦截、3 方向方案先行、冷评审约定；模板与 token-spec 同步 Schema v2 | ✅ |
| Phase 1.3 | `export-tokens.js` Token Model v2：typography / motion / elevation / colors-dark / rounded 三端转译 + `collectTokenKeys` / `verifyTokenParity` | ✅ |
| Phase 2.1 | 新建 `lib/quality/ui-tells/`：引擎 + 规则 JSON 44 条（Floor 8 / Reflex 21 / Finish 10 / Native 5）、分级、豁免（行内 + direction）、Tell Score、unverified | ✅ |
| Phase 2.2/2.3 | `audit-ui.js` 接入 ui-tells（既有 7 项输出不变）；`--readonly` 只读；`--fix` 需 `--confirm` 编号确认；unverified 不计 P0 | ✅ |
| Phase 2.4 | `ci-eval-gate.js` 追加可选 UI 门禁（`--ui-dir` 或存在 `ui/` 时启用，P0>0 退出码 1） | ✅ |
| Phase 3.1 | `lib/quality/ui-tells/native-mapping/{web,android,ios}.json` + 5 条 `NATIVE_*` 反模式规则 | ✅ |
| Phase 3.2/3.3 | `scripts/ui-parity-check.js`；`gen-prototype-shell.js` 三端并排对比 + `data-copy-key` + parity 标注 + reduced-motion / focus-visible | ✅ |
| Phase 4.1/4.3 | `scripts/ui-evidence.js`：320/768/1440/1920 + iOS/Android 视口 + 200% 缩放 + 焦点顺序 + `--before/--kept` 接线保真；缺 Playwright 自动降级 static-fallback | ✅ |
| Phase 4.2 | `testcases/ui-fixture/`（web vue / android kt / ios swift 干净+脏样例、FakeTabbar、MobileHero、DESIGN v1/v2） | ✅ |
| Phase 4.4 | 独立复审模板 `skills/expert/expert-ui-review/references/ui-review-template.md` | ✅（模板就绪，冷评审待人工执行） |
| Phase 4.5 | 本报告 + 全量回归 | ✅ |

---

## 2. 量化指标验收（§6.1）

| # | 指标 | 目标 | 实测 | 证据 |
|---|------|------|------|------|
| Q1 | Tell Score | ≥85 / 100 | 干净 fixture 三端均 **100**；生成的原型骨架 **100**；脏样例 `TellDemo.vue` 为 **0**（41 条命中，验证规则有效） | `scanUiTells` 单测快照 |
| Q2 | P0 级违例 | 0 | 干净 fixture **0**；脏目录 CI 门禁 exit 1；干净目录 `UI 门禁（P0=0）→ PASS` | `tests/ui-de-ai.test.js`（Phase 2.4） |
| Q3 | P1 级违例 | ≤3/页且有豁免 | 生成原型 P1 **0**；豁免机制单测覆盖行内（同行/下一行）与 `direction.waivers` 全局豁免 | `tests/ui-de-ai.test.js`（Phase 2） |
| Q4 | 文本对比度 | ≥4.5:1 | `#1D2129` on `#FFFFFF` = **16.13:1**；`UI_CONTRAST_LOW` 既有行为不变 | `contrastRatio` 实测 |
| Q5 | 热区达标率 | 100%（Web 24px / Android 48dp / iOS 44pt） | 三端 Floor 规则已落地并在脏/干净 fixture 上验证（16px / 32dp / 32pt 命中，44px / 48dp / 44pt 不命中） | `FLOOR_TOUCH_TARGET_*` 单测 |
| Q6 | 三端 token parity | 100% | DESIGN-v2 样例：**102 项键 × 3 端，parity = 1.0（100%）**，missing 全空 | `verifyTokenParity` / `ui-parity-check.js` |
| Q7 | 状态矩阵覆盖 | 四态 100% | 原型骨架 `normal/loading/empty/error` 覆盖 **1.0** | `analyzePrototype` |
| Q8 | 三端一致性 | ≥95% | token parity 1.0 + 视口覆盖 1.0 + 状态覆盖 1.0 + 文案键覆盖 1.0 → **consistency = 1.0（100%）** | `ui-parity-check.js` |
| Q9 | 回归 | 基线零退化 | TOKO **262/262** + 新增 **25/25** = **287/287** 通过；`verify-static` PASS（171 js / 58 SKILL.md）；`ci-eval-gate` PASS（104/125 = 83.2%，与 3.6.5 一致）；`gen-docs-stats --check` 最新（v3.7.0 / 58 技能 / 24 Bug 模式 / 30 PRD 规则） | 见 §3 |

---

## 3. 回归与门禁实测输出

```
node --test tests/toko/*.test.js tests/ui-de-ai.test.js
# tests 287 / suites 68 / pass 287 / fail 0

node scripts/verify-static.js
[verify-static] PASS  扫描 js/mjs=171，SKILL.md=58

node scripts/gen-docs-stats.js --check
[gen-docs-stats] README 统计块已是最新（v3.7.0，58 技能，24 Bug 模式，30 PRD 规则）

node scripts/ci-eval-gate.js
[ci-eval-gate] 总 125 用例：pass=104 fail=0 error=0 skip=21 通过率=83.2%
[ci-eval-gate] 严格门禁（fail=0 且 error=0，skip 不阻断）→ PASS
[ci-eval-gate] UI 门禁跳过（未发现 ui/ 目录，可用 --ui-dir 指定）
```

---

## 4. 兼容性红线核对（§8）

| 承诺 | 结果 |
|------|------|
| 58 个既有技能触发语义与流程零变更（仅版本号同步 3.7.0 + UI 相关技能补 additive 章节） | ✅ frontmatter 校验通过，eval 104/125 与 3.6.5 一致 |
| REST 端点 / SDK 签名 / MCP 协议不变（未触碰 api-server / mcp-server） | ✅ |
| DESIGN.md v1 文件继续可用（`DESIGN-v1.md` 经 check-design exit 0，无新增 warning） | ✅ |
| `audit-ui.js` 既有 7 项规则输出格式不变（字段集合快照断言通过） | ✅ |
| 新增能力默认不阻断（CI 门禁仅对 P0 阻断；无 `ui/` 目录时跳过） | ✅ |
| 版本号 3.7.0（package.json / package-lock / 58 SKILL.md / README 统计块与版本历史） | ✅ |

---

## 5. 风险与回滚

- 规则误报：Reflex 级默认 warning；行内 `// pdd-ui-ignore RULE: 理由` 与 `direction.waivers` 双豁免；规则为独立 JSON，单文件摘除即可回滚单条规则。
- 整体回滚：删除新增 `lib/quality/ui-tells/`、`scripts/ui-parity-check.js`、`scripts/ui-evidence.js`、`testcases/ui-fixture/`、`tests/ui-de-ai.test.js`，还原 `check-design.js` / `export-tokens.js` / `audit-ui.js` / `gen-prototype-shell.js` / `ci-eval-gate.js` / `init.js` 与 3 个 UI 技能文档即可回到 3.6.5 行为。
- Playwright 缺失：`ui-evidence.js` 自动降级 static-fallback 并写入 warning，不阻断静态规则。

---

## 6. 待人工完成项

- [ ] 用 `skills/expert/expert-ui-review/references/ui-review-template.md` 对真实业务页面执行遮 logo 冷评审（3 人 ≥2 人通过），记录归档到项目 `ui/evidence/review.md`。
- [ ] 在真实项目安装 Playwright 后运行 `node scripts/ui-evidence.js --page <页面> --out ui/evidence` 产出三端断点截图与 200% 缩放证据。
