; "Launch at startup" writes this value from inside the app. Remove it with the
; app, but keep it when an uninstall is only one step of an upgrade.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "org.tidings.reader"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "org.tidings.reader"
  ${endIf}
!macroend
