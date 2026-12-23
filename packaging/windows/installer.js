// electron-builder settings for the installer and portable ZIP made by build.js.
module.exports = {
  appId: 'org.tidings.reader',
  productName: 'Tidings',
  // Uploads fail or lose characters with spaces in the name.
  artifactName: '${productName}-${version}-Windows-${arch}.${ext}',
  win: { icon: 'packaging/windows/icon.ico' },
  nsis: {
    artifactName: '${productName}-${version}-Windows-${arch}-Setup.${ext}',
    // Installs for the current user by default, so no administrator is needed.
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    shortcutName: 'Tidings',
    // The library in %APPDATA%\TidingsReader survives an uninstall.
    deleteAppDataOnUninstall: false,
    differentialPackage: false,
    installerLanguages: ['zh_CN', 'en_US'],
    include: 'packaging/windows/installer.nsh'
  }
};
