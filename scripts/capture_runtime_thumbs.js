#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('node:http');
const { spawn } = require('node:child_process');
const { chromium } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'thumbs');
const TMP_DIR = path.join(ROOT, '.tmp');
const EXPO_HOME_DIR = path.join(TMP_DIR, 'expo-home');
const WEB_EXPORT_DIR = path.join(TMP_DIR, 'web-export');
const DEBUG_DIR = path.join(TMP_DIR, 'thumbs-debug');
const EXPORT_ENTRY_PATH = path.join(WEB_EXPORT_DIR, 'index.html');
const LOCALES = ['zh-CN', 'zh-TW', 'en-US'];
const CAPTURES = [
  { slug: 'welcome', label: 'welcome.title', route: '/welcome' },
  { slug: 'report', label: 'dailyReport.firstEntryLabel', route: '/report' },
  { slug: 'home', label: 'home.statusLabel', route: '/home' },
  { slug: 'items', label: 'plan.draft', route: '/items' },
  { slug: 'new-item', label: 'itemForm.title', route: '/items/new' },
  { slug: 'my', label: 'my.backupTitle', route: '/my' },
  { slug: 'helpers', label: 'helpers.title', route: '/helpers' },
  {
    slug: 'trigger-state',
    label: 'plan.rule.title',
    route: '/my/trigger-state',
    stage: 'confirm'
  },
  { slug: 'plan-ready', label: 'plan.ready', route: '/items', stage: 'ready' },
  { slug: 'rehearsal-contact', route: '/plan/rehearsal', stage: 'contact' },
  { slug: 'rehearsal-result', route: '/plan/rehearsal', stage: 'result' }
];

const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 844;
const SCALE = 2;

const CONTENT_TYPES = {
  '.wasm': 'application/wasm',
  '.mjs': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8'
};
const SYSTEM_BROWSER_CANDIDATES =
  process.platform === 'win32'
    ? [
        path.join(
          process.env.PROGRAMFILES || 'C:\\Program Files',
          'Google\\Chrome\\Application\\chrome.exe'
        ),
        path.join(
          process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)',
          'Google\\Chrome\\Application\\chrome.exe'
        ),
        path.join(
          process.env.LOCALAPPDATA || '',
          'Google\\Chrome\\Application\\chrome.exe'
        ),
        path.join(
          process.env.PROGRAMFILES || 'C:\\Program Files',
          'Microsoft\\Edge\\Application\\msedge.exe'
        ),
        path.join(
          process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)',
          'Microsoft\\Edge\\Application\\msedge.exe'
        )
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : [];

function logStage(message) {
  console.log(`[thumbs] ${message}`);
}

function logFile(action, filePath, index, total) {
  console.log(
    `[thumbs] [${index}/${total}] ${action}: ${path.relative(ROOT, filePath)}`
  );
}

function removeDir(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function ensureDir(target) {
  fs.mkdirSync(target, { recursive: true });
}

function quoteWindowsCommandArg(value) {
  if (value.length === 0) {
    return '""';
  }

  if (!/[\s"]/u.test(value)) {
    return value;
  }

  return `"${value.replace(/"/gu, '\\"')}"`;
}

function resolveSpawnCommand(command, args) {
  if (process.platform !== 'win32') {
    return { command, args };
  }

  return {
    command: process.env.ComSpec || 'cmd.exe',
    args: [
      '/d',
      '/s',
      '/c',
      [command, ...args].map(quoteWindowsCommandArg).join(' ')
    ]
  };
}

function resolveBrowserLaunchOptions() {
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    (!fs.existsSync(chromium.executablePath()) &&
      SYSTEM_BROWSER_CANDIDATES.find(candidate => fs.existsSync(candidate)));

  return {
    headless: true,
    ...(executablePath ? { executablePath } : {})
  };
}

function buildPreviewUrl(origin, route, locale) {
  const url = new URL(route, origin);
  url.searchParams.set('preview', '1');
  url.searchParams.set('locale', locale);
  url.searchParams.set('route', route);
  return url;
}

function serveExport() {
  const server = createServer((req, res) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    let pathname;
    try {
      pathname = decodeURIComponent(
        new URL(req.url, 'http://localhost').pathname
      );
    } catch {
      res.writeHead(400).end();
      return;
    }
    let file = path.resolve(WEB_EXPORT_DIR, '.' + pathname);
    const relative = path.relative(WEB_EXPORT_DIR, file);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      res.writeHead(404).end();
      return;
    }
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      if (
        req.headers['sec-fetch-mode'] !== 'navigate' ||
        path.extname(pathname)
      ) {
        res.writeHead(404).end();
        return;
      }
      file = EXPORT_ENTRY_PATH;
    }
    res.setHeader(
      'Content-Type',
      CONTENT_TYPES[path.extname(file)] || 'application/octet-stream'
    );
    fs.createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () =>
      resolve({ server, origin: 'http://127.0.0.1:' + server.address().port })
    );
  });
}

// Simulate a returning v1 user in each isolated browser profile. The app migrates
// this data through its normal entry point. Rule confirmation is performed in the UI.
function previewFixture(locale) {
  const sample = {
    'en-US': [
      'Alex',
      'Sam',
      'Insurance folder',
      'Find the policy in the blue folder.',
      'Spare key',
      'Ask the building manager.'
    ],
    'zh-CN': [
      '小林',
      '小周',
      '保单文件夹',
      '请在蓝色文件夹中查找保单。',
      '备用钥匙',
      '请向物业管理处询问。'
    ],
    'zh-TW': [
      '小林',
      '小周',
      '保單資料夾',
      '請在藍色資料夾中查找保單。',
      '備用鑰匙',
      '請向物業管理處詢問。'
    ]
  }[locale];
  const updatedAt = '2026-01-02T12:00:00.000Z';
  const base = { status: 'active', createdAt: updatedAt, updatedAt };
  return {
    schemaVersion: 1,
    updatedAt,
    items: [0, 1].map(i => ({
      ...base,
      id: 'item-' + i,
      title: sample[2 + i * 2],
      summary: sample[3 + i * 2],
      kind: 'offline',
      helperIds: ['helper-' + i]
    })),
    helpers: [0, 1].map(i => ({
      ...base,
      id: 'helper-' + i,
      displayName: sample[i],
      relationship: '',
      notes: '',
      contactMethod: 'email:contact' + i + '@example.invalid'
    })),
    triggerPolicy: {
      checkInIntervalDays: 3,
      missedCheckInThreshold: 2,
      missingStateEnabled: false,
      simulationEnabled: false,
      updatedAt
    }
  };
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const spawnCommand = resolveSpawnCommand(command, args);
    const child = spawn(spawnCommand.command, spawnCommand.args, {
      cwd: ROOT,
      ...options
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', chunk => {
      stdout += chunk.toString();
      process.stdout.write(chunk);
    });

    child.stderr?.on('data', chunk => {
      stderr += chunk.toString();
      process.stderr.write(chunk);
    });

    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      reject(
        new Error(
          stderr ||
            stdout ||
            `${command} exited with code ${code} signal ${signal ?? 'none'}`
        )
      );
    });
  });
}

async function exportWebBundle() {
  ensureDir(TMP_DIR);
  ensureDir(EXPO_HOME_DIR);
  removeDir(WEB_EXPORT_DIR);

  await runCommand(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    ['expo', 'export', '--platform', 'web', '--output-dir', WEB_EXPORT_DIR],
    {
      env: {
        ...process.env,
        CI: '1',
        EXPO_NO_TELEMETRY: '1',
        HOME: EXPO_HOME_DIR,
        EXPO_HOME: EXPO_HOME_DIR
      },
      stdio: ['ignore', 'pipe', 'pipe']
    }
  );
}

async function renderOneCapture(page, origin, capture, locale, index, total) {
  const localeDir = path.join(OUT_DIR, locale);
  ensureDir(localeDir);
  ensureDir(DEBUG_DIR);
  const outputPath = path.join(localeDir, `${capture.slug}.png`);
  const url = buildPreviewUrl(origin, capture.route, locale);
  const copy = require(path.join(ROOT, 'src/locals', locale + '.json'));
  const sample = previewFixture(locale);
  logFile('Capturing', outputPath, index, total);
  if (capture.stage !== 'result')
    await page.goto(url.toString(), { waitUntil: 'networkidle' });
  try {
    await page.waitForFunction(
      ({ route, locale }) =>
        window.crossOriginIsolated &&
        document.body?.dataset.previewReady === '1' &&
        document.body.dataset.previewRoute === route &&
        document.body.dataset.previewLocale === locale,
      { route: capture.route, locale },
      { timeout: 30000 }
    );
    if (capture.label)
      await page
        .getByText(copy[capture.label], { exact: true })
        .first()
        .waitFor();
    if (capture.stage === 'contact') {
      const next = page.getByRole('button', {
        name: copy['plan.rehearsal.next'],
        exact: true
      });
      await next.click();
      await next.click();
      await page
        .getByRole('button', {
          name: sample.helpers[1].displayName,
          exact: true
        })
        .click();
    }
    if (capture.stage === 'result') {
      await page
        .getByRole('button', { name: copy['plan.rehearsal.next'], exact: true })
        .click();
      await page.getByText(sample.items[1].summary, { exact: true }).waitFor();
      if (
        await page.getByText(sample.items[0].summary, { exact: true }).count()
      )
        throw new Error('Contact saw unassigned instructions');
    }
  } catch (error) {
    const state = await page
      .evaluate(() => ({
        href: window.location.href,
        title: document.title,
        bodyText: document.body?.innerText?.slice(0, 500) ?? '',
        dataset: { ...document.body?.dataset },
        rootHtml:
          document.querySelector('#root')?.innerHTML?.slice(0, 500) ?? ''
      }))
      .catch(evaluateError => ({ evaluateError: evaluateError.message }));
    const debugBaseName = `${locale}-${capture.slug}`;
    const debugScreenshotPath = path.join(DEBUG_DIR, `${debugBaseName}.png`);
    const debugHtmlPath = path.join(DEBUG_DIR, `${debugBaseName}.html`);
    await page
      .screenshot({ path: debugScreenshotPath, fullPage: true })
      .catch(() => {});
    await fs.promises
      .writeFile(debugHtmlPath, await page.content())
      .catch(() => {});
    throw new Error(
      `Preview failed (${error.message}) at ${url.toString()}: ${JSON.stringify(state)}`
    );
  }
  await page.screenshot({
    path: outputPath,
    fullPage: false
  });
  if (capture.stage === 'confirm') {
    await page
      .getByRole('button', { name: copy['plan.rule.confirm'], exact: true })
      .click();
    await page
      .getByRole('button', { name: copy['plan.rule.edit'], exact: true })
      .waitFor();
  }
}

async function captureAll() {
  const browser = await chromium.launch(resolveBrowserLaunchOptions());
  const { server, origin } = await serveExport();
  try {
    let current = 0;
    for (const locale of LOCALES) {
      const context = await browser.newContext({
        viewport: { width: PHONE_WIDTH, height: PHONE_HEIGHT },
        deviceScaleFactor: SCALE
      });
      try {
        await context.addInitScript(sample => {
          if (!sessionStorage.getItem('fixture-seeded')) {
            localStorage.setItem(
              'trust-ease:trust-data:v1',
              JSON.stringify(sample)
            );
            sessionStorage.setItem('fixture-seeded', '1');
          }
        }, previewFixture(locale));
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', request => {
          if (!request.failure()?.errorText.includes('ERR_ABORTED'))
            errors.push(request.url());
        });
        page.on('response', response => {
          if (response.status() >= 400 && response.url().startsWith(origin))
            errors.push(response.status() + ' ' + response.url());
        });
        page.on('console', msg => {
          if (msg.type() !== 'error') return;
          // Chromium may request its own tab icon even when HTML declares none.
          if (msg.location().url === origin + '/favicon.ico') return;
          errors.push(msg.location().url + ' ' + msg.text());
        });
        for (const capture of CAPTURES) {
          await renderOneCapture(
            page,
            origin,
            capture,
            locale,
            ++current,
            LOCALES.length * CAPTURES.length
          );
          if (errors.length) throw new Error(errors.join('\n'));
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

async function main() {
  const startedAt = Date.now();

  logStage(
    `Starting runtime thumbnail capture to ${path.relative(ROOT, OUT_DIR)}`
  );
  removeDir(OUT_DIR);
  removeDir(DEBUG_DIR);
  ensureDir(OUT_DIR);

  logStage(
    `Exporting real web bundle to ${path.relative(ROOT, WEB_EXPORT_DIR)}`
  );
  await exportWebBundle();

  if (!fs.existsSync(EXPORT_ENTRY_PATH)) {
    throw new Error(`Missing web export entry: ${EXPORT_ENTRY_PATH}`);
  }

  await captureAll();

  const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(2);
  logStage(
    `Completed ${LOCALES.length * CAPTURES.length} runtime thumbnails in ${elapsedSeconds}s`
  );
}

main().catch(error => {
  console.error(`[thumbs] ${error.message}`);
  process.exitCode = 1;
});
