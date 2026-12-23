#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { initProject } from '../lib/init.js';
import { updateSkills } from '../lib/update.js';
import { listSkills } from '../lib/list.js';
import { showVersion } from '../lib/version.js';
import { initConsole, formatConsoleText } from '../lib/utils/console.js';

initConsole();

const safeChalk = (text) => formatConsoleText(text, { fallbackEmoji: true });

const program = new Command();

program
  .name('pdd')
  .description('PDD-Skills - PRD Driven Development Skills')
  .version(await showVersion());

program
  .command('init [path]')
  .description('Initialize PDD project directory structure')
  .option('-f, --force', 'Force overwrite existing directory')
  .option('-t, --template <name>', 'Project template (business-analysis/ruoyi/generic)')
  .option('-i, --ide <name>', 'Target IDE (trae/cursor/vscode/claude/codex/generic)')
  .option('--no-skills', 'Do not copy skill files')
  .action(async (path = '.', options) => {
    console.log(chalk.blue('\n>> Initializing PDD project...\n'));
    await initProject(path, options);
    console.log(chalk.green('\n[OK] Project initialized!'));

    // 工程类型探测提示（Android/mixed 工程给出下一步指引，普通工程静默）
    try {
      const { detectProjectType } = await import('../lib/project-type/detector.js');
      const detected = await detectProjectType(path);
      if (/^android-/.test(detected.type)) {
        console.log(chalk.cyan(`🤖 检测到 Android 工程 (${detected.type})，模块: ${detected.modules.map(m => m.name).join(', ') || 'app'}`));
        console.log(chalk.gray('   可用: pdd scan（路由清单）| pdd verify（生命周期审查+detekt/ktlint）| pdd contract（Kotlin 契约产物）'));
      } else if (/^(ios-|swift-package)/.test(detected.type)) {
        console.log(chalk.cyan(`🍎 检测到 iOS/Swift 工程 (${detected.type})，模块: ${detected.modules.map(m => m.name).join(', ') || 'app'}`));
        console.log(chalk.gray('   可用: pdd linter -t ios（SwiftLint/swift-format）| pdd contract（Swift Codable 契约产物）'));
      } else if (detected.type === 'mixed') {
        const parts = [];
        if (detected.androidDir) parts.push(`Android: ${detected.androidDir}`);
        if (detected.iosDir) parts.push(`iOS: ${detected.iosDir}`);
        console.log(chalk.cyan(`📱 检测到混合工程（${parts.join(' | ') || '多端'}）`));
        console.log(chalk.gray('   pdd contract 将按探测到的端侧同时产出对应契约产物'));
      }
    } catch { /* 探测失败不影响 init */ }
  });

program
  .command('update')
  .description('更新PDD技能到最新版本')
  .option('-v, --version <version>', '指定版本号')
  .option('--check', '仅检查是否有更新')
  .action(async (options) => {
    await updateSkills(options);
  });

program
  .command('list')
  .description('列出所有可用技能')
  .option('-c, --category <name>', '按分类筛选')
  .option('--json', 'JSON格式输出')
  .action(async (options) => {
    await listSkills(options);
  });

program
  .command('linter')
  .description('运行代码质量门禁检查')
  .option('-t, --type <type>', 'linter类型: java/js/python/sql/prd/skill/android/ios/all', 'all')
  .option('-f, --file <path>', '指定文件或目录')
  .option('--incremental', '增量检查模式')
  .option('-o, --output <format>', '输出格式: text/json/html', 'text')
  .action(async (options) => {
    const linterModule = await import('../scripts/linter/run-linters.js');
    await linterModule.default(options);
  });

program
  .command('generate')
  .description('基于开发规格生成代码')
  .option('-s, --spec <path>', '规格文件路径（默认: .pdd/config.yaml 的功能规格目录，回退 specs/features/spec.md）')
  .option('-o, --output <dir>', '输出目录', './generated')
  .option('-f, --feature <name>', '指定功能点名称')
  .option('--dry-run', '仅显示将要执行的操作，不实际生成')
  .action(async (options) => {
    const { generateCode } = await import('../lib/generate.js');
    const { resolveSpecFile } = await import('../lib/utils/project-config.js');
    options.spec = resolveSpecFile(process.cwd(), options.spec);
    console.log(chalk.blue('\n🔨 基于开发规格生成代码...\n'));
    await generateCode(options);
    console.log(chalk.green('\n✅ 代码生成完成!'));
  });

program
  .command('verify')
  .description('验证功能实现是否符合规格和验收标准')
  .option('-s, --spec <path>', '规格文件路径')
  .option('-c, --code <dir>', '代码目录', './src')
  .option('-v, --verbose', '显示详细验证信息')
  .option('--json', '输出JSON格式的验证报告')
  .action(async (options) => {
    const { verifyFeature } = await import('../lib/verify.js');
    console.log(chalk.blue('\n🔍 验证功能实现...\n'));
    await verifyFeature(options);
  });

program
  .command('report')
  .description('生成分析报告(MD/JSON/HTML)')
  .option('-t, --type <type>', '报告类型: md/json/html', 'md')
  .option('-o, --output <path>', '输出路径', './reports/pdd-report')
  .option('--include-stats', '包含统计信息')
  .option('--include-charts', '包含图表(仅HTML)')
  .action(async (options) => {
    const { generateReport } = await import('../lib/report.js');
    console.log(chalk.blue('\n📊 生成分析报告...\n'));
    await generateReport(options);
    console.log(chalk.green('\n✅ 报告生成完成!'));
  });

program
  .command('config')
  .description('管理PDD配置')
  .option('-l, --list', '列出当前配置')
  .option('-s, --set <key=value>', '设置配置项')
  .option('-g, --get <key>', '获取指定配置项')
  .option('--reset', '重置为默认配置')
  .action(async (options) => {
    const configManager = await import('../lib/config-manager.js');
    await configManager.default(options);
  });

program
  .command('cso')
  .description('CSO分析 - 评估技能触发准确率和Token效率')
  .option('-c, --category <name>', '分析指定分类')
  .option('--token-analyze', 'Token效率分析模式（等价于 pdd token）')
  .action(async (options) => {
    if (options.tokenAnalyze) {
      const { analyzeTokenEfficiency } = await import('../scripts/token-analyzer.js');
      await analyzeTokenEfficiency(options.category);
      return;
    }
    const { analyzeAllSkills, printCSOReport } = await import('../scripts/cso-analyzer.js');
    const results = await analyzeAllSkills(options.category);
    printCSOReport(results);
  });

program
  .command('eval')
  .description('运行技能评估测试')
  .option('-s, --skill <name>', '测试指定技能')
  .option('-c, --category <name>', '测试指定分类的所有技能')
  .option('--verbose', '显示详细输出')
  .action(async (options) => {
    const { runEvals } = await import('../scripts/eval-runner.js');
    await runEvals(options);
  });

program
  .command('token')
  .description('Token效率分析')
  .option('-c, --category <name>', '分析指定分类')
  .action(async (options) => {
    const { analyzeTokenEfficiency } = await import('../scripts/token-analyzer.js');
    await analyzeTokenEfficiency(options.category);
  });

program
  .command('i18n')
  .description('i18n双语化检查 - 验证技能的中英文双语覆盖')
  .option('-c, --category <name>', '检查指定分类', 'core')
  .action(async (options) => {
    const { analyzeAllI18N, printI18NReport } = await import('../scripts/i18n-checker.js');
    const results = await analyzeAllI18N(options.category);
    printI18NReport(results);
  });

program
  .command('api')
  .description('启动PDD API服务器')
  .option('-p, --port <port>', '监听端口号', '3000')
  .option('-h, --host <host>', '绑定地址', 'localhost')
  .option('--cors', '启用CORS跨域支持')
  .action(async (options) => {
    const { startApiServer } = await import('../lib/api-server.js');
    await startApiServer({
      port: parseInt(options.port, 10),
      host: options.host,
      cors: options.cors
    });
  });

program
  .command('openclaw [command]')
  .description('OpenClaw AI Agent 编排平台集成')
  .addCommand(
    new Command()
      .name('start')
      .description('启动 OpenClaw 服务')
      .option('-p, --port <port>', '监听端口号', '8080')
      .option('-t, --token <token>', '认证令牌')
      .option('--daemon', '以守护进程模式运行')
      .action(async (options) => {
        const { createCLI } = await import('../lib/openclaw/cli-integration.js');
        const cli = createCLI();
        await cli.execute('start', options);
      })
  )
  .addCommand(
    new Command()
      .name('stop')
      .description('停止 OpenClaw 服务')
      .action(async () => {
        const { createCLI } = await import('../lib/openclaw/cli-integration.js');
        const cli = createCLI();
        await cli.execute('stop');
      })
  )
  .addCommand(
    new Command()
      .name('status')
      .description('查看 OpenClaw 连接状态')
      .action(async () => {
        const { createCLI } = await import('../lib/openclaw/cli-integration.js');
        const cli = createCLI();
        await cli.execute('status');
      })
  )
  .addCommand(
    new Command()
      .name('list-tools')
      .description('列出已暴露给 OpenClaw 的工具')
      .action(async () => {
        const { createCLI } = await import('../lib/openclaw/cli-integration.js');
        const cli = createCLI();
        await cli.execute('list-tools');
      })
  )
  .addCommand(
    new Command()
      .name('test')
      .description('测试工具调用')
      .option('-n, --tool-name <name>', '指定要测试的工具名称', 'pdd_list_skills')
      .action(async (options) => {
        const { createCLI } = await import('../lib/openclaw/cli-integration.js');
        const cli = createCLI();
        await cli.execute('test', options);
      })
  )
  .addCommand(
    new Command()
      .name('logs')
      .description('查看 OpenClaw 通信日志')
      .option('--tail', '持续跟踪输出')
      .option('-l, --limit <number>', '显示条数', '50')
      .action(async (options) => {
        const { createCLI } = await import('../lib/openclaw/cli-integration.js');
        const cli = createCLI();
        await cli.execute('logs', options);
      })
  );

// === dashboard 子命令 (VM-D001) ===
program
  .command('dashboard')
  .description('启动 PDD Web 可视化管理面板')
  .option('-p, --port <port>', '监听端口号', '3001')
  .option('--no-browser', '不自动打开浏览器')
  .option('--no-open', '不自动打开浏览器（别名）')
  .option('-r, --refresh <sec>', '自动刷新间隔(秒)', '30')
  .action(async (options) => {
    const { DashboardServer } = await import('../lib/vm/dashboard/server.js');
    const { PDDDataProvider } = await import('../lib/vm/data-provider.js');
    // 开启自动刷新：状态文件变化（pdd-stage 推进阶段）后 dashboard 自动同步，无需重启
    const dataProvider = new PDDDataProvider(process.cwd(), {
      autoRefresh: true,
      refreshInterval: parseInt(options.refresh, 10) * 1000
    });
    const server = new DashboardServer(dataProvider);
    await server.start(parseInt(options.port, 10), {
      open: !options.noBrowser && !options.noOpen,
      refreshInterval: parseInt(options.refresh, 10) * 1000
    });

    process.on('SIGINT', async () => {
      console.log(chalk.yellow('\n\n 正在关闭 Dashboard...'));
      await server.stop();
      process.exit(0);
    });
  });

// === tui 子命令 (VM-D002) ===
program
  .command('tui')
  .description('启动 PDD 终端可视化管理界面')
  .option('-r, --refresh <sec>', '自动刷新间隔(秒)', '5')
  .option('-t, --theme <theme>', '颜色主题', 'auto')  // auto/dark/light
  .action(async (options) => {
    const { TUIApp } = await import('../lib/vm/tui/tui.js');
    const app = new TUIApp(process.cwd(), {
      refresh: parseInt(options.refresh, 10),
      theme: options.theme
    });
    await app.start();
  });

// === version 子命令 ===
program
  .command('version')
  .description('显示 PDD-Skills 版本信息')
  .option('-v, --verbose', '显示详细信息（含最新版本检查）')
  .action(async (options) => {
    const version = await showVersion(options.verbose || false);
    if (!options.verbose) {
      console.log(chalk.green(`pdd-skills v${version}`));
    }
  });

// === vm 子命令组 (VM-D003) ===
const vmCmd = new Command()
  .name('vm')
  .description('PDD Visual Manager 状态查询命令');

vmCmd
  .command('status')
  .description('查看项目状态摘要')
  .option('--json', 'JSON格式输出')
  .action(async (options) => {
    const { PDDDataProvider } = await import('../lib/vm/data-provider.js');
    const provider = new PDDDataProvider(process.cwd());
    await provider.init();
    const summary = provider.getSummary();
    if (options.json) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      // 终端表格输出
      console.log(chalk.bold('\n📊 PDD 项目状态\n'));
      console.log(`   项目名: ${summary.name}`);
      console.log(`   总功能点: ${summary.totalFeatures}`);
      console.log(`   整体进度: ${summary.overallProgress}%`);
      console.log(`   平均质量分: ${summary.avgQualityScore}`);
      console.log(`   Token消耗: ${summary.totalTokens}`);
      console.log(`   平均迭代: ${summary.avgIterations}`);
      console.log(`\n   阶段分布:`);
      Object.entries(summary.stageDistribution || {}).forEach(([stage, count]) => {
        console.log(`     ${stage.padEnd(12)} ${count} 个功能点`);
      });
    }
  });

vmCmd
  .command('features')
  .description('列出所有功能点')
  .option('--stage <stage>', '按阶段筛选')
  .option('--json', 'JSON格式输出')
  .action(async (options) => {
    const { PDDDataProvider } = await import('../lib/vm/data-provider.js');
    const provider = new PDDDataProvider(process.cwd());
    await provider.init();
    let features = options.stage ? provider.getFeaturesByStage(options.stage) : provider.getFeatures();
    if (options.json) {
      console.log(JSON.stringify(features.map(f => f.toJSON()), null, 2));
    } else {
      console.log(chalk.bold(`\n📋 功能点列表 (${features.length}个)\n`));
      features.forEach((f, i) => {
        const stageColor = { prd:'magenta', extracted:'blue', spec:'green', implementing:'yellow', verifying:'red', done:'cyan' }[f.stage] || 'white';
        console.log(`   ${String(i+1).padStart(2)}. ${chalk[stageColor](f.name.padEnd(30))} [${f.stage.toUpperCase().padEnd(12)}] ${f.quality?.score ? chalk.bold(f.quality.score+'('+f.quality.grade+')') : '-'}  tok:${f.tokens?.used||0}`);
      });
    }
  });

vmCmd
  .command('export')
  .description('导出项目数据')
  .option('-f, --format <format>', '导出格式: json/md/csv', 'json')
  .option('-o, --output <path>', '输出路径')
  .action(async (options) => {
    const { PDDDataProvider } = await import('../lib/vm/data-provider.js');
    const fs = await import('fs');
    const path_mod = await import('path');
    const provider = new PDDDataProvider(process.cwd());
    await provider.init();
    let content = '';
    const ext = options.format;
    if (ext === 'json') content = provider.exportJSON({ mode: 'full' });
    else if (ext === 'md') content = provider.exportMarkdown();
    else if (ext === 'csv') content = provider.exportCSV();
    else { console.error(chalk.red(`不支持格式: ${ext}`)); return; }
    const outPath = options.output || `pdd-vm-export.${ext}`;
    fs.writeFileSync(outPath, content, 'utf-8');
    console.log(chalk.green(`✅ 已导出到: ${outPath} (${content.length} bytes)`));
  });

program.addCommand(vmCmd);

// === deps 子命令组 (依赖链感知引擎) ===
const depsCmd = new Command()
  .name('deps')
  .description('依赖链感知引擎 - 分析前后端依赖关系 / Dependency Chain Engine');

depsCmd
  .command('scan')
  .description('扫描项目文件关系 / Scan project file relationships')
  .option('-d, --dir <path>', '项目目录', '.')
  .option('--backend-dir <path>', '后端源码目录', 'src/main/java')
  .option('--frontend-api-dir <path>', '前端API目录', 'src/api')
  .option('--json', 'JSON格式输出')
  .action(async (options) => {
    const { DependencyChainEngine } = await import('../lib/dependency-chain/index.js');
    const engine = new DependencyChainEngine(options.dir, {
      backendDir: options.backendDir,
      frontendApiDir: options.frontendApiDir
    });
    const graph = await engine.scan();
    if (options.json) {
      console.log(engine.toJSON());
    } else {
      console.log(chalk.bold('\n🔗 依赖链扫描结果\n'));
      console.log(`   后端端点: ${graph.controllers.length}`);
      console.log(`   前端API调用: ${graph.frontendApis.length}`);
      console.log(`   状态映射: ${graph.statusMaps.length}`);
      console.log(`   依赖边: ${graph.edges.length}`);
      console.log(`\n   孤立API: ${engine.findOrphanedApis().length} (可能的PATTERN-R008)`);
      console.log(`   不完整状态映射: ${engine.findIncompleteStatusMaps().length} (可能的PATTERN-R011)`);
    }
  });

depsCmd
  .command('impact <file>')
  .description('分析修改某文件的影响范围 / Analyze impact of modifying a file')
  .option('-d, --dir <path>', '项目目录', '.')
  .action(async (file, options) => {
    const { DependencyChainEngine } = await import('../lib/dependency-chain/index.js');
    const engine = new DependencyChainEngine(options.dir);
    await engine.scan();
    const result = engine.analyzeImpact(file);
    console.log(chalk.bold(`\n📊 修改 ${file} 的影响分析\n`));
    if (result.impactedFiles.length === 0) {
      console.log(chalk.yellow('   未发现直接依赖关系'));
    } else {
      result.impactedFiles.forEach((item, i) => {
        console.log(`   ${i + 1}. ${chalk.cyan(item.file)}`);
        item.reasons.forEach(r => console.log(`      └── ${r}`));
      });
    }
    console.log(`\n   总影响文件数: ${result.totalImpacted}`);
  });

depsCmd
  .command('orphans')
  .description('查找孤立的前端API调用 / Find orphaned frontend API calls')
  .option('-d, --dir <path>', '项目目录', '.')
  .action(async (options) => {
    const { DependencyChainEngine } = await import('../lib/dependency-chain/index.js');
    const engine = new DependencyChainEngine(options.dir);
    await engine.scan();
    const orphans = engine.findOrphanedApis();
    console.log(chalk.bold(`\n⚠️ 孤立API调用 (可能的PATTERN-R008)\n`));
    if (orphans.length === 0) {
      console.log(chalk.green('   无孤立API，所有前端调用都有对应后端端点'));
    } else {
      orphans.forEach((api, i) => {
        console.log(`   ${i + 1}. ${chalk.red(api.url)} (${api.method})`);
        console.log(`      文件: ${api.file}:${api.line}`);
      });
    }
  });

program.addCommand(depsCmd);

// === contract 子命令 (契约自动发现引擎) ===
program
  .command('contract')
  .description('契约自动发现 - AST级前后端契约分析 / Contract Discovery - AST-level analysis')
  .option('-d, --dir <path>', '项目目录', '.')
  .option('--backend-dir <path>', '后端源码目录（默认由工程类型探测器给出）', null)
  .option('--frontend-api-dir <path>', '前端API目录', 'src/api')
  .option('-o, --output <path>', '输出报告路径')
  .option('--json', 'JSON格式输出')
  .action(async (options) => {
    const { ContractDiscovery } = await import('../lib/contract-discovery/index.js');
    const { detectProjectType } = await import('../lib/project-type/detector.js');

    // 工程类型探测：Java/Vue 工程保持 'src/main/java' 语义不变；
    // mixed 工程由探测器给出实际后端目录；Android 工程附加 Kotlin 契约产物。
    let backendDir = options.backendDir;
    let androidInfo = null;
    let iosInfo = null;
    try {
      const detected = await detectProjectType(options.dir);
      if (!options.backendDir && detected.type !== 'unknown') {
        backendDir = detected.javaBackendDir || 'src/main/java';
      }
      if (/^(android-|mixed)/.test(detected.type) && detected.androidDir) {
        androidInfo = detected;
      }
      if (/^(ios-|swift-package|mixed)/.test(detected.type) && detected.iosDir) {
        iosInfo = detected;
      }
    } catch { /* 探测失败不影响既有契约分析 */ }

    const discovery = new ContractDiscovery(options.dir, {
      backendDir: backendDir || 'src/main/java',
      frontendApiDir: options.frontendApiDir
    });
    const result = await discovery.analyze();

    // Android/mixed 工程：附加生成 Kotlin DTO + Retrofit 接口（§7.2 契约桥接）
    if (androidInfo && result.endpoints?.length > 0) {
      try {
        const { generate } = await import('../lib/android/contract-bridge/index.js');
        const pathMod = await import('path');
        const fsMod = (await import('fs-extra')).default;
        const androidRoot = pathMod.resolve(options.dir, pathMod.relative(options.dir, androidInfo.androidDir) || '.');
        // 序列化库配置读取（缺省 moshi）
        let serializer = 'moshi';
        try {
          const { loadConfig } = await import('../lib/utils/logger.js');
          const cfg = await loadConfig(pathMod.resolve(options.dir));
          serializer = cfg?.android?.serializer || 'moshi';
        } catch { /* 用默认值 */ }
        const generated = generate(result.endpoints, {
          serializer,
          namespace: `com.pdd.${pathMod.basename(androidRoot).replace(/[^a-z0-9]/gi, '').toLowerCase()}`
        });
        for (const file of generated.files) {
          const outPath = pathMod.join(androidRoot, file.path);
          await fsMod.ensureDir(pathMod.dirname(outPath));
          await fsMod.writeFile(outPath, file.content, 'utf-8');
        }
        if (!options.json) {
          const relRoot = pathMod.relative(pathMod.resolve(options.dir), androidRoot);
          console.log(chalk.green(`\n🤖 Android 契约产物: ${generated.summary.dtos} DTO / ${generated.summary.endpoints} 端点 → ${relRoot}/`));
          for (const file of generated.files) {
            console.log(chalk.gray(`   ${pathMod.join(relRoot, file.path)}`));
          }
        }
      } catch (e) {
        if (!options.json) console.log(chalk.yellow(`⚠ Android 契约产物生成失败: ${e.message}`));
      }
    }

    // iOS/mixed 工程：附加生成 Swift Codable + async throws Service 契约产物
    if (iosInfo && result.endpoints?.length > 0) {
      try {
        const { generate: generateSwift } = await import('../lib/ios/contract-bridge/index.js');
        const pathMod = await import('path');
        const fsMod = (await import('fs-extra')).default;
        const iosRoot = pathMod.resolve(options.dir, pathMod.relative(options.dir, iosInfo.iosDir) || '.');
        const generated = generateSwift(result.endpoints, {
          serviceName: `${pathMod.basename(iosRoot).replace(/[^a-zA-Z0-9]/g, '') || 'App'}APIService`
        });
        for (const file of generated.files) {
          const outPath = pathMod.join(iosRoot, file.path);
          await fsMod.ensureDir(pathMod.dirname(outPath));
          await fsMod.writeFile(outPath, file.content, 'utf-8');
        }
        if (!options.json) {
          const relRoot = pathMod.relative(pathMod.resolve(options.dir), iosRoot);
          console.log(chalk.green(`\n🍎 iOS 契约产物: ${generated.summary.dtos} DTO / ${generated.summary.endpoints} 端点 → ${relRoot}/`));
          for (const file of generated.files) {
            console.log(chalk.gray(`   ${pathMod.join(relRoot, file.path)}`));
          }
        }
      } catch (e) {
        if (!options.json) console.log(chalk.yellow(`⚠ iOS 契约产物生成失败: ${e.message}`));
      }
    }

    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      const report = discovery.generateContractReport();
      if (options.output) {
        const fs = await import('fs');
        fs.writeFileSync(options.output, report, 'utf-8');
        console.log(chalk.green(`\n✅ 契约报告已生成: ${options.output}`));
      } else {
        console.log(report);
      }
    }
  });

// === run-skill-script 子命令：技能脚本的可移植调用 ===
// `pdd init` 会把技能目录拍平复制到宿主技能目录（如 .trae/skills/<skill>/），
// SKILL.md 中硬编码的仓库路径 skills/<cat>/<skill>/scripts/x.js 在消费者项目中不可用，
// 统一经本命令定位：项目技能目录（.pdd/config.yaml ide.skills_dir 或 .trae/.claude/.cursor/.codex/.skills）
// → pdd 安装目录。脚本参数原样透传，退出码透传。
program
  .command('run-skill-script <skill> <script> [args...]')
  .description('运行技能自带脚本（自动在项目技能目录与 pdd 安装目录中定位，参数原样透传）')
  .allowUnknownOption()
  .action(async (skill, command, args) => {
    const { runSkillScript } = await import('../lib/run-skill-script.js');
    process.exitCode = await runSkillScript(process.cwd(), skill, command, args);
  });

// === assemble 子命令：CAG 上下文装配网关 CLI 接线（FP-TOKO-003/004/011） ===
// 把 lib/context-assembly 从"仅单测可达"变为 CLI 可达：阶段白名单收敛、Tier 0 预算红线
//（TIER_OVERFLOW 拒绝装配）、工件摘要化（digest → Tier 3）、报价单输出/落盘。
program
  .command('assemble')
  .description('CAG 上下文装配：产出 Tier 0/1/2/3 装配计划与报价单（manifest）')
  .requiredOption('--phase <phase>', '装配阶段（analysis/design/impl/review/verify）')
  .option('--session <id>', '会话 ID（Tier 1/2 不可逆并集按会话聚合；CLI 单进程内存态）', 'cli-default')
  .option('--family <family>', 'tokenizer family（FP-TOKO-001，缺省 openai）', 'openai')
  .option('--project-type <type>', '工程类型（提供时注入阶段白名单，FP-TOKO-011）')
  .option('--triggered <skills>', '触发命中的技能名，逗号分隔')
  .option('--tier2 <refs>', 'Tier 2 引用 "{skill}/{references/...}"，逗号分隔')
  .option('--artifact <spec>', '工件 ref=文件路径（经 FP-TOKO-004 摘要化后进 Tier 3），可与 --digest 配对多次逗号分隔')
  .option('--digest <profile>', 'Digest Profile（contract-report/health-report/route-table），--artifact 必配')
  .option('--plan-out <path>', '装配计划 JSON 落盘路径')
  .option('--manifest-out <path>', '报价单 JSON 落盘路径')
  .option('--json', 'stdout 输出完整 manifest JSON')
  .action(async (options) => {
    const { runAssembleCommand } = await import('../lib/assemble-cli.js');
    process.exitCode = await runAssembleCommand(options);
  });

program.parse();
