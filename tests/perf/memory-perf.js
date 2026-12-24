// Shows how much memory Tidings holds while it sits in the background:
//   node tests/perf/memory-perf.js [path to Tidings.exe]
// Without a path it runs this checkout. The library, feeds and pages are made up
// and served from this process, so runs of different versions can be compared.
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { _electron } = require('@playwright/test');

const FEEDS = Number(process.env.TIDINGS_MEMORY_FEEDS || 200);
const ENTRIES_PER_FEED = Number(process.env.TIDINGS_MEMORY_ENTRIES || 50);
const IDLE_MS = Number(process.env.TIDINGS_MEMORY_IDLE_MS || 75_000);
const ARTICLES = 30;
const root = path.resolve(__dirname, '../..');
const executablePath = process.argv[2] && path.resolve(process.argv[2]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const paragraphs = (count, seed) => Array.from({ length: count }, (_, index) => (
  `<h2>Part ${index}</h2><p>${`Words of article ${seed} with <a href="https://example.com/${index}">a link</a> and <strong>emphasis</strong>. `.repeat(6)}</p>`
)).join('');

function startServer() {
  let round = 0;
  const server = http.createServer((request, response) => {
    const { origin } = new URL(`http://${request.headers.host}`);
    const [, kind, feed, entry] = new URL(request.url, origin).pathname.split('/');
    if (kind === 'article') {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end(`<html><head><title>${feed}-${entry}</title></head><body><nav>${'<a href="/x">menu</a>'.repeat(80)}</nav><article>${paragraphs(40, `${feed}-${entry}`)}</article></body></html>`);
      return;
    }
    const items = Array.from({ length: ENTRIES_PER_FEED }, (_, index) => `<item><title>Article ${feed}-${index}</title>
      <link>${origin}/article/${feed}/${index}</link><guid>${feed}-${index}</guid>
      <pubDate>${new Date(Date.now() - index * 3_600_000).toUTCString()}</pubDate>
      <description><![CDATA[${index < 2 ? `Teaser ${round}` : paragraphs(8, `${feed}-${index}`)}]]></description></item>`);
    response.setHeader('content-type', 'application/rss+xml; charset=utf-8');
    response.end(`<?xml version="1.0"?><rss version="2.0"><channel><title>Feed ${feed}</title><link>${origin}/</link>${items.join('')}</channel></rss>`);
  });
  // Tidings limits requests per host, so every feed gets a loopback address of its own.
  return new Promise((resolve) => server.listen(0, () => resolve({
    server,
    originOf: (feed) => `http://127.0.0.${feed % 250 + 1}:${server.address().port}`,
    nextRound: () => { round += 1; }
  })));
}

// Megabytes only this app uses: what Task Manager shows as "Memory" on Windows.
function privateMegabytes(pids) {
  if (process.platform === 'win32') {
    const rows = JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command',
      'Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Select-Object IDProcess,WorkingSetPrivate | ConvertTo-Json -Compress'
    ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
    const sizes = new Map(rows.map((row) => [row.IDProcess, Number(row.WorkingSetPrivate)]));
    return pids.map((pid) => (sizes.get(pid) || 0) / 1024 / 1024);
  }
  return pids.map((pid) => {
    try {
      return Number(/Private_Dirty:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'))[1]) / 1024;
    } catch { return 0; }
  });
}

async function report(app, label) {
  const processes = await app.evaluate(({ app: electronApp }) => electronApp.getAppMetrics().map((item) => ({
    pid: item.pid,
    name: item.name || item.serviceName || item.type,
    committed: (item.memory.privateBytes || 0) / 1024
  })));
  const sizes = privateMegabytes(processes.map((item) => item.pid));
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const committed = processes.reduce((sum, item) => sum + item.committed, 0);
  const parts = processes.map((item, index) => `${item.name} ${Math.round(sizes[index])}`).join(', ');
  console.log(`@@ ${label} | ${Math.round(total)} MB${committed ? ` (committed ${Math.round(committed)})` : ''} | ${parts}`);
  return { label, total: Math.round(total), committed: Math.round(committed) };
}

async function launch(library, args = []) {
  const app = await _electron.launch({
    ...(executablePath ? { executablePath, args } : { args: [root, ...args] }),
    ...(process.platform === 'linux' && !executablePath ? { args: ['--no-sandbox', root, ...args] } : {}),
    env: { ...process.env, TIDINGS_DATA_DIR: library, TIDINGS_DISABLE_AUTO_REFRESH: '1', TIDINGS_UI_LOCALE: 'en-US' },
    timeout: 60_000
  });
  app.process().stderr.on('data', (chunk) => { if (process.env.TIDINGS_MEMORY_VERBOSE) process.stderr.write(chunk); });
  return app;
}

async function refresh(page) {
  const started = Date.now();
  const results = await page.evaluate(() => window.tidings.refreshAll({ source: 'manual', fetchIcon: false }));
  const failed = results.filter((item) => !item.ok);
  console.log(`refreshed ${results.length} feeds in ${Date.now() - started} ms, ${failed.length} failed`, failed[0] || '');
}

async function run() {
  const { server, originOf, nextRound } = await startServer();
  const library = fs.mkdtempSync(path.join(os.tmpdir(), 'tidings-memory-'));
  let app = null;
  try {
    const opml = path.join(library, 'feeds.opml');
    fs.writeFileSync(opml, `<?xml version="1.0"?><opml version="2.0"><body><outline text="Local">${Array.from({ length: FEEDS }, (_, feed) => (
      `<outline type="rss" text="Feed ${feed}" xmlUrl="${originOf(feed)}/feed/${feed}"/>`
    )).join('')}</outline></body></opml>`);
    app = await launch(library);
    let page = await app.firstWindow();
    await page.waitForFunction(() => window.tidings);
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, opml);
    await page.evaluate(() => window.tidings.updateSettings({ general: { performanceMode: 'performance' } }));
    const importStarted = Date.now();
    const imported = await page.evaluate(() => window.tidings.importOpml());
    console.log(`imported ${imported.added} feeds in ${Date.now() - importStarted} ms`);
    await app.close();

    app = await launch(library);
    page = await app.firstWindow();
    await page.waitForFunction(() => window.tidings);
    await sleep(15_000);
    await report(app, 'started');
    // Only Windows has a tray to close to.
    await app.evaluate(({ BrowserWindow }) => {
      const [win] = BrowserWindow.getAllWindows();
      if (process.platform === 'win32') win.close();
      else win.hide();
    });
    await sleep(10_000);
    await report(app, 'window closed');
    nextRound();
    await refresh(page);
    await report(app, 'just refreshed');
    await sleep(IDLE_MS);
    await report(app, `refreshed, then idle ${IDLE_MS / 1000}s`);
    await page.evaluate(async (count) => {
      const { items } = await window.tidings.queryEntries({ limit: 200 });
      await Promise.all(items.slice(0, count).map((entry) => window.tidings.enrichEntry(entry.id, { force: true })));
    }, ARTICLES);
    await report(app, `fetched ${ARTICLES} full articles`);
    await sleep(IDLE_MS);
    await report(app, `articles, then idle ${IDLE_MS / 1000}s`);
    await app.evaluate(({ BrowserWindow }) => {
      const req = process.mainModule.require;
      req('v8').setFlagsFromString('--expose-gc');
      const gc = req('vm').runInNewContext('gc');
      gc(); gc();
      return BrowserWindow.length;
    });
    await sleep(3000);
    await report(app, 'diag: after forced main gc');
    await app.evaluate(({ app: a, BrowserWindow }) => { a.removeAllListeners('window-all-closed'); a.on('window-all-closed', () => {}); BrowserWindow.getAllWindows()[0].destroy(); });
    await sleep(10000);
    await report(app, 'diag: window destroyed');
    app.process().kill();
  } catch (error) {
    // Print this now: a running app keeps its files locked and would hide it below.
    console.error(error);
    process.exitCode = 1;
    app?.process().kill();
  } finally {
    server.close();
    server.closeAllConnections();
    try { fs.rmSync(library, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch (error) {
      console.warn(`Left ${library} behind: ${error.code}`);
    }
  }
}

run();
