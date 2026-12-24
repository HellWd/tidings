const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { repository } = require('../../package.json');
const { UpdateService, isNewer } = require('../../src/main/update-service');

const INSTALLER = Buffer.from('a pretend installer');
const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
const manifest = { version: '2.2.0', size: INSTALLER.length, sha256: digest(INSTALLER) };
const RELEASES = 'https://github.com/someone/tidings/releases';

function setup(t, { files = {}, ...options } = {}) {
  const downloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidings-update-test-'));
  t.after(() => fs.rmSync(downloadDir, { recursive: true, force: true }));
  const responses = {
    [`${RELEASES}/latest/download/Tidings-Windows-x64.json`]: JSON.stringify(manifest),
    [`${RELEASES}/download/v2.2.0/Tidings-2.2.0-Windows-x64-Setup.exe`]: INSTALLER,
    ...files
  };
  const statuses = [];
  const launches = [];
  const child = Object.assign(new EventEmitter(), { unref() {} });
  const service = new UpdateService({
    version: '2.1.0',
    repository: 'github:someone/tidings',
    arch: 'x64',
    downloadDir,
    canInstall: async () => true,
    onChange: ({ status }) => { if (statuses.at(-1) !== status) statuses.push(status); },
    fetch: async (url) => {
      const body = responses[url];
      if (body instanceof Error) throw body;
      return body === undefined ? new Response('', { status: 404 }) : new Response(body);
    },
    startInstaller: (...args) => {
      launches.push(args);
      setImmediate(() => child.emit('spawn'));
      return child;
    },
    ...options
  });
  return { service, statuses, launches, child, downloadDir };
}

const latest = `${RELEASES}/latest/download/Tidings-Windows-x64.json`;
const setupFile = `${RELEASES}/download/v2.2.0/Tidings-2.2.0-Windows-x64-Setup.exe`;

test('compares versions by number', () => {
  assert.equal(isNewer('2.10.0', '2.9.9'), true);
  assert.equal(isNewer('3.0.0', '2.9.9'), true);
  assert.equal(isNewer('2.1.0', '2.1.0'), false);
  assert.equal(isNewer('2.0.9', '2.1.0'), false);
});

test('package.json names the repository that updates come from', () => {
  assert.match(repository, /^github:[\w.-]+\/[\w.-]+$/);
});

test('finds, downloads, verifies and starts an update', async (t) => {
  const { service, statuses, launches, downloadDir } = setup(t);
  await service.check();
  assert.equal(service.state.version, '2.2.0');
  assert.equal(service.releaseUrl, `${RELEASES}/tag/v2.2.0`);
  await service.download();
  assert.equal(service.state.percent, 100);
  await service.install();
  assert.deepEqual(statuses, ['checking', 'available', 'downloading', 'ready', 'installing']);
  const file = path.join(downloadDir, 'Tidings-2.2.0-Windows-x64-Setup.exe');
  assert.deepEqual(fs.readFileSync(file), INSTALLER);
  assert.equal(launches.length, 1);
  assert.equal(launches[0][0], file);
});

test('treats the same version, an older one and no release at all as up to date', async (t) => {
  for (const body of [JSON.stringify({ ...manifest, version: '2.1.0' }), JSON.stringify({ ...manifest, version: '1.9.0' }), undefined]) {
    const { service } = setup(t, { files: { [latest]: body } });
    assert.equal((await service.check()).status, 'current');
  }
});

test('rejects a manifest that is damaged or tries to leave the release', async (t) => {
  for (const body of ['<html>', '{}', JSON.stringify({ ...manifest, version: '../../evil' }), JSON.stringify({ ...manifest, sha256: '' })]) {
    const { service } = setup(t, { files: { [latest]: body } });
    const state = await service.check();
    assert.deepEqual([state.status, state.error], ['idle', 'UPDATE_MANIFEST_INVALID']);
  }
});

test('reports an unreachable GitHub and works again on the next try', async (t) => {
  const files = { [latest]: new TypeError('fetch failed') };
  const { service } = setup(t, { files });
  assert.equal((await service.check()).error, 'UPDATE_NETWORK_FAILED');
  const working = setup(t).service;
  service.fetch = working.fetch;
  const state = await service.check();
  assert.deepEqual([state.status, state.error], ['available', '']);
});

test('discards a download with the wrong content or size', async (t) => {
  for (const body of [Buffer.from('a tampered installer'), Buffer.from('short'), Buffer.alloc(INSTALLER.length)]) {
    const { service, downloadDir } = setup(t, { files: { [setupFile]: body } });
    await service.check();
    const state = await service.download();
    assert.deepEqual([state.status, state.error], ['available', 'UPDATE_VERIFICATION_FAILED']);
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.deepEqual(fs.readdirSync(downloadDir), []);
  }
});

test('does not start an installer that changed after the download', async (t) => {
  const { service, launches, downloadDir } = setup(t);
  await service.check();
  await service.download();
  fs.writeFileSync(path.join(downloadDir, 'Tidings-2.2.0-Windows-x64-Setup.exe'), 'something else');
  assert.equal((await service.install()).error, 'UPDATE_VERIFICATION_FAILED');
  assert.equal(launches.length, 0);
});

test('offers another try when the installer ends while Tidings still runs', async (t) => {
  const { service, child } = setup(t);
  await service.check();
  await service.download();
  await service.install();
  child.emit('exit', 2);
  assert.deepEqual([service.state.status, service.state.error], ['available', 'UPDATE_INSTALLER_FAILED']);
});

test('never downloads for a copy it cannot replace', async (t) => {
  const { service } = setup(t, { canInstall: async () => false });
  await service.check();
  assert.equal((await service.download()).status, 'available');
  assert.equal((await service.install()).status, 'available');
});
