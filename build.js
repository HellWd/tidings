const fs = require('node:fs');
const path = require('node:path');
const { execFileSync: run } = require('node:child_process');
const { version } = require('./package.json');
const { installerName, manifestName, sha256 } = require('./src/main/update-service');
const mac = process.platform === 'darwin';
const macTargets = { arm64: 'Apple-Silicon', x64: 'Intel' };
const requested = process.argv[2];
if (requested && !Object.hasOwn(macTargets, requested)) throw Error('Choose arm64 or x64.');
const out = path.resolve('dist');
fs.mkdirSync(out, { recursive: true });
const staging = fs.mkdtempSync(path.join(out, 'reader-'));

// A checkout may contain local feeds, credentials or editor backups.
const appFiles = fs.readFileSync('build-files.txt', 'utf8').trim().split(/\r?\n/);
for (const name of appFiles) {
  if (!/^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/.test(name)) throw Error('Invalid build path');
  for (let part = name; part !== '.'; part = path.dirname(part)) {
    const stat = fs.lstatSync(part);
    if (part === name ? !stat.isFile() : !stat.isDirectory()) throw Error(`Unsafe build path: ${name}`);
  }
}

function installApp(resources) {
  const app = path.join(resources, 'app');
  fs.unlinkSync(path.join(resources, 'default_app.asar'));
  fs.mkdirSync(app);
  for (const name of appFiles) {
    const target = path.join(app, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(name, target);
  }
  run(process.execPath, [process.env.npm_execpath,'ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund',
    '--registry=https://registry.npmjs.org'], {cwd:app,stdio:'inherit'});
}

function downloadElectron(platform, arch) {
  const { downloadArtifact } = require('@electron/get');
  return downloadArtifact({
    version: require('electron/package.json').version,
    checksums: require('./node_modules/electron/checksums.json'),
    artifactName: 'electron', platform, arch
  });
}

async function buildMac(arch) {
  const archive = await downloadElectron('darwin', arch);
  const dist = path.join(staging, arch);
  const bundle = path.join(dist, 'Tidings.app');
  const resources = path.join(bundle, 'Contents', 'Resources');
  run('ditto', ['-x', '-k', archive, dist]);
  fs.renameSync(path.join(dist, 'Electron.app'), bundle);
  const plist = path.join(bundle, 'Contents', 'Info.plist');
  for (const [key, value] of Object.entries({
    CFBundleExecutable: 'Tidings', CFBundleName: 'Tidings', CFBundleDisplayName: 'Tidings', CFBundleIdentifier: 'org.tidings.reader',
    CFBundleShortVersionString: version, CFBundleVersion: version
  })) run('plutil', ['-replace', key, '-string', value, plist]);
  run('plutil', ['-remove', 'ElectronAsarIntegrity', plist]);
  const macOS = path.join(bundle, 'Contents', 'MacOS');
  fs.renameSync(path.join(macOS, 'Electron'), path.join(macOS, 'Tidings'));
  const frameworks = path.join(bundle, 'Contents', 'Frameworks');
  for (const file of fs.readdirSync(frameworks).filter(name => name.endsWith('.app'))) {
    const oldName = path.basename(file, '.app');
    const name = oldName.replace(/^Electron/, 'Tidings');
    const helper = path.join(frameworks, file);
    const info = path.join(helper, 'Contents', 'Info.plist');
    const bin = path.join(helper, 'Contents', 'MacOS');
    run('plutil', ['-replace', 'CFBundleIdentifier', '-string', 'org.tidings.reader.helper', info]);
    run('plutil', ['-replace', 'CFBundleName', '-string', name, info]);
    run('plutil', ['-replace', 'CFBundleExecutable', '-string', name, info]);
    fs.renameSync(path.join(bin, oldName), path.join(bin, name));
    fs.renameSync(helper, path.join(frameworks, name + '.app'));
  }
  const icons = path.join(staging, 'reader.iconset');
  fs.mkdirSync(icons);
  for (const size of [16,32,128,256,512]) {
    for (const scale of [1,2]) {
      const file = 'icon_' + size + 'x' + size + (scale === 2 ? '@2x' : '') + '.png';
      run('sips', ['-Z', String(size * scale), 'src/main/assets/icon.png', '--out', path.join(icons, file)]);
    }
  }
  run('iconutil', ['-c', 'icns', icons, '-o', path.join(resources, 'electron.icns')]);
  fs.rmSync(icons, {recursive:true});
  for (const name of ['LICENSE', 'LICENSES.chromium.html']) fs.copyFileSync(path.join(dist,name),path.join(resources,name));
  installApp(resources);
  const expected = arch === 'x64' ? 'x86_64' : 'arm64';
  for (const file of [path.join(macOS, 'Tidings'), path.join(frameworks, 'Electron Framework.framework', 'Electron Framework')]) {
    const actual = run('lipo', ['-archs', file], { encoding: 'utf8' }).trim();
    if (actual !== expected) throw Error(`Expected ${expected}, found ${actual} in ${file}`);
  }
  for (const name of fs.readdirSync(frameworks)) {
    if (/\.(app|framework)$/.test(name)) {
      run('codesign', ['--force', '--deep', '--sign', '-', path.join(frameworks, name)]);
    }
  }
  run('codesign', ['--force', '--sign', '-', bundle]);
  run('codesign', ['--verify', '--deep', '--strict', bundle]);
  const zip = path.join(staging, `Tidings-${version}-macOS-${macTargets[arch]}-${arch}.zip`);
  run('ditto', ['-c', '-k', '--norsrc', '--noextattr', '--noacl', '--zlibCompressionLevel', '9', '--keepParent', bundle, zip]);
  fs.rmSync(dist, { recursive: true });
  console.log(path.relative(process.cwd(), zip));
}

// Replaces Electron's own icon and version details, which Windows shows in
// Explorer, the taskbar, Task Manager and permission prompts.
async function brandWindowsExecutable(file) {
  const { Data, NtExecutable, NtExecutableResource, Resource } = await import('resedit');
  const executable = NtExecutable.from(fs.readFileSync(file));
  const resources = NtExecutableResource.from(executable);
  const icons = Data.IconFile.from(fs.readFileSync('packaging/windows/icon.ico')).icons.map(icon => icon.data);
  for (const group of Resource.IconGroupEntry.fromEntries(resources.entries)) {
    Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group.id, group.lang, icons);
  }
  const [info] = Resource.VersionInfo.fromEntries(resources.entries);
  // These also write four-part version strings, so set the real ones afterwards.
  const numbers = version.split(/[-+]/)[0].split('.').map(Number);
  info.setFileVersion(...numbers, 0);
  info.setProductVersion(...numbers, 0);
  for (const language of info.getAllLanguagesForStringValues()) {
    info.setStringValues(language, {
      CompanyName: 'Tidings', FileDescription: 'Tidings', ProductName: 'Tidings', InternalName: 'Tidings',
      OriginalFilename: 'Tidings.exe', LegalCopyright: 'Copyright 2026 Fuxiao (fuxiaoai). Apache License 2.0.',
      FileVersion: version, ProductVersion: version
    });
  }
  info.outputToResourceEntries(resources.entries);
  resources.outputResource(executable);
  fs.writeFileSync(file, Buffer.from(executable.generate()));
}

// Linux can make the folder and ZIP too. The installer has to run once while it
// is being built, so that part needs Windows.
async function buildWindows(arch) {
  const archive = await downloadElectron('win32', arch);
  const bundle = path.join(staging, 'Tidings');
  fs.mkdirSync(bundle);
  if (process.platform === 'win32') {
    // Git for Windows can put a tar without ZIP support first in PATH.
    run(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', archive, '-C', bundle]);
  } else run('unzip', ['-q', archive, '-d', bundle]);
  const executable = path.join(bundle, 'Tidings.exe');
  fs.renameSync(path.join(bundle, 'electron.exe'), executable);
  // Electron ships 55 translations of its own few texts. Keep the languages Tidings
  // speaks; Windows falls back to English for the others.
  for (const name of fs.readdirSync(path.join(bundle, 'locales'))) {
    if (!/^(de|en|es|fr|ja|ko|pt|zh)\b/.test(name)) fs.unlinkSync(path.join(bundle, 'locales', name));
  }
  installApp(path.join(bundle, 'resources'));
  await brandWindowsExecutable(executable);

  const { build: pack, Platform, Arch } = require('electron-builder');
  const packages = await pack({
    targets: Platform.WINDOWS.createTarget(process.platform === 'win32' ? ['nsis', 'zip'] : ['zip'], Arch[arch]),
    prepackaged: bundle,
    config: { ...require('./packaging/windows/installer.js'), directories: { output: staging } },
    publish: 'never'
  });
  const setup = packages.find(file => path.basename(file) === installerName(version, arch));
  if (setup) {
    // Installed copies read this from the latest release to find updates.
    const manifest = path.join(staging, manifestName(arch));
    fs.writeFileSync(manifest, JSON.stringify({ version, size: fs.statSync(setup).size, sha256: await sha256(setup) }, null, 2) + '\n');
    packages.push(manifest);
  } else if (process.platform === 'win32') throw Error('The installer is missing or has an unexpected name.');
  console.log(path.relative(process.cwd(), bundle));
  for (const file of packages) if (/\.(exe|zip|json)$/.test(file)) console.log(path.relative(process.cwd(), file));
}

async function build() {
  if (mac) {
    for (const arch of requested ? [requested] : Object.keys(macTargets)) await buildMac(arch);
    return;
  }
  await buildWindows(requested || (process.arch === 'arm64' ? 'arm64' : 'x64'));
}

build().catch(error => {
  console.error(error);
  // An exit hook inside electron-builder would reset process.exitCode to 0.
  process.exit(1);
});
