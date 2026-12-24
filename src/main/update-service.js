const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { execFile, spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');

const CHECK_TIMEOUT_MS = 20_000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60_000;
const FIRST_CHECK_DELAY_MS = 60_000;
const CHECK_INTERVAL_MS = 24 * 60 * 60_000;
const UNINSTALL_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall';

const manifestName = (arch) => `Tidings-Windows-${arch}.json`;
const installerName = (version, arch) => `Tidings-${version}-Windows-${arch}-Setup.exe`;

function isNewer(candidate, current) {
  const [next, installed] = [candidate, current].map((version) => version.split(/[-+]/)[0].split('.').map(Number));
  for (let index = 0; index < 3; index += 1) {
    if (next[index] !== installed[index]) return next[index] > installed[index];
  }
  return false;
}

// The release job writes this file. Everything else about a release, such as
// its address, follows from the version, so the file cannot point elsewhere.
function parseManifest(value) {
  const { version, size, sha256 } = value || {};
  if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version) || !Number.isSafeInteger(size) || size <= 0
      || !/^[0-9a-f]{64}$/.test(sha256)) {
    throw updateError('UPDATE_MANIFEST_INVALID');
  }
  return { version, size, sha256 };
}

function updateError(code, cause) {
  return Object.assign(new Error(code, { cause }), { code });
}

// Only the per-user installer registers the app under HKCU. The portable
// version is in no list, and an installation for all users needs an
// administrator, so both of those get the download page instead.
function installedForCurrentUser(executable) {
  return new Promise((resolve) => {
    execFile('reg', ['query', UNINSTALL_KEY, '/s', '/d', '/f', executable], { windowsHide: true }, (error) => resolve(!error));
  });
}

async function sha256(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

// Finds newer releases on GitHub. Downloading and installing one are separate
// steps that only run when the user asks for them.
class UpdateService {
  constructor({
    version, repository, fetch, downloadDir, arch = process.arch, executable = process.execPath,
    onChange = () => {}, onError = () => {}, canInstall = () => installedForCurrentUser(executable), startInstaller = spawn
  }) {
    Object.assign(this, { version, fetch, downloadDir, arch, onChange, onError, canInstall, startInstaller });
    this.releases = `https://github.com/${repository.replace(/^github:/, '')}/releases`;
    this.release = null;
    this.task = null;
    this.timers = [];
    this.state = { status: 'idle', version: '', percent: 0, canInstall: false, error: '' };
  }

  setState(patch) {
    this.state = { ...this.state, error: '', ...patch };
    this.onChange(this.state);
    return this.state;
  }

  get releaseUrl() {
    return this.release ? `${this.releases}/tag/v${this.release.version}` : this.releases;
  }

  get installer() {
    return path.join(this.downloadDir, installerName(this.release.version, this.arch));
  }

  start({ enabled }) {
    // The installer that started this version may still be here.
    fs.rm(this.downloadDir, { recursive: true, force: true }, () => {});
    const check = () => { if (enabled()) void this.check(); };
    this.timers = [setTimeout(check, FIRST_CHECK_DELAY_MS), setInterval(check, CHECK_INTERVAL_MS)];
  }

  stop() {
    for (const timer of this.timers) clearTimeout(timer);
  }

  // One step at a time. A failed step goes back to where it can be tried again.
  run(step, failedStatus) {
    this.task ||= step()
      .catch((error) => {
        this.onError(error);
        this.setState({ status: failedStatus, percent: 0, error: error.code?.startsWith?.('UPDATE_') ? error.code : 'UPDATE_NETWORK_FAILED' });
      })
      .then(() => this.state)
      .finally(() => { this.task = null; });
    return this.task;
  }

  check() {
    if (this.state.status === 'ready') return Promise.resolve(this.state);
    return this.run(async () => {
      this.setState({ status: 'checking' });
      const response = await this.fetch(`${this.releases}/latest/download/${manifestName(this.arch)}`, {
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS)
      });
      // Nothing has been released yet, or not for this kind of processor.
      if (response.status === 404) return this.setState({ status: 'current' });
      if (!response.ok) throw updateError('UPDATE_NETWORK_FAILED');
      const release = parseManifest(await response.json().catch((error) => { throw updateError('UPDATE_MANIFEST_INVALID', error); }));
      if (!isNewer(release.version, this.version)) return this.setState({ status: 'current' });
      this.release = release;
      return this.setState({ status: 'available', version: release.version, canInstall: await this.canInstall() });
    }, 'idle');
  }

  download() {
    if (this.state.status !== 'available' || !this.state.canInstall) return Promise.resolve(this.state);
    return this.run(async () => {
      this.setState({ status: 'downloading', percent: 0 });
      const { size, version } = this.release;
      const response = await this.fetch(`${this.releases}/download/v${version}/${installerName(version, this.arch)}`, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)
      });
      if (!response.ok || !response.body) throw updateError('UPDATE_NETWORK_FAILED');
      fs.mkdirSync(this.downloadDir, { recursive: true });
      const setState = (patch) => this.setState(patch);
      let received = 0;
      let percent = 0;
      try {
        await pipeline(response.body, async function* countBytes(chunks) {
          for await (const chunk of chunks) {
            received += chunk.length;
            if (received > size) throw updateError('UPDATE_VERIFICATION_FAILED');
            const reached = Math.floor(received / size * 100);
            if (reached !== percent) setState({ percent: percent = reached });
            yield chunk;
          }
        }, fs.createWriteStream(this.installer));
        await this.verify();
      } catch (error) {
        fs.rm(this.installer, { force: true }, () => {});
        throw error;
      }
      return this.setState({ status: 'ready', percent: 100 });
    }, 'available');
  }

  async verify() {
    if (await sha256(this.installer) !== this.release.sha256) throw updateError('UPDATE_VERIFICATION_FAILED');
  }

  // The installer asks this copy to quit, replaces it and opens the new one.
  install() {
    if (this.state.status !== 'ready') return Promise.resolve(this.state);
    return this.run(async () => {
      // The file has been waiting on disk since it was downloaded.
      await this.verify().catch((error) => { throw updateError('UPDATE_VERIFICATION_FAILED', error); });
      try {
        const child = this.startInstaller(this.installer, ['/S', '/currentuser', '--updated', '--force-run'], {
          detached: true, stdio: 'ignore'
        });
        await once(child, 'spawn');
        child.unref();
        // It outlives this copy unless it could not install anything.
        child.once('exit', () => this.setState({ status: 'available', error: 'UPDATE_INSTALLER_FAILED' }));
      } catch (error) {
        throw updateError('UPDATE_INSTALLER_FAILED', error);
      }
      return this.setState({ status: 'installing' });
    }, 'available');
  }
}

module.exports = { UpdateService, installerName, isNewer, manifestName, sha256 };
