#!/usr/bin/env node
/**
 * Verify every standalone website over a local HTTP server and offline via file://.
 *
 * Requirements:
 *   npm --prefix tools install
 *   tools/node_modules/.bin/playwright install chromium
 *
 * Usage:
 *   node tools/verify_sites.mjs
 *   node tools/verify_sites.mjs --slug kbnk,payload
 *   node tools/verify_sites.mjs --slug sstr --out /tmp/verify-sstr --screenshots
 *   node tools/verify_sites.mjs --no-offline
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
};
const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

function usage() {
  console.log(`Usage: node tools/verify_sites.mjs [options]

Options:
  --slug <a,b>       Only verify these slugs (repeatable; default: all built sites)
  --out <dir>        Write verify-sites.json (and screenshots with --screenshots)
  --screenshots      Save one desktop screenshot per site into --out (requires --out)
  --no-offline       Skip the offline file:// check
  --help             Show this help

Requirements:
  npm --prefix tools install
  tools/node_modules/.bin/playwright install chromium`);
}

function parseArgs(argv) {
  const options = { slugs: new Set(), out: null, screenshots: false, offline: true };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      usage();
      process.exit(0);
    } else if (arg === '--slug') {
      const value = argv[index + 1];
      if (!value) throw new Error('--slug requires a value');
      index += 1;
      for (const slug of value.split(',').map((item) => item.trim()).filter(Boolean)) options.slugs.add(slug);
    } else if (arg === '--out') {
      const value = argv[index + 1];
      if (!value) throw new Error('--out requires a directory');
      index += 1;
      options.out = path.resolve(value);
    } else if (arg === '--screenshots') {
      options.screenshots = true;
    } else if (arg === '--no-offline') {
      options.offline = false;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (options.screenshots && !options.out) throw new Error('--screenshots requires --out <dir>');
  return options;
}

function startServer(root) {
  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://127.0.0.1').pathname);
    } catch {
      response.writeHead(400).end('bad request');
      return;
    }
    let file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (file !== root && !file.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (!path.extname(pathname)) file = path.join(root, 'index.html');
      else {
        response.writeHead(404).end('not found');
        return;
      }
    }
    response.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('failed to resolve local server address'));
        return;
      }
      resolve({ server, url: `http://127.0.0.1:${address.port}/` });
    });
  });
}

function closeServer(server) {
  return new Promise((resolve) => server.close(() => resolve()));
}

function attachDiagnostics(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 300));
  });
  page.on('pageerror', (error) => pageErrors.push(String(error).slice(0, 300)));
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.url().slice(0, 200)} :: ${request.failure()?.errorText ?? 'failed'}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(`HTTP ${response.status()} ${response.url().slice(0, 200)}`);
  });
  return {
    consoleErrors: () => [...new Set(consoleErrors)],
    pageErrors: () => [...new Set(pageErrors)],
    failedRequests: () => [...new Set(failedRequests)],
  };
}

async function measureHttpPage(browser, url, viewport, screenshotPath) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const diagnostics = attachDiagnostics(page);
  let navigationError = null;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  } catch (error) {
    navigationError = String(error).slice(0, 300);
  }
  await page.waitForTimeout(2000);
  let metrics = {
    scrollHeight: 0,
    clientWidth: 0,
    horizontalOverflow: 0,
    textLength: 0,
    rootChildren: 0,
  };
  if (!navigationError) {
    try {
      metrics = await page.evaluate(() => {
        const documentElement = document.documentElement;
        const bodyText = (document.body?.innerText ?? '').trim();
        return {
          scrollHeight: documentElement.scrollHeight,
          clientWidth: documentElement.clientWidth,
          horizontalOverflow: documentElement.scrollWidth - documentElement.clientWidth,
          textLength: bodyText.length,
          rootChildren: document.getElementById('root')?.children.length ?? 0,
        };
      });
    } catch (error) {
      navigationError = String(error).slice(0, 300);
    }
  }
  if (screenshotPath) {
    await page.screenshot({ path: screenshotPath, fullPage: false, timeout: 60000 }).catch(() => undefined);
  }
  await context.close();
  return {
    ...metrics,
    consoleErrors: diagnostics.consoleErrors(),
    pageErrors: diagnostics.pageErrors(),
    failedRequests: diagnostics.failedRequests(),
    navigationError,
  };
}

async function measureOffline(browser, siteDir) {
  const context = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const diagnostics = attachDiagnostics(page);
  const externalRequests = [];
  page.on('request', (request) => {
    if (/^https?:/i.test(request.url())) externalRequests.push(request.url().slice(0, 200));
  });
  let navigationError = null;
  try {
    await page.goto(pathToFileURL(path.join(siteDir, 'index.html')).href, { waitUntil: 'load', timeout: 60000 });
  } catch (error) {
    navigationError = String(error).slice(0, 300);
  }
  await page.waitForTimeout(2000);
  let metrics = {
    roots: 0,
    textLength: 0,
    images: 0,
    brokenImgsAboveFold: 0,
  };
  if (!navigationError) {
    try {
      metrics = await page.evaluate(() => {
        const images = Array.from(document.images);
        const brokenAboveFold = images.filter((image) => {
          if (image.complete && image.naturalWidth > 0) return false;
          const rect = image.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
        }).length;
        return {
          roots: document.getElementById('root')?.children.length ?? 0,
          textLength: (document.body?.innerText ?? '').trim().length,
          images: images.length,
          brokenImgsAboveFold: brokenAboveFold,
        };
      });
    } catch (error) {
      navigationError = String(error).slice(0, 300);
    }
  }
  await context.close();
  return {
    ...metrics,
    externalRequests: [...new Set(externalRequests)],
    consoleErrors: diagnostics.consoleErrors(),
    pageErrors: diagnostics.pageErrors(),
    failures: diagnostics.failedRequests(),
    navigationError,
  };
}

function httpOk(desktop, mobile) {
  return (
    !desktop.navigationError &&
    desktop.rootChildren > 0 &&
    desktop.textLength > 200 &&
    desktop.horizontalOverflow <= 2 &&
    desktop.consoleErrors.length === 0 &&
    desktop.pageErrors.length === 0 &&
    desktop.failedRequests.length === 0 &&
    !mobile.navigationError &&
    mobile.rootChildren > 0 &&
    mobile.textLength > 0 &&
    mobile.consoleErrors.length === 0 &&
    mobile.pageErrors.length === 0 &&
    mobile.failedRequests.length === 0
  );
}

function offlineOk(result) {
  return (
    !result.navigationError &&
    result.roots > 0 &&
    result.textLength > 0 &&
    result.externalRequests.length === 0 &&
    result.failures.length === 0 &&
    result.consoleErrors.length === 0 &&
    result.pageErrors.length === 0 &&
    result.brokenImgsAboveFold === 0
  );
}

function printReport(report) {
  const header = `${'slug'.padEnd(13)} ${'http'.padEnd(6)} ${'file'.padEnd(6)} ${'desktopH'.padStart(8)} ${'text'.padStart(6)} ${'fileTxt'.padStart(7)} ${'errors'.padStart(6)}`;
  console.log(header);
  console.log('-'.repeat(header.length));
  for (const site of report.sites) {
    const desktop = site.http?.desktop ?? {};
    const file = site.file ?? {};
    const errorCount =
      (site.http?.desktop?.consoleErrors?.length ?? 0) +
      (site.http?.desktop?.pageErrors?.length ?? 0) +
      (site.http?.desktop?.failedRequests?.length ?? 0) +
      (site.http?.mobile?.consoleErrors?.length ?? 0) +
      (site.http?.mobile?.pageErrors?.length ?? 0) +
      (site.http?.mobile?.failedRequests?.length ?? 0) +
      (file.consoleErrors?.length ?? 0) +
      (file.pageErrors?.length ?? 0) +
      (file.failures?.length ?? 0);
    console.log(
      `${site.slug.padEnd(13)} ${(site.http ? (site.http.ok ? 'ok' : 'FAIL') : '-').padEnd(6)} ${(site.file ? (site.file.ok ? 'ok' : 'FAIL') : '-').padEnd(6)} ${String(desktop.scrollHeight ?? '-').padStart(8)} ${String(desktop.textLength ?? '-').padStart(6)} ${String(file.textLength ?? '-').padStart(7)} ${String(errorCount).padStart(6)}`,
    );
  }
  console.log('-'.repeat(header.length));
  console.log(`Passed ${report.summary.passed}/${report.summary.total} sites; failed: ${report.summary.failedSlugs.join(', ') || 'none'}`);
  for (const site of report.sites) {
    if (site.ok) continue;
    const problems = [];
    if (site.http && !site.http.ok) {
      const desktop = site.http.desktop ?? {};
      const mobile = site.http.mobile ?? {};
      if (desktop.navigationError) problems.push(`http desktop nav: ${desktop.navigationError}`);
      if (mobile.navigationError) problems.push(`http mobile nav: ${mobile.navigationError}`);
      if ((desktop.textLength ?? 0) <= 200) problems.push(`http text=${desktop.textLength ?? 0}`);
      if ((desktop.horizontalOverflow ?? 0) > 2) problems.push(`http overflowX=${desktop.horizontalOverflow}`);
      if (desktop.consoleErrors?.length) problems.push(`http console=${desktop.consoleErrors.length}`);
      if (desktop.pageErrors?.length) problems.push(`http pageErrors=${desktop.pageErrors.length}`);
      if (desktop.failedRequests?.length) problems.push(`http failed=${desktop.failedRequests.length}`);
      if (mobile.consoleErrors?.length || mobile.pageErrors?.length || mobile.failedRequests?.length) {
        problems.push('http mobile errors');
      }
    }
    if (site.file && !site.file.ok) {
      if (site.file.navigationError) problems.push(`file nav: ${site.file.navigationError}`);
      if ((site.file.roots ?? 0) <= 0) problems.push('file roots=0');
      if ((site.file.textLength ?? 0) <= 0) problems.push('file text=0');
      if (site.file.externalRequests?.length) problems.push(`file external=${site.file.externalRequests.length}`);
      if (site.file.failures?.length) problems.push(`file failures=${site.file.failures.length}`);
      if (site.file.consoleErrors?.length) problems.push(`file console=${site.file.consoleErrors.length}`);
      if (site.file.pageErrors?.length) problems.push(`file pageErrors=${site.file.pageErrors.length}`);
      if ((site.file.brokenImgsAboveFold ?? 0) > 0) problems.push(`file brokenImgs=${site.file.brokenImgsAboveFold}`);
    }
    console.log(`  ${site.slug}: ${problems.join('; ') || 'failed'}`);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'manifest.json'), 'utf8'));
  const built = (manifest.websites ?? []).filter((entry) => entry.status === 'built');
  if (options.slugs.size > 0) {
    const known = new Set(built.map((entry) => entry.slug));
    const unknown = [...options.slugs].filter((slug) => !known.has(slug));
    if (unknown.length > 0) throw new Error(`unknown or unavailable slug(s): ${unknown.join(', ')}`);
  }
  const selected = options.slugs.size > 0 ? built.filter((entry) => options.slugs.has(entry.slug)) : built;
  if (options.out) fs.mkdirSync(options.out, { recursive: true });

  const browser = await chromium.launch({
    args: ['--no-sandbox', '--allow-file-access-from-files'],
  });
  const report = {
    generatedAt: new Date().toISOString(),
    viewports: VIEWPORTS,
    sites: [],
    summary: { total: 0, passed: 0, failed: 0, failedSlugs: [] },
  };
  try {
    for (const entry of selected) {
      const slug = entry.slug;
      const siteDir = path.join(REPO_ROOT, 'websites', slug);
      if (!fs.existsSync(path.join(siteDir, 'index.html'))) {
        report.sites.push({ slug, ok: false, error: 'websites/<slug>/index.html missing' });
        console.log(`FAIL ${slug}: websites/${slug}/index.html missing`);
        continue;
      }
      const { server, url } = await startServer(siteDir);
      let desktop;
      let mobile;
      try {
        desktop = await measureHttpPage(
          browser,
          url,
          VIEWPORTS.desktop,
          options.screenshots && options.out ? path.join(options.out, `${slug}-desktop.png`) : null,
        );
        mobile = await measureHttpPage(browser, url, VIEWPORTS.mobile, null);
      } finally {
        await closeServer(server);
      }
      const http = { ok: httpOk(desktop, mobile), desktop, mobile };
      let file = null;
      if (options.offline) {
        file = await measureOffline(browser, siteDir);
        file.ok = offlineOk(file);
      }
      const ok = http.ok && (file ? file.ok : true);
      report.sites.push({ slug, ok, http, file });
      console.log(`verified ${slug}: ${ok ? 'ok' : 'FAIL'}`);
    }
  } finally {
    await browser.close();
  }

  report.summary.total = report.sites.length;
  report.summary.passed = report.sites.filter((site) => site.ok).length;
  report.summary.failed = report.summary.total - report.summary.passed;
  report.summary.failedSlugs = report.sites.filter((site) => !site.ok).map((site) => site.slug);
  printReport(report);
  if (options.out) {
    const outFile = path.join(options.out, 'verify-sites.json');
    fs.writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Report: ${outFile}`);
  }
  process.exitCode = report.summary.failed === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
