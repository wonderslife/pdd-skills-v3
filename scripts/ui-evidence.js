#!/usr/bin/env node
/**
 * scripts/ui-evidence.js - UI 渲染证据包生成（Phase 4）
 *
 * 产出（默认 ui/evidence/）：
 *   - manifest.json：断点覆盖、横向溢出、焦点顺序、before/after 接线保真
 *   - 截图：320 / 768 / 1440 / 1920 + iOS 390×844 + Android 412×915 + 1440@200% 缩放（需 Playwright）
 *
 * 降级：未安装 Playwright 时不报错退出，改为静态解析 HTML 输出证据清单并标记 renderer=static-fallback。
 *
 * 用法：
 *   node scripts/ui-evidence.js --page ui/prototypes/order-list.html --out ui/evidence
 *   node scripts/ui-evidence.js --page new.html --before old.html --kept ui/evidence/kept.json --out ui/evidence
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BREAKPOINTS = [
  { name: 'web-320', width: 320, height: 800, kind: 'web' },
  { name: 'web-768', width: 768, height: 1024, kind: 'web' },
  { name: 'web-1440', width: 1440, height: 900, kind: 'web' },
  { name: 'web-1920', width: 1920, height: 1080, kind: 'web' },
  { name: 'ios-390x844', width: 390, height: 844, kind: 'mobile' },
  { name: 'android-412x915', width: 412, height: 915, kind: 'mobile' }
];

const FOCUSABLE_RE = /<(?:a\b[^>]*href|button\b|input\b|select\b|textarea\b|[a-z-]+\b[^>]*tabindex="(?!-1))/gi;

/** 静态解析页面接线：链接 / 表单字段 / 事件处理器 */
export function analyzeWiring(html) {
  const src = String(html);
  const links = [...new Set([...src.matchAll(/href=["']([^"'#][^"']*)["']/g)].map(m => m[1]))];
  const fields = [];
  for (const m of src.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
    const tag = m[0];
    const id = tag.match(/\b(?:name|id|data-field|data-copy-key)=["']([^"']+)["']/i);
    fields.push(id ? `${m[0].match(/^<(\w+)/i)[1].toLowerCase()}:${id[1]}` : tag.replace(/\s+/g, ' ').slice(0, 60));
  }
  const handlerCount = (src.match(/@click=|onclick=|onClick=|addEventListener\(|v-on:click|data-action=/g) || []).length;
  const focusables = (src.match(FOCUSABLE_RE) || []).length;
  return {
    links,
    fields: [...new Set(fields)],
    handlerCount,
    focusableCount: focusables
  };
}

/** 接线保真：before/kept 中的链接、字段、handler 数量不得丢失 */
export function checkFidelity({ beforeHtml, keptSpec, afterHtml }) {
  const after = analyzeWiring(afterHtml);
  const lost = [];
  let expectedLinks = [];
  let expectedFields = [];
  let expectedHandlers = null;

  if (beforeHtml) {
    const before = analyzeWiring(beforeHtml);
    expectedLinks = before.links;
    expectedFields = before.fields;
    expectedHandlers = before.handlerCount;
  }
  if (keptSpec && typeof keptSpec === 'object') {
    if (Array.isArray(keptSpec.links)) expectedLinks = [...new Set([...expectedLinks, ...keptSpec.links])];
    if (Array.isArray(keptSpec.fields)) expectedFields = [...new Set([...expectedFields, ...keptSpec.fields])];
    if (typeof keptSpec.handlers === 'number') expectedHandlers = Math.max(expectedHandlers ?? 0, keptSpec.handlers);
  }

  for (const l of expectedLinks) {
    if (!after.links.includes(l)) lost.push({ type: 'link', value: l });
  }
  for (const f of expectedFields) {
    if (!after.fields.includes(f)) lost.push({ type: 'field', value: f });
  }
  if (expectedHandlers !== null && after.handlerCount < expectedHandlers) {
    lost.push({ type: 'handler', value: `before=${expectedHandlers}, after=${after.handlerCount}` });
  }
  return {
    checked: { links: expectedLinks.length, fields: expectedFields.length, handlers: expectedHandlers ?? 0 },
    after,
    lost,
    lostCount: lost.length,
    ok: lost.length === 0
  };
}

async function tryPlaywright() {
  try {
    const pw = await import('playwright');
    return pw.chromium || pw.default?.chromium || null;
  } catch {
    return null;
  }
}

/**
 * @param {{ pagePath: string, outDir?: string, beforePath?: string, keptPath?: string }} options
 */
export async function generateEvidence({
  pagePath,
  outDir = 'ui/evidence',
  beforePath,
  keptPath
} = {}) {
  if (!pagePath || !existsSync(pagePath)) {
    throw new Error(`页面不存在: ${pagePath}`);
  }
  const html = readFileSync(pagePath, 'utf8');
  const warnings = [];
  const shots = [];
  const overflows = {};
  let focusOrder = [];
  let renderer = 'static-fallback';

  mkdirSync(outDir, { recursive: true });
  const pageUrl = pathToFileURL(path.resolve(pagePath)).href;
  const chromium = await tryPlaywright();

  if (!chromium) {
    warnings.push('未安装 playwright：跳过截图与运行时焦点走查，已降级为静态证据清单');
  } else {
    let browser;
    try {
      browser = await chromium.launch();
      renderer = 'playwright';
      for (const bp of BREAKPOINTS) {
        const page = await browser.newPage({ viewport: { width: bp.width, height: bp.height } });
        await page.goto(pageUrl, { waitUntil: 'load' });
        overflows[bp.name] = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth
        );
        const shotPath = path.join(outDir, `${bp.name}.png`);
        await page.screenshot({ path: shotPath, fullPage: true });
        shots.push({ breakpoint: bp.name, path: shotPath, width: bp.width, height: bp.height, kind: bp.kind });
        if (bp.name === 'web-1440') {
          focusOrder = await page.evaluate(() => {
            const sel = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
            return Array.from(document.querySelectorAll(sel)).map((el, i) => ({
              order: i + 1,
              tag: el.tagName.toLowerCase(),
              text: (el.getAttribute('data-copy-key') || el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40),
              visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
            }));
          });
        }
        await page.close();
      }
      // 200% 缩放
      const zoomPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await zoomPage.goto(pageUrl, { waitUntil: 'load' });
      await zoomPage.evaluate(() => { document.documentElement.style.zoom = '2'; });
      overflows['web-1440-zoom200'] = await zoomPage.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      const zoomShot = path.join(outDir, 'web-1440-zoom200.png');
      await zoomPage.screenshot({ path: zoomShot, fullPage: true });
      shots.push({ breakpoint: 'web-1440-zoom200', path: zoomShot, width: 1440, height: 900, kind: 'web', zoom: '200%' });
      await zoomPage.close();
      await browser.close();
    } catch (e) {
      warnings.push(`Playwright 渲染失败，降级为静态证据清单: ${e.message}`);
      renderer = 'static-fallback';
      if (browser) { try { await browser.close(); } catch { /* ignore */ } }
    }
  }

  if (renderer === 'static-fallback') {
    const wiring = analyzeWiring(html);
    focusOrder = Array.from({ length: wiring.focusableCount }, (_, i) => ({
      order: i + 1, tag: 'static', text: '', visible: true
    }));
    for (const bp of BREAKPOINTS) overflows[bp.name] = null;
    overflows['web-1440-zoom200'] = null;
  }

  let fidelity = null;
  if (beforePath || keptPath) {
    const beforeHtml = beforePath && existsSync(beforePath) ? readFileSync(beforePath, 'utf8') : null;
    const keptSpec = keptPath && existsSync(keptPath) ? JSON.parse(readFileSync(keptPath, 'utf8')) : null;
    fidelity = checkFidelity({ beforeHtml, keptSpec, afterHtml: html });
  }

  const manifest = {
    page: pagePath,
    generatedAt: new Date().toISOString(),
    renderer,
    breakpoints: BREAKPOINTS,
    screenshots: shots,
    overflows,
    focusOrder,
    fidelity,
    warnings
  };
  const manifestPath = path.join(outDir, 'manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  return { manifestPath, manifest };
}

function parseArgs(argv) {
  const opts = { pagePath: undefined, outDir: 'ui/evidence', beforePath: undefined, keptPath: undefined };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--page' && argv[i + 1]) opts.pagePath = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) opts.outDir = argv[++i];
    else if (argv[i] === '--before' && argv[i + 1]) opts.beforePath = argv[++i];
    else if (argv[i] === '--kept' && argv[i + 1]) opts.keptPath = argv[++i];
  }
  return opts;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const opts = parseArgs(process.argv.slice(2));
  try {
    const res = await generateEvidence(opts);
    console.log(JSON.stringify(res.manifest, null, 2));
    process.exit(res.manifest.fidelity && !res.manifest.fidelity.ok ? 1 : 0);
  } catch (e) {
    console.error(`[ui-evidence] ${e.message}`);
    process.exit(2);
  }
}
