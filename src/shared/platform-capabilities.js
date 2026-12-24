function platformCapabilities(platform = process.platform) {
  const os = String(platform || process.platform);
  const isMac = os === 'darwin';
  const isWindows = os === 'win32';
  return {
    os,
    isMac,
    isWindows,
    // The Dock on macOS, the taskbar button on Windows.
    dockBadge: isMac || isWindows
  };
}

module.exports = { platformCapabilities };
