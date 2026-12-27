#!/usr/bin/env node
/**
 * lib/quality/ui-tells/index.js - 跨平台 UI「去 AI 味」规则引擎（AI-Tell 目录）
 *
 * 设计：
 *   - 规则为纯数据（rules/*.json），按分级 Floor(P0) / Reflex(P1) / Finish(P2) 组织；
 *   - 支持行级与文件级规则、数值阈值（热区下限）、unverified（无法从代码验证，不计入 P0 阻断）；
 *   - 豁免：行内 `// pdd-ui-ignore RULE_ID: 理由`（作用于同行或下一行）+ DESIGN.md direction.waivers 全局豁免；
 *   - Tell Score（0–100）：100 - 15×Floor - 5×Reflex - 2×Finish，下限 0（豁免与 unverified 不计罚分）。
 *
 * 用法（CLI）：
 *   node lib/quality/ui-tells/index.js --dir . --design ui/DESIGN.md --json
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_DIR = path.join(__dirname, 'rules');

export const TELL_LEVELS = ['Floor', 'Reflex', 'Finish'];
export const LEVEL_SEVERITY = { Floor: 'error', Reflex: 'warning', Finish: 'info' };
export const LEVEL_PENALTY = { Floor: 15, Reflex: 5, Finish: 2 };

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'DerivedData', '.build', 'Pods', 'Carthage', '.pdd', '.gradle', 'coverage'
]);
const UI_EXTS = new Set(['.vue', '.css', '.scss', '.tsx', '.jsx', '.kt', '.swift', '.html']);
const TOKEN_FILES = /^(tokens\.css|DesignTokens\.(kt|swift))$/i;

export function platformOfExt(ext) {
  if (ext === '.kt') return 'android';
  if (ext === '.swift') return 'ios';
  return 'web';
}

/** 加载规则（rules/*.json，数组或 { rules: [...] }） */
export function loadRules({ rulesDir = RULES_DIR, levels, platforms } = {}) {
  const rules = [];
  if (!existsSync(rulesDir)) return rules;
  for (const name of readdirSync(rulesDir).filter(f => f.endsWith('.json')).sort()) {
    let data;
    try {
      data = JSON.parse(readFileSync(path.join(rulesDir, name), 'utf8'));
    } catch (e) {
      throw new Error(`ui-tells 规则文件解析失败: ${name}: ${e.message}`);
    }
    const list = Array.isArray(data) ? data : (data.rules || []);
    for (const r of list) {
      if (!r || !r.id || !r.level || !r.message) continue;
      if (!TELL_LEVELS.includes(r.level)) continue;
      rules.push({ ...r, _source: name });
    }
  }
  return rules.filter(r => {
    if (levels && levels.length && !levels.includes(r.level)) return false;
    if (platforms && platforms.length) {
      const rp = r.platforms || ['all'];
      if (!rp.includes('all') && !rp.some(p => platforms.includes(p))) return false;
    }
    return true;
  });
}

/** 读取 DESIGN.md 的 direction 全局豁免 */
export function loadDirectionWaivers(designPath) {
  const waivers = new Set();
  if (!designPath || !existsSync(designPath)) return waivers;
  let tokens;
  try {
    const md = readFileSync(designPath, 'utf8');
    const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!m) return waivers;
    tokens = YAML.parse(m[1]) || {};
  } catch {
    return waivers;
  }
  const direction = tokens.direction || {};
  const raw = [
    ...(Array.isArray(direction.waivers) ? direction.waivers : []),
    ...(Array.isArray(direction.ignore_rules) ? direction.ignore_rules : []),
    ...(Array.isArray(tokens.ui_tells?.waivers) ? tokens.ui_tells.waivers : [])
  ];
  for (const w of raw) {
    if (typeof w === 'string') waivers.add(w.trim());
    else if (w && typeof w === 'object' && w.rule) waivers.add(String(w.rule).trim());
  }
  return waivers;
}

/** 解析行内豁免注释：// pdd-ui-ignore RULE_ID: 理由（可逗号分隔多个规则） */
export function parseIgnores(lines) {
  const out = [];
  const re = /pdd-ui-ignore\s+([A-Za-z0-9_,]+)(?:\s*[:：]\s*([^\n*>-]*))?/gi;
  lines.forEach((line, idx) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(line)) !== null) {
      const ids = m[1].split(',').map(s => s.trim()).filter(Boolean);
      const reason = (m[2] || '').trim();
      for (const rule of ids) out.push({ rule, line: idx + 1, reason });
    }
  });
  return out;
}

function collectUiFiles(rootDir, maxFiles = 2000) {
  if (existsSync(rootDir) && statSync(rootDir).isFile()) return [rootDir];
  const files = [];
  function walk(dir, depth) {
    if (depth > 8 || files.length >= maxFiles) return;
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name.startsWith('.') && entry.name !== '.pdd') continue;
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, depth + 1);
      else if (UI_EXTS.has(path.extname(entry.name).toLowerCase())) files.push(full);
    }
  }
  walk(rootDir, 0);
  return files;
}

function compile(rule) {
  const flags = rule.flags || '';
  const pattern = rule.pattern ? new RegExp(rule.pattern, flags.replace(/[gy]/g, '')) : null;
  const missingPattern = rule.missingPattern ? new RegExp(rule.missingPattern, flags.replace(/[gy]/g, '')) : null;
  return { pattern, missingPattern };
}

function checkNumeric(rule, match) {
  const num = rule.numeric;
  if (!num || !match) return true;
  const value = Number(match[num.group || 1]);
  if (Number.isNaN(value)) return false;
  if (num.lt !== undefined && !(value < num.lt)) return false;
  if (num.lte !== undefined && !(value <= num.lte)) return false;
  if (num.gt !== undefined && !(value > num.gt)) return false;
  if (num.gte !== undefined && !(value >= num.gte)) return false;
  return true;
}

function lineOfIndex(content, index) {
  return content.slice(0, index).split('\n').length;
}

/**
 * 扫描目录/文件，返回 AI-Tell findings、豁免与 Tell Score。
 * @param {string} rootDir 目录或单文件
 * @param {{ designPath?: string, rulesDir?: string, levels?: string[], platforms?: string[] }} options
 */
export function scanUiTells(rootDir, options = {}) {
  const rules = loadRules(options);
  const waivers = loadDirectionWaivers(options.designPath);
  const files = collectUiFiles(rootDir);
  const findings = [];
  const exempted = [];
  const compiled = rules.map(r => ({ rule: r, ...compile(r) }));

  for (const file of files) {
    const base = path.basename(file);
    if (TOKEN_FILES.test(base)) continue;
    let content;
    try { content = readFileSync(file, 'utf8'); } catch { continue; }
    const rel = path.relative(rootDir, file).split(path.sep).join('/') || base;
    const ext = path.extname(file).toLowerCase();
    const platform = platformOfExt(ext);
    const lines = content.split(/\r?\n/);
    const ignores = parseIgnores(lines);

    for (const { rule, pattern, missingPattern } of compiled) {
      const exts = rule.extensions;
      if (Array.isArray(exts) && exts.length && !exts.map(e => e.toLowerCase()).includes(ext)) continue;
      const rp = rule.platforms || ['all'];
      if (!rp.includes('all') && !rp.includes(platform)) continue;
      if (!pattern && !missingPattern) continue;

      const raw = [];
      if ((rule.scope || 'line') === 'file') {
        if (pattern && missingPattern) {
          const m = content.match(pattern);
          if (m && !missingPattern.test(content)) {
            raw.push({ line: lineOfIndex(content, m.index ?? 0) });
          }
        } else if (pattern) {
          const m = content.match(pattern);
          if (m) raw.push({ line: lineOfIndex(content, m.index ?? 0) });
        } else if (missingPattern && !missingPattern.test(content)) {
          raw.push({ line: 1 });
        }
      } else {
        lines.forEach((line, idx) => {
          const m = line.match(pattern);
          if (!m) return;
          if (!checkNumeric(rule, m)) return;
          raw.push({ line: idx + 1 });
        });
      }

      for (const hit of raw) {
        const unverified = !!rule.unverified;
        const finding = {
          file: rel,
          line: hit.line,
          platform,
          rule: rule.id,
          level: rule.level,
          severity: unverified ? 'info' : (LEVEL_SEVERITY[rule.level] || 'info'),
          message: rule.message,
          fix: rule.fix || '',
          unverified
        };
        const inlineIgnore = ignores.find(ig =>
          ig.rule === rule.id && (ig.line === finding.line || ig.line + 1 === finding.line)
        );
        if (inlineIgnore) {
          exempted.push({ ...finding, exempted: true, exemptReason: inlineIgnore.reason || '行内豁免' });
          continue;
        }
        if (waivers.has(rule.id)) {
          exempted.push({ ...finding, exempted: true, exemptReason: 'direction 全局豁免' });
          continue;
        }
        findings.push(finding);
      }
    }
  }

  const score = scoreTells(findings);
  return {
    rootDir,
    scannedFiles: files.length,
    rulesLoaded: rules.length,
    readonly: options.readonly !== false,
    findings,
    exempted,
    score: score.score,
    counts: score.counts,
    unverifiedCount: score.unverifiedCount,
    totalFindings: findings.length
  };
}

/** Tell Score：100 - 15×Floor - 5×Reflex - 2×Finish（豁免与 unverified 不计罚分） */
export function scoreTells(findings) {
  const counts = { Floor: 0, Reflex: 0, Finish: 0 };
  let unverifiedCount = 0;
  let penalty = 0;
  for (const f of findings) {
    if (f.unverified) { unverifiedCount++; continue; }
    if (f.exempted) continue;
    if (counts[f.level] !== undefined) {
      counts[f.level]++;
      penalty += LEVEL_PENALTY[f.level] || 0;
    }
  }
  return { score: Math.max(0, 100 - penalty), counts, unverifiedCount };
}

/** P0 阻断项：Floor 且非 unverified 且 severity=error */
export function blockingFindings(result) {
  const list = Array.isArray(result) ? result : (result.findings || []);
  return list.filter(f => f.level === 'Floor' && !f.unverified && f.severity === 'error');
}

function parseCliArgs(argv) {
  const opts = { dir: '.', designPath: undefined, levels: undefined, platforms: undefined, json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dir' && argv[i + 1]) opts.dir = argv[++i];
    else if (argv[i] === '--design' && argv[i + 1]) opts.designPath = argv[++i];
    else if (argv[i] === '--levels' && argv[i + 1]) opts.levels = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (argv[i] === '--platforms' && argv[i + 1]) opts.platforms = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (argv[i] === '--json') opts.json = true;
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const opts = parseCliArgs(process.argv.slice(2));
  const result = scanUiTells(path.resolve(opts.dir), {
    designPath: opts.designPath,
    levels: opts.levels,
    platforms: opts.platforms
  });
  console.log(JSON.stringify(result, null, 2));
}
