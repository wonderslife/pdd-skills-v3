#!/usr/bin/env node
// scripts/verify-static.js - 静态门禁（fail-closed）
//
// 背景：lib/quality、charts.js 等多起"无 importer、无测试"模块潜伏语法错误，
// 以及 .npmignore 对 files 白名单目录无效导致的 73MB 资产进包，均靠人工偶然发现。
// 本脚本把这类问题变成可重复执行的机械检查，任一项失败即退出码 1。
//
// 检查项：
//   1. syntax     : 全库 .js/.mjs 逐文件 node --check（一文件一进程，避免首错掩盖后续错误）
//   2. imports    : 相对导入（static / dynamic / side-effect）路径必须真实存在
//   3. links      : skills/**/SKILL.md 中的相对链接必须真实存在
//   4. frontmatter: SKILL.md YAML frontmatter 可解析，且含 name / description；triggers 若存在须为数组
//   5. packaging  : 每个 skills/<cat>/<skill>/ 必须被 package.json#files 覆盖，或在 NPM_EXCLUDED 中显式排除
//
// 用法：node scripts/verify-static.js   退出码 0=通过 / 1=存在失败

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_DIRS = ['bin', 'lib', 'scripts', 'skills', 'hooks', 'scaffolds', 'templates', 'tests'];
const SKIP_SEGMENTS = new Set(['node_modules', '.git', '__pycache__', 'dist', 'build']);
/** 明确不随 npm 分发的技能。2026-12-23 起 official-doc-writer / traffic-accident-assessor 已整体
 *  移出 skills/（见 extensions/，不属技能体系、不进 npm），此集合常态应为空；若未来再有保留在
 *  skills/ 但不进 npm 的技能，须与 package.json#files 一起在此登记。 */
const NPM_EXCLUDED = new Set();
/** skills/ 内单文件体积上限：字体/手册 PDF 等非软件资产曾让包体膨胀到 77MB，一律禁止回归 */
const ASSET_MAX_BYTES = 1024 * 1024;

const failures = [];
const fail = (check, file, message) => failures.push({ check, file, message });
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

// ---------- 文件遍历 ----------

function walk(dir, out) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (SKIP_SEGMENTS.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(js|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

function listJsFiles() {
  const files = [];
  for (const d of SCAN_DIRS) walk(path.join(ROOT, d), files);
  for (const entry of readdirSync(ROOT)) {
    const full = path.join(ROOT, entry);
    if (statSync(full).isFile() && /\.(js|mjs)$/.test(entry)) files.push(full);
  }
  return files;
}

function listSkillFiles() {
  const out = [];
  for (const cat of readdirSync(path.join(ROOT, 'skills'))) {
    const catDir = path.join(ROOT, 'skills', cat);
    if (!statSync(catDir).isDirectory()) continue;
    for (const name of readdirSync(catDir)) {
      const skillMd = path.join(catDir, name, 'SKILL.md');
      if (existsSync(skillMd)) out.push({ cat, name, dir: path.join(catDir, name), skillMd });
    }
  }
  return out;
}

// ---------- 1. syntax ----------

function checkSyntax(files) {
  for (const file of files) {
    const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (r.status !== 0) {
      const detail = (r.stderr || '').split('\n').filter(l => /Error|^\s*\^/.test(l)).slice(0, 2).join(' | ');
      fail('syntax', rel(file), detail || `node --check 退出码 ${r.status}`);
    }
  }
}

// ---------- 2. imports ----------

const IMPORT_PATTERNS = [
  /\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/g,
  /\bimport\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g,
  /^[ \t]*import\s*['"](\.{1,2}\/[^'"]+)['"]/gm,
];

function resolveSpecifier(fromDir, spec) {
  const base = path.resolve(fromDir, spec);
  const candidates = [base, `${base}.js`, `${base}.mjs`, path.join(base, 'index.js')];
  return candidates.find(c => existsSync(c) && statSync(c).isFile());
}

/** 剥离 // 与 块注释，保留换行以维持行号。已知局限：正则字面量内的引号可能被误判为字符串起始（仅导致该文件漏报，不产生误报） */
function stripComments(src) {
  let out = '';
  let state = 'code';
  for (let i = 0; i < src.length;) {
    const c = src[i];
    const d = src[i + 1];
    if (state === 'code') {
      if (c === '/' && d === '/') { state = 'line'; i += 2; continue; }
      if (c === '/' && d === '*') { state = 'block'; i += 2; continue; }
      if (c === "'") state = 'sq';
      else if (c === '"') state = 'dq';
      else if (c === '`') state = 'tpl';
      out += c; i++; continue;
    }
    if (state === 'line') { if (c === '\n') { state = 'code'; out += c; } i++; continue; }
    if (state === 'block') {
      if (c === '*' && d === '/') { state = 'code'; i += 2; continue; }
      if (c === '\n') out += c;
      i++; continue;
    }
    if (c === '\\') { out += c + (d ?? ''); i += 2; continue; }
    if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"') || (state === 'tpl' && c === '`')) state = 'code';
    out += c; i++;
  }
  return out;
}

function checkImports(files) {
  for (const file of files) {
    const src = stripComments(readFileSync(file, 'utf8'));
    const lines = src.split('\n');
    for (const re of IMPORT_PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src)) !== null) {
        const spec = m[1];
        const line = src.slice(0, m.index).split('\n').length;
        const lineText = lines[line - 1].trim();
        // 计算式说明符（`./${name}.js`）无法静态解析；以引号开头的行是代码生成模板字符串，不是导入语句
        if (spec.includes('${') || /^['"`]/.test(lineText)) continue;
        if (!resolveSpecifier(path.dirname(file), spec)) {
          fail('imports', `${rel(file)}:${line}`, `相对导入不存在: ${spec}`);
        }
      }
    }
  }
}

// ---------- 3. links + 4. frontmatter ----------

function checkSkillMd(skills) {
  const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)\)/g;
  for (const { dir, skillMd } of skills) {
    const src = readFileSync(skillMd, 'utf8');

    LINK_RE.lastIndex = 0;
    let m;
    while ((m = LINK_RE.exec(src)) !== null) {
      const target = m[1];
      if (!/^(\.{1,2}\/)/.test(target)) continue;
      const clean = target.split('#')[0];
      if (!existsSync(path.resolve(dir, clean))) {
        const line = src.slice(0, m.index).split('\n').length;
        fail('links', `${rel(skillMd)}:${line}`, `相对链接不存在: ${target}`);
      }
    }

    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(src);
    if (!fm) { fail('frontmatter', rel(skillMd), '缺少 YAML frontmatter'); continue; }
    let meta;
    try { meta = parseYaml(fm[1]); } catch (e) { fail('frontmatter', rel(skillMd), `YAML 解析失败: ${e.message}`); continue; }
    if (!meta || typeof meta !== 'object') { fail('frontmatter', rel(skillMd), 'frontmatter 不是映射'); continue; }
    if (!meta.name || typeof meta.name !== 'string') fail('frontmatter', rel(skillMd), '缺少 name');
    if (!meta.description || typeof meta.description !== 'string') fail('frontmatter', rel(skillMd), '缺少 description');
    if ('triggers' in meta && (!Array.isArray(meta.triggers) || meta.triggers.some(t => typeof t !== 'string'))) {
      fail('frontmatter', rel(skillMd), 'triggers 必须是字符串数组');
    }
  }
}

// ---------- 5. packaging ----------

function checkPackaging(skills) {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const files = Array.isArray(pkg.files) ? pkg.files : [];
  for (const { cat, name } of skills) {
    const key = `${cat}/${name}`;
    if (NPM_EXCLUDED.has(key)) continue;
    const covered = files.some(f => ['skills/', `skills/${cat}/`, `skills/${cat}/${name}/`].includes(f));
    if (!covered) fail('packaging', `skills/${key}`, '未被 package.json#files 覆盖，npm 发布时将丢失（请加入 files 或 NPM_EXCLUDED）');
  }
}

// ---------- 6. assets ----------

function checkAssetSizes(skills) {
  for (const { dir } of skills) {
    const walk = (d) => {
      for (const entry of readdirSync(d)) {
        const full = path.join(d, entry);
        if (statSync(full).isDirectory()) walk(full);
        else if (statSync(full).size > ASSET_MAX_BYTES) {
          fail('assets', rel(full), `单文件超过 ${ASSET_MAX_BYTES / 1024 / 1024}MB：字体/PDF/压缩包等非软件资产不得进入 skills/（历史事故：77MB 包体）`);
        }
      }
    };
    walk(dir);
  }
}

// ---------- main ----------

const jsFiles = listJsFiles();
const skills = listSkillFiles();
checkSyntax(jsFiles);
checkImports(jsFiles);
checkSkillMd(skills);
checkPackaging(skills);
checkAssetSizes(skills);

const summary = `扫描 js/mjs=${jsFiles.length}，SKILL.md=${skills.length}`;
if (failures.length === 0) {
  console.log(`[verify-static] PASS  ${summary}`);
  process.exit(0);
}
const byCheck = new Map();
for (const f of failures) byCheck.set(f.check, (byCheck.get(f.check) || 0) + 1);
console.log(`[verify-static] FAIL  ${summary}`);
for (const [check, count] of byCheck) console.log(`  ${check}: ${count} 个问题`);
for (const f of failures) console.log(`  [${f.check}] ${f.file}\n      ${f.message}`);
process.exit(1);
