/**
 * Lifecycle Analyzer - iOS / SwiftUI 路由扫描与安全反模式审查
 *
 * scanRoutes(rootDir) → 页面/路由清单（对齐 lib/android/lifecycle-analyzer 与后端 controller-scanner）
 * audit(rootDir)      → 静态安全审查（force unwrap / Task.detached / @ObservedObject 误初始化 / 强引用 self / 硬编码密钥）
 */

import fs from 'fs-extra';
import path from 'path';
import { parseProject, stripComments } from '../swift-parser/index.js';

/**
 * 扫描 SwiftUI View 入口与 UIViewController 子类
 * @param {string} rootDir
 * @param {{root?: string}} options
 */
export async function scanRoutes(rootDir, options = {}) {
  const parsed = await parseProject(rootDir, options);
  const routes = [];

  for (const file of parsed) {
    const rel = path.relative(process.cwd(), file.path);
    for (const type of file.types) {
      if (!type.isView && !type.isViewController) continue;
      routes.push({
        route: type.name,
        componentType: type.isView ? 'swiftui-view' : 'uikit-vc',
        file: rel,
        line: type.line,
        lifecycleOwner: true
      });
    }
  }
  return routes;
}

/**
 * 静态安全与生命周期反模式审查
 *
 * 规则集：
 *  - TASK_DETACHED           滥用 Task.detached                        WARNING
 *  - OBSERVED_OBJECT_INIT    @ObservedObject 直接实例化（重绘丢状态）   ERROR
 *  - FORCE_TRY               生产代码使用 try!                          ERROR
 *  - FORCE_CAST              生产代码使用 as!                           WARNING
 *  - FORCE_UNWRAP            可疑强制解包（排除 != / !== / 字符串内）    WARNING
 *  - HARDCODED_SECRET        疑似硬编码 API Key / Token / Secret        ERROR
 *  - RETAIN_CYCLE_RISK       逃逸闭包内直接引用 self. 且缺 weak self    INFO
 *
 * @param {string} rootDir
 * @param {{root?: string}} options
 */
export async function audit(rootDir, options = {}) {
  const parsed = await parseProject(rootDir, options);
  const findings = [];

  for (const file of parsed) {
    let src;
    try {
      src = await fs.readFile(file.path, 'utf-8');
    } catch {
      continue;
    }
    const isTestFile = /Tests?\.swift$/i.test(file.path) || file.imports.includes('XCTest') || file.imports.includes('Testing');
    const noComments = stripComments(src);
    const lineAt = (idx) => noComments.slice(0, idx).split('\n').length;
    const rel = path.relative(process.cwd(), file.path);

    for (const m of noComments.matchAll(/\bTask\.detached\s*[({]/g)) {
      findings.push({
        file: rel,
        line: lineAt(m.index),
        rule: 'TASK_DETACHED',
        severity: 'warning',
        message: '使用了 Task.detached —— 默认会脱离结构化并发与 actor 隔离，请优先使用 Task { } 或 .task'
      });
    }

    for (const m of noComments.matchAll(/@ObservedObject\s+(?:private\s+|public\s+|internal\s+)?var\s+(\w+)\s*(?::\s*[\w<>]+)?\s*=\s*[\w.]+\s*\(/g)) {
      findings.push({
        file: rel,
        line: lineAt(m.index),
        rule: 'OBSERVED_OBJECT_INIT',
        severity: 'error',
        message: `@ObservedObject var ${m[1]} 直接在视图内实例化，重绘时可能重建丢失状态 —— 请改用 @StateObject 或 @State(@Observable)`
      });
    }

    if (!isTestFile) {
      for (const m of noComments.matchAll(/\btry!\s+/g)) {
        findings.push({
          file: rel,
          line: lineAt(m.index),
          rule: 'FORCE_TRY',
          severity: 'error',
          message: '生产代码使用了 try! —— 异常将直接导致闪退，请改为 do/catch 或 throws'
        });
      }

      for (const m of noComments.matchAll(/\bas!\s+\w+/g)) {
        findings.push({
          file: rel,
          line: lineAt(m.index),
          rule: 'FORCE_CAST',
          severity: 'warning',
          message: '生产代码使用了 as! 强制转型 —— 请改为 as? 并处理失败分支'
        });
      }

      // 可疑强制解包：标识符/右括号后紧跟单个 !（排除 !=、!== 以及行首 !bool）
      const noStrings = noComments.replace(/"(?:\\.|[^"\\])*"/g, s => ' '.repeat(s.length));
      for (const m of noStrings.matchAll(/([A-Za-z0-9_)\]])!(?![=!])/g)) {
        const before = noStrings.slice(Math.max(0, m.index - 8), m.index + 2);
        if (/\b(?:try|as)!/.test(before)) continue;
        findings.push({
          file: rel,
          line: lineAt(m.index),
          rule: 'FORCE_UNWRAP',
          severity: 'warning',
          message: '检测到强制解包 ! —— 生产代码建议改用 guard let / if let / ??'
        });
      }
    }

    for (const m of noComments.matchAll(/\b(?:apiKey|api_key|secret|accessToken|access_token)\s*[:=]\s*"([^"]{8,})"/gi)) {
      findings.push({
        file: rel,
        line: lineAt(m.index),
        rule: 'HARDCODED_SECRET',
        severity: 'error',
        message: '检测到疑似硬编码密钥或 Token —— 请改用服务端下发或 Keychain 安全存储'
      });
    }

    for (const m of noComments.matchAll(/\b(?:URLSession\.shared\.dataTask|NotificationCenter\.default\.addObserver|sink)\s*\(/g)) {
      // 跳过参数列表（支持嵌套括号）
      let i = m.index + m[0].length - 1;
      let pDepth = 0;
      for (; i < noComments.length && i < m.index + 500; i++) {
        if (noComments[i] === '(') pDepth++;
        else if (noComments[i] === ')') {
          pDepth--;
          if (pDepth === 0) { i++; break; }
        }
      }
      const rest = noComments.slice(i, i + 300);
      const braceMatch = rest.match(/^\s*\{([^}]{0,250})\}/);
      if (!braceMatch) continue;
      const body = braceMatch[1];
      if (/\bself\./.test(body) && !/\[(?:weak|unowned)\s+self\]/.test(body)) {
        findings.push({
          file: rel,
          line: lineAt(m.index),
          rule: 'RETAIN_CYCLE_RISK',
          severity: 'info',
          message: '异步回调闭包内引用了 self. 但未见 [weak self]，请确认是否存在循环引用风险'
        });
      }
    }
  }

  return findings;
}

export default { scanRoutes, audit };
