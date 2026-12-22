/**
 * Project Inspector - iOS / SPM / Xcode 工程静态解析与体检
 *
 * inspect(rootDir)  → 结构化工程模型（SPM targets/deps、Xcode 项目、Info.plist、PrivacyInfo.xcprivacy）
 * diagnose(model)   → 体检报告（缺失隐私清单、ATS 风险、最低版本冲突、CocoaPods 迁移建议等）
 *
 * 纯 Node.js 静态解析，Windows / Linux / macOS 离线可用。
 */

import fs from 'fs-extra';
import path from 'path';

const SKIP_DIRS = new Set(['DerivedData', '.build', 'Pods', 'Carthage', '.git', 'node_modules']);

async function readIfExists(p) {
  try {
    return await fs.readFile(p, 'utf-8');
  } catch {
    return null;
  }
}

async function findFilesByName(rootDir, predicate, { maxDepth = 4, maxResults = 30 } = {}) {
  const results = [];
  async function walk(dir, depth) {
    if (depth > maxDepth || results.length >= maxResults) return;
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
      if (predicate(entry)) {
        results.push(full);
        if (results.length >= maxResults) return;
      }
      if (entry.isDirectory() && !entry.name.endsWith('.xcodeproj') && !entry.name.endsWith('.xcworkspace')) {
        await walk(full, depth + 1);
      }
    }
  }
  await walk(rootDir, 0);
  return results;
}

/** 轻量解析 Package.swift */
function parsePackageSwift(content) {
  const info = {
    name: null,
    swiftToolsVersion: null,
    platforms: [],
    targets: [],
    dependencies: []
  };
  if (!content) return info;

  const toolsMatch = content.match(/swift-tools-version\s*:\s*([\d.]+)/);
  if (toolsMatch) info.swiftToolsVersion = toolsMatch[1];

  const nameMatch = content.match(/Package\s*\([\s\S]*?name\s*:\s*"([^"]+)"/);
  if (nameMatch) info.name = nameMatch[1];

  const platformRe = /\.(iOS|macOS|tvOS|watchOS|visionOS)\s*\(\s*(?:\.v(\d+(?:_\d+)?)|"([^"]+)")\s*\)/g;
  let pm;
  while ((pm = platformRe.exec(content)) !== null) {
    info.platforms.push({
      platform: pm[1],
      version: (pm[2] || pm[3] || '').replace(/_/g, '.')
    });
  }

  const depRe = /\.package\s*\(\s*(?:url\s*:\s*"([^"]+)"|path\s*:\s*"([^"]+)")/g;
  let dm;
  while ((dm = depRe.exec(content)) !== null) {
    info.dependencies.push(dm[1] ? { kind: 'remote', value: dm[1] } : { kind: 'local', value: dm[2] });
  }

  const targetRe = /\.(executableTarget|target|testTarget)\s*\(\s*name\s*:\s*"([^"]+)"/g;
  let tm;
  while ((tm = targetRe.exec(content)) !== null) {
    const kind = tm[1] === 'executableTarget' ? 'application' : tm[1] === 'testTarget' ? 'test' : 'library';
    info.targets.push({ name: tm[2], type: kind });
  }

  return info;
}

/** 轻量解析 project.pbxproj 中的关键构建设置 */
function parsePbxproj(content) {
  const info = {
    iosDeploymentTargets: [],
    swiftVersions: [],
    bundleIdentifiers: []
  };
  if (!content) return info;

  const dtSet = new Set();
  for (const m of content.matchAll(/IPHONEOS_DEPLOYMENT_TARGET\s*=\s*"?([\d.]+)"?\s*;/g)) {
    dtSet.add(m[1]);
  }
  info.iosDeploymentTargets = [...dtSet];

  const svSet = new Set();
  for (const m of content.matchAll(/SWIFT_VERSION\s*=\s*"?([\d.]+)"?\s*;/g)) {
    svSet.add(m[1]);
  }
  info.swiftVersions = [...svSet];

  const bidSet = new Set();
  for (const m of content.matchAll(/PRODUCT_BUNDLE_IDENTIFIER\s*=\s*"?([^";\s]+)"?\s*;/g)) {
    bidSet.add(m[1]);
  }
  info.bundleIdentifiers = [...bidSet];

  return info;
}

/** 轻量检查 Info.plist 关键安全与权限配置 */
function parseInfoPlist(content) {
  const info = {
    allowsArbitraryLoads: false,
    usageDescriptions: []
  };
  if (!content) return info;

  if (/<key>\s*NSAllowsArbitraryLoads\s*<\/key>\s*<true\s*\/>/i.test(content)) {
    info.allowsArbitraryLoads = true;
  }

  const descSet = new Set();
  for (const m of content.matchAll(/<key>\s*(NS\w+UsageDescription)\s*<\/key>/g)) {
    descSet.add(m[1]);
  }
  info.usageDescriptions = [...descSet];

  return info;
}

/**
 * 扫描并生成 iOS / Swift 工程结构化模型
 * @param {string} rootDir
 */
export async function inspect(rootDir) {
  const packageSwiftContent = await readIfExists(path.join(rootDir, 'Package.swift'));
  const hasPodfile = fs.existsSync(path.join(rootDir, 'Podfile'));

  const xcodeProjs = await findFilesByName(rootDir, e => e.isDirectory() && e.name.endsWith('.xcodeproj'), { maxDepth: 2 });
  const xcodeWorkspaces = await findFilesByName(rootDir, e => e.isDirectory() && e.name.endsWith('.xcworkspace'), { maxDepth: 2 });
  const infoPlists = await findFilesByName(rootDir, e => e.isFile() && e.name === 'Info.plist', { maxDepth: 3 });
  const privacyManifests = await findFilesByName(rootDir, e => e.isFile() && e.name === 'PrivacyInfo.xcprivacy', { maxDepth: 4 });

  let pbx = { iosDeploymentTargets: [], swiftVersions: [], bundleIdentifiers: [] };
  if (xcodeProjs.length > 0) {
    const pbxContent = await readIfExists(path.join(xcodeProjs[0], 'project.pbxproj'));
    pbx = parsePbxproj(pbxContent);
  }

  const plistSummaries = [];
  for (const p of infoPlists) {
    const content = await readIfExists(p);
    plistSummaries.push({
      file: path.relative(rootDir, p),
      ...parseInfoPlist(content)
    });
  }

  const isAppProject = xcodeProjs.length > 0 || xcodeWorkspaces.length > 0;

  return {
    rootDir,
    isAppProject,
    spm: packageSwiftContent ? parsePackageSwift(packageSwiftContent) : null,
    xcodeProjects: xcodeProjs.map(p => path.relative(rootDir, p)),
    xcodeWorkspaces: xcodeWorkspaces.map(p => path.relative(rootDir, p)),
    buildSettings: pbx,
    cocoapods: hasPodfile,
    infoPlists: plistSummaries,
    privacyManifests: privacyManifests.map(p => path.relative(rootDir, p))
  };
}

/**
 * 基于工程模型输出体检问题列表
 * @param {Awaited<ReturnType<typeof inspect>>} model
 */
export function diagnose(model) {
  const issues = [];

  if (model.isAppProject && model.privacyManifests.length === 0) {
    issues.push({
      rule: 'IOS_MISSING_PRIVACY_MANIFEST',
      severity: 'error',
      message: '未检测到 PrivacyInfo.xcprivacy（使用 UserDefaults/文件时间戳等 Required Reason API 时上架会被拒审）'
    });
  }

  for (const plist of model.infoPlists) {
    if (plist.allowsArbitraryLoads) {
      issues.push({
        rule: 'IOS_ATS_ARBITRARY_LOADS',
        severity: 'warning',
        file: plist.file,
        message: 'Info.plist 开启了 NSAllowsArbitraryLoads=true，生产环境应关闭并仅配置必要域名例外'
      });
    }
  }

  if (model.buildSettings.iosDeploymentTargets.length > 1) {
    issues.push({
      rule: 'IOS_DEPLOYMENT_TARGET_DRIFT',
      severity: 'warning',
      message: `存在多个不同的 IPHONEOS_DEPLOYMENT_TARGET：${model.buildSettings.iosDeploymentTargets.join(', ')}`
    });
  }

  if (model.buildSettings.swiftVersions.length > 1) {
    issues.push({
      rule: 'IOS_SWIFT_VERSION_DRIFT',
      severity: 'warning',
      message: `存在多个不同的 SWIFT_VERSION：${model.buildSettings.swiftVersions.join(', ')}`
    });
  }

  if (model.cocoapods && !model.spm) {
    issues.push({
      rule: 'IOS_COCOAPODS_LEGACY',
      severity: 'info',
      message: '检测到 Podfile 且未启用 Package.swift，建议逐步评估迁移至 Swift Package Manager (SPM)'
    });
  }

  if (model.isAppProject && model.spm === null && model.xcodeProjects.length > 0 && model.buildSettings.iosDeploymentTargets.length === 0) {
    issues.push({
      rule: 'IOS_NO_DEPLOYMENT_TARGET',
      severity: 'info',
      message: '未在 project.pbxproj 中解析到 IPHONEOS_DEPLOYMENT_TARGET，请检查 Build Settings'
    });
  }

  return {
    ok: !issues.some(i => i.severity === 'error'),
    issueCount: issues.length,
    errorCount: issues.filter(i => i.severity === 'error').length,
    warningCount: issues.filter(i => i.severity === 'warning').length,
    issues
  };
}

export default { inspect, diagnose };
