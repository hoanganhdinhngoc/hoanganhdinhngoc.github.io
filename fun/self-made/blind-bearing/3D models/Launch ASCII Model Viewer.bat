@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title BLIND BEARING - 3D ASCII Naval Model Studio

echo ========================================================================
echo   BLIND BEARING // 3D ASCII NAVAL MODEL STUDIO
echo   Khoi dong may chu xem truoc mo hinh 3D trong folder "3D models"...
echo ========================================================================
echo.

python -c "import sys; sys.exit(0 if sys.version_info[0]>=3 else 1)" >nul 2>&1
if %errorlevel%==0 (
  echo [Runtime] Python 3 detected. Launching viewer...
  python "%~dp0viewer\server.py"
  goto :end
)

py -3 -c "import sys" >nul 2>&1
if %errorlevel%==0 (
  echo [Runtime] Python 3 Launcher ^(py -3^) detected. Launching viewer...
  py -3 "%~dp0viewer\server.py"
  goto :end
)

node -e "process.exit(0)" >nul 2>&1
if %errorlevel%==0 (
  echo [Runtime] Node.js detected. Launching viewer...
  node "%~dp0viewer\server.js"
  goto :end
)

echo [Runtime] Using built-in Windows PowerShell HttpListener...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0viewer\server.ps1"

:end
if errorlevel 1 (
  echo.
  echo [ERROR] Server stopped unexpectedly. Press any key to exit.
  pause >nul
)
endlocal
