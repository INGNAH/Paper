@echo off
cd /d "%~dp0"
where node >nul 2>&1
if %errorlevel%==0 (
  node preview.mjs --open
  if errorlevel 1 pause
  exit /b 0
)
where python >nul 2>&1
if %errorlevel%==0 (
  start "" /b cmd /c "timeout /t 1 /nobreak >nul & start http://127.0.0.1:8766/"
  python -m http.server 8766 --bind 127.0.0.1
  if errorlevel 1 pause
  exit /b 0
)
where py >nul 2>&1
if %errorlevel%==0 (
  start "" /b cmd /c "timeout /t 1 /nobreak >nul & start http://127.0.0.1:8766/"
  py -3 -m http.server 8766 --bind 127.0.0.1
  if errorlevel 1 pause
  exit /b 0
)
echo [Error] Please install Node.js or Python 3 first.
pause
exit /b 1
