/**
 * iOS Toolchain 插件
 *
 * pre-verify 钩子：iOS/Swift 工程下运行静态工程体检（project-inspector inspect + diagnose），
 *                  报告写入 .pdd/cache/reports/ios-doctor-*.md
 * post-generate 钩子：生成后提示可用 linter / 契约生成与 macOS 测试命令。
 *
 * 非 iOS/Swift 工程一律 no-op，保证既有链路行为不变（向后兼容红线）。
 */

import fs from 'fs-extra';
import path from 'path';
import { PluginBase } from '../plugin-sdk.js';
import { detectProjectType } from '../../project-type/detector.js';
import { inspect, diagnose } from '../../ios/project-inspector/index.js';

export default class IosToolchainPlugin extends PluginBase {
  constructor() {
    super({
      name: 'ios-toolchain',
      version: '1.0.0',
      description: 'iOS / Swift 工具链插件：SPM/Xcode/PrivacyInfo 体检、路由感知与 macOS simctl 提示',
      author: 'PDD Team',
      license: 'MIT',
      keywords: ['ios', 'swift', 'swiftui', 'spm', 'xcode'],
      pddVersionRange: '>=3.5.0'
    });
  }

  async onActivate() {
    this._log = this._log || ((...a) => console.log('[ios-toolchain]', ...a));

    this.registerHook('pre-verify', async (ctx) => {
      const rootDir = ctx?.projectRoot || process.cwd();
      try {
        const detected = await detectProjectType(rootDir);
        const isIos = /^(ios-|swift-package)/.test(detected.type) ||
          (detected.type === 'mixed' && Boolean(detected.iosDir));
        if (!isIos) return ctx;

        const iosDir = detected.iosDir || rootDir;
        const model = await inspect(iosDir);
        const report = diagnose(model);

        const reportDir = path.join(rootDir, '.pdd', 'cache', 'reports');
        await fs.ensureDir(reportDir);
        const reportPath = path.join(reportDir, `ios-doctor-${Date.now()}.md`);
        const lines = [
          '# iOS / Swift 工程体检报告',
          '',
          `- 时间: ${new Date().toISOString()}`,
          `- 工程类型: ${detected.type}`,
          `- 构建体系: ${detected.buildSystem || '未知'} | SwiftUI: ${detected.swiftUiEnabled ? '启用' : '未启用'} | SPM: ${model.spm ? '启用' : '未启用'} | CocoaPods: ${model.cocoapods ? '启用' : '未启用'}`,
          `- 隐私清单: ${model.privacyManifests.length > 0 ? model.privacyManifests.join(', ') : '缺失'}`,
          `- 统计: ${report.errorCount} error / ${report.warningCount} warning / ${report.issueCount} total`,
          '',
          '## 检查结果',
          ''
        ];
        for (const issue of report.issues) {
          lines.push(`- [${issue.severity}] (${issue.rule}) ${issue.file ? `${issue.file}: ` : ''}${issue.message}`);
        }
        if (report.issues.length === 0) lines.push('- 无问题');
        await fs.writeFile(reportPath, lines.join('\n'), 'utf-8');

        this._log(`iOS 体检完成: ${report.errorCount} error, ${report.warningCount} warning → ${path.relative(rootDir, reportPath)}`);
        if (ctx) ctx.iosDoctor = { ok: report.ok, issueCount: report.issueCount, reportPath };
        return ctx;
      } catch (e) {
        this._log(`iOS 体检失败（不影响 verify 流程）: ${e.message}`);
        return ctx;
      }
    }, 150);

    this.registerHook('post-generate', async (ctx) => {
      const rootDir = ctx?.projectRoot || process.cwd();
      try {
        const detected = await detectProjectType(rootDir);
        const isIos = /^(ios-|swift-package)/.test(detected.type) ||
          (detected.type === 'mixed' && Boolean(detected.iosDir));
        if (isIos) {
          const platformHint = process.platform === 'darwin'
            ? 'xcodebuild test / xcrun simctl 可用'
            : '当前非 macOS 环境，仅支持静态体检与 SwiftLint';
          this._log(`提示: pdd linter -t ios | ${platformHint}`);
        }
      } catch { /* no-op */ }
      return ctx;
    }, 150);
  }
}
