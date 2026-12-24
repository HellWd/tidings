// Checks a finished Windows build: node tests/windows-package.js dist/reader-XXXXXX
// Pass --install as well to install and uninstall it. That replaces a Tidings
// already installed for this user, so it is meant for CI or a spare machine.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { version, repository } = require('../package.json');
const { UpdateService, manifestName } = require('../src/main/update-service');

const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const RUN_VALUE = 'org.tidings.reader';
const root = path.resolve(__dirname, '..');
const output = process.argv[2] && path.resolve(process.argv[2]);
const install = process.argv.includes('--install');
if (!output || !fs.existsSync(output)) throw Error('Pass the dist/reader-XXXXXX directory printed by the build.');

const findOne = (pattern) => {
  const found = fs.readdirSync(output).filter((name) => pattern.test(name));
  assert.equal(found.length, 1, `expected one file matching ${pattern}, found ${found.join(', ') || 'none'}`);
  return path.join(output, found[0]);
};

function checkFiles(folder) {
  const app = path.join(folder, 'resources', 'app');
  for (const name of fs.readFileSync(path.join(root, 'build-files.txt'), 'utf8').trim().split(/\r?\n/)) {
    assert.deepEqual(fs.readFileSync(path.join(app, name)), fs.readFileSync(path.join(root, name)), name);
  }
  assert.equal(fs.existsSync(path.join(app, 'node_modules', 'electron')), false, 'development packages must stay out');
  assert.equal(fs.existsSync(path.join(folder, 'electron.exe')), false);
}

async function checkBranding(file) {
  const { Data, NtExecutable, NtExecutableResource, Resource } = await import('resedit');
  const { entries } = NtExecutableResource.from(NtExecutable.from(fs.readFileSync(file), { ignoreCert: true }));
  const [info] = Resource.VersionInfo.fromEntries(entries);
  const values = info.getStringValues(info.getAllLanguagesForStringValues()[0]);
  assert.equal(values.ProductName, 'Tidings');
  assert.equal(values.FileDescription, 'Tidings');
  assert.equal(values.ProductVersion, version);
  const expected = Data.IconFile.from(fs.readFileSync(path.join(root, 'packaging/windows/icon.ico'))).icons.length;
  const [group] = Resource.IconGroupEntry.fromEntries(entries);
  assert.equal(group.icons.length, expected, 'the executable must carry every icon size');
}

// Runs a check against a throwaway library and removes it afterwards.
async function withLibrary(check) {
  const library = fs.mkdtempSync(path.join(os.tmpdir(), 'tidings-package-'));
  const env = { ...process.env, TIDINGS_DATA_DIR: library, TIDINGS_DISABLE_AUTO_REFRESH: '1', TIDINGS_UI_LOCALE: 'zh-CN' };
  try {
    await check(library, env);
  } finally {
    // Throwing here would hide the result of the check itself.
    try { fs.rmSync(library, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (error) {
      console.warn(`Left ${library} behind: ${error.code}`);
    }
  }
}

function assertCleanExit(library, message) {
  const state = JSON.parse(fs.readFileSync(path.join(library, 'diagnostics', 'last-runtime-state.json'), 'utf8'));
  assert.equal(state.phase, 'clean-exit', message);
}

function trayReady(library) {
  try {
    const file = path.join(library, 'diagnostics', 'last-runtime-state.json');
    return ['window-ready', 'steady-state'].includes(JSON.parse(fs.readFileSync(file, 'utf8')).phase);
  } catch { return false; }
}

const windowVisible = (app) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());

async function checkTitleBar(page) {
  const { overlay, headTop } = await page.evaluate(() => {
    const { visible } = navigator.windowControlsOverlay;
    const { width, height } = navigator.windowControlsOverlay.getTitlebarAreaRect();
    return {
      overlay: { visible, height, buttons: window.innerWidth - width },
      headTop: document.querySelector('.content-head').getBoundingClientRect().top
    };
  });
  assert.ok(overlay.visible && overlay.buttons > 0, `window buttons are missing: ${JSON.stringify(overlay)}`);
  assert.ok(headTop >= overlay.height, `window buttons cover the toolbar: ${headTop} < ${overlay.height}`);
}

async function checkTray(app, executable, env) {
  const icon = path.join(path.dirname(executable), 'resources/app/src/main/assets/tray.ico');
  assert.equal(await app.evaluate(({ nativeImage }, file) => nativeImage.createFromPath(file).isEmpty(), icon), false);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  assert.equal(await windowVisible(app), false, 'closing the window should hide it');
  assert.ok(isRunning(app.process().pid), 'closing the window should keep Tidings running');
  // Starting Tidings again reopens the hidden window.
  assert.equal(spawnSync(executable, [], { env, timeout: 60_000 }).status, 0);
  await waitFor(() => windowVisible(app), 'starting Tidings again did not reopen its window');
}

async function checkLaunch(executable, screenshot) {
  const { _electron } = require('@playwright/test');
  await withLibrary(async (library, env) => {
    // The second start proves the library written by the first one opens again.
    for (const run of [1, 2]) {
      const app = await _electron.launch({ executablePath: executable, env, timeout: 60_000 });
      const page = await app.firstWindow();
      // The renderer sets this once it has loaded settings from the main process.
      await page.locator('html[data-platform="win32"]').waitFor({ timeout: 30_000 });
      await page.locator('.vt-badge').first().waitFor({ timeout: 30_000 });
      const badgeTop = await page.locator('.vt-badge').first().evaluate((badge) => badge.getBoundingClientRect().top);
      assert.ok(badgeTop >= 0, `unread badges are cut off by ${-badgeTop}px`);
      await checkTitleBar(page);
      if (run === 1) {
        await page.screenshot({ path: path.join(output, `${screenshot}.png`) });
        await checkTray(app, executable, env);
      }
      const pid = app.process().pid;
      await app.close();
      // A leftover process would keep files locked and block the next install.
      await waitFor(() => !isRunning(pid), `Tidings.exe ${pid} is still running after closing`);
      assertCleanExit(library, `start ${run} did not shut down cleanly`);
    }
  });
}

// Tidings usually sits in the tray when the next version is installed over it.
async function checkUpgradeWhileRunning(executable, runSetup) {
  const { _electron } = require('@playwright/test');
  await withLibrary(async (library, env) => {
    const app = await _electron.launch({ executablePath: executable, args: ['--hidden'], env, timeout: 60_000 });
    const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    await waitFor(() => trayReady(library), 'Tidings did not finish starting');
    assert.equal(await windows(), 0, '--hidden should start in the tray without a window');
    assert.equal(spawnSync(executable, [], { env, timeout: 60_000 }).status, 0);
    const page = await app.firstWindow();
    await page.locator('html[data-platform="win32"]').waitFor({ timeout: 30_000 });
    assert.equal(await windows(), 1);
    await page.evaluate(() => window.tidings.updateSettings({ general: { autoLaunch: true } }));
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    const { stdout } = spawnSync('reg', ['query', RUN_KEY, '/v', RUN_VALUE], { encoding: 'utf8' });
    assert.match(stdout, /Tidings\.exe"? --hidden/, 'launch at login should start in the tray');
    const { pid } = app.process();
    // The installer asks the running copy to quit, which needs the same library.
    runSetup(env);
    await waitFor(() => !isRunning(pid), 'the installer left the old version running');
    assertCleanExit(library, 'the installer killed Tidings instead of asking it to quit');
  });
  assert.ok(fs.existsSync(executable));
  assert.ok(autostart(), 'an upgrade should keep launch at login');
}

function isRunning(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

const autostart = () => spawnSync('reg', ['query', RUN_KEY, '/v', RUN_VALUE]).status === 0;

async function waitFor(condition, message) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.fail(message);
}

// Main processes started from this installation. Windows may report the path in
// its long form where the check uses the short one, so compare the folder name.
function runningCopies(executable) {
  const query = `Get-CimInstance Win32_Process -Filter "Name='Tidings.exe'" | ForEach-Object { "$($_.ProcessId)|$($_.CommandLine)" }`;
  const { stdout } = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', query], { encoding: 'utf8' });
  const folder = `\\${path.basename(path.dirname(executable))}\\`;
  return stdout.split(/\r?\n/).filter((line) => line.includes(folder) && !line.includes('--type='));
}

// Takes the in-app update from finding a release to the new copy opening, with
// the real installer. Only GitHub's answers come from this build's own files.
async function checkUpdate(executable, setup) {
  const { _electron } = require('@playwright/test');
  const manifest = findOne(/^Tidings-Windows-(x64|arm64)\.json$/);
  const updates = new UpdateService({
    version: '0.0.1',
    repository,
    executable,
    downloadDir: path.join(os.tmpdir(), 'tidings update check'),
    fetch: async (url) => new Response(fs.readFileSync(url.endsWith(manifestName(process.arch)) ? manifest : setup))
  });
  const previousDataDir = process.env.TIDINGS_DATA_DIR;
  await withLibrary(async (library, env) => {
    const app = await _electron.launch({ executablePath: executable, args: ['--hidden'], env, timeout: 60_000 });
    const page = await app.firstWindow();
    await page.locator('html[data-platform="win32"]').waitFor({ state: 'attached', timeout: 30_000 });
    // The app itself asks the real GitHub, whatever is released there right now.
    const found = await page.evaluate(() => window.tidings.checkForUpdates());
    assert.equal(found?.error, '', `checking GitHub for updates failed: ${found?.error}`);
    assert.deepEqual(await updates.check(), { status: 'available', version, percent: 0, canInstall: true, error: '' });
    assert.equal((await updates.download()).status, 'ready');
    const { pid } = app.process();
    // The installer finds the running copy through its library.
    process.env.TIDINGS_DATA_DIR = library;
    const before = fs.statSync(executable).ctimeMs;
    assert.equal((await updates.install()).status, 'installing');
    await waitFor(() => !isRunning(pid), 'the update left the old version running');
    assertCleanExit(library, 'the update killed Tidings instead of asking it to quit');
    await waitFor(() => fs.existsSync(executable) && fs.statSync(executable).ctimeMs !== before
      && runningCopies(executable).length > 0, 'Tidings did not open again after the update');
    // The new copy may use either library, depending on how Windows started it.
    await waitFor(() => {
      for (const dataDir of [library, previousDataDir]) {
        const target = { ...process.env, TIDINGS_DATA_DIR: dataDir };
        if (!dataDir) delete target.TIDINGS_DATA_DIR;
        spawnSync(executable, ['--quit'], { env: target, timeout: 30_000 });
      }
      return runningCopies(executable).length === 0;
    }, 'the updated version did not quit');
  });
  if (previousDataDir === undefined) delete process.env.TIDINGS_DATA_DIR;
  else process.env.TIDINGS_DATA_DIR = previousDataDir;
  fs.rmSync(updates.downloadDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

async function checkInstaller(setup) {
  const target = path.join(os.tmpdir(), 'Tidings install check');
  const executable = path.join(target, 'Tidings.exe');
  const shortcut = path.join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/Tidings.lnk');
  // NSIS takes everything after /D= as the path, spaces included, without quotes.
  const runSetup = (env = process.env) => (
    execFileSync(setup, ['/S', `/D=${target}`], { env, windowsVerbatimArguments: true, timeout: 180_000 })
  );
  runSetup();
  await checkBranding(executable);
  checkFiles(target);
  assert.ok(fs.existsSync(shortcut), 'Start menu shortcut is missing');
  await checkLaunch(executable, 'installed');

  await checkUpgradeWhileRunning(executable, runSetup);
  await checkUpdate(executable, setup);
  console.log('An update downloads, installs and opens the new version');
  // Launch at login is still on from the check above.
  execFileSync(path.join(target, 'Uninstall Tidings.exe'), ['/S'], { timeout: 180_000 });
  // The uninstaller continues in a copy of itself after this process returns.
  await waitFor(() => !fs.existsSync(executable) && !fs.existsSync(shortcut) && !autostart(),
    'uninstall left the app, its shortcut or its startup entry behind');
}

(async () => {
  const folder = path.join(output, 'Tidings');
  checkFiles(folder);
  await checkBranding(path.join(folder, 'Tidings.exe'));
  findOne(/-Windows-(x64|arm64)\.zip$/);
  console.log('Files, version details and icons are correct');
  if (process.platform !== 'win32') return console.log('Skipped launch and installer checks, which need Windows');
  const setup = findOne(/-Setup\.exe$/);
  await checkLaunch(path.join(folder, 'Tidings.exe'), 'portable');
  console.log('Tidings.exe starts, reopens its library and exits cleanly');
  if (!install) return;
  await checkInstaller(setup);
  console.log('Installer, installed app and uninstaller work');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
