#!/usr/bin/env node
/**
 * export-tokens.js - 从 ui/DESIGN.md 的 YAML front matter 导出 Web / Android / iOS token 文件
 *
 * 用法:
 *   pdd run-skill-script pdd-ui-tokens scripts/export-tokens.js --input ui/DESIGN.md --out ui/tokens --platforms web,android,ios
 *
 * Token Model v2（全部可选，缺省时输出与 3.6.5 完全一致）：
 *   - colors / colors-dark / spacing / radius(rounded)
 *   - typography（字阶：size / lineHeight / weight / letterSpacing / family）
 *   - motion（duration / easing）
 *   - elevation（阴影/描边分级）
 */

import fs from 'fs-extra';
import path from 'path';
import { pathToFileURL } from 'url';
import YAML from 'yaml';

/** 解析 Markdown 文件开头的 YAML front matter */
export function parseFrontMatter(markdown) {
  const match = String(markdown).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  return YAML.parse(match[1]) || {};
}

/** 递归解析 "{a.b.c}" 形式的 token 引用 */
function resolveRef(value, root, visited = new Set()) {
  if (typeof value !== 'string') return value;
  const refMatch = value.match(/^\{([^}]+)\}$/);
  if (!refMatch) return value;
  const refKey = refMatch[1].trim();
  if (visited.has(refKey)) return value;
  visited.add(refKey);
  const parts = refKey.split('.');
  let cur = root;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
    else return value;
  }
  return resolveRef(cur, root, visited);
}

/** 扁平化一级对象（支持 1-2 层嵌套，如 colors.primary） */
function flattenTokens(group, root, prefix = '') {
  const entries = [];
  if (!group || typeof group !== 'object') return entries;
  for (const [k, raw] of Object.entries(group)) {
    const key = prefix ? `${prefix}-${k}` : k;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      entries.push(...flattenTokens(raw, root, key));
    } else {
      entries.push([key, resolveRef(raw, root)]);
    }
  }
  return entries;
}

function toCamel(name) {
  return String(name)
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase())
    .replace(/^(.)/, c => c.toLowerCase())
    .replace(/^\d/, d => `v${d}`);
}

function toKebab(name) {
  return String(name).replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

function parseHex(val) {
  if (typeof val !== 'string') return null;
  const m = val.trim().match(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (!m) return null;
  const hex = m[1].toUpperCase();
  if (hex.length === 6) return { hex6: hex, argb: `FF${hex}` };
  // #RRGGBBAA -> AARRGGBB for Android
  return { hex6: hex.slice(0, 6), argb: `${hex.slice(6, 8)}${hex.slice(0, 6)}` };
}

function parseDimension(val) {
  if (typeof val === 'number') return val;
  if (typeof val !== 'string') return null;
  const m = val.trim().match(/^(-?\d+(?:\.\d+)?)\s*(?:px|dp|pt|sp)?$/i);
  return m ? Number(m[1]) : null;
}

function parseMs(val) {
  if (typeof val === 'number') return val;
  if (typeof val !== 'string') return null;
  const ms = val.trim().match(/^(-?\d+(?:\.\d+)?)\s*ms$/i);
  if (ms) return Number(ms[1]);
  const sec = val.trim().match(/^(-?\d+(?:\.\d+)?)\s*s$/i);
  if (sec) return Number(sec[1]) * 1000;
  return null;
}

function getRadiusGroup(tokens) {
  return tokens.radius || tokens.rounded;
}

function getDarkColors(tokens) {
  return tokens['colors-dark'] || tokens.colorsDark;
}

const WEIGHT_ALIASES = {
  thin: 100, extralight: 200, light: 300, normal: 400, regular: 400,
  medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900
};

function parseWeight(val) {
  if (typeof val === 'number') return val;
  const s = String(val ?? '').trim().toLowerCase();
  if (/^\d+$/.test(s)) return Number(s);
  return WEIGHT_ALIASES[s.replace(/[\s_-]/g, '')] ?? 400;
}

function kotlinWeight(val) {
  const n = parseWeight(val);
  const names = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Normal', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
  return names[n] ? `FontWeight.${names[n]}` : `FontWeight.W${n}`;
}

function escapeDoubleQuote(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function dimToCss(val) {
  return typeof val === 'number' ? `${val}px` : String(val);
}

// ── Typography 条目归一化 ──

const TYPO_PROPS = {
  size: 'size', fontsize: 'size', 'font-size': 'size',
  lineheight: 'lineHeight', 'line-height': 'lineHeight',
  weight: 'weight', fontweight: 'weight', 'font-weight': 'weight',
  letterspacing: 'letterSpacing', 'letter-spacing': 'letterSpacing',
  family: 'family', fontfamily: 'family', 'font-family': 'family'
};

/** 返回 [{ key, prop, value }]，prop ∈ size/lineHeight/weight/letterSpacing/family/raw */
function typographyEntries(tokens) {
  const out = [];
  const group = tokens.typography;
  if (!group || typeof group !== 'object' || Array.isArray(group)) return out;
  for (const [key, raw] of Object.entries(group)) {
    const val = resolveRef(raw, tokens);
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const [prop, pv] of Object.entries(val)) {
        const resolved = resolveRef(pv, tokens);
        const norm = TYPO_PROPS[String(prop).toLowerCase()];
        if (norm) out.push({ key, prop: norm, value: resolved });
        else out.push({ key: `${key}-${prop}`, prop: 'raw', value: resolved });
      }
    } else {
      const lower = String(key).toLowerCase();
      let prop = 'raw';
      if (/family/.test(lower) || (/^font-/.test(lower) && !/size|weight|height|spacing/.test(lower))) prop = 'family';
      else if (/size/.test(lower)) prop = 'size';
      else if (/line-?height/.test(lower)) prop = 'lineHeight';
      else if (/weight/.test(lower)) prop = 'weight';
      else if (/letter-?spacing/.test(lower)) prop = 'letterSpacing';
      const normKey = prop === 'family' && /^font-/.test(key) ? key.slice(5) : key;
      out.push({ key: normKey, prop, value: val });
    }
  }
  return out;
}

// ── Motion / Elevation 归一化 ──

function motionEntries(tokens) {
  return flattenTokens(tokens.motion, tokens).map(([key, value]) => {
    let kind;
    if (/ease|cubic|spring|linear/i.test(key)) kind = 'ease';
    else if (/duration|delay/i.test(key)) kind = 'duration';
    else if (typeof value === 'number' || /^-?\d+(?:\.\d+)?\s*(?:ms|s)$/i.test(String(value).trim())) kind = 'duration';
    else kind = 'ease';
    return { key, kind, value };
  });
}

function elevationEntries(tokens) {
  return flattenTokens(tokens.elevation, tokens).map(([key, value]) => ({ key, value }));
}

function parseElevationDp(val) {
  if (typeof val === 'number') return val;
  const s = String(val ?? '').trim();
  if (!s || s.toLowerCase() === 'none') return 0;
  const nums = [...s.matchAll(/(-?\d+(?:\.\d+)?)\s*px/gi)].map(m => Number(m[1]));
  return nums.length ? Math.max(...nums) : 0;
}

function isRawShadow(val) {
  return typeof val === 'string' && val.trim() !== '' && val.trim().toLowerCase() !== 'none';
}

// ── 生成 Web CSS Custom Properties ──

export function generateCssTokens(tokens) {
  const lines = [
    '/* Auto-generated by pdd-ui-tokens from ui/DESIGN.md */',
    ':root {'
  ];
  for (const [k, v] of flattenTokens(tokens.colors, tokens)) {
    lines.push(`  --color-${toKebab(k)}: ${v};`);
  }
  for (const [k, v] of flattenTokens(tokens.spacing, tokens)) {
    lines.push(`  --spacing-${toKebab(k)}: ${typeof v === 'number' ? `${v}px` : v};`);
  }
  for (const [k, v] of flattenTokens(getRadiusGroup(tokens), tokens)) {
    lines.push(`  --radius-${toKebab(k)}: ${typeof v === 'number' ? `${v}px` : v};`);
  }
  // Token Model v2：typography / motion / elevation（存在才输出）
  for (const e of typographyEntries(tokens)) {
    const rawKey = toKebab(e.key);
    const key = e.prop === 'raw' ? rawKey : rawKey.replace(/^font-/, '');
    if (e.prop === 'size') lines.push(`  --font-size-${key}: ${dimToCss(e.value)};`);
    else if (e.prop === 'lineHeight') lines.push(`  --font-line-height-${key}: ${dimToCss(e.value)};`);
    else if (e.prop === 'weight') lines.push(`  --font-weight-${key}: ${e.value};`);
    else if (e.prop === 'letterSpacing') lines.push(`  --font-letter-spacing-${key}: ${dimToCss(e.value)};`);
    else if (e.prop === 'family') lines.push(`  --font-family-${key}: ${e.value};`);
    else lines.push(`  --font-${key}: ${dimToCss(e.value)};`);
  }
  for (const e of motionEntries(tokens)) {
    const val = e.kind === 'duration' && typeof e.value === 'number' ? `${e.value}ms` : e.value;
    lines.push(`  --motion-${toKebab(e.key)}: ${val};`);
  }
  for (const e of elevationEntries(tokens)) {
    lines.push(`  --elevation-${toKebab(e.key)}: ${typeof e.value === 'number' ? `${e.value}px` : e.value};`);
  }
  lines.push('}');

  const darkColors = getDarkColors(tokens);
  if (darkColors && typeof darkColors === 'object') {
    lines.push('', '[data-theme="dark"] {');
    for (const [k, v] of flattenTokens(darkColors, tokens)) {
      lines.push(`  --color-${toKebab(k)}: ${v};`);
    }
    lines.push('}');
  }
  lines.push('');
  return lines.join('\n');
}

// ── 生成 Android Jetpack Compose DesignTokens.kt ──

export function generateKotlinTokens(tokens, pkg = 'com.pdd.design') {
  const typo = typographyEntries(tokens);
  const motion = motionEntries(tokens);
  const elev = elevationEntries(tokens);
  const hasTypo = typo.length > 0;
  const hasMotion = motion.length > 0;
  const hasElev = elev.length > 0;
  const darkColors = getDarkColors(tokens);
  const hasDark = darkColors && typeof darkColors === 'object' && Object.keys(darkColors).length > 0;

  const lines = [
    `// Auto-generated by pdd-ui-tokens from ui/DESIGN.md`,
    `package ${pkg}`,
    '',
    'import androidx.compose.ui.graphics.Color',
    'import androidx.compose.ui.unit.dp'
  ];
  if (hasTypo) {
    lines.push('import androidx.compose.ui.unit.sp');
    lines.push('import androidx.compose.ui.text.font.FontWeight');
  }
  lines.push('', 'object DesignTokens {', '    object Colors {');
  for (const [k, v] of flattenTokens(tokens.colors, tokens)) {
    const parsed = parseHex(v);
    if (parsed) {
      lines.push(`        val ${toCamel(k)} = Color(0x${parsed.argb})`);
    }
  }
  lines.push('    }');
  if (hasDark) {
    lines.push('', '    object ColorsDark {');
    for (const [k, v] of flattenTokens(darkColors, tokens)) {
      const parsed = parseHex(v);
      if (parsed) lines.push(`        val ${toCamel(k)} = Color(0x${parsed.argb})`);
    }
    lines.push('    }');
  }
  lines.push('', '    object Spacing {');
  for (const [k, v] of flattenTokens(tokens.spacing, tokens)) {
    const dim = parseDimension(v);
    if (dim !== null) lines.push(`        val ${toCamel(k)} = ${dim}.dp`);
  }
  lines.push('    }', '', '    object Radius {');
  for (const [k, v] of flattenTokens(getRadiusGroup(tokens), tokens)) {
    const dim = parseDimension(v);
    if (dim !== null) lines.push(`        val ${toCamel(k)} = ${dim}.dp`);
  }
  lines.push('    }');
  if (hasTypo) {
    lines.push('', '    object Typography {');
    for (const e of typo) {
      const name = toCamel(e.key);
      const dim = parseDimension(e.value);
      if (e.prop === 'size') lines.push(`        val ${name}Size = ${dim ?? 0}.sp`);
      else if (e.prop === 'lineHeight') lines.push(`        val ${name}LineHeight = ${dim ?? 0}.sp`);
      else if (e.prop === 'letterSpacing') lines.push(`        val ${name}LetterSpacing = ${dim ?? 0}.sp`);
      else if (e.prop === 'weight') lines.push(`        val ${name}Weight = ${kotlinWeight(e.value)}`);
      else if (e.prop === 'family') lines.push(`        const val ${name}Family = "${escapeDoubleQuote(e.value)}"`);
      else lines.push(`        const val ${name} = "${escapeDoubleQuote(e.value)}"`);
    }
    lines.push('    }');
  }
  if (hasMotion) {
    lines.push('', '    object Motion {');
    for (const e of motion) {
      const name = toCamel(e.key);
      if (e.kind === 'duration') {
        const ms = parseMs(e.value);
        lines.push(`        const val ${name}Ms = ${ms ?? 0}`);
      } else {
        lines.push(`        const val ${name} = "${escapeDoubleQuote(e.value)}"`);
      }
    }
    lines.push('    }');
  }
  if (hasElev) {
    lines.push('', '    object Elevation {');
    for (const e of elev) {
      const name = toCamel(e.key);
      lines.push(`        val ${name} = ${parseElevationDp(e.value)}.dp`);
      if (isRawShadow(e.value)) {
        lines.push(`        const val ${name}Shadow = "${escapeDoubleQuote(e.value)}"`);
      }
    }
    lines.push('    }');
  }
  lines.push('}', '');
  return lines.join('\n');
}

// ── 生成 iOS SwiftUI DesignTokens.swift ──

export function generateSwiftTokens(tokens) {
  const typo = typographyEntries(tokens);
  const motion = motionEntries(tokens);
  const elev = elevationEntries(tokens);
  const hasTypo = typo.length > 0;
  const hasMotion = motion.length > 0;
  const hasElev = elev.length > 0;
  const darkColors = getDarkColors(tokens);
  const hasDark = darkColors && typeof darkColors === 'object' && Object.keys(darkColors).length > 0;

  const lines = [
    '// Auto-generated by pdd-ui-tokens from ui/DESIGN.md',
    'import SwiftUI',
    '',
    'public enum DesignTokens {',
    '    public enum Colors {'
  ];
  for (const [k, v] of flattenTokens(tokens.colors, tokens)) {
    const parsed = parseHex(v);
    if (parsed) {
      lines.push(`        public static let ${toCamel(k)} = Color(hex: 0x${parsed.hex6})`);
    }
  }
  lines.push('    }');
  if (hasDark) {
    lines.push('', '    public enum ColorsDark {');
    for (const [k, v] of flattenTokens(darkColors, tokens)) {
      const parsed = parseHex(v);
      if (parsed) lines.push(`        public static let ${toCamel(k)} = Color(hex: 0x${parsed.hex6})`);
    }
    lines.push('    }');
  }
  lines.push('', '    public enum Spacing {');
  for (const [k, v] of flattenTokens(tokens.spacing, tokens)) {
    const dim = parseDimension(v);
    if (dim !== null) lines.push(`        public static let ${toCamel(k)}: CGFloat = ${dim}`);
  }
  lines.push('    }', '', '    public enum Radius {');
  for (const [k, v] of flattenTokens(getRadiusGroup(tokens), tokens)) {
    const dim = parseDimension(v);
    if (dim !== null) lines.push(`        public static let ${toCamel(k)}: CGFloat = ${dim}`);
  }
  lines.push('    }');
  if (hasTypo) {
    lines.push('', '    public enum Typography {');
    for (const e of typo) {
      const name = toCamel(e.key);
      const dim = parseDimension(e.value);
      if (e.prop === 'size') lines.push(`        public static let ${name}Size: CGFloat = ${dim ?? 0}`);
      else if (e.prop === 'lineHeight') lines.push(`        public static let ${name}LineHeight: CGFloat = ${dim ?? 0}`);
      else if (e.prop === 'letterSpacing') lines.push(`        public static let ${name}LetterSpacing: CGFloat = ${dim ?? 0}`);
      else if (e.prop === 'weight') lines.push(`        public static let ${name}Weight: Int = ${parseWeight(e.value)}`);
      else if (e.prop === 'family') lines.push(`        public static let ${name}Family: String = "${escapeDoubleQuote(e.value)}"`);
      else lines.push(`        public static let ${name}: String = "${escapeDoubleQuote(e.value)}"`);
    }
    lines.push('    }');
  }
  if (hasMotion) {
    lines.push('', '    public enum Motion {');
    for (const e of motion) {
      const name = toCamel(e.key);
      if (e.kind === 'duration') {
        const ms = parseMs(e.value) ?? 0;
        lines.push(`        public static let ${name}: TimeInterval = ${Number((ms / 1000).toFixed(3))}`);
      } else {
        lines.push(`        public static let ${name}: String = "${escapeDoubleQuote(e.value)}"`);
      }
    }
    lines.push('    }');
  }
  if (hasElev) {
    lines.push('', '    public enum Elevation {');
    for (const e of elev) {
      const name = toCamel(e.key);
      lines.push(`        public static let ${name}: CGFloat = ${parseElevationDp(e.value)}`);
      if (isRawShadow(e.value)) {
        lines.push(`        public static let ${name}Shadow: String = "${escapeDoubleQuote(e.value)}"`);
      }
    }
    lines.push('    }');
  }
  lines.push(
    '}',
    '',
    'private extension Color {',
    '    init(hex: UInt32, opacity: Double = 1.0) {',
    '        let r = Double((hex >> 16) & 0xFF) / 255.0',
    '        let g = Double((hex >> 8) & 0xFF) / 255.0',
    '        let b = Double(hex & 0xFF) / 255.0',
    '        self.init(.sRGB, red: r, green: g, blue: b, opacity: opacity)',
    '    }',
    '}',
    ''
  );
  return lines.join('\n');
}

// ── 三端 token 键集合 parity 自检 ──

/**
 * 收集 DESIGN.md 中所有可导出的规范 token 键（与平台无关的单一事实源）。
 * 键格式: colors.<k> / colorsDark.<k> / spacing.<k> / radius.<k> / typography.<...> / motion.<k> / elevation.<k>
 */
export function collectTokenKeys(tokens) {
  const keys = [];
  const push = (group, k) => keys.push({ group, key: k, id: `${group}.${k}` });
  for (const [k] of flattenTokens(tokens.colors, tokens)) push('colors', k);
  for (const [k] of flattenTokens(getDarkColors(tokens), tokens)) push('colorsDark', k);
  for (const [k] of flattenTokens(tokens.spacing, tokens)) push('spacing', k);
  for (const [k] of flattenTokens(getRadiusGroup(tokens), tokens)) push('radius', k);
  for (const e of typographyEntries(tokens)) {
    push('typography', e.prop === 'raw' ? e.key : `${e.key}.${e.prop}`);
  }
  for (const e of motionEntries(tokens)) push('motion', e.key);
  for (const e of elevationEntries(tokens)) push('elevation', e.key);
  return keys;
}

function isRepresentable(entry, tokens) {
  const group = entry.group;
  const rawKey = entry.key.split('.')[0];
  const prop = entry.key.includes('.') ? entry.key.split('.').slice(1).join('.') : null;
  if (group === 'colors' || group === 'colorsDark') {
    const src = group === 'colors' ? tokens.colors : getDarkColors(tokens);
    const found = flattenTokens(src, tokens).find(([k]) => k === rawKey);
    return !!parseHex(found?.[1]);
  }
  if (group === 'spacing' || group === 'radius') {
    const src = group === 'radius' ? getRadiusGroup(tokens) : tokens.spacing;
    const found = flattenTokens(src, tokens).find(([k]) => k === rawKey);
    return parseDimension(found?.[1]) !== null;
  }
  if (group === 'typography') {
    const found = typographyEntries(tokens).find(e => (e.prop === 'raw' ? e.key : `${e.key}.${e.prop}`) === entry.key);
    if (!found) return false;
    if (['size', 'lineHeight', 'letterSpacing'].includes(found.prop)) return parseDimension(found.value) !== null;
    if (found.prop === 'weight') return parseWeight(found.value) !== null;
    return found.value !== undefined && found.value !== null;
  }
  if (group === 'motion') {
    const found = motionEntries(tokens).find(e => e.key === rawKey);
    if (!found) return false;
    if (found.kind === 'duration') return parseMs(found.value) !== null;
    return found.value !== undefined && found.value !== null;
  }
  if (group === 'elevation') {
    const found = elevationEntries(tokens).find(e => e.key === rawKey);
    return found !== undefined;
  }
  return false;
}

/**
 * 校验三端导出物键集合一致性（parity 100% = 所有规范 token 在三端均可确定性导出）。
 * @returns {{ ok: boolean, parity: number, total: number, missing: { web: string[], android: string[], ios: string[] } }}
 */
export function verifyTokenParity(tokens, { platforms = ['web', 'android', 'ios'] } = {}) {
  const all = collectTokenKeys(tokens);
  const missing = { web: [], android: [], ios: [] };
  let missingCount = 0;
  for (const entry of all) {
    if (isRepresentable(entry, tokens)) continue;
    for (const p of platforms) {
      if (missing[p]) {
        missing[p].push(entry.id);
        missingCount++;
      }
    }
  }
  const total = all.length * platforms.length;
  const parity = total === 0 ? 1 : Number(((total - missingCount) / total).toFixed(4));
  return { ok: missingCount === 0, parity, total, missing };
}

/** 主导出函数 */
export async function exportTokens({
  inputPath = 'ui/DESIGN.md',
  outDir = 'ui/tokens',
  platforms = ['web', 'android', 'ios'],
  kotlinPackage = 'com.pdd.design'
} = {}) {
  const md = await fs.readFile(inputPath, 'utf-8');
  const tokens = parseFrontMatter(md);
  await fs.ensureDir(outDir);

  const outputs = [];
  if (platforms.includes('web')) {
    const p = path.join(outDir, 'tokens.css');
    await fs.writeFile(p, generateCssTokens(tokens), 'utf-8');
    outputs.push({ platform: 'web', path: p });
  }
  if (platforms.includes('android')) {
    const p = path.join(outDir, 'DesignTokens.kt');
    await fs.writeFile(p, generateKotlinTokens(tokens, kotlinPackage), 'utf-8');
    outputs.push({ platform: 'android', path: p });
  }
  if (platforms.includes('ios')) {
    const p = path.join(outDir, 'DesignTokens.swift');
    await fs.writeFile(p, generateSwiftTokens(tokens), 'utf-8');
    outputs.push({ platform: 'ios', path: p });
  }
  const parity = verifyTokenParity(tokens, { platforms });
  return { tokenGroups: Object.keys(tokens), outputs, parity };
}

function parseCliArgs(argv) {
  const opts = {
    inputPath: 'ui/DESIGN.md',
    outDir: 'ui/tokens',
    platforms: ['web', 'android', 'ios']
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--input' && argv[i + 1]) opts.inputPath = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) opts.outDir = argv[++i];
    else if (argv[i] === '--platforms' && argv[i + 1]) {
      opts.platforms = argv[++i].split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    } else if (argv[i] === '--package' && argv[i + 1]) {
      opts.kotlinPackage = argv[++i];
    }
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const opts = parseCliArgs(process.argv.slice(2));
  const result = await exportTokens(opts);
  console.log(JSON.stringify(result, null, 2));
}
