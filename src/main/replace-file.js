const fs = require('node:fs');

// Windows refuses to replace a file while an antivirus scanner, the search
// indexer or a sync client briefly holds it open. Those locks normally clear
// within a few hundred milliseconds, so wait them out instead of losing a save.
const LOCK_ERRORS = new Set(['EPERM', 'EACCES', 'EBUSY']);
const RETRY_DELAYS_MS = [10, 20, 40, 80, 150, 300, 400];

const isLockError = (error, platform) => platform === 'win32' && LOCK_ERRORS.has(error?.code);
const sleepSync = (ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function replaceFileSync(source, target, { fileSystem = fs, platform = process.platform, wait = sleepSync } = {}) {
  for (const delay of RETRY_DELAYS_MS) {
    try {
      fileSystem.renameSync(source, target);
      return;
    } catch (error) {
      if (!isLockError(error, platform)) throw error;
      wait(delay);
    }
  }
  fileSystem.renameSync(source, target);
}

async function replaceFile(source, target, { fileSystem = fs, platform = process.platform, wait = sleep } = {}) {
  for (const delay of RETRY_DELAYS_MS) {
    try {
      await fileSystem.promises.rename(source, target);
      return;
    } catch (error) {
      if (!isLockError(error, platform)) throw error;
      await wait(delay);
    }
  }
  await fileSystem.promises.rename(source, target);
}

module.exports = { RETRY_DELAYS_MS, replaceFile, replaceFileSync };
