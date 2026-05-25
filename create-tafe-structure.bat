@echo off
REM TAFE Project Directory Structure Setup Script
REM Run this script as Administrator to create the complete directory structure

echo Creating TAFE Project Structure...

REM Create root directory
mkdir C:\TAFE

REM Create backend structure
mkdir C:\TAFE\backend\src\config
mkdir C:\TAFE\backend\src\services
mkdir C:\TAFE\backend\src\routes
mkdir C:\TAFE\backend\src\models
mkdir C:\TAFE\backend\src\middleware
mkdir C:\TAFE\backend\src\utils
mkdir C:\TAFE\backend\migrations

REM Create frontend structure
mkdir C:\TAFE\frontend\src\components
mkdir C:\TAFE\frontend\src\pages
mkdir C:\TAFE\frontend\src\services
mkdir C:\TAFE\frontend\src\store
mkdir C:\TAFE\frontend\src\utils

REM Create mobile stub
mkdir C:\TAFE\mobile

REM Create docs
mkdir C:\TAFE\docs

echo.
echo ✓ Directory structure created successfully at C:\TAFE
echo.
echo Next steps:
echo 1. Copy backend-package.json to C:\TAFE\backend\package.json
echo 2. Copy backend-tsconfig.json to C:\TAFE\backend\tsconfig.json
echo 3. Copy backend-.env.example to C:\TAFE\backend\.env.example
echo 4. Copy frontend-package.json to C:\TAFE\frontend\package.json
echo 5. Copy TAFE-README.md to C:\TAFE\README.md
echo.
pause
