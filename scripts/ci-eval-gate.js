// scripts/ci-eval-gate.js - eval 门禁（CI 用，fail-closed）
//
// 2026-12-23 Phase 4：17 个真实失败全部修复（quality/cso 类型实装 + 2 个损坏 JSON 修复 +
// 5 个技能补行为塑造章节），当前通过率 104/125 = 83.2%（21 skip 为无 evals 定义的技能，计入分母）。
// 门禁语义：不允许任何 fail/error（严格模式）；新增技能未带 evals 定义的 skip 不阻断。

import { runEvals } from './eval-runner.js';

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
const ok = sum.failed === 0 && sum.errors === 0;

console.log(`[ci-eval-gate] 总 ${sum.total} 用例：pass=${sum.passed} fail=${sum.failed} error=${sum.errors} skip=${sum.skipped} 通过率=${(rate * 100).toFixed(1)}%`);
console.log(`[ci-eval-gate] 严格门禁（fail=0 且 error=0，skip 不阻断）→ ${ok ? 'PASS' : 'FAIL'}`);
process.exit(ok ? 0 : 1);
