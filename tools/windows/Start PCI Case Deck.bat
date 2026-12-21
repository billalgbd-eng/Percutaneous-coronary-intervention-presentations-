@echo off
rem PCI Case Deck launcher. Opens the app in its own Microsoft Edge window, offline:
rem   - a separate Edge profile used only by this app (no sign-in, no sync, no extensions)
rem   - every internet name lookup is blocked in that window
rem The page itself also forbids all network connections (Content-Security-Policy).
setlocal
set "APP=%~dp0PCI-Case-Deck.html"
if not exist "%APP%" (
  echo PCI-Case-Deck.html must be in the same folder as this launcher.
  pause
  exit /b 1
)
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" (
  echo Microsoft Edge was not found. Opening the app in your default browser instead.
  start "" "%APP%"
  exit /b 0
)
for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "([System.Uri]$env:APP).AbsoluteUri"`) do set "URL=%%U"
if not defined URL set "URL=%APP%"
start "" "%EDGE%" --app="%URL%" --user-data-dir="%LOCALAPPDATA%\PCICaseDeck\EdgeProfile" --no-first-run --no-default-browser-check --disable-extensions --disable-sync --disable-background-networking --host-resolver-rules="MAP * ~NOTFOUND" --window-size=1400,950
