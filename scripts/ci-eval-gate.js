// scripts/ci-eval-gate.js - eval 门禁（CI 用，fail-closed）
//
// 2026-12-23 Phase 4：17 个真实失败全部修复（quality/cso 类型实装 + 2 个损坏 JSON 修复 +
// 5 个技能补行为塑造章节），当前通过率 104/125 = 83.2%（21 skip 为无 evals 定义的技能，计入分母）。
// 门禁语义：不允许任何 fail/error（严格模式）；新增技能未带 evals 定义的 skip 不阻断。
//
// 3.7.0：追加可选 UI 门禁（ui-tells P0 阻断）。仅在显式传入 --ui-dir 或仓库存在 ui/ 目录时启用，
// 避免无 UI 资产的仓库被误伤；P0（Floor error 且非 unverified）> 0 则退出码 1。

import { existsSync, statSync } from 'node:fs';
import { runEvals } from './eval-runner.js';
import { scanUiTells, blockingFindings } from '../lib/quality/ui-tells/index.js';

const results = await runEvals({ quiet: true });
if (!results || results.length === 0) {
  console.error('[ci-eval-gate] eval 无结果（runner 异常），fail-closed 退出');
  process.exit(1);
}

const sum = results.reduce(
  (acc, r) => ({
    total: acc.total + r.totalTests,
    passed: acc.passed + r.passed,
    failed: acc.failed + r.failed,
    errors: acc.errors + r.errors,
    skipped: acc.skipped + r.skipped
  }),
  { total: 0, passed: 0, failed: 0, errors: 0, skipped: 0 }
);

// 通过率口径与 README 历史基线一致：分母 = totalTests（skip 计入分母）
const rate = sum.total > 0 ? sum.passed / sum.total : 0;
let ok = sum.failed === 0 && sum.errors === 0;

console.log(`[ci-eval-gate] 总 ${sum.total} 用例：pass=${sum.passed} fail=${sum.failed} error=${sum.errors} skip=${sum.skipped} 通过率=${(rate * 100).toFixed(1)}%`);
console.log(`[ci-eval-gate] 严格门禁（fail=0 且 error=0，skip 不阻断）→ ${ok ? 'PASS' : 'FAIL'}`);

// ── 可选 UI 门禁（ui-tells P0 = 0）──
const argv = process.argv.slice(2);
const argValue = (flag) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : undefined;
};
const uiDirArg = argValue('--ui-dir');
let uiDir = uiDirArg;
if (!uiDir && existsSync('ui') && statSync('ui').isDirectory()) uiDir = 'ui';

if (uiDir) {
  if (!existsSync(uiDir)) {
    console.error(`[ci-eval-gate] UI 门禁失败：目录不存在 ${uiDir}`);
    ok = false;
  } else {
    const designArg = argValue('--design');
    const designPath = designArg || (existsSync('ui/DESIGN.md') ? 'ui/DESIGN.md' : undefined);
    const ui = scanUiTells(uiDir, { designPath });
    const p0 = blockingFindings(ui);
    console.log(`[ci-eval-gate] UI 门禁（${uiDir}）：扫描 ${ui.scannedFiles} 文件，Tell Score=${ui.score}，P0=${p0.length}，P1=${ui.counts.Reflex}，P2=${ui.counts.Finish}，豁免=${ui.exempted.length}，未验证=${ui.unverifiedCount}`);
    if (p0.length) {
      for (const f of p0.slice(0, 20)) {
        console.error(`  [P0] ${f.file}:${f.line} ${f.rule} ${f.message}`);
      }
      console.error(`[ci-eval-gate] UI 门禁失败：存在 ${p0.length} 条 P0 违例（Floor 级不可豁免，必须修复）`);
      ok = false;
    } else {
      console.log('[ci-eval-gate] UI 门禁（P0=0）→ PASS');
    }
  }
} else {
  console.log('[ci-eval-gate] UI 门禁跳过（未发现 ui/ 目录，可用 --ui-dir 指定）');
}

process.exit(ok ? 0 : 1);
