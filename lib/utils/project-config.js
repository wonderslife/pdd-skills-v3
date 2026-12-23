/**
 * 项目级配置读取入口（单一真相源：.pdd/config.yaml，由 `pdd init` 生成）
 *
 * 背景：规格目录曾在三处各说各话——技能文档写 dev-specs/FP-{序号}/、CLI 默认 dev-specs/spec.md、
 * init 生成的配置写 specs/features/。本模块是唯一的读取入口：有配置读配置，无配置回退到与
 * .trae/rules/project_rules.md 一致的默认值。bin/ 与 lib/ 不应再硬编码规格目录名。
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

/** 功能规格默认目录（与 project_rules.md「特定目录」表一致） */
export const DEFAULT_FEATURES_DIR = 'specs/features';

/**
 * 读取 .pdd/config.yaml
 * @param {string} projectDir - 项目根目录
 * @returns {object|null} 解析后的配置；文件不存在或 YAML 损坏返回 null（调用方回退默认值）
 */
export function readPddConfig(projectDir) {
  const file = path.join(projectDir, '.pdd', 'config.yaml');
  if (!existsSync(file)) return null;
  try {
    const parsed = parseYaml(readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * 功能规格目录（相对项目根），读取 pdd.features.output_dir，默认 specs/features
 * 每个功能点的规格路径为 <目录>/FP-{module}-{NNN}-{name}/spec.md
 */
export function getFeaturesDir(projectDir) {
  const dir = readPddConfig(projectDir)?.pdd?.features?.output_dir;
  return typeof dir === 'string' && dir.trim() ? dir.trim().replace(/[\\/]+$/, '') : DEFAULT_FEATURES_DIR;
}

/**
 * 宿主技能目录（相对项目根，如 .trae/skills），读取 ide.skills_dir；未配置返回 null
 */
export function getSkillsDir(projectDir) {
  const dir = readPddConfig(projectDir)?.ide?.skills_dir;
  return typeof dir === 'string' && dir.trim() ? dir.trim().replace(/[\\/]+$/, '') : null;
}

/**
 * 解析 CLI/API 使用的单文件规格路径：显式传入优先；否则取 <功能规格目录>/spec.md。
 * 注意：正式的功能点规格位于各自子目录，需显式传入 -s/--spec 指定。
 */
export function resolveSpecFile(projectDir, explicit) {
  if (typeof explicit === 'string' && explicit.trim()) {
    return path.resolve(projectDir, explicit.trim());
  }
  return path.join(projectDir, getFeaturesDir(projectDir), 'spec.md');
}
