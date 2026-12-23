// Checks a finished Windows build: node tests/windows-package.js dist/reader-XXXXXX
// Pass --install as well to install and uninstall it. That replaces a Tidings
// already installed for this user, so it is meant for CI or a spare machine.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { version } = require('../package.json');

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

async function checkLaunch(executable, screenshot) {
  const { _electron } = require('@playwright/test');
  const library = fs.mkdtempSync(path.join(os.tmpdir(), 'tidings-package-'));
  const env = { ...process.env, TIDINGS_DATA_DIR: library, TIDINGS_DISABLE_AUTO_REFRESH: '1', TIDINGS_UI_LOCALE: 'zh-CN' };
  try {
    // The second start proves the library written by the first one opens again.
    for (const run of [1, 2]) {
      const app = await _electron.launch({ executablePath: executable, env, timeout: 60_000 });
      const page = await app.firstWindow();
      // The renderer sets this once it has loaded settings from the main process.
      await page.locator('html[data-platform="win32"]').waitFor({ timeout: 30_000 });
      await page.locator('.vt-badge').first().waitFor({ timeout: 30_000 });
      const badgeTop = await page.locator('.vt-badge').first().evaluate((badge) => badge.getBoundingClientRect().top);
      assert.ok(badgeTop >= 0, `unread badges are cut off by ${-badgeTop}px`);
      if (run === 1) await page.screenshot({ path: path.join(output, `${screenshot}.png`) });
      const pid = app.process().pid;
      await app.close();
      // A leftover process would keep files locked and block the next install.
      await waitFor(() => !isRunning(pid), `Tidings.exe ${pid} is still running after closing`);
      const state = JSON.parse(fs.readFileSync(path.join(library, 'diagnostics', 'last-runtime-state.json'), 'utf8'));
      assert.equal(state.phase, 'clean-exit', `start ${run} did not shut down cleanly`);
    }
  } finally {
    // Throwing here would hide the result of the check itself.
    try { fs.rmSync(library, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (error) {
      console.warn(`Left ${library} behind: ${error.code}`);
    }
  }
}

function isRunning(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

const autostart = () => spawnSync('reg', ['query', RUN_KEY, '/v', RUN_VALUE]).status === 0;

async function waitFor(condition, message) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.fail(message);
}

async function checkInstaller(setup) {
  const target = path.join(os.tmpdir(), 'Tidings install check');
  const executable = path.join(target, 'Tidings.exe');
  const shortcut = path.join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/Tidings.lnk');
  // NSIS takes everything after /D= as the path, spaces included, without quotes.
  execFileSync(setup, ['/S', `/D=${target}`], { windowsVerbatimArguments: true, timeout: 180_000 });
  await checkBranding(executable);
  checkFiles(target);
  assert.ok(fs.existsSync(shortcut), 'Start menu shortcut is missing');
  await checkLaunch(executable, 'installed');

  execFileSync('reg', ['add', RUN_KEY, '/v', RUN_VALUE, '/d', executable, '/f']);
  assert.ok(autostart());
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
