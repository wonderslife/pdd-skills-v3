#!/usr/bin/env node
/**
 * scripts/ui-parity-check.js - 三端一致性（parity）校验
 *
 * 校验内容：
 *   1. Token parity：同一份 ui/DESIGN.md 导出的 token 键集合在三端一致率（必须 100%）
 *   2. 原型 parity：原型 HTML 的三端视口声明、四态命名覆盖、文案键覆盖
 *   3. 汇总三端一致率（目标 ≥95%）
 *
 * 用法：
 *   node scripts/ui-parity-check.js --design ui/DESIGN.md --prototype ui/prototypes/order-list.html
 *   node scripts/ui-parity-check.js --design ui/DESIGN.md --json --out ui/evidence/parity.json
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  parseFrontMatter,
  verifyTokenParity
} from '../skills/core/pdd-ui-tokens/scripts/export-tokens.js';

export const REQUIRED_STATES = ['normal', 'loading', 'empty', 'error'];
export const DEFAULT_PLATFORMS = ['web', 'android', 'ios'];

function unique(arr) {
  return [...new Set(arr)];
}

function round4(n) {
  return Number(n.toFixed(4));
}

/** 分析原型 HTML 的三端视口 / 状态命名 / 文案键 */
export function analyzePrototype(html, { platforms = DEFAULT_PLATFORMS } = {}) {
  const devices = unique([...html.matchAll(/data-device=["']([a-z-]+)["']/g)].map(m => m[1]));
  const states = unique([...html.matchAll(/data-state=["']([a-z-]+)["']/g)].map(m => m[1]));
  const copyKeys = unique([...html.matchAll(/data-copy-key=["']([^"']+)["']/g)].map(m => m[1]));

  const deviceCoverage = round4(platforms.filter(p => devices.includes(p)).length / platforms.length);
  const stateCoverage = round4(REQUIRED_STATES.filter(s => states.includes(s)).length / REQUIRED_STATES.length);
  const copyKeyCoverage = copyKeys.length === 0
    ? null
    : round4(REQUIRED_STATES.filter(s => copyKeys.some(k => k.startsWith(`${s}.`))).length / REQUIRED_STATES.length);

  return {
    devices,
    states,
    copyKeys,
    deviceCoverage,
    stateCoverage,
    copyKeyCoverage
  };
}

/**
 * @param {{ designPath?: string, prototypePath?: string, platforms?: string[] }} options
 */
export function runParityCheck({
  designPath = 'ui/DESIGN.md',
  prototypePath,
  platforms = DEFAULT_PLATFORMS
} = {}) {
  let tokens = {};
  let designFound = false;
  if (designPath && existsSync(designPath)) {
    tokens = parseFrontMatter(readFileSync(designPath, 'utf8'));
    designFound = true;
  }
  const tokenParity = verifyTokenParity(tokens, { platforms });

  let prototype = null;
  let consistency = tokenParity.parity;
  if (prototypePath && existsSync(prototypePath)) {
    const html = readFileSync(prototypePath, 'utf8');
    prototype = analyzePrototype(html, { platforms });
    const metrics = [tokenParity.parity, prototype.stateCoverage, prototype.deviceCoverage];
    if (prototype.copyKeyCoverage !== null) metrics.push(prototype.copyKeyCoverage);
    consistency = round4(metrics.reduce((a, b) => a + b, 0) / metrics.length);
  }

  const ok = tokenParity.ok && consistency >= 0.95;
  return {
    designPath,
    designFound,
    prototypePath: prototypePath || null,
    platforms,
    tokenParity,
    prototype,
    consistency,
    consistencyPercent: Math.round(consistency * 10000) / 100,
    ok,
    targets: {
      tokenParity: 1,
      consistency: 0.95
    }
  };
}

function parseArgs(argv) {
  const opts = {
    designPath: 'ui/DESIGN.md',
    prototypePath: undefined,
    platforms: DEFAULT_PLATFORMS,
    out: undefined
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--design' && argv[i + 1]) opts.designPath = argv[++i];
    else if (argv[i] === '--prototype' && argv[i + 1]) opts.prototypePath = argv[++i];
    else if (argv[i] === '--platforms' && argv[i + 1]) opts.platforms = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (argv[i] === '--out' && argv[i + 1]) opts.out = argv[++i];
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const opts = parseArgs(process.argv.slice(2));
  const report = runParityCheck(opts);
  if (opts.out) {
    writeFileSync(opts.out, JSON.stringify(report, null, 2), 'utf8');
  }
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}
