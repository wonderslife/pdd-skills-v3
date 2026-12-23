/**
 * 技能脚本的可移植定位与执行（`pdd run-skill-script <skill> <script> [args...]`）
 *
 * 背景：SKILL.md 曾硬编码 `node skills/<cat>/<skill>/scripts/x.js`，该路径只在 pdd-skills
 * 仓库内成立；`pdd init` 会把技能目录拍平复制到 <ide.skills_dir>/<skill>/（如 .trae/skills/），
 * 在消费者项目中按仓库路径执行必然报"找不到文件"。
 *
 * 定位顺序：
 *   1. 项目技能目录：.pdd/config.yaml 的 ide.skills_dir，其次常见宿主目录
 *   2. pdd 安装目录：skills/<cat>/<skill>/（仓库内开发，或尚未 init 的项目）
 */
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSkillsDir } from './utils/project-config.js';

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_CATEGORIES = ['core', 'expert', 'openspec', 'pr', 'entropy'];
const HOST_SKILL_DIRS = ['.trae/skills', '.claude/skills', '.cursor/skills', '.codex/skills', '.skills'];
const SKILL_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

const isFile = (p) => existsSync(p) && statSync(p).isFile();

/**
 * 定位技能脚本
 * @param {string} projectDir - 当前项目根目录
 * @param {string} skill - 技能名（目录名）
 * @param {string} script - 技能目录内的相对路径，如 scripts/audit-ui.js
 * @returns {{file:string, source:string}|null} 未找到返回 null
 */
export function resolveSkillScript(projectDir, skill, script) {
  if (!SKILL_NAME_RE.test(skill)) {
    throw new Error(`非法技能名: ${JSON.stringify(skill)}`);
  }
  if (typeof script !== 'string' || !script.trim() || path.isAbsolute(script)) {
    throw new Error(`脚本路径必须是技能目录内的相对路径: ${JSON.stringify(script)}`);
  }
  const projectDirs = [];
  const configured = getSkillsDir(projectDir);
  if (configured) projectDirs.push(configured);
  for (const d of HOST_SKILL_DIRS) {
    if (!projectDirs.includes(d)) projectDirs.push(d);
  }
  const roots = [
    ...projectDirs.map(d => ({ root: path.join(projectDir, d, skill), source: `project:${d}` })),
    ...SKILL_CATEGORIES.map(cat => ({ root: path.join(PKG_ROOT, 'skills', cat, skill), source: `package:${cat}` })),
  ];
  for (const { root, source } of roots) {
    const file = path.resolve(root, script);
    if (file.startsWith(root + path.sep) && isFile(file)) return { file, source };
  }
  return null;
}

/**
 * 执行技能脚本并透传参数，子进程继承 stdio
 * @returns {number} 退出码：继承子进程退出码；定位失败 2；启动失败 1
 */
export function runSkillScript(projectDir, skill, script, args = []) {
  let located;
  try {
    located = resolveSkillScript(projectDir, skill, script);
  } catch (err) {
    console.error(`[run-skill-script] ${err.message}`);
    return 2;
  }
  if (!located) {
    console.error(`[run-skill-script] 未找到脚本: ${skill}/${script}`);
    console.error('  已查找: 项目技能目录(.pdd/config.yaml ide.skills_dir / .trae|.claude|.cursor|.codex/.skills) 与 pdd 安装目录');
    console.error('  请先执行 pdd init，或核对技能名与脚本相对路径');
    return 2;
  }
  const result = spawnSync(process.execPath, [located.file, ...args], { stdio: ['inherit', 'inherit', 'pipe'], cwd: projectDir });
  if (result.error) {
    console.error(`[run-skill-script] 启动失败: ${result.error.message}`);
    return 1;
  }
  const stderr = result.stderr ? result.stderr.toString() : '';
  // 消费者项目的技能副本不带 node_modules：脚本依赖（fs-extra/yaml 等）缺失时回退到 pdd 安装目录重试
  if (result.status !== 0 && stderr.includes('ERR_MODULE_NOT_FOUND') && located.source.startsWith('project:')) {
    for (const cat of SKILL_CATEGORIES) {
      const fallbackRoot = path.join(PKG_ROOT, 'skills', cat, skill);
      const fallbackFile = path.resolve(fallbackRoot, script);
      if (fallbackFile.startsWith(fallbackRoot + path.sep) && isFile(fallbackFile)) {
        console.error(`[run-skill-script] 项目技能副本缺少运行依赖，回退到 pdd 安装目录重试: skills/${cat}/${skill}/${script}`);
        const retry = spawnSync(process.execPath, [fallbackFile, ...args], { stdio: 'inherit', cwd: projectDir });
        if (retry.error) {
          console.error(`[run-skill-script] 启动失败: ${retry.error.message}`);
          return 1;
        }
        return retry.status === null ? 1 : retry.status;
      }
    }
  }
  if (result.status !== 0 && stderr) process.stderr.write(stderr);
  return result.status === null ? 1 : result.status;
}
