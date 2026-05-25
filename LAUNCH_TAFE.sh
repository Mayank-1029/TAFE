#!/bin/bash
# TAFE One-Click Launcher
# Starts everything and gives you a live link in 5 minutes

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                  🚀 TAFE ONE-CLICK LAUNCHER 🚀                ║"
echo "║             Your WhatsApp Alternative - Live in 5 min          ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    echo "❌ Docker not found!"
    echo ""
    echo "Install Docker from: https://www.docker.com/products/docker-desktop"
    echo "Then run this script again."
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose not found!"
    echo "Typically installed with Docker Desktop. Try reinstalling."
    exit 1
fi

echo "✅ Docker found: $(docker --version)"
echo "✅ Docker Compose found: $(docker-compose --version)"
echo ""

# Start services
echo "🚀 Starting TAFE services..."
echo ""

docker-compose up -d

if [ $? -ne 0 ]; then
    echo "❌ Failed to start services"
    exit 1
fi

echo ""
echo "⏳ Waiting for services to start (30 seconds)..."
sleep 30

# Check if services are running
echo ""
echo "✅ Services starting..."
docker-compose ps

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                   ✨ TAFE IS NOW LIVE! ✨                     ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

echo "🔗 OPEN YOUR BROWSER AND GO TO:"
echo ""
echo "   👉 http://localhost:5173"
echo ""
echo "═══════════════════════════════════════════════════════════════════"
echo ""

echo "🎯 WHAT TO DO:"
echo ""
echo "  1. Register a new account"
echo "     • Enter phone number: +1234567890"
echo "     • Create password"
echo "     • Click Register"
echo ""
echo "  2. Login with your credentials"
echo ""
echo "  3. Search another user"
echo "     • Get their TAFE ID (format: TAFE-XXXXXX)"
echo "     • Search in app"
echo ""
echo "  4. Send encrypted messages!"
echo ""
echo "═══════════════════════════════════════════════════════════════════"
echo ""

echo "📊 SERVICE DETAILS:"
echo ""
echo "  Frontend:     http://localhost:5173"
echo "  Backend API:  http://localhost:3000"
echo "  Database:     PostgreSQL on localhost:5432"
echo "  Cache:        Redis on localhost:6379"
echo ""

echo "🛠️  MANAGEMENT:"
echo ""
echo "  View logs:       docker-compose logs -f"
echo "  Restart:         docker-compose restart"
echo "  Stop all:        docker-compose down"
echo "  Rebuild:         docker-compose up -d --build"
echo ""

echo "═══════════════════════════════════════════════════════════════════"
echo ""

echo "✅ TAFE is ready!"
echo ""
echo "Open your browser now: http://localhost:5173"
echo ""
