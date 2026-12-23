#!/usr/bin/env node
// scripts/lib-reachability.js - lib/ 模块可达性静态清单（只报告，不删除）
//
// 背景：Gemini 审计指出 lib/ 存在"漂亮代码无消费者"——只被单测引用甚至完全无引用的模块
// （lib/quality 曾因此带病存活多个版本）。本脚本从真实入口做 import 图遍历，
// 输出 lib/ 中不可达模块清单并区分两类：
//   reachable      —— 生产入口可达
//   test-only      —— 仅被 tests/ 引用（有测试覆盖、无生产消费者，降级候选）
//   unreachable    —— 无任何引用（删除候选；先人工确认无动态拼接/外部消费）
//
// 入口集合（生产）：bin/*.js、根 index.js（package.json#main）、hooks/*.js（宿主 hook 约定）、
//                  scripts/*.js（CLI 间接入口/工具，含 package.json#scripts 调用面）
// 测试入口：tests/**/*.test.js
//
// 用法：node scripts/lib-reachability.js [--json]

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_DIR = path.join(ROOT, 'lib');
const SCAN_DIRS = ['bin', 'lib', 'scripts', 'hooks', 'scaffolds', 'templates', 'tests'];
const SKIP = new Set(['node_modules', '.git', '__pycache__', 'dist', 'build']);

/**
 * 已裁决豁免清单（Phase 4，2026-12-23）：静态不可达但有意保留的模块，逐项登记理由。
 * 与 verify-static 的 NPM_EXCLUDED 同为"登记制"——新增豁免必须在此写明理由与解除条件。
 * 这些模块的共性：README/docs 有能力承诺，生产接线依赖尚未完成的前置工程（插件信任模型/
 * gRPC CLI 暴露/OpenClaw 生态接入）。接线后自然从 unreachable 消失，届时应从本清单移除。
 */
const EXEMPT = [
  { match: /^lib\/openclaw\/(api-integration|data-sync)\.js$/,
    reason: 'OpenClaw 生态扩展件：生产面由 openclaw-adapter/cli-integration 承担，扩展件待生态接入后接线' },
  { match: /^lib\/plugin\//,
    reason: '插件体系：设计经 PluginManager 动态发现加载；生产接线待沙箱信任模型（子进程隔离）定稿' },
  { match: /^lib\/android\/(gradle-inspector|kotlin-parser|lifecycle-analyzer)\/|^lib\/ios\/(lifecycle-analyzer|project-inspector|swift-parser)\//,
    reason: 'Android/iOS 静态分析引擎：作为 android/ios-toolchain 插件的依赖存在，随插件体系一同接线（docs/plans 04/07）' },
  { match: /^lib\/grpc\//,
    reason: 'gRPC 协议层（http2 自研实现）：README 承诺已降级为实验性，待 CLI 暴露后接线' }
];
const isExempt = (rel) => EXEMPT.some(e => e.match.test(rel));

const IMPORT_RE = [
  /\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/g,
  /\bimport\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g,
  /^[ \t]*import\s*['"](\.{1,2}\/[^'"]+)['"]/gm,
  /\bexport\s+(?:\*|\{[^}]*\})\s+from\s*['"](\.{1,2}\/[^'"]+)['"]/g
];

// 已知误报豁免：
//   - lib/**/static/**：Dashboard 浏览器静态资源（server 按文件名动态 serve，非 import）
// 字符串路径引用（如 scripts/vm-test.js 的 hooks 清单数组）也算引用：'lib/...' 字面量可解析到真实文件
const STRING_LIB_RE = /['"`]((?:\.{1,2}\/|lib\/)[^'"`]+?)['"`]/g;

function isBrowserStatic(file) {
  const rel = path.relative(LIB_DIR, file).split(path.sep);
  return rel.includes('static');
}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (/\.(js|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

function resolveSpec(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [base, `${base}.js`, `${base}.mjs`, path.join(base, 'index.js')];
  return candidates.find(c => fs.existsSync(c) && fs.statSync(c).isFile());
}

// 1. 收集文件与边
const allFiles = [];
for (const d of SCAN_DIRS) walk(path.join(ROOT, d), allFiles);
for (const e of fs.readdirSync(ROOT)) {
  const f = path.join(ROOT, e);
  if (fs.statSync(f).isFile() && /\.(js|mjs)$/.test(e)) allFiles.push(f);
}

/** 字符串路径 → 真实 lib 文件（如 'lib/vm/hooks/report-hook.js'） */
function resolveLibStringRef(fromFile, str) {
  const base = str.startsWith('.')
    ? path.resolve(path.dirname(fromFile), str)
    : path.join(ROOT, str);
  const candidates = [base, `${base}.js`, `${base}.mjs`, path.join(base, 'index.js')];
  return candidates.find(c => fs.existsSync(c) && fs.statSync(c).isFile() && c.startsWith(LIB_DIR));
}

const edges = new Map(); // file -> Set<resolved target>
for (const f of allFiles) {
  const src = fs.readFileSync(f, 'utf8');
  const targets = new Set();
  for (const re of IMPORT_RE) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      if (m[1].includes('${')) continue; // 计算式说明符无法静态解析
      const t = resolveSpec(f, m[1]);
      if (t) targets.add(t);
    }
  }
  // 字符串引用边（宽松口径：宁可保留不误删）
  STRING_LIB_RE.lastIndex = 0;
  let sm;
  while ((sm = STRING_LIB_RE.exec(src)) !== null) {
    if (sm[1].includes('${')) continue;
    const t = resolveLibStringRef(f, sm[1]);
    if (t) targets.add(t);
  }
  edges.set(f, targets);
}

const isTest = (f) => path.relative(ROOT, f).split(path.sep)[0] === 'tests' && !path.relative(ROOT, f).split(path.sep)[1]?.startsWith('.');

// 2. 双色可达性遍历：生产入口（白色）与测试入口（灰色）
const prodEntries = allFiles.filter(f => {
  const rel = path.relative(ROOT, f);
  const seg = rel.split(path.sep);
  if (seg[0] === 'tests') return false;
  if (seg[0] === 'bin' || seg.length === 1 || seg[0] === 'hooks' || seg[0] === 'scripts') return true;
  return false;
});
const testEntries = allFiles.filter(f => /(^|[\\/])[^/]*\.test\.(js|mjs)$/.test(f));

function traverse(entries) {
  const seen = new Set();
  const stack = [...entries];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const t of edges.get(f) || []) stack.push(t);
  }
  return seen;
}

const prodReach = traverse(prodEntries);
const testReach = traverse(testEntries);

// 3. lib/ 清单分类（static 浏览器资源豁免；已裁决模块归入 exempted）
const libFiles = walk(LIB_DIR, []).filter(f => !isBrowserStatic(f));
const report = { reachable: [], 'test-only': [], unreachable: [], exempted: [] };
for (const f of libFiles) {
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  if (prodReach.has(f)) report.reachable.push(rel);
  else if (testReach.has(f)) report['test-only'].push(rel);
  else if (isExempt(rel)) { report.exempted.push(rel); report.unreachable.push(rel); }
  else report.unreachable.push(rel);
}
report.exempted = report.exempted.map(rel => {
  const rule = EXEMPT.find(e => e.match.test(rel));
  return `${rel} —— ${rule.reason}`;
});
report.unreachable = report.unreachable.filter(rel => !isExempt(rel));

const json = process.argv.includes('--json');
if (json) {
  console.log(JSON.stringify({ counts: Object.fromEntries(Object.entries(report).map(([k, v]) => [k, v.length])), ...report }, null, 2));} else {
  console.log(`lib/ 模块可达性清单（入口: bin/根js/hooks/scripts；测试单列；豁免登记 ${EXEMPT.length} 条）`);
  for (const key of ['reachable', 'test-only', 'unreachable', 'exempted']) {
    console.log(`\n== ${key} (${report[key].length}) ==`);
    for (const rel of report[key]) console.log(`  ${rel}`);
  }
  console.log('\n处置口径：unreachable=删除候选（先确认无动态拼接/外部消费）；test-only=降级候选；exempted=已裁决保留（登记制，接线后移除豁免）；reachable=保留。');
  process.exitCode = report.unreachable.length > 0 ? 2 : 0; // 2 = 有未登记的待处置项（供 CI 参考，非错误）
}
