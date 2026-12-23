const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { RETRY_DELAYS_MS, replaceFile, replaceFileSync } = require('../../src/main/replace-file');

const failure = (code) => Object.assign(new Error(code), { code });

// Fails with the given codes in order, then succeeds.
function lockedFileSystem(codes) {
  const remaining = [...codes];
  const calls = [];
  const rename = (source, target) => {
    calls.push([source, target]);
    const code = remaining.shift();
    if (code) throw failure(code);
  };
  return { calls, renameSync: rename, promises: { rename: async (...args) => rename(...args) } };
}

test('Windows file replacement waits out temporary locks', async () => {
  for (const replace of [replaceFileSync, replaceFile]) {
    const fileSystem = lockedFileSystem(['EPERM', 'EBUSY', 'EACCES']);
    const waits = [];
    await replace('a.tmp', 'a', { fileSystem, platform: 'win32', wait: (ms) => { waits.push(ms); } });
    assert.equal(fileSystem.calls.length, 4);
    assert.deepEqual(waits, RETRY_DELAYS_MS.slice(0, 3));
  }
});

test('Windows file replacement reports a lock that never clears', async () => {
  for (const replace of [replaceFileSync, replaceFile]) {
    const fileSystem = lockedFileSystem(Array(50).fill('EPERM'));
    await assert.rejects(
      async () => replace('a.tmp', 'a', { fileSystem, platform: 'win32', wait: () => {} }),
      { code: 'EPERM' }
    );
    assert.equal(fileSystem.calls.length, RETRY_DELAYS_MS.length + 1);
  }
});

test('file replacement fails at once for other errors and other platforms', async () => {
  const wait = () => assert.fail('must not wait');
  for (const replace of [replaceFileSync, replaceFile]) {
    for (const [code, platform] of [['ENOENT', 'win32'], ['ENOSPC', 'win32'], ['EPERM', 'darwin']]) {
      const fileSystem = lockedFileSystem([code]);
      await assert.rejects(async () => replace('a.tmp', 'a', { fileSystem, platform, wait }), { code });
      assert.equal(fileSystem.calls.length, 1);
    }
  }
});

test('file replacement overwrites the target on disk', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidings-replace-'));
  try {
    const target = path.join(dir, 'library.json');
    const source = `${target}.tmp`;
    for (const [replace, content] of [[replaceFileSync, 'one'], [replaceFile, 'two']]) {
      fs.writeFileSync(target, 'old');
      fs.writeFileSync(source, content);
      await replace(source, target);
      assert.equal(fs.readFileSync(target, 'utf8'), content);
      assert.equal(fs.existsSync(source), false);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
