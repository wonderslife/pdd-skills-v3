#!/usr/bin/env node
// scripts/ci-pack-gate.js - npm pack 红线门禁（CI 用，fail-closed）
//
// 背景：2026-12-23 曾因 fonts/PDF/zip 进包导致 77MB 包体（历史事故）。
// 红线：packed ≤2MB、unpacked ≤5MB、文件数 ≤600、泄漏清单（字体/PDF/zip/pyc/extensions/）零命中。
//
// 退出码：0 通过 / 1 违反红线

import { spawnSync } from 'node:child_process';
import process from 'node:process';

const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm'; // Windows npm 是 npm.cmd，裸 npm 会 ENOENT

const LIMITS = { packedBytes: 2 * 1024 * 1024, unpackedBytes: 5 * 1024 * 1024, files: 600 };
const LEAK_PATTERNS = [
  /\.(ttf|ttc|otf|pdf|zip|pyc|pyo)$/i,
  /(^|\/)__pycache__\//,
  /(^|\/)extensions\//,
  /(^|\/)official-doc-writer\//,
  /(^|\/)traffic-accident-assessor\//
];

let text;
// npm notice 全部走 stderr，必须合并 stdout+stderr；Node 20.12+/22（CVE-2024-27980）要求 .cmd 显式 shell:true
{
  const r = spawnSync(NPM, ['pack', '--dry-run'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: true });
  if (r.status !== 0) {
    console.error(`[ci-pack-gate] npm pack 失败: ${(r.stderr || r.error?.message || '').slice(0, 300)}`);
    process.exit(1);
  }
  // 行尾 \r 归一（lessons 2026-12-22）
  text = `${r.stdout || ''}\n${r.stderr || ''}`.replace(/\r/g, '');
}
const files = text.split('\n').filter(l => /^npm notice\s+[\d.]+\s*[kKmM]?[bB]\s+\S/.test(l));

const num = (re) => {
  const m = text.match(re);
  return m ? m[1] : null;
};
const totalFiles = parseInt(num(/total files: (\d+)/) ?? '0', 10);
const parseSize = (s) => {
  const m = s.match(/^([\d.]+)\s*(B|kB|MB)$/i);
  if (!m) return 0;
  const v = parseFloat(m[1]);
  return /MB/i.test(m[2]) ? v * 1024 * 1024 : /kB/i.test(m[2]) ? v * 1024 : v;
};
const packed = parseSize(num(/package size: ([\d.]+\s*[kKmM]?[bB])/) ?? '0 B');
const unpacked = parseSize(num(/unpacked size: ([\d.]+\s*[kKmM]?[bB])/) ?? '0 B');

const leaks = files.filter(l => LEAK_PATTERNS.some(re => re.test(l.replace(/^npm notice\s+[\d.]+\s*[kKmM]?[bB]\s+/, '').trim())));

const violations = [];
if (!totalFiles || totalFiles > LIMITS.files) violations.push(`文件数 ${totalFiles} > ${LIMITS.files}（或解析失败）`);
if (packed > LIMITS.packedBytes) violations.push(`packed ${(packed / 1024 / 1024).toFixed(2)}MB > ${(LIMITS.packedBytes / 1024 / 1024)}MB`);
if (unpacked > LIMITS.unpackedBytes) violations.push(`unpacked ${(unpacked / 1024 / 1024).toFixed(2)}MB > ${(LIMITS.unpackedBytes / 1024 / 1024)}MB`);
if (leaks.length > 0) violations.push(`泄漏 ${leaks.length} 个文件:\n      ${leaks.slice(0, 10).map(l => l.trim()).join('\n      ')}`);

console.log(`[ci-pack-gate] packed=${(packed / 1024 / 1024).toFixed(2)}MB unpacked=${(unpacked / 1024 / 1024).toFixed(2)}MB files=${totalFiles} 泄漏=${leaks.length}`);
if (violations.length > 0) {
  console.error(`[ci-pack-gate] FAIL\n  - ${violations.join('\n  - ')}`);
  process.exit(1);
}
console.log('[ci-pack-gate] PASS 红线内（packed≤2MB / unpacked≤5MB / files≤600 / 零泄漏）');
