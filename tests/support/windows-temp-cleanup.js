// Many tests remove their temporary library while its SQLite files are still
// open. macOS and Linux allow that. Windows refuses, which would fail tests
// whose assertions all passed, so leave those directories to the system there.
if (process.platform === 'win32') {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { rmSync } = fs;
  const isTestLibrary = (target) => typeof target === 'string'
    && path.dirname(path.resolve(target)) === path.resolve(os.tmpdir())
    && path.basename(target).startsWith('tidings-');
  fs.rmSync = function removeSync(target, options) {
    try {
      return rmSync(target, options);
    } catch (error) {
      if (isTestLibrary(target) && ['EPERM', 'EBUSY', 'ENOTEMPTY'].includes(error.code)) return undefined;
      throw error;
    }
  };
}
