// tests/ui-de-ai.test.js - 3.7.0 跨平台 UI 去 AI 味升级（Phase 1–4）契约测试
//
// 覆盖：DESIGN.md Schema v2 兼容与方向协议 / Token Model v2 三端导出与 parity /
// ui-tells 分级·豁免·评分·unverified / native 反模式 / audit-ui 接入与只读纪律 /
// ui-parity-check / prototype 三端并排 / ui-evidence 降级与接线保真 / CI UI 门禁。

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  generateCssTokens,
  generateKotlinTokens,
  generateSwiftTokens,
  collectTokenKeys,
  verifyTokenParity
} from '../skills/core/pdd-ui-tokens/scripts/export-tokens.js';
import {
  scanUiTells,
  scoreTells,
  blockingFindings,
  loadRules,
  loadDirectionWaivers
} from '../lib/quality/ui-tells/index.js';
import { auditUi } from '../skills/expert/expert-ui-review/scripts/audit-ui.js';
import { generatePrototypeShell } from '../skills/core/pdd-ui-prototype/scripts/gen-prototype-shell.js';
import { runParityCheck, analyzePrototype, REQUIRED_STATES } from '../scripts/ui-parity-check.js';
import { generateEvidence, analyzeWiring, checkFidelity, BREAKPOINTS } from '../scripts/ui-evidence.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FIXTURE = path.join(ROOT, 'testcases', 'ui-fixture');

function tmpDir(prefix = 'pdd-ui-') {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runCheckDesign(file) {
  const r = spawnSync(process.execPath, [
    path.join(ROOT, 'skills/core/pdd-design-spec/scripts/check-design.js'), file, '--json'
  ], { encoding: 'utf8' });
  let report = null;
  try { report = JSON.parse(r.stdout); } catch { /* ignore */ }
  return { status: r.status, report, stderr: r.stderr };
}

describe('Phase 1.1 DESIGN.md Schema v2（方向协议）', () => {
  test('v1 文件经 check-design 仍通过（向后兼容行为冻结）', () => {
    const r = runCheckDesign(path.join(FIXTURE, 'DESIGN-v1.md'));
    assert.equal(r.status, 0);
    assert.equal(r.report.critical.length, 0);
    assert.equal(r.report.warn.length, 0);
  });

  test('v2 文件（direction + platforms + typography/motion/elevation/dark）通过', () => {
    const r = runCheckDesign(path.join(FIXTURE, 'DESIGN-v2.md'));
    assert.equal(r.status, 0);
    assert.equal(r.report.critical.length, 0);
    assert.ok(r.report.ok.some(m => m.includes('direction 方向协议已声明')));
  });

  test('direction.adjectives 数量不在 3–5 → critical', () => {
    const dir = tmpDir();
    const file = path.join(dir, 'DESIGN.md');
    const src = readFileSync(path.join(FIXTURE, 'DESIGN-v2.md'), 'utf8')
      .replace('adjectives: ["克制", "可信", "高密度"]', 'adjectives: ["克制", "可信"]');
    writeFileSync(file, src, 'utf8');
    const r = runCheckDesign(file);
    assert.equal(r.status, 1);
    assert.ok(r.report.critical.some(m => m.includes('direction.adjectives')));
    rmSync(dir, { recursive: true, force: true });
  });

  test('二阶默认组合（奶油底 + 陶土色）→ DIRECTION_SECOND_ORDER_DEFAULT 警告', () => {
    const dir = tmpDir();
    const file = path.join(dir, 'DESIGN.md');
    const src = readFileSync(path.join(FIXTURE, 'DESIGN-v2.md'), 'utf8')
      .replace('essence: "安静的专业工具"', 'essence: "奶油底配陶土色的温暖工具"');
    writeFileSync(file, src, 'utf8');
    const r = runCheckDesign(file);
    assert.equal(r.status, 2);
    assert.ok(r.report.warn.some(m => m.includes('DIRECTION_SECOND_ORDER_DEFAULT')));
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('Phase 1.3 Token Model v2（export-tokens）', () => {
  const v1Tokens = {
    colors: { primary: '#165DFF', ink: '#1D2129' },
    spacing: { sm: '8px' },
    radius: { sm: '4px' },
    typography: {},
    components: {}
  };
  const v2Tokens = {
    colors: { primary: '#165DFF', ink: '#1D2129', surface: '#FFFFFF' },
    'colors-dark': { primary: '#4C8DFF', ink: '#E6EDF3', surface: '#161B22' },
    spacing: { sm: '8px', md: '12px' },
    rounded: { sm: '4px', md: '8px' },
    typography: {
      display: { size: '32px', lineHeight: '40px', weight: 700, family: 'Satoshi, sans-serif' },
      body: { size: '14px', lineHeight: '22px', weight: 400, family: 'Source Han Sans, sans-serif' }
    },
    motion: { 'duration-fast': '120ms', 'ease-out': 'cubic-bezier(0.16, 1, 0.3, 1)' },
    elevation: { none: 'none', sm: '0 1px 2px rgba(15, 23, 42, 0.08)' }
  };

  test('仅 v1 token 组时输出保持旧形态（不产出 v2 区块）', () => {
    const css = generateCssTokens(v1Tokens);
    assert.ok(css.includes('--color-primary: #165DFF;'));
    assert.ok(css.includes('--spacing-sm: 8px;'));
    assert.ok(css.includes('--radius-sm: 4px;'));
    assert.ok(!css.includes('--font-'));
    assert.ok(!css.includes('[data-theme="dark"]'));
    const kt = generateKotlinTokens(v1Tokens);
    assert.ok(!kt.includes('object ColorsDark'));
    assert.ok(!kt.includes('object Typography'));
    assert.ok(!kt.includes('object Motion'));
    const swift = generateSwiftTokens(v1Tokens);
    assert.ok(!swift.includes('enum ColorsDark'));
    assert.ok(!swift.includes('enum Typography'));
  });

  test('v2 token 组在三端确定性导出（typography/motion/elevation/dark/rounded）', () => {
    const css = generateCssTokens(v2Tokens);
    assert.ok(css.includes('--font-size-display: 32px;'));
    assert.ok(css.includes('--font-line-height-display: 40px;'));
    assert.ok(css.includes('--font-weight-display: 700;'));
    assert.ok(css.includes('--font-family-body: Source Han Sans, sans-serif;'));
    assert.ok(css.includes('--motion-duration-fast: 120ms;'));
    assert.ok(css.includes('--motion-ease-out: cubic-bezier(0.16, 1, 0.3, 1);'));
    assert.ok(css.includes('--elevation-sm: 0 1px 2px rgba(15, 23, 42, 0.08);'));
    assert.ok(css.includes('[data-theme="dark"]'));
    assert.ok(css.includes('--radius-md: 8px;'));

    const kt = generateKotlinTokens(v2Tokens, 'com.example.design');
    assert.ok(kt.includes('package com.example.design'));
    assert.ok(kt.includes('object ColorsDark'));
    assert.ok(kt.includes('object Typography'));
    assert.ok(kt.includes('val displaySize = 32.sp'));
    assert.ok(kt.includes('val displayWeight = FontWeight.Bold'));
    assert.ok(kt.includes('object Motion'));
    assert.ok(kt.includes('const val durationFastMs = 120'));
    assert.ok(kt.includes('object Elevation'));
    assert.ok(kt.includes('val sm = 2.dp'));

    const swift = generateSwiftTokens(v2Tokens);
    assert.ok(swift.includes('enum ColorsDark'));
    assert.ok(swift.includes('enum Typography'));
    assert.ok(swift.includes('public static let displaySize: CGFloat = 32'));
    assert.ok(swift.includes('public static let durationFast: TimeInterval = 0.12'));
    assert.ok(swift.includes('enum Elevation'));
    assert.ok(swift.includes('public static let smShadow: String ='));
  });

  test('三端 token 键集合 parity 自检：合法 v2 为 100%，非法色值被检出', () => {
    const keys = collectTokenKeys(v2Tokens);
    assert.ok(keys.some(k => k.id === 'typography.display.size'));
    assert.ok(keys.some(k => k.id === 'motion.duration-fast'));
    assert.ok(keys.some(k => k.id === 'elevation.sm'));
    assert.ok(keys.some(k => k.id === 'colorsDark.primary'));
    assert.ok(keys.some(k => k.id === 'radius.md'));

    const ok = verifyTokenParity(v2Tokens);
    assert.equal(ok.ok, true);
    assert.equal(ok.parity, 1);

    const bad = verifyTokenParity({ ...v2Tokens, colors: { ...v2Tokens.colors, broken: 'not-a-color' } });
    assert.equal(bad.ok, false);
    assert.ok(bad.missing.web.includes('colors.broken'));
    assert.ok(bad.missing.android.includes('colors.broken'));
    assert.ok(bad.missing.ios.includes('colors.broken'));
    assert.ok(bad.parity < 1);
  });
});

describe('Phase 2 ui-tells 规则引擎', () => {
  test('规则库规模与分级（Floor/Reflex/Finish 均 ≥1，总数 ≥30）且全部正则合法', () => {
    const rules = loadRules();
    assert.ok(rules.length >= 30, `规则数 ${rules.length}`);
    for (const level of ['Floor', 'Reflex', 'Finish']) {
      assert.ok(rules.some(r => r.level === level), `缺少 ${level} 级规则`);
    }
    for (const r of rules) {
      if (r.pattern) assert.doesNotThrow(() => new RegExp(r.pattern, r.flags || ''));
      if (r.missingPattern) assert.doesNotThrow(() => new RegExp(r.missingPattern, r.flags || ''));
    }
  });

  test('干净 fixture 三端零命中（score=100）', () => {
    for (const rel of ['web/CleanDemo.vue', 'android/CleanDemo.kt', 'ios/CleanDemo.swift']) {
      const r = scanUiTells(path.join(FIXTURE, rel));
      assert.equal(r.totalFindings, 0, `${rel} 不应命中: ${r.findings.map(f => f.rule).join(',')}`);
      assert.equal(r.score, 100);
    }
  });

  test('web 脏 fixture 快照：命中预期规则集合', () => {
    const r = scanUiTells(path.join(FIXTURE, 'web/TellDemo.vue'));
    const expected = [
      'FINISH_BOUNCE_EASING', 'FINISH_FORM_INPUT_NO_TYPE', 'FINISH_HARDCODED_ZINDEX', 'FINISH_INLINE_STYLE',
      'FINISH_STOCK_IMAGE', 'FINISH_TABLE_TABULAR_NUMS', 'FINISH_TRANSITION_LONG', 'FINISH_TRANSITION_LONG_SECONDS',
      'FINISH_UPPERCASE_LABEL', 'FINISH_UPPERCASE_LABEL', 'FLOOR_FAKE_KPI', 'FLOOR_FOCUS_OUTLINE_REMOVED',
      'FLOOR_LOREM_PLACEHOLDER', 'FLOOR_LOREM_PLACEHOLDER', 'FLOOR_TOUCH_TARGET_WEB', 'FLOOR_VUE_CLICK_DIV',
      'FLOOR_WEB_NO_REDUCED_MOTION', 'NATIVE_HAMBURGER_PRIMARY_NAV', 'REFLEX_AURORA_GLOW', 'REFLEX_CLICK_HINT',
      'REFLEX_DECORATIVE_NUMBER', 'REFLEX_EMOJI_ICON', 'REFLEX_EYEBROW_MONO', 'REFLEX_FAKE_TELEMETRY',
      'REFLEX_GET_STARTED_CTA', 'REFLEX_GLASSMORPHISM', 'REFLEX_GRADIENT_ORB', 'REFLEX_GRADIENT_TEXT',
      'REFLEX_GRADIENT_TEXT', 'REFLEX_HYPE_COPY_EN', 'REFLEX_HYPE_COPY_ZH', 'REFLEX_ICON_LIBRARY_MIX',
      'REFLEX_INTER_FONT', 'REFLEX_PRD_LEAK', 'REFLEX_PURPLE_GRADIENT', 'REFLEX_PURPLE_GRADIENT',
      'REFLEX_SAAS_HERO_TEMPLATE', 'REFLEX_SHADCN_DEFAULT_SKIN', 'REFLEX_TAILWIND_PURPLE_GRADIENT',
      'REFLEX_TAILWIND_ROUNDED_2XL', 'REFLEX_ZERO_ENTROPY_PILL'
    ];
    assert.deepEqual(r.findings.map(f => f.rule).sort(), expected);
    assert.ok(r.score < 85);
    // 每个 finding 必须含级别/分数相关字段与 file:line
    for (const f of r.findings) {
      assert.ok(['Floor', 'Reflex', 'Finish'].includes(f.level));
      assert.ok(['error', 'warning', 'info'].includes(f.severity));
      assert.ok(f.file && typeof f.line === 'number');
    }
  });

  test('unverified 规则不计入 P0 阻断（FLOOR_FAKE_KPI）', () => {
    const r = scanUiTells(path.join(FIXTURE, 'web/TellDemo.vue'));
    const fakeKpi = r.findings.find(f => f.rule === 'FLOOR_FAKE_KPI');
    assert.ok(fakeKpi);
    assert.equal(fakeKpi.unverified, true);
    assert.equal(fakeKpi.severity, 'info');
    assert.ok(!blockingFindings(r).some(f => f.rule === 'FLOOR_FAKE_KPI'));
    assert.ok(blockingFindings(r).some(f => f.rule === 'FLOOR_VUE_CLICK_DIV'));
  });

  test('安卓 / iOS / 原生反模式 fixture 各命中预期规则', () => {
    const android = scanUiTells(path.join(FIXTURE, 'android/TellDemo.kt'));
    assert.deepEqual(android.findings.map(f => f.rule).sort(), [
      'FLOOR_TOUCH_TARGET_ANDROID', 'NATIVE_ANDROID_M2_IMPORT', 'NATIVE_ANDROID_M2_IMPORT', 'REFLEX_HYPE_COPY_EN'
    ]);
    const ios = scanUiTells(path.join(FIXTURE, 'ios/TellDemo.swift'));
    assert.deepEqual(ios.findings.map(f => f.rule).sort(), [
      'FLOOR_TOUCH_TARGET_IOS', 'NATIVE_IOS_IGNORE_SAFE_AREA', 'REFLEX_EMOJI_ICON', 'REFLEX_HYPE_COPY_ZH'
    ]);
    const tabbar = scanUiTells(path.join(FIXTURE, 'web/FakeTabbar.html'));
    assert.deepEqual(tabbar.findings.map(f => f.rule), ['NATIVE_FAKE_TABBAR']);
    const hero = scanUiTells(path.join(FIXTURE, 'web/MobileHero.html'));
    assert.ok(hero.findings.some(f => f.rule === 'NATIVE_WEBSITE_IN_PHONE'));
  });

  test('行内豁免（同行 / 下一行）生效并保留理由', () => {
    const dir = tmpDir();
    writeFileSync(path.join(dir, 'Ignored.vue'), [
      '<template>',
      '  <p>一站式智能赋能</p> <!-- pdd-ui-ignore REFLEX_HYPE_COPY_ZH: 品牌口号 -->',
      '  // pdd-ui-ignore REFLEX_HYPE_COPY_EN: 英文标语',
      '  <p>Elevate</p>',
      '</template>',
      ''
    ].join('\n'), 'utf8');
    const r = scanUiTells(dir);
    assert.equal(r.totalFindings, 0);
    assert.equal(r.exempted.length, 2);
    assert.ok(r.exempted.every(f => f.exemptReason && f.exempted));
    assert.equal(r.score, 100);
    rmSync(dir, { recursive: true, force: true });
  });

  test('DESIGN.md direction.waivers 作为全局豁免源', () => {
    const dir = tmpDir();
    writeFileSync(path.join(dir, 'Waived.vue'), '<template><p>Elevate</p></template>\n', 'utf8');
    const design = path.join(dir, 'DESIGN.md');
    writeFileSync(design, [
      '---',
      'direction:',
      '  waivers:',
      '    - REFLEX_HYPE_COPY_EN',
      '---',
      '# 设计规范'
    ].join('\n'), 'utf8');
    assert.ok(loadDirectionWaivers(design).has('REFLEX_HYPE_COPY_EN'));
    const r = scanUiTells(dir, { designPath: design });
    assert.equal(r.totalFindings, 0);
    assert.equal(r.exempted.length, 1);
    assert.equal(r.exempted[0].exemptReason, 'direction 全局豁免');
    rmSync(dir, { recursive: true, force: true });
  });

  test('Tell Score 公式：100 - 15×Floor - 5×Reflex - 2×Finish，下限 0，豁免/未验证不罚分', () => {
    const findings = [
      { level: 'Floor', severity: 'error' },
      { level: 'Reflex', severity: 'warning' },
      { level: 'Finish', severity: 'info' },
      { level: 'Floor', severity: 'info', unverified: true },
      { level: 'Reflex', severity: 'warning', exempted: true }
    ];
    const s = scoreTells(findings);
    assert.equal(s.score, 100 - 15 - 5 - 2);
    assert.deepEqual(s.counts, { Floor: 1, Reflex: 1, Finish: 1 });
    assert.equal(s.unverifiedCount, 1);
    const many = Array.from({ length: 10 }, () => ({ level: 'Floor', severity: 'error' }));
    assert.equal(scoreTells(many).score, 0);
  });

  test('三端原生映射表齐备且引用的反模式规则存在', () => {
    const ruleIds = new Set(loadRules().map(r => r.id));
    for (const p of ['web', 'android', 'ios']) {
      const pfile = path.join(ROOT, 'lib/quality/ui-tells/native-mapping', `${p}.json`);
      assert.ok(existsSync(pfile), `缺少 ${p}.json`);
      const map = JSON.parse(readFileSync(pfile, 'utf8'));
      assert.equal(map.platform, p);
      assert.ok(map.touchTarget && typeof map.touchTarget.min === 'number');
      assert.ok(Array.isArray(map.antiPatterns) && map.antiPatterns.length > 0);
      for (const id of map.antiPatterns) assert.ok(ruleIds.has(id), `${p}.json 引用不存在的规则 ${id}`);
    }
  });
});

describe('Phase 2.2/2.3 audit-ui 接入与检测纪律', () => {
  const webDir = path.join(FIXTURE, 'web');

  test('既有 7 项规则字段不变 + 新增 tells 字段（含级别/分数/file:line）', async () => {
    const report = await auditUi(webDir, { readonly: true });
    assert.equal(report.readonly, true);
    assert.ok(Array.isArray(report.findings));
    const hex = report.findings.find(f => f.rule === 'UI_HARDCODED_HEX');
    assert.ok(hex);
    assert.deepEqual(Object.keys(hex).sort(), ['file', 'line', 'message', 'platform', 'rule', 'severity']);
    assert.ok(report.tells && typeof report.tells.score === 'number');
    assert.ok(report.tells.findings.length > 0);
    assert.ok(report.tells.findings.every(f => f.file && typeof f.line === 'number' && f.level));
  });

  test('只读审计零文件改动', async () => {
    const file = path.join(webDir, 'TellDemo.vue');
    const before = readFileSync(file, 'utf8');
    await auditUi(webDir, { readonly: true });
    assert.equal(readFileSync(file, 'utf8'), before);
  });

  test('--fix 未按编号确认时退出码 2；确认后仅产出修复清单不写文件', async () => {
    const script = path.join(ROOT, 'skills/expert/expert-ui-review/scripts/audit-ui.js');
    const noConfirm = spawnSync(process.execPath, [script, '--dir', webDir, '--fix'], { encoding: 'utf8' });
    assert.equal(noConfirm.status, 2);
    assert.ok(noConfirm.stderr.includes('--confirm'));

    const report = await auditUi(webDir, { fix: true, confirmRules: ['REFLEX_HYPE_COPY_ZH'] });
    assert.deepEqual(report.fixPlan.autoApplied, []);
    assert.ok(report.fixPlan.manual.some(m => m.rule === 'REFLEX_HYPE_COPY_ZH'));
  });
});

describe('Phase 3 三端 parity 与 prototype 对比视图', () => {
  let dir;
  let htmlPath;

  beforeEach(async () => {
    dir = tmpDir();
    htmlPath = path.join(dir, 'order.html');
    await generatePrototypeShell({
      title: '订单列表',
      designPath: path.join(FIXTURE, 'DESIGN-v2.md'),
      outPath: htmlPath
    });
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  test('原型骨架含三端并排视口、四态、文案键、parity 标注与无障碍合规样式', () => {
    const html = readFileSync(htmlPath, 'utf8');
    assert.ok(html.includes('data-set-device="all"'));
    assert.ok(html.includes('data-device="web"'));
    assert.ok(html.includes('data-device="ios"'));
    assert.ok(html.includes('data-device="android"'));
    for (const s of REQUIRED_STATES) assert.ok(html.includes(`data-state="${s}"`));
    assert.ok(html.includes('data-copy-key="normal.cta"'));
    assert.ok(html.includes('data-parity="100%"'));
    assert.ok(html.includes('prefers-reduced-motion'));
    assert.ok(html.includes(':focus-visible'));
    // 生成的骨架自身应通过 AI-Tell 扫描
    const scan = scanUiTells(htmlPath);
    assert.equal(scan.totalFindings, 0, scan.findings.map(f => `${f.rule}:${f.line}`).join(','));
  });

  test('ui-parity-check：token parity 100% + 状态/视口/文案键覆盖 100% → consistency 1.0', () => {
    const report = runParityCheck({
      designPath: path.join(FIXTURE, 'DESIGN-v2.md'),
      prototypePath: htmlPath
    });
    assert.equal(report.tokenParity.ok, true);
    assert.equal(report.tokenParity.parity, 1);
    assert.equal(report.prototype.deviceCoverage, 1);
    assert.equal(report.prototype.stateCoverage, 1);
    assert.equal(report.prototype.copyKeyCoverage, 1);
    assert.equal(report.consistency, 1);
    assert.equal(report.ok, true);
  });

  test('原型缺状态/缺视口时一致率下降且不达标', () => {
    const analysis = analyzePrototype('<div data-device="web" data-state="normal"></div>');
    assert.ok(analysis.stateCoverage < 1);
    assert.ok(analysis.deviceCoverage < 1);
    const badPath = path.join(dir, 'bad.html');
    writeFileSync(badPath, '<div data-device="web" data-state="normal"></div>', 'utf8');
    const report = runParityCheck({ designPath: path.join(FIXTURE, 'DESIGN-v2.md'), prototypePath: badPath });
    assert.ok(report.consistency < 0.95);
    assert.equal(report.ok, false);
  });
});

describe('Phase 4 ui-evidence 与接线保真', () => {
  let dir;

  beforeEach(() => {
    dir = tmpDir();
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  test('静态降级产出完整证据清单（断点/200% 缩放/焦点/警告）', async () => {
    const page = path.join(dir, 'page.html');
    writeFileSync(page, '<button type="button">保存修改</button><a href="/orders">订单</a>', 'utf8');
    const out = path.join(dir, 'evidence');
    const { manifestPath, manifest } = await generateEvidence({ pagePath: page, outDir: out });
    assert.ok(existsSync(manifestPath));
    assert.equal(manifest.breakpoints.length, BREAKPOINTS.length);
    for (const k of ['web-320', 'web-768', 'web-1440', 'web-1920', 'ios-390x844', 'android-412x915', 'web-1440-zoom200']) {
      assert.ok(k in manifest.overflows, `缺少断点 ${k}`);
    }
    assert.ok(['playwright', 'static-fallback'].includes(manifest.renderer));
    assert.ok(Array.isArray(manifest.focusOrder) && manifest.focusOrder.length > 0);
    if (manifest.renderer === 'static-fallback') {
      assert.ok(manifest.warnings.some(w => w.includes('playwright')));
    }
  });

  test('接线保真：before/kept 中丢失链接或字段即失败', () => {
    const before = '<a href="/orders">订单</a><input name="email" type="email" /><button onclick="save()">保存</button>';
    const afterOk = '<a href="/orders">订单</a><input name="email" type="email" /><button onclick="save()">保存修改</button>';
    const afterLost = '<button onclick="save()">保存修改</button>';

    const ok = checkFidelity({ beforeHtml: before, afterHtml: afterOk });
    assert.equal(ok.ok, true);
    assert.equal(ok.lostCount, 0);

    const lost = checkFidelity({ beforeHtml: before, afterHtml: afterLost });
    assert.equal(lost.ok, false);
    assert.equal(lost.lostCount, 2);
    assert.ok(lost.lost.some(l => l.type === 'link' && l.value === '/orders'));
    assert.ok(lost.lost.some(l => l.type === 'field' && l.value === 'input:email'));

    const kept = checkFidelity({ keptSpec: { links: ['/orders'], fields: ['input:email'] }, afterHtml: afterLost });
    assert.equal(kept.ok, false);
    assert.equal(kept.lostCount, 2);

    const wiring = analyzeWiring(before);
    assert.equal(wiring.handlerCount, 1);
    assert.equal(wiring.links.length, 1);
  });
});

describe('Phase 2.4 CI UI 门禁', () => {
  test('P0>0 时 exit 1 并打印违例；P0=0 时 PASS', () => {
    const gate = path.join(ROOT, 'scripts/ci-eval-gate.js');

    const dirty = spawnSync(process.execPath, [gate, '--ui-dir', path.join(FIXTURE, 'web')], {
      cwd: ROOT, encoding: 'utf8'
    });
    assert.equal(dirty.status, 1);
    assert.ok(dirty.stderr.includes('UI 门禁失败'));

    const cleanDir = tmpDir();
    copyFileSync(path.join(FIXTURE, 'web/CleanDemo.vue'), path.join(cleanDir, 'CleanDemo.vue'));
    const clean = spawnSync(process.execPath, [gate, '--ui-dir', cleanDir], {
      cwd: ROOT, encoding: 'utf8'
    });
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    assert.ok(clean.stdout.includes('UI 门禁（P0=0）→ PASS'));
    rmSync(cleanDir, { recursive: true, force: true });
  });
});
