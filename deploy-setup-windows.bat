@echo off
REM TAFE Deployment Setup Script for Windows
REM Automated setup of local environment

echo.
echo ╔════════════════════════════════════════════════════════════════╗
echo ║       TAFE Deployment Setup - Windows                         ║
echo ║       Automated environment configuration                      ║
echo ╚════════════════════════════════════════════════════════════════╝
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js not found! Install from https://nodejs.org/
    pause
    exit /b 1
)
echo ✅ Node.js found: 
node --version

REM Check if npm is installed
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ npm not found!
    pause
    exit /b 1
)
echo ✅ npm found: 
npm --version

REM Check if PostgreSQL is installed
psql --version >nul 2>&1
if errorlevel 1 (
    echo ⚠️  PostgreSQL not found. Install from https://www.postgresql.org/
    echo    Continuing without database verification...
) else (
    echo ✅ PostgreSQL found: 
    psql --version
)

echo.
echo Creating directory structure...
mkdir C:\TAFE\backend\src 2>nul
mkdir C:\TAFE\frontend\src 2>nul
mkdir C:\TAFE\database 2>nul
echo ✅ Directories created

echo.
echo Setting up Backend...
cd /d C:\TAFE\backend
if exist "package.json" (
    echo ✅ package.json found
    npm install --silent
    echo ✅ Backend dependencies installed
) else (
    echo ⚠️  package.json not found in C:\TAFE\backend
    echo    Copy TAFE-backend-package.json to this directory
)

echo.
echo Setting up Frontend...
cd /d C:\TAFE\frontend
if exist "package.json" (
    echo ✅ package.json found
    npm install --silent
    echo ✅ Frontend dependencies installed
) else (
    echo ⚠️  package.json not found in C:\TAFE\frontend
    echo    Copy TAFE-frontend-package.json to this directory
)

echo.
echo ═══════════════════════════════════════════════════════════════
echo Setup Complete!
echo ═══════════════════════════════════════════════════════════════
echo.
echo Next steps:
echo 1. Configure .env files in backend and frontend
echo 2. Setup PostgreSQL database
echo 3. Run migrations: npm run migrate
echo 4. Start backend: npm run dev (in C:\TAFE\backend)
echo 5. Start frontend: npm run dev (in C:\TAFE\frontend)
echo.
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:3000
echo.
pause
