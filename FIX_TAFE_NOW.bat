@echo off
REM TAFE - Automatic Docker Fix
REM Run this to automatically fix the connection refused error

echo.
echo ╔════════════════════════════════════════════════════════════════╗
echo ║              TAFE AUTOMATIC FIX                                ║
echo ║         Fixing Docker Connection Refused Error                 ║
echo ╚════════════════════════════════════════════════════════════════╝
echo.

REM Check Docker
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker not found!
    echo.
    echo Install Docker from: https://www.docker.com/products/docker-desktop
    echo Then run this script again.
    pause
    exit /b 1
)

echo ✅ Docker found
echo.

REM Check docker-compose
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose not found!
    echo Reinstall Docker Desktop - it includes Docker Compose
    pause
    exit /b 1
)

echo ✅ Docker Compose found
echo.

REM Navigate to correct directory
cd /d "%~dp0"

echo.
echo 🛑 Stopping old containers...
docker-compose down

echo.
echo ⏳ Waiting 5 seconds...
timeout /t 5 /nobreak

echo.
echo 🚀 Starting TAFE with rebuild...
docker-compose up -d --build

echo.
echo ⏳ Waiting 60 seconds for services to start...
echo    (This is normal - building images and starting services)
timeout /t 60 /nobreak

echo.
echo ✅ Checking service status...
docker-compose ps

echo.
echo 📋 Checking logs for errors...
docker-compose logs --tail=20

echo.
echo ✅ Attempting to start browser...
timeout /t 3

REM Try to open browser
start http://localhost:5173 2>nul

if %ERRORLEVEL% EQU 0 (
    echo ✅ Browser opened!
) else (
    echo.
    echo ℹ️  Manual step: Open your browser and visit:
    echo    http://localhost:5173
)

echo.
echo ═══════════════════════════════════════════════════════════════════
echo.

REM Check if services are running
docker-compose ps | findstr "Up" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✅ SUCCESS! Services are running.
    echo.
    echo If you still see "Failed to Load Page":
    echo   1. Wait another 30 seconds
    echo   2. Refresh browser (F5)
    echo   3. Try Ctrl+Shift+Delete to clear cache
    echo.
) else (
    echo ⚠️  Services may still be starting.
    echo    If page doesn't load:
    echo    1. Wait 30 more seconds
    echo    2. Refresh browser
    echo.
)

echo.
echo 🔗 Open this URL in your browser:
echo    http://localhost:5173
echo.
echo ═══════════════════════════════════════════════════════════════════
echo.

pause
