#!/usr/bin/env node
/**
 * gen-prototype-shell.js - 生成支持 Web / iOS / Android 视口切换与四态切换的单文件 HTML 原型骨架
 *
 * 用法:
 *   pdd run-skill-script pdd-ui-prototype scripts/gen-prototype-shell.js --title "订单列表" --design ui/DESIGN.md --out ui/prototypes/order-list.html
 */

import fs from 'fs-extra';
import path from 'path';
import { pathToFileURL } from 'url';
import { parseFrontMatter, generateCssTokens } from '../../pdd-ui-tokens/scripts/export-tokens.js';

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

export async function generatePrototypeShell({
  title = 'PDD 页面原型',
  designPath = 'ui/DESIGN.md',
  outPath = 'ui/prototypes/preview.html'
} = {}) {
  let cssVars = DEFAULT_CSS_VARS;
  if (designPath && fs.existsSync(designPath)) {
    const md = await fs.readFile(designPath, 'utf-8');
    const tokens = parseFrontMatter(md);
    if (tokens && Object.keys(tokens).length > 0) {
      cssVars = generateCssTokens(tokens);
    }
  }

  const safeTitle = escapeHtml(title);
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
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif;
      background: #ECEFF4;
      color: var(--color-ink, #1D2129);
    }
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;
      padding: 10px 16px; background: #1D2129; color: #FFF;
    }
    .group { display: flex; gap: 6px; align-items: center; }
    .btn {
      padding: 6px 12px; border: 1px solid #4E5969; border-radius: 6px;
      background: transparent; color: #FFF; cursor: pointer; font-size: 13px;
    }
    .btn.active { background: var(--color-primary, #165DFF); border-color: var(--color-primary, #165DFF); }
    .stage { display: flex; justify-content: center; padding: 24px 16px 48px; }
    .viewport {
      background: var(--color-canvas, #F5F7FA);
      border: 1px solid var(--color-hairline, #E5E6EB);
      box-shadow: 0 12px 32px rgba(0,0,0,0.08);
      overflow: hidden; transition: width 0.2s ease, border-radius 0.2s ease;
    }
    .viewport[data-device="web"] { width: min(1280px, 100%); min-height: 720px; border-radius: 8px; }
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
    .primary-btn {
      min-height: 44px; padding: 10px 18px; border: none;
      border-radius: var(--radius-sm, 4px);
      background: var(--color-primary, #165DFF); color: #FFF; font-weight: 600; cursor: pointer;
    }
    .state-panel { display: none; }
    .state-panel.active { display: block; }
    .muted { color: var(--color-ink-subtle, #4E5969); font-size: 14px; }
  </style>
</head>
<body>
  <header class="toolbar">
    <strong>${safeTitle}</strong>
    <div class="group" aria-label="设备切换">
      <button class="btn active" data-set-device="web">Web 1280</button>
      <button class="btn" data-set-device="ios">iOS 390×844</button>
      <button class="btn" data-set-device="android">Android 412×915</button>
    </div>
    <div class="group" aria-label="状态切换">
      <button class="btn active" data-set-state="normal">Normal</button>
      <button class="btn" data-set-state="loading">Loading</button>
      <button class="btn" data-set-state="empty">Empty</button>
      <button class="btn" data-set-state="error">Error</button>
    </div>
  </header>
  <main class="stage">
    <section id="viewport" class="viewport" data-device="web">
      <div class="safe-area">
        <div class="state-panel active" data-state="normal">
          <div class="card">
            <h2 style="margin-top:0">${safeTitle}</h2>
            <p class="muted">在此填充 PRD 第 4 章对应的字段、列表项与交互动作。</p>
            <button class="primary-btn" type="button">主操作（≥44px 热区）</button>
          </div>
        </div>
        <div class="state-panel" data-state="loading"><div class="card"><p class="muted">加载中骨架屏占位...</p></div></div>
        <div class="state-panel" data-state="empty"><div class="card"><p class="muted">暂无数据，点击引导新建。</p></div></div>
        <div class="state-panel" data-state="error"><div class="card"><p style="color:var(--color-state-rejected,#F53F3F)">加载失败，请重试。</p></div></div>
      </div>
    </section>
  </main>
  <script>
    const viewport = document.getElementById('viewport');
    document.querySelectorAll('[data-set-device]').forEach(btn => {
      btn.addEventListener('click', () => {
        viewport.dataset.device = btn.dataset.setDevice;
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
  return { outPath, usedDesignFile: fs.existsSync(designPath) };
}

function parseArgs(argv) {
  const opts = { title: 'PDD 页面原型', designPath: 'ui/DESIGN.md', outPath: 'ui/prototypes/preview.html' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--title' && argv[i + 1]) opts.title = argv[++i];
    else if (argv[i] === '--design' && argv[i + 1]) opts.designPath = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) opts.outPath = argv[++i];
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const res = await generatePrototypeShell(parseArgs(process.argv.slice(2)));
  console.log(JSON.stringify(res, null, 2));
}
