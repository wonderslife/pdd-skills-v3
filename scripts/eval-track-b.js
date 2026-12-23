#!/usr/bin/env node
// scripts/eval-track-b.js - 轨道 B：模型行为消融评测 harness（A/B 双臂）
//
// 目的：轨道 A（scripts/eval-runner.js）只验证"技能定义的静态契约"（触发词/结构），
// 无法证明"技能真的让模型变好"。轨道 B 对核心技能做消融：同一任务跑两臂——
//   arm A（裸任务）vs arm B（任务 + 技能 SKILL.md Tier 1 载荷注入），
// 用真实模型统计 成功率 / 合规率 / token 消耗，产出消融对比报告。
//
// fail-closed 原则：
//   - 未配置 LLM 端点或端点不可达 → 全部用例计 SKIP 并显式汇总"未执行"，绝不假绿；
//   - criteria 全部机械判定（子串/正则/段落数），禁止模型自评；
//   - 执行后任一 case 的 arm B 判定失败 → 退出码 1（可接门禁）。
//
// 端点配置（环境变量，OpenAI 兼容 /chat/completions）：
//   LLM_BASE_URL  缺省约定 http://localhost:8005/v1（本地推理端点）
//   LLM_API_KEY   缺省 "none"（本地端点通常不校验）
//   LLM_MODEL     必填（无缺省，避免静默打错模型）
//
// 用法：
//   node scripts/eval-track-b.js                     # 全量用例
//   node scripts/eval-track-b.js --case AB-001       # 单用例
//   node scripts/eval-track-b.js --arm-only a        # 只跑 A 臂（调试图）
//   node scripts/eval-track-b.js --json              # stdout 输出完整报告 JSON

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const CASES_FILE = path.join(ROOT, 'evals', 'track-b', 'cases.json');
const SKILLS_ROOT = path.join(ROOT, 'skills');
const REPORT_PATH = path.join(ROOT, 'evals', 'track-b', 'last-report.json');
const CAT_ORDER = ['core', 'expert', 'openspec', 'pr', 'entropy'];

const DEFAULT_BASE_URL = 'http://localhost:8005/v1';

// ==================== 端点层 ====================

function endpointConfig() {
  const baseUrl = (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const apiKey = process.env.LLM_API_KEY || 'none';
  const model = process.env.LLM_MODEL || '';
  return { baseUrl, apiKey, model };
}

async function probeEndpoint(baseUrl, apiKey, timeoutMs = 3000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: ctrl.signal
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function chat(baseUrl, apiKey, model, messages, { maxTokens, temperature }, timeoutMs = 120000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
      signal: ctrl.signal
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    const data = await res.json();
    const choice = data.choices?.[0]?.message?.content || '';
    const usage = data.usage || null;
    // usage 缺失时按 zh 口径粗估并标注 estimated（~2.4 chars/token）
    const tokens = usage
      ? { prompt: usage.prompt_tokens ?? 0, completion: usage.completion_tokens ?? 0, estimated: false }
      : { prompt: 0, completion: Math.round(choice.length / 2.4), estimated: true };
    return { text: choice, tokens, usage };
  } finally {
    clearTimeout(timer);
  }
}

// ==================== 技能载荷（经 FP-TOKO-009 元数据定位真实 SKILL.md） ====================

function stripFrontMatter(content) {
  return content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/** 在技能树中定位技能目录（与 scripts/eval-runner.js findEvalTargets 同口径） */
function findSkillDir(skillName) {
  for (const cat of CAT_ORDER) {
    const p = path.join(SKILLS_ROOT, cat, skillName);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/** arm B 载荷 = 技能 SKILL.md 正文（Tier 1 等价口径：剥 front matter） */
function loadSkillPayload(skillName) {
  const dir = findSkillDir(skillName);
  if (!dir) throw new Error(`SKILL_NOT_FOUND: 技能 ${skillName} 不在技能树中`);
  const skillMd = path.join(dir, 'SKILL.md');
  if (!fs.existsSync(skillMd)) throw new Error(`SKILL_MD_MISSING: ${skillName} 缺 SKILL.md`);
  return stripFrontMatter(fs.readFileSync(skillMd, 'utf-8'));
}

// ==================== 机械判定 ====================

function gradeCriteria(text, criteria) {
  const mustInclude = criteria.must_include || [];
  const mustNotInclude = criteria.must_not_include || [];
  const minSections = criteria.min_sections || 0;

  const missing = mustInclude.filter(k => !text.includes(k));
  const violations = mustNotInclude.filter(k => text.includes(k));
  const sections = (text.match(/^\s*#{1,4}\s+\S/gm) || []).length;

  return {
    success: missing.length === 0 && sections >= minSections,
    compliance: violations.length === 0,
    missing,
    violations,
    sections,
    min_sections: minSections
  };
}

// ==================== 主流程 ====================

async function runCase(c, cfg, defaults, armOnly) {
  const userPrompt = `${c.task}\n\n${c.fixture}`;
  const criteria = c.criteria || {};
  const maxTokens = c.max_tokens || defaults.max_tokens || 2048;
  const temperature = c.temperature ?? defaults.temperature ?? 0.3;

  const arms = armOnly === 'a' ? ['a'] : armOnly === 'b' ? ['b'] : ['a', 'b'];
  const result = { id: c.id, skill: c.skill, arms: {} };

  if (arms.includes('a')) {
    const a = await chat(cfg.baseUrl, cfg.apiKey, cfg.model,
      [{ role: 'user', content: userPrompt }], { maxTokens, temperature });
    result.arms.a = { output_chars: a.text.length, tokens: a.tokens, grade: gradeCriteria(a.text, criteria) };
  }
  if (arms.includes('b')) {
    const payload = loadSkillPayload(c.skill);
    const b = await chat(cfg.baseUrl, cfg.apiKey, cfg.model,
      [
        { role: 'system', content: payload },
        { role: 'user', content: userPrompt }
      ], { maxTokens, temperature });
    result.arms.b = { payload_chars: payload.length, output_chars: b.text.length, tokens: b.tokens, grade: gradeCriteria(b.text, criteria) };
  }
  return result;
}

function summarize(results, casesCount) {
  const executed = results.filter(r => !r.skip);
  const armStat = (arm) => {
    const rs = executed.map(r => r.arms[arm]).filter(Boolean);
    const n = rs.length;
    if (n === 0) return null;
    return {
      n,
      success_rate: rs.filter(r => r.grade.success).length / n,
      compliance_rate: rs.filter(r => r.grade.compliance).length / n,
      avg_completion_tokens: Math.round(rs.reduce((s, r) => s + r.tokens.completion, 0) / n)
    };
  };
  return {
    executed_count: executed.length,
    skipped_count: casesCount - executed.length,
    arm_a: armStat('a'),
    arm_b: armStat('b'),
    // 消融口径：arm B 相对 arm A 的变化（正 = 技能带来提升）
    ab_delta: (() => {
      const a = armStat('a');
      const b = armStat('b');
      if (!a || !b) return null;
      return {
        success_rate_delta: +(b.success_rate - a.success_rate).toFixed(4),
        compliance_rate_delta: +(b.compliance_rate - a.compliance_rate).toFixed(4),
        completion_tokens_delta_pct: a.avg_completion_tokens
          ? +(((b.avg_completion_tokens - a.avg_completion_tokens) / a.avg_completion_tokens) * 100).toFixed(1)
          : null
      };
    })()
  };
}

async function main() {
  const args = process.argv.slice(2);
  const caseFilter = args.includes('--case') ? args[args.indexOf('--case') + 1] : null;
  const armOnly = args.includes('--arm-only') ? args[args.indexOf('--arm-only') + 1] : null;
  const jsonOut = args.includes('--json');

  const spec = JSON.parse(fs.readFileSync(CASES_FILE, 'utf-8'));
  const cases = spec.cases.filter(c => !caseFilter || c.id === caseFilter);
  if (cases.length === 0) {
    console.error(`[track-b] 未找到匹配用例: ${caseFilter}`);
    process.exit(1);
  }

  const cfg = endpointConfig();
  console.log('[track-b] 轨道 B：模型行为消融评测（A=裸任务 / B=技能注入）');
  console.log(`[track-b] 端点: ${cfg.baseUrl}  模型: ${cfg.model || '(未配置 LLM_MODEL)'}`);

  // fail-closed 探测：无端点 → 全部 SKIP，显式"未执行"，禁止假绿
  const reachable = cfg.model && await probeEndpoint(cfg.baseUrl, cfg.apiKey);
  if (!reachable) {
    const report = {
      schema: 'track-b/report/1.0',
      executed: false,
      skip_reason: cfg.model
        ? `端点不可达: ${cfg.baseUrl}（3s 探测 /models 失败）`
        : '未配置 LLM_MODEL 环境变量',
      executed_count: 0,
      skipped_count: cases.length,
      cases: cases.map(c => ({ id: c.id, skill: c.skill, status: 'skip' }))
    };
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf-8');
    console.log(`[track-b] SKIP ${report.skip_reason}`);
    console.log(`[track-b] 结果: 执行 0 / 跳过 ${cases.length}（轨道 B 未执行，不计入任何通过口径）`);
    console.log(`[track-b] 报告: ${REPORT_PATH}`);
    process.exit(0);
  }

  const results = [];
  for (const c of cases) {
    process.stdout.write(`[track-b] ${c.id} (${c.skill}) `);
    try {
      const r = await runCase(c, cfg, spec.defaults || {}, armOnly);
      results.push(r);
      const b = r.arms.b;
      console.log(b
        ? `A[${r.arms.a.grade.success ? '✓' : '✗'}] B[${b.grade.success ? '✓' : '✗'}] Δsuccess=${(b.grade.success ? 1 : 0) - (r.arms.a.grade.success ? 1 : 0)}`
        : `A[${r.arms.a.grade.success ? '✓' : '✗'}]`);
    } catch (e) {
      results.push({ id: c.id, skill: c.skill, error: e.message });
      console.log(`ERROR: ${e.message.slice(0, 120)}`);
    }
  }

  const summary = summarize(results, cases.length);
  const report = {
    schema: 'track-b/report/1.0',
    executed: true,
    endpoint: { base_url: cfg.baseUrl, model: cfg.model },
    cases_filter: caseFilter || null,
    summary,
    results
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf-8');

  const fmt = (s) => s
    ? `成功率 ${(s.success_rate * 100).toFixed(0)}%  合规率 ${(s.compliance_rate * 100).toFixed(0)}%  平均输出 ${s.avg_completion_tokens} tok`
    : '（未执行）';
  console.log('\n[track-b] 消融汇总');
  console.log(`  arm A（裸任务）: ${fmt(summary.arm_a)}`);
  console.log(`  arm B（技能注入）: ${fmt(summary.arm_b)}`);
  const d = summary.ab_delta;
  if (d) {
    console.log(`  Δ: 成功率 ${d.success_rate_delta >= 0 ? '+' : ''}${(d.success_rate_delta * 100).toFixed(0)}pp  合规率 ${d.compliance_rate_delta >= 0 ? '+' : ''}${(d.compliance_rate_delta * 100).toFixed(0)}pp  输出 token ${d.completion_tokens_delta_pct >= 0 ? '+' : ''}${d.completion_tokens_delta_pct}%`);
  }
  console.log(`[track-b] 报告: ${REPORT_PATH}`);

  // fail-closed：执行过的用例中，arm B 出现失败或 error → 退出码 1（技能未兑现承诺即红）
  const failed = results.filter(r => r.error || (r.arms?.b && (!r.arms.b.grade.success || !r.arms.b.grade.compliance)));
  if (failed.length > 0) {
    console.log(`[track-b] FAIL ${failed.length} 个用例 arm B 未达机械判定标准（明细见报告）`);
    process.exit(1);
  }
  console.log('[track-b] PASS 全部用例 arm B 通过机械判定');
}

main().catch(e => {
  console.error(`[track-b] FATAL: ${e.message}`);
  process.exit(1);
});
