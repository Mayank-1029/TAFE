#!/bin/bash
# TAFE Deployment Setup Script for macOS/Linux

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║       TAFE Deployment Setup - macOS/Linux                      ║"
echo "║       Automated environment configuration                      ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found! Install from https://nodejs.org/"
    exit 1
fi
echo "✅ Node.js found: $(node --version)"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm not found!"
    exit 1
fi
echo "✅ npm found: $(npm --version)"

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL not found. Install with:"
    echo "   macOS: brew install postgresql"
    echo "   Linux: sudo apt-get install postgresql"
    echo "   Continuing without database verification..."
else
    echo "✅ PostgreSQL found: $(psql --version)"
fi

echo ""
echo "Creating directory structure..."
mkdir -p ~/TAFE/backend/src
mkdir -p ~/TAFE/frontend/src
mkdir -p ~/TAFE/database
echo "✅ Directories created at ~/TAFE/"

echo ""
echo "Setting up Backend..."
cd ~/TAFE/backend
if [ -f "package.json" ]; then
    echo "✅ package.json found"
    npm install --silent
    echo "✅ Backend dependencies installed"
else
    echo "⚠️  package.json not found in ~/TAFE/backend"
    echo "    Copy TAFE-backend-package.json to this directory"
fi

echo ""
echo "Setting up Frontend..."
cd ~/TAFE/frontend
if [ -f "package.json" ]; then
    echo "✅ package.json found"
    npm install --silent
    echo "✅ Frontend dependencies installed"
else
    echo "⚠️  package.json not found in ~/TAFE/frontend"
    echo "    Copy TAFE-frontend-package.json to this directory"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "Setup Complete!"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo "1. Configure .env files in backend and frontend"
echo "2. Setup PostgreSQL database"
echo "3. Run migrations: npm run migrate"
echo "4. Start backend: npm run dev (in ~/TAFE/backend)"
echo "5. Start frontend: npm run dev (in ~/TAFE/frontend)"
echo ""
echo "Frontend: http://localhost:5173"
echo "Backend:  http://localhost:3000"
echo ""
