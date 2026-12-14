@echo off
rem Starts every ClaimDesk service at once: the API (8000), the customer app (3000)
rem and the ops desk (3001). Press Ctrl+C in this window to stop them all.
setlocal
cd /d "%~dp0"
title ClaimDesk

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20.19 or later is needed. Get it from https://nodejs.org and run this again.
  goto :fail
)
where uv >nul 2>nul
if errorlevel 1 (
  echo uv is needed to run the Python API. Get it from https://docs.astral.sh/uv/ and run this again.
  goto :fail
)

echo Installing what ClaimDesk needs (fast after the first run)...
call npm run setup
if errorlevel 1 (
  echo Setup failed. Check the messages above.
  goto :fail
)

rem Open both apps in the browser once the customer app answers, giving up after two minutes.
rem Set CLAIMDESK_NO_BROWSER=1 to skip this.
if not defined CLAIMDESK_NO_BROWSER start "" /b powershell -NoProfile -Command "$deadline = (Get-Date).AddMinutes(2); while ((Get-Date) -lt $deadline) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:3000 | Out-Null; Start-Process http://localhost:3000; Start-Process http://localhost:3001; break } catch { Start-Sleep -Seconds 1 } }"

echo.
echo   Customer app  http://localhost:3000
echo   Ops desk      http://localhost:3001
echo   API           http://localhost:8000/docs
echo.
echo Press Ctrl+C to stop everything.
echo.
call npm run dev
goto :eof

:fail
pause
exit /b 1
