#!/usr/bin/env node
// scripts/gen-docs-stats.js - README 统计块生成与校验
//
// 背景：README 曾同时出现 v3.6.0/v3.2.1、60/53 Skills、14 core/18 expert、Bug 模式 14/18 等多源冲突数字，
// 全部靠人工维护必然漂移。本脚本只从原始材料统计：package.json（版本）、skills/ 目录（技能数）、
// config/*.yaml（规则数）、SKILL.md frontmatter（版本同步），把结果写入 README 的
// <!-- stats:start -->…<!-- stats:end --> 块；--check 模式下块内容与实际统计不一致即退出码 1。
//
// 用法：node scripts/gen-docs-stats.js          重写 README 统计块
//       node scripts/gen-docs-stats.js --check  仅校验（门禁用），漂移则退出码 1

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const README = path.join(ROOT, 'README.md');
const START = '<!-- stats:start -->';
const END = '<!-- stats:end -->';
/** 与 scripts/verify-static.js 的 NPM_EXCLUDED 保持一致。2026-12-23 起两个非软件技能已移出
 *  skills/（extensions/），此集合常态为空，skills/ 内技能全量随 npm 分发。 */
const NPM_EXCLUDED = new Set();
const CAT_ORDER = ['core', 'expert', 'openspec', 'pr', 'entropy'];

function collectStats() {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const byCat = {};
  let total = 0;
  let versionSynced = 0;
  const skillsRoot = path.join(ROOT, 'skills');
  for (const cat of readdirSync(skillsRoot).sort()) {
    const catDir = path.join(skillsRoot, cat);
    if (!statSync(catDir).isDirectory()) continue;
    for (const name of readdirSync(catDir)) {
      const skillMd = path.join(catDir, name, 'SKILL.md');
      if (!existsSync(skillMd)) continue;
      total++;
      byCat[cat] = (byCat[cat] || 0) + 1;
      const m = readFileSync(skillMd, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
      if (m && parseYaml(m[1])?.metadata?.version === pkg.version) versionSynced++;
    }
  }
  const npmIncluded = total - NPM_EXCLUDED.size;

  const bugYaml = parseYaml(readFileSync(path.join(ROOT, 'config', 'bug-patterns.yaml'), 'utf8'));
  const bugPatterns = Object.values(bugYaml.categories || {})
    .reduce((n, c) => n + ((c && c.patterns) || []).length, 0);

  const prdYaml = parseYaml(readFileSync(path.join(ROOT, 'config', 'prd-rules.yaml'), 'utf8'));
  let prdRules = 0;
  let prdBlocking = 0;
  for (const group of Object.values(prdYaml.rules || {})) {
    for (const check of (group && group.checks) || []) {
      prdRules++;
      if (check.severity === 'error') prdBlocking++;
    }
  }

  return { version: pkg.version, total, byCat, npmIncluded, bugPatterns, prdRules, prdBlocking, versionSynced };
}

function renderBlock(s) {
  const catRows = Object.entries(s.byCat)
    .sort(([a], [b]) => (CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99))
    .map(([cat, n]) => `| ${cat} | ${n} | \`skills/${cat}/*/SKILL.md\` |`);
  const excludedNote = NPM_EXCLUDED.size
    ? `（不含 ${[...NPM_EXCLUDED].map(x => x.split('/')[1]).join('、')}）`
    : '（skills/ 全量）';
  return [
    START,
    '<!-- 本块由 scripts/gen-docs-stats.js 从 package.json / skills/ / config/*.yaml 自动统计生成，请勿手工修改 -->',
    '',
    '| 指标 | 值 | 来源 |',
    '|------|----|------|',
    `| 当前版本 | v${s.version} | \`package.json\` |`,
    `| 技能总数 | ${s.total} | \`skills/*/*/SKILL.md\` |`,
    ...catRows,
    `| 随 npm 分发的技能 | ${s.npmIncluded} | \`package.json#files\`${excludedNote} |`,
    `| Bug 模式 | ${s.bugPatterns} | \`config/bug-patterns.yaml\` |`,
    `| PRD 规则 | ${s.prdRules}（阻断 ${s.prdBlocking}） | \`config/prd-rules.yaml\` |`,
    `| SKILL.md \`metadata.version\` 与包版本一致 | ${s.versionSynced}/${s.total} | \`skills/**/SKILL.md\` frontmatter |`,
    END,
  ].join('\n');
}

function main() {
  const check = process.argv.includes('--check');
  const stats = collectStats();
  const block = renderBlock(stats);
  const readme = readFileSync(README, 'utf8');
  const eol = readme.includes('\r\n') ? '\r\n' : '\n';
  const normalized = block.split('\n').join(eol);
  const startIdx = readme.indexOf(START);
  const endIdx = readme.indexOf(END);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    console.error(`[gen-docs-stats] README.md 缺少 ${START} / ${END} 标记`);
    process.exit(1);
  }
  const current = readme.slice(startIdx, endIdx + END.length);
  if (current === normalized) {
    console.log(`[gen-docs-stats] README 统计块已是最新（v${stats.version}，${stats.total} 技能，${stats.bugPatterns} Bug 模式，${stats.prdRules} PRD 规则）`);
    return;
  }
  if (check) {
    console.error('[gen-docs-stats] README 统计块与实际统计不一致，请运行 `node scripts/gen-docs-stats.js` 更新：');
    console.error('--- 当前 ---\n' + current + '\n--- 应为 ---\n' + normalized);
    process.exit(1);
  }
  writeFileSync(README, readme.slice(0, startIdx) + normalized + readme.slice(endIdx + END.length), 'utf8');
  console.log(`[gen-docs-stats] 已更新 README 统计块（v${stats.version}，${stats.total} 技能，${stats.bugPatterns} Bug 模式，${stats.prdRules} PRD 规则）`);
}

main();
