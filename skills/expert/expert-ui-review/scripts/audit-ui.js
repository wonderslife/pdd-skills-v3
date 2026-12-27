#!/usr/bin/env node
/**
 * audit-ui.js - Web / Android / iOS 跨端 UI 静态审查脚本
 *
 * 检查内容：
 *  - 硬编码色值（绕过 DesignTokens / CSS 变量）
 *  - 基础无障碍属性缺失（Web img alt / Android contentDescription / iOS Button a11y）
 *  - WCAG AA 对比度计算（可选 --contrast "#fg:#bg"）
 *  - AI-Tell 规则引擎（lib/quality/ui-tells）：分级 Floor/Reflex/Finish、Tell Score、豁免与 unverified
 *
 * 检测纪律：默认只读审计（不修改任何文件）；修复必须先按编号确认（--fix --confirm RULE_ID[,RULE_ID]）。
 */

import fs from 'fs-extra';
import path from 'path';
import { existsSync } from 'fs';
import { pathToFileURL, fileURLToPath } from 'url';

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'DerivedData', '.build', 'Pods', 'Carthage', '.pdd', '.gradle'
]);

const UI_EXTS = new Set(['.vue', '.css', '.scss', '.tsx', '.jsx', '.kt', '.swift']);

function hexToRgb(hex) {
  const m = String(hex).trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function relativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** 计算 WCAG 对比度 */
export function contrastRatio(fgHex, bgHex) {
  const c1 = hexToRgb(fgHex);
  const c2 = hexToRgb(bgHex);
  if (!c1 || !c2) return null;
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

async function collectUiFiles(rootDir, maxFiles = 1500) {
  const files = [];
  async function walk(dir, depth) {
    if (depth > 8 || files.length >= maxFiles) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') && entry.name !== '.pdd') continue;
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
      } else if (UI_EXTS.has(path.extname(entry.name).toLowerCase())) {
        files.push(full);
        if (files.length >= maxFiles) return;
      }
    }
  }
  await walk(rootDir, 0);
  return files;
}

// ── ui-tells 模块加载（兼容仓库布局与 pdd init 拍平后的项目技能目录）──

let uiTellsModule = null;

async function loadUiTells() {
  if (uiTellsModule) return uiTellsModule;
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(scriptDir, '../../../../lib/quality/ui-tells/index.js'),
    path.resolve(scriptDir, '../../_shared/ui-tells/index.js')
  ];
  // 向上搜索 lib/quality/ui-tells/index.js
  let dir = scriptDir;
  for (let i = 0; i < 6; i++) {
    dir = path.dirname(dir);
    candidates.push(path.join(dir, 'lib', 'quality', 'ui-tells', 'index.js'));
  }
  for (const p of candidates) {
    if (existsSync(p)) {
      uiTellsModule = await import(pathToFileURL(p).href);
      return uiTellsModule;
    }
  }
  return null;
}

/** 执行跨端 UI 审计 */
export async function auditUi(rootDir, {
  contrastPairs = [],
  tells = true,
  designPath,
  levels,
  platforms,
  readonly = true,
  fix = false,
  confirmRules = []
} = {}) {
  const files = await collectUiFiles(rootDir);
  const findings = [];

  for (const file of files) {
    const base = path.basename(file);
    // 跳过 token 定义文件本身
    if (/^(tokens\.css|DesignTokens\.(kt|swift))$/i.test(base)) continue;

    let content;
    try {
      content = await fs.readFile(file, 'utf-8');
    } catch {
      continue;
    }
    const rel = path.relative(rootDir, file);
    const ext = path.extname(file).toLowerCase();
    const lines = content.split(/\r?\n/);

    lines.forEach((line, idx) => {
      const lineNo = idx + 1;

      if (ext === '.vue' || ext === '.css' || ext === '.scss' || ext === '.tsx' || ext === '.jsx') {
        // 排除 CSS 自定义属性定义行（--color-xxx: #...）
        if (!/^\s*--[\w-]+\s*:/.test(line) && /#[0-9a-fA-F]{6}\b/.test(line)) {
          findings.push({
            file: rel, line: lineNo, platform: 'web',
            rule: 'UI_HARDCODED_HEX', severity: 'warning',
            message: '检测到硬编码十六进制色值 —— 请改用 var(--color-*) token'
          });
        }
        if (/<img\b(?![^>]*\balt=)/i.test(line)) {
          findings.push({
            file: rel, line: lineNo, platform: 'web',
            rule: 'UI_WEB_IMG_MISSING_ALT', severity: 'warning',
            message: '<img> 缺少 alt 属性，影响无障碍与可访问性'
          });
        }
      }

      if (ext === '.kt') {
        if (/\bColor\s*\(\s*0x[0-9a-fA-F]{6,8}\s*\)/.test(line)) {
          findings.push({
            file: rel, line: lineNo, platform: 'android',
            rule: 'UI_HARDCODED_COMPOSE_COLOR', severity: 'warning',
            message: 'Compose 中存在硬编码 Color(0x...) —— 请改用 DesignTokens.Colors.*'
          });
        }
        if (/\bImage\s*\(/.test(line) && !/contentDescription\s*=/.test(line)) {
          findings.push({
            file: rel, line: lineNo, platform: 'android',
            rule: 'UI_ANDROID_MISSING_CONTENT_DESC', severity: 'info',
            message: 'Image() 未显式指定 contentDescription（装饰图请设为 null，信息图请提供描述）'
          });
        }
      }

      if (ext === '.swift') {
        if (/\b(?:UI)?Color\s*\(\s*(?:red|hex)\s*:/.test(line)) {
          findings.push({
            file: rel, line: lineNo, platform: 'ios',
            rule: 'UI_HARDCODED_SWIFT_COLOR', severity: 'warning',
            message: 'Swift 中存在硬编码 Color(...) —— 请改用 DesignTokens.Colors.*'
          });
        }
        if (/\bButton\s*\(/.test(line)) {
          const windowText = lines.slice(idx, Math.min(lines.length, idx + 8)).join('\n');
          if (!/accessibility(?:Identifier|Label)\s*\(/.test(windowText)) {
            findings.push({
              file: rel, line: lineNo, platform: 'ios',
              rule: 'UI_IOS_MISSING_A11Y_ID', severity: 'info',
              message: 'SwiftUI Button 附近未见 accessibilityIdentifier/accessibilityLabel，不利于 XCUITest 与 VoiceOver'
            });
          }
        }
      }
    });
  }

  for (const pair of contrastPairs) {
    const [fg, bg] = String(pair).split(':');
    const ratio = contrastRatio(fg, bg);
    if (ratio !== null && ratio < 4.5) {
      findings.push({
        file: '(contrast-check)', line: 0, platform: 'all',
        rule: 'UI_CONTRAST_LOW', severity: 'error',
        message: `前景色 ${fg} 与背景色 ${bg} 对比度为 ${ratio}:1，低于 WCAG AA 4.5:1 标准`
      });
    }
  }

  const report = {
    scannedFiles: files.length,
    findingCount: findings.length,
    errorCount: findings.filter(f => f.severity === 'error').length,
    warningCount: findings.filter(f => f.severity === 'warning').length,
    infoCount: findings.filter(f => f.severity === 'info').length,
    readonly,
    findings
  };

  // AI-Tell 规则引擎（additive 字段，不影响既有 7 项规则输出）
  if (tells) {
    const mod = await loadUiTells();
    if (!mod) {
      report.tells = { error: 'ui-tells 模块未找到', score: null, findings: [], exempted: [] };
    } else {
      const resolvedDesign = designPath || (existsSync(path.join(rootDir, 'ui', 'DESIGN.md')) ? path.join(rootDir, 'ui', 'DESIGN.md') : undefined);
      const result = mod.scanUiTells(rootDir, { designPath: resolvedDesign, levels, platforms, readonly });
      report.tells = {
        score: result.score,
        counts: result.counts,
        unverifiedCount: result.unverifiedCount,
        rulesLoaded: result.rulesLoaded,
        findings: result.findings,
        exempted: result.exempted
      };
    }
  }

  if (fix) {
    const tellFindings = report.tells?.findings || [];
    const matched = tellFindings.filter(f => confirmRules.includes(f.rule));
    report.fixPlan = {
      confirmedRules: confirmRules,
      autoApplied: [],
      manual: matched.map(f => ({ rule: f.rule, file: f.file, line: f.line, fix: f.fix }))
    };
  }

  return report;
}

function parseArgs(argv) {
  const opts = {
    dir: '.', contrastPairs: [], tells: true, designPath: undefined,
    levels: undefined, platforms: undefined, readonly: true, fix: false, confirmRules: []
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dir' && argv[i + 1]) opts.dir = argv[++i];
    else if (argv[i] === '--contrast' && argv[i + 1]) opts.contrastPairs.push(argv[++i]);
    else if (argv[i] === '--design' && argv[i + 1]) opts.designPath = argv[++i];
    else if (argv[i] === '--levels' && argv[i + 1]) opts.levels = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (argv[i] === '--platforms' && argv[i + 1]) opts.platforms = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (argv[i] === '--readonly') opts.readonly = true;
    else if (argv[i] === '--no-tells') opts.tells = false;
    else if (argv[i] === '--fix') opts.fix = true;
    else if (argv[i] === '--confirm' && argv[i + 1]) opts.confirmRules = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.fix && opts.confirmRules.length === 0) {
    console.error('[audit-ui] 修复必须先按编号确认：先执行只读审计获取规则编号，再执行 --fix --confirm RULE_ID[,RULE_ID]');
    process.exit(2);
  }
  const report = await auditUi(path.resolve(opts.dir), opts);
  console.log(JSON.stringify(report, null, 2));
}
