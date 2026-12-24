!include "getProcessInfo.nsh"
Var pid

; Tidings usually keeps running in the tray, and the stock check would kill it.
; Ask it to quit first so it can finish saving. The stock check still follows,
; for older versions that do not know --quit and for a copy that hangs.
!macro customCheckAppRunning
  !insertmacro IS_POWERSHELL_AVAILABLE
  !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
  ${if} $R0 == 0
  ${andIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${ifNot} ${isUpdated}
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK askToQuit
      Quit
    ${endIf}
    askToQuit:
    DetailPrint "$(appClosing)"
    nsExec::Exec `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --quit`
    Pop $R0
    StrCpy $R1 0
    waitForQuit:
      Sleep 500
      IntOp $R1 $R1 + 1
      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 == 0
      ${andIf} $R1 < 20
        Goto waitForQuit
      ${endIf}
  ${endIf}
  !insertmacro _CHECK_APP_RUNNING
!macroend

; "Launch at startup" writes this value from inside the app. Remove it with the
; app, but keep it when an uninstall is only one step of an upgrade.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "org.tidings.reader"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "org.tidings.reader"
  ${endIf}
!macroend
