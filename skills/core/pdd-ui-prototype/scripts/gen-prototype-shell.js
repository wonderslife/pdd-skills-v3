#!/usr/bin/env node
/**
 * gen-prototype-shell.js - 生成支持 Web / iOS / Android 视口切换、三端并排对比与四态切换的单文件 HTML 原型骨架
 *
 * 用法:
 *   pdd run-skill-script pdd-ui-prototype scripts/gen-prototype-shell.js --title "订单列表" --design ui/DESIGN.md --out ui/prototypes/order-list.html
 *
 * 3.7.0 增强：
 *   - 三端并排对比视图（同屏三视口，data-mode="all"），带 token parity 标注
 *   - 每个状态面板带 data-copy-key，供 scripts/ui-parity-check.js 校验三端文案键覆盖
 *   - 内置 :focus-visible 与 prefers-reduced-motion 合规样式
 */

import fs from 'fs-extra';
import path from 'path';
import { pathToFileURL } from 'url';
import {
  parseFrontMatter,
  generateCssTokens,
  verifyTokenParity
} from '../../pdd-ui-tokens/scripts/export-tokens.js';

const DEFAULT_CSS_VARS = `:root {
  --color-primary: #165DFF;
  --color-canvas: #F5F7FA;
  --color-surface-1: #FFFFFF;
  --color-hairline: #E5E6EB;
  --color-ink: #1D2129;
  --color-ink-subtle: #4E5969;
  --color-state-approved: #00B42A;
  --color-state-rejected: #F53F3F;
  --spacing-sm: 8px;
  --spacing-md: 12px;
  --spacing-lg: 16px;
  --radius-sm: 4px;
  --radius-md: 8px;
}`;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderViewport(device, label, title) {
  const safeTitle = escapeHtml(title);
  return `      <section class="viewport" data-device="${device}" aria-label="${label}">
        <div class="safe-area">
          <div class="state-panel active" data-state="normal">
            <div class="card">
              <h2 class="panel-title" data-copy-key="normal.title">${safeTitle}</h2>
              <p class="muted" data-copy-key="normal.hint">在此填充业务字段、列表项与交互动作。</p>
              <button class="primary-btn" type="button" data-copy-key="normal.cta">主操作（≥44px 热区）</button>
            </div>
          </div>
          <div class="state-panel" data-state="loading"><div class="card"><p class="muted" data-copy-key="loading.hint">加载中骨架屏占位...</p></div></div>
          <div class="state-panel" data-state="empty"><div class="card"><p class="muted" data-copy-key="empty.hint">暂无数据，点击引导新建。</p></div></div>
          <div class="state-panel" data-state="error"><div class="card"><p class="error-text" data-copy-key="error.hint">加载失败，请重试。</p></div></div>
        </div>
      </section>`;
}

export async function generatePrototypeShell({
  title = 'PDD 页面原型',
  designPath = 'ui/DESIGN.md',
  outPath = 'ui/prototypes/preview.html',
  defaultDevice = 'all'
} = {}) {
  let cssVars = DEFAULT_CSS_VARS;
  let tokens = {};
  if (designPath && fs.existsSync(designPath)) {
    const md = await fs.readFile(designPath, 'utf-8');
    tokens = parseFrontMatter(md);
    if (tokens && Object.keys(tokens).length > 0) {
      cssVars = generateCssTokens(tokens);
    }
  }
  const parity = verifyTokenParity(tokens);
  const parityPercent = Math.round(parity.parity * 10000) / 100;
  const safeTitle = escapeHtml(title);
  const mode = defaultDevice === 'all' ? 'all' : 'single';
  const webActive = mode === 'single' ? ' active' : '';
  const allActive = mode === 'all' ? ' active' : '';

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} - 多端原型预览</title>
  <style>
${cssVars}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", sans-serif;
      background: #ECEFF4;
      color: var(--color-ink, #1D2129);
    }
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;
      padding: 10px 16px; background: #1D2129; color: #FFF;
    }
    .group { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .btn {
      min-height: 32px;
      padding: 6px 12px; border: 1px solid #4E5969; border-radius: 6px;
      background: transparent; color: #FFF; cursor: pointer; font-size: 13px;
    }
    .btn.active { background: var(--color-primary, #165DFF); border-color: var(--color-primary, #165DFF); }
    .btn:focus-visible, .primary-btn:focus-visible { outline: 2px solid var(--color-primary, #165DFF); outline-offset: 2px; }
    .parity-badge {
      padding: 4px 10px; border-radius: 999px; font-size: 12px;
      background: rgba(255, 255, 255, 0.14); color: #FFF;
    }
    .stage { display: flex; justify-content: center; padding: 24px 16px 48px; }
    .compare-grid {
      display: flex; flex-wrap: wrap; gap: 24px; justify-content: center; align-items: flex-start;
      width: 100%;
    }
    .compare-grid[data-mode="single"] .viewport { display: none; }
    .compare-grid[data-mode="single"] .viewport.active { display: block; }
    .viewport {
      background: var(--color-canvas, #F5F7FA);
      border: 1px solid var(--color-hairline, #E5E6EB);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      overflow: hidden; transition: width 0.2s ease, border-radius 0.2s ease;
    }
    .viewport[data-device="web"] { width: min(1280px, 100%); min-height: 720px; border-radius: 8px; }
    .compare-grid[data-mode="all"] .viewport[data-device="web"] { width: min(760px, 100%); }
    .viewport[data-device="ios"] { width: 390px; min-height: 844px; border-radius: 40px; border: 10px solid #111827; }
    .viewport[data-device="android"] { width: 412px; min-height: 915px; border-radius: 28px; border: 10px solid #1F2937; }
    .safe-area { padding: 16px; }
    .viewport[data-device="ios"] .safe-area { padding: 28px 16px 34px; }
    .viewport[data-device="android"] .safe-area { padding: 24px 16px 24px; }
    .card {
      background: var(--color-surface-1, #FFFFFF);
      border: 1px solid var(--color-hairline, #E5E6EB);
      border-radius: var(--radius-md, 8px);
      padding: var(--spacing-lg, 16px);
      margin-bottom: var(--spacing-md, 12px);
    }
    .panel-title { margin-top: 0; }
    .primary-btn {
      min-height: 44px; padding: 10px 18px; border: none;
      border-radius: var(--radius-sm, 4px);
      background: var(--color-primary, #165DFF); color: #FFF; font-weight: 600; cursor: pointer;
    }
    .state-panel { display: none; }
    .state-panel.active { display: block; }
    .muted { color: var(--color-ink-subtle, #4E5969); font-size: 14px; }
    .error-text { color: var(--color-state-rejected, #F53F3F); }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
</head>
<body>
  <header class="toolbar">
    <strong>${safeTitle}</strong>
    <div class="group" aria-label="设备切换">
      <button class="btn${allActive}" data-set-device="all" type="button">三端并排</button>
      <button class="btn${webActive}" data-set-device="web" type="button">Web 1280</button>
      <button class="btn" data-set-device="ios" type="button">iOS 390×844</button>
      <button class="btn" data-set-device="android" type="button">Android 412×915</button>
    </div>
    <div class="group" aria-label="状态切换">
      <button class="btn active" data-set-state="normal" type="button">Normal</button>
      <button class="btn" data-set-state="loading" type="button">Loading</button>
      <button class="btn" data-set-state="empty" type="button">Empty</button>
      <button class="btn" data-set-state="error" type="button">Error</button>
    </div>
    <span class="parity-badge" data-parity="${parityPercent}%">Token parity ${parityPercent}%</span>
  </header>
  <main class="stage">
    <div id="compare-grid" class="compare-grid" data-mode="${mode}">
${renderViewport('web', 'Web 1280 视口', title)}
${renderViewport('ios', 'iOS 390×844 视口', title)}
${renderViewport('android', 'Android 412×915 视口', title)}
    </div>
  </main>
  <script>
    const grid = document.getElementById('compare-grid');
    const viewports = Array.from(document.querySelectorAll('.viewport'));
    document.querySelectorAll('[data-set-device]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.setDevice;
        if (target === 'all') {
          grid.dataset.mode = 'all';
          viewports.forEach(v => v.classList.add('active'));
        } else {
          grid.dataset.mode = 'single';
          viewports.forEach(v => v.classList.toggle('active', v.dataset.device === target));
        }
        document.querySelectorAll('[data-set-device]').forEach(b => b.classList.toggle('active', b === btn));
      });
    });
    document.querySelectorAll('[data-set-state]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.setState;
        document.querySelectorAll('[data-state]').forEach(p => p.classList.toggle('active', p.dataset.state === target));
        document.querySelectorAll('[data-set-state]').forEach(b => b.classList.toggle('active', b === btn));
      });
    });
  </script>
</body>
</html>
`;

  await fs.ensureDir(path.dirname(outPath));
  await fs.writeFile(outPath, html, 'utf-8');
  return {
    outPath,
    usedDesignFile: fs.existsSync(designPath),
    defaultDevice: mode === 'all' ? 'all' : 'web',
    parity
  };
}

function parseArgs(argv) {
  const opts = { title: 'PDD 页面原型', designPath: 'ui/DESIGN.md', outPath: 'ui/prototypes/preview.html', defaultDevice: 'all' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--title' && argv[i + 1]) opts.title = argv[++i];
    else if (argv[i] === '--design' && argv[i + 1]) opts.designPath = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) opts.outPath = argv[++i];
    else if (argv[i] === '--device' && argv[i + 1]) opts.defaultDevice = argv[++i];
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const res = await generatePrototypeShell(parseArgs(process.argv.slice(2)));
  console.log(JSON.stringify(res, null, 2));
}
