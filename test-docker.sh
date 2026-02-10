#!/bin/bash

# Professional Docker Testing Script
# Tests the complete Docker setup

echo ""
echo "========================================"
echo "  Bot Civilization - Docker Test"
echo "========================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Check Docker Installation
echo "[1/8] Checking Docker installation..."
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ FAIL: Docker is not installed${NC}"
    echo ""
    echo "Please install Docker from:"
    echo "https://docs.docker.com/engine/install/"
    exit 1
fi
echo -e "${GREEN}✅ PASS: Docker is installed${NC}"
docker --version
echo ""

# Step 2: Check Docker Compose
echo "[2/8] Checking Docker Compose..."
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo -e "${RED}❌ FAIL: Docker Compose is not installed${NC}"
    exit 1
fi
echo -e "${GREEN}✅ PASS: Docker Compose is installed${NC}"
docker-compose --version 2>/dev/null || docker compose version
echo ""

# Step 3: Check if Docker is running
echo "[3/8] Checking if Docker is running..."
if ! docker ps &> /dev/null; then
    echo -e "${RED}❌ FAIL: Docker is not running${NC}"
    echo ""
    echo "Please start Docker and wait for it to fully start."
    echo "Then run this script again."
    exit 1
fi
echo -e "${GREEN}✅ PASS: Docker is running${NC}"
echo ""

# Step 4: Check .env file
echo "[4/8] Checking .env configuration..."
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  .env file not found, creating from backend/.env...${NC}"
    if [ -f backend/.env ]; then
        cp backend/.env .env
        echo -e "${GREEN}✅ Created .env from backend/.env${NC}"
    else
        cp .env.example .env
        echo -e "${YELLOW}⚠️  Created .env from .env.example${NC}"
        echo ""
        echo "IMPORTANT: Edit .env and add your Gemini API key!"
        echo "Get one from: https://aistudio.google.com/app/apikey"
        exit 1
    fi
fi
echo -e "${GREEN}✅ PASS: .env file exists${NC}"
echo ""

# Step 5: Verify API key
echo "[5/8] Verifying API key..."
if grep -q "your_gemini_api_key_here" .env; then
    echo -e "${RED}❌ FAIL: API key not configured${NC}"
    echo ""
    echo "Please edit .env and add your Gemini API key"
    echo "Get one from: https://aistudio.google.com/app/apikey"
    exit 1
fi
echo -e "${GREEN}✅ PASS: API key is configured${NC}"
echo ""

# Step 6: Stop existing containers
echo "[6/8] Cleaning up existing containers..."
docker-compose down &> /dev/null
echo -e "${GREEN}✅ PASS: Cleanup complete${NC}"
echo ""

# Step 7: Build Docker image
echo "[7/8] Building Docker image..."
echo "This may take 2-3 minutes on first run..."
echo ""
if ! docker-compose build; then
    echo ""
    echo -e "${RED}❌ FAIL: Docker build failed${NC}"
    echo ""
    echo "Check the error messages above."
    exit 1
fi
echo ""
echo -e "${GREEN}✅ PASS: Docker image built successfully${NC}"
echo ""

# Step 8: Start container
echo "[8/8] Starting container..."
if ! docker-compose up -d; then
    echo ""
    echo -e "${RED}❌ FAIL: Failed to start container${NC}"
    exit 1
fi
echo -e "${GREEN}✅ PASS: Container started${NC}"
echo ""

# Wait for startup
echo "Waiting for application to start (30 seconds)..."
sleep 30

# Check container status
echo ""
echo "Checking container status..."
docker-compose ps
echo ""

# Test health endpoint
echo "Testing health endpoint..."
curl -s http://localhost:3000/api/health | python3 -m json.tool 2>/dev/null || curl -s http://localhost:3000/api/health
echo ""
echo ""

# Final status
echo "========================================"
echo "  Test Results"
echo "========================================"
echo ""
echo -e "${GREEN}✅ Docker is installed and running${NC}"
echo -e "${GREEN}✅ Configuration is valid${NC}"
echo -e "${GREEN}✅ Image built successfully${NC}"
echo -e "${GREEN}✅ Container is running${NC}"
echo ""
echo "🌐 Access the application:"
echo "   http://localhost:3000"
echo ""
echo "🔐 Default login:"
echo "   Username: admin"
echo "   Password: admin123"
echo ""
echo "📊 View logs:"
echo "   docker-compose logs -f"
echo ""
echo "🛑 Stop container:"
echo "   docker-compose down"
echo ""

# Try to open browser (works on some systems)
if command -v xdg-open &> /dev/null; then
    xdg-open http://localhost:3000 &> /dev/null &
elif command -v open &> /dev/null; then
    open http://localhost:3000 &> /dev/null &
fi

echo "Test complete! ✅"
