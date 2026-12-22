/**
 * Swift Parser - Swift 源码轻量解析器
 *
 * 不引入完整 Swift 编译器，基于正则 + 括号匹配的容错解析（跨平台离线可用）。
 * 供复杂度统计、导入分析、async 函数识别、SwiftUI View / 生命周期审查使用。
 * 后续可无缝替换为 tree-sitter-swift（parseFile 返回结构保持稳定）。
 */

import fs from 'fs-extra';
import path from 'path';

const SKIP_DIRS = new Set([
  'DerivedData', '.build', 'Pods', 'Carthage', '.git', 'node_modules', '.swiftpm'
]);
const COMPLEXITY_KEYWORDS = /\b(if|for|while|switch|guard|catch|else\s+if)\b|&&|\|\|/g;

/**
 * 收集工程内所有 .swift 文件
 * @param {string} rootDir
 * @param {{maxFiles?: number}} options
 * @returns {Promise<string[]>}
 */
export async function findSwiftFiles(rootDir, { maxFiles = 2000 } = {}) {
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
      if (entry.name.startsWith('.')) continue;
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
      } else if (entry.name.endsWith('.swift')) {
        files.push(full);
        if (files.length >= maxFiles) return;
      }
    }
  }
  await walk(rootDir, 0);
  return files;
}

/** 去注释（保留字符串字面量与换行结构以便行号准确） */
export function stripComments(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/.*$|"(?:\\.|[^"\\])*"/gm,
    (match) => {
      if (match.startsWith('"')) return match;
      return match.replace(/[^\n]/g, ' ');
    }
  );
}

/** 统计圈复杂度 */
function estimateComplexity(body) {
  const matches = body.match(COMPLEXITY_KEYWORDS);
  return 1 + (matches ? matches.length : 0);
}

/** 取括号匹配的函数体 */
function extractBraceBody(clean, startIndex, maxLen = 20000) {
  const bodyStart = clean.indexOf('{', startIndex);
  if (bodyStart === -1 || bodyStart - startIndex >= 400) return '';
  let depth = 0;
  let end = bodyStart;
  for (let i = bodyStart; i < clean.length && i - bodyStart < maxLen; i++) {
    if (clean[i] === '{') depth++;
    else if (clean[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  return clean.slice(bodyStart, end);
}

/**
 * 解析单个 Swift 文件
 *
 * @param {string} filePath
 * @returns {{
 *   path: string,
 *   imports: string[],
 *   lineCount: number,
 *   functions: Array<{name: string, isAsync: boolean, isThrows: boolean, isMainActor: boolean, line: number, complexity: number}>,
 *   types: Array<{name: string, line: number, kind: string, superTypes: string[], isView: boolean, isViewController: boolean, isObservable: boolean, isMainActor: boolean}>,
 *   confidence: number
 * } | null}
 */
export function parseFile(filePath) {
  let src;
  try {
    src = fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
  const clean = stripComments(src);
  const lines = clean.split('\n');
  const lineAt = (idx) => clean.slice(0, idx).split('\n').length;

  const imports = [...clean.matchAll(/^\s*(?:@testable\s+)?import\s+([\w.]+)/gm)].map(m => m[1]);

  const functions = [];
  const funcRe = /^\s*(?:(@\w+(?:\([^)]*\))?\s+)*)(?:(?:public|private|internal|fileprivate|open|static|class|final|override|mutating|nonisolated)\s+)*func\s+(\w+)\s*(?:<[^>]+>)?\s*\([^)]*\)\s*(async)?\s*(throws|rethrows)?/gm;
  let fm;
  while ((fm = funcRe.exec(clean)) !== null) {
    const attrs = fm[1] || '';
    const nearby = clean.slice(Math.max(0, fm.index - 60), fm.index + attrs.length);
    const isMainActor = /@MainActor\b/.test(attrs) || /@MainActor\s*$/.test(nearby);
    const body = extractBraceBody(clean, fm.index);
    functions.push({
      name: fm[2],
      isAsync: Boolean(fm[3]),
      isThrows: Boolean(fm[4]),
      isMainActor,
      line: lineAt(fm.index),
      complexity: estimateComplexity(body)
    });
  }

  const types = [];
  const typeRe = /^\s*(?:(@\w+(?:\([^)]*\))?\s+)*)(?:(?:public|private|internal|fileprivate|open|final|indirect)\s+)*(struct|class|actor|enum|protocol)\s+(\w+)(?:\s*<[^>]+>)?(?:\s*:\s*([^{]+))?/gm;
  let tm;
  while ((tm = typeRe.exec(clean)) !== null) {
    const attrs = tm[1] || '';
    const nearby = clean.slice(Math.max(0, tm.index - 80), tm.index + attrs.length);
    const kind = tm[2];
    const name = tm[3];
    const superTypes = tm[4]
      ? tm[4].split(',').map(s => s.trim().replace(/\s+where\s+.*$/, '')).filter(Boolean)
      : [];
    types.push({
      name,
      line: lineAt(tm.index),
      kind,
      superTypes,
      isView: kind === 'struct' && superTypes.some(t => /\bView$/.test(t)),
      isViewController: kind === 'class' && superTypes.some(t => /ViewController$/.test(t)),
      isObservable: /@Observable\b/.test(attrs) || /@Observable\s*$/.test(nearby) || superTypes.some(t => /ObservableObject$/.test(t)),
      isMainActor: /@MainActor\b/.test(attrs) || /@MainActor\s*$/.test(nearby)
    });
  }

  return {
    path: filePath,
    imports: [...new Set(imports)],
    lineCount: lines.length,
    functions,
    types,
    confidence: 0.85
  };
}

/**
 * 解析工程目录下全部 Swift 文件
 * @param {string} rootDir
 * @param {{root?: string, maxFiles?: number}} options
 */
export async function parseProject(rootDir, options = {}) {
  const targetDir = options.root ? path.resolve(rootDir, options.root) : rootDir;
  const files = await findSwiftFiles(targetDir, { maxFiles: options.maxFiles });
  const parsed = [];
  for (const file of files) {
    const result = parseFile(file);
    if (result) parsed.push(result);
  }
  return parsed;
}

export default { findSwiftFiles, stripComments, parseFile, parseProject };
