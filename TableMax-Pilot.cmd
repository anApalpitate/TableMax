@echo off
setlocal
cd /d "%~dp0"
set "TSX_DISABLE_CACHE=1"
set "NODE_DISABLE_COMPILE_CACHE=1"
set "PILOT_OPTIONS="
if /i "%~1"=="--local-test" set "PILOT_OPTIONS=--local --no-browser"
node --disable-warning=ExperimentalWarning --import tsx tools/pilot/start.mjs %PILOT_OPTIONS%
if errorlevel 1 (
  echo Check tools\pilot\README.md for setup instructions.
  if not defined PILOT_OPTIONS pause
  exit /b 1
)
endlocal
