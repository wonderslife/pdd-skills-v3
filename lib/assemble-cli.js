// lib/assemble-cli.js - `pdd assemble` 子命令实现
//
// 目的：把 lib/context-assembly（FP-TOKO-003 装配 / FP-TOKO-011 阶段白名单 / FP-TOKO-004 摘要化 /
// 预算闭环 TIER_OVERFLOW）从"仅单测可达"变为 CLI 可达——宿主与运维可在不写 Node 代码的前提下
// 产出装配计划与报价单，验证阶段白名单收敛与 Tier 0 预算红线。
//
// 退出码：0 成功；1 入参/装配错误（PHASE_UNKNOWN / TIER_OVERFLOW / SKILL_NOT_FOUND 等，
// lib 错误消息原样透传 stderr，fail-closed 不降级为成功）。

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { assemble } from './context-assembly/index.js';
import { getWhitelist, PROJECT_TYPES } from './context-assembly/phase-whitelist.js';
import { digest } from './context-assembly/digest.js';
import { PHASES } from './token/budget-manager.js';
import { FAMILIES } from './streaming/profiles/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIGEST_PROFILES_DIR = path.join(__dirname, 'context-assembly', 'digest-profiles');

/** 逗号分隔参数 → 去空白去空项数组 */
function splitCsv(value) {
  if (!value) return [];
  return String(value).split(',').map(s => s.trim()).filter(Boolean);
}

/** 列出已登记 Digest Profile（--digest 参数校验用，避免 PROFILE_MISSING 静默指针降级） */
function listDigestProfiles() {
  try {
    return fs.readdirSync(DIGEST_PROFILES_DIR).filter(f => f.endsWith('.json')).map(f => path.basename(f, '.json'));
  } catch {
    return [];
  }
}

/**
 * `pdd assemble` 入口
 * @param {Object} options commander options
 * @returns {Promise<number>} 退出码
 */
export async function runAssembleCommand(options) {
  const log = (msg) => console.log(msg);
  const err = (msg) => console.error(msg);

  // 1. 入参校验（fail-closed：错误消息与 lib 抛出语义一致）
  if (!options.phase) {
    err('❌ --phase 必填（analysis/design/impl/review/verify）');
    return 1;
  }
  if (options.projectType !== undefined && !PROJECT_TYPES.includes(options.projectType)) {
    err(`❌ --project-type 必须为 ${PROJECT_TYPES.join('/')}，得到 ${options.projectType}`);
    return 1;
  }
  const artifactsSpecs = splitCsv(options.artifact);
  if (artifactsSpecs.length > 0 && !options.digest) {
    err('❌ --artifact 必须与 --digest <profile> 配对（否则工件无法摘要化）');
    return 1;
  }

  // 2. 工件摘要化（FP-TOKO-004）：ref=file → digest → injection_text 进 Tier 3
  const artifacts = [];
  const profiles = listDigestProfiles();
  for (const spec of artifactsSpecs) {
    const eq = spec.indexOf('=');
    if (eq <= 0) {
      err(`❌ --artifact 格式必须为 ref=文件路径，得到 ${spec}`);
      return 1;
    }
    const ref = spec.slice(0, eq).trim();
    const file = spec.slice(eq + 1).trim();
    if (!fs.existsSync(file)) {
      err(`❌ 工件文件不存在: ${file}`);
      return 1;
    }
    if (profiles.length > 0 && !profiles.includes(options.digest)) {
      err(`❌ --digest 必须为已登记 Profile ${profiles.join('/')}，得到 ${options.digest}`);
      return 1;
    }
    const d = digest(fs.readFileSync(file, 'utf-8'), options.digest, { artifactRef: ref, family: options.family });
    artifacts.push({ ref, content: d.injection_text });
    if (d.digest_kind === 'pointer') {
      log(`⚠ 工件 ${ref} 走指针降级（${d.notice || 'digest 未产出条目'}）`);
    }
  }

  // 3. 阶段白名单注入点（FP-TOKO-011）：--project-type 提供 → getWhitelist 产出可装配集合
  let whitelist = null;
  if (options.projectType !== undefined) {
    const config = getWhitelist(options.phase, options.projectType);
    whitelist = config.skills;
    if (config.degraded) {
      log(`⚠ STACK_UNRESOLVED：工程类型 ${options.projectType} 未命中栈映射，IMPL 期降级为仅 core 类`);
    }
  }

  // 4. 装配主流程（FP-TOKO-003：Tier 0 全量 + 显式触发 Tier 1 + 声明 Tier 2 + 工件 Tier 3；
  //    内嵌 FP-TOKO-005 前缀稳定化审计与预算闭环 TIER_OVERFLOW，违规即抛错）
  let result;
  try {
    result = assemble({
      phase: options.phase,
      sessionId: options.session || 'cli-default',
      family: options.family || 'openai',
      triggeredSkills: splitCsv(options.triggered),
      tier2References: splitCsv(options.tier2),
      artifacts,
      whitelist
    });
  } catch (e) {
    err(`❌ ${e.message}`);
    return 1;
  }
  const { plan, manifest } = result;

  // 5. 落盘
  if (options.planOut) {
    fs.writeFileSync(options.planOut, JSON.stringify(plan, null, 2), 'utf-8');
    log(`📄 装配计划已写入 ${options.planOut}`);
  }
  if (options.manifestOut) {
    fs.writeFileSync(options.manifestOut, JSON.stringify(manifest, null, 2), 'utf-8');
    log(`📄 报价单已写入 ${options.manifestOut}`);
  }

  // 6. 输出
  if (options.json) {
    console.log(JSON.stringify(manifest, null, 2));
    return 0;
  }
  const t = manifest.tiers;
  log('\n🧩 CAG 装配报价单\n');
  log(`   阶段: ${manifest.phase}    tokenizer: ${manifest.tokenizer_profile}`);
  if (whitelist) log(`   白名单: ${options.projectType} 注入 ${whitelist.length} 技能`);
  log(`   Tier 0 索引:   ${t.t0.skills} 技能  ~${t.t0.tokens_estimate} tok（红线 TIER0_TOKEN_LIMIT，超限即拒绝装配）`);
  log(`   Tier 1 核心:   ${t.t1.skills.length ? t.t1.skills.join(', ') : '（无触发）'}  ~${t.t1.tokens_estimate} tok`);
  log(`   Tier 2 参考:   ${t.t2.references.length ? t.t2.references.join(', ') : '（无声明）'}  ~${t.t2.tokens_estimate} tok`);
  log(`   Tier 3 工件:   ${t.t3.artifacts.length ? t.t3.artifacts.join(', ') : '（无产物）'}  ~${t.t3.tokens_estimate} tok`);
  log(`   合计估算: ~${manifest.total_estimate} tok    budget_state: phase_share=${manifest.budget_state.phase_share} consumed=${manifest.budget_state.consumed} remaining=${manifest.budget_state.remaining}`);
  log('\n   💡 --json 输出完整 manifest；--plan-out / --manifest-out 落盘载荷。');
  return 0;
}
