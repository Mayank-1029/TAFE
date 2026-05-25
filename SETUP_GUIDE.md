# TAFE Project Setup Guide

## Files Created

The following files have been created in your current directory to help you set up the TAFE project structure:

### Scripts to Execute
1. **create-tafe-structure.bat** - Batch file for creating directories (Windows Command Prompt)
2. **create-tafe-structure.ps1** - PowerShell script for creating directories

### Configuration Files (Ready to Copy)
1. **backend-package.json** - Backend npm package configuration
2. **backend-tsconfig.json** - Backend TypeScript configuration
3. **backend-.env.example** - Backend environment variables template
4. **frontend-package.json** - Frontend npm package configuration
5. **TAFE-README.md** - Main project README

## Setup Instructions

### Option 1: Using Batch File (Easiest)
1. Open Command Prompt as Administrator
2. Navigate to the directory containing `create-tafe-structure.bat`
3. Run: `create-tafe-structure.bat`
4. Copy the configuration files to their respective locations

### Option 2: Using PowerShell
1. Open PowerShell as Administrator
2. Navigate to the directory containing `create-tafe-structure.ps1`
3. Run: `powershell -ExecutionPolicy Bypass -File create-tafe-structure.ps1`

### Option 3: Manual Creation
If neither script works, manually create these directories:

**Backend:**
```
C:\TAFE\backend\src\config
C:\TAFE\backend\src\services
C:\TAFE\backend\src\routes
C:\TAFE\backend\src\models
C:\TAFE\backend\src\middleware
C:\TAFE\backend\src\utils
C:\TAFE\backend\migrations
```

**Frontend:**
```
C:\TAFE\frontend\src\components
C:\TAFE\frontend\src\pages
C:\TAFE\frontend\src\services
C:\TAFE\frontend\src\store
C:\TAFE\frontend\src\utils
```

**Other:**
```
C:\TAFE\mobile
C:\TAFE\docs
```

## Copying Configuration Files

Once directories are created, copy these files:

```
backend-package.json → C:\TAFE\backend\package.json
backend-tsconfig.json → C:\TAFE\backend\tsconfig.json
backend-.env.example → C:\TAFE\backend\.env.example
frontend-package.json → C:\TAFE\frontend\package.json
TAFE-README.md → C:\TAFE\README.md
```

## Complete Directory Structure After Setup

```
C:\TAFE\
├── backend\
│   ├── src\
│   │   ├── config\
│   │   ├── services\
│   │   ├── routes\
│   │   ├── models\
│   │   ├── middleware\
│   │   └── utils\
│   ├── migrations\
│   ├── .env.example
│   ├── tsconfig.json
│   └── package.json
├── frontend\
│   ├── src\
│   │   ├── components\
│   │   ├── pages\
│   │   ├── services\
│   │   ├── store\
│   │   └── utils\
│   └── package.json
├── mobile\
├── docs\
└── README.md
```

## Next Steps

1. **Install Backend Dependencies**
   ```bash
   cd C:\TAFE\backend
   npm install
   ```

2. **Install Frontend Dependencies**
   ```bash
   cd C:\TAFE\frontend
   npm install
   ```

3. **Configure Environment**
   ```bash
   cd C:\TAFE\backend
   cp .env.example .env
   # Edit .env with your database and configuration details
   ```

4. **Start Development**
   ```bash
   # Terminal 1 - Backend
   cd C:\TAFE\backend
   npm run dev
   
   # Terminal 2 - Frontend
   cd C:\TAFE\frontend
   npm run dev
   ```

## Troubleshooting

- **Permission Denied**: Run scripts as Administrator
- **mkdir command not found**: Use the PowerShell script instead
- **File already exists**: Delete existing C:\TAFE directory and retry
