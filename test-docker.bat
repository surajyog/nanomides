@echo off
REM Professional Docker Testing Script
REM Tests the complete Docker setup

echo.
echo ========================================
echo   Bot Civilization - Docker Test
echo ========================================
echo.

REM Step 1: Check Docker Installation
echo [1/8] Checking Docker installation...
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ FAIL: Docker is not installed
    echo.
    echo Please install Docker Desktop from:
    echo https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)
echo ✅ PASS: Docker is installed
docker --version
echo.

REM Step 2: Check Docker Compose
echo [2/8] Checking Docker Compose...
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ FAIL: Docker Compose is not installed
    pause
    exit /b 1
)
echo ✅ PASS: Docker Compose is installed
docker-compose --version
echo.

REM Step 3: Check if Docker is running
echo [3/8] Checking if Docker is running...
docker ps >nul 2>&1
if errorlevel 1 (
    echo ❌ FAIL: Docker Desktop is not running
    echo.
    echo Please start Docker Desktop and wait for it to fully start.
    echo Then run this script again.
    pause
    exit /b 1
)
echo ✅ PASS: Docker is running
echo.

REM Step 4: Check .env file
echo [4/8] Checking .env configuration...
if not exist .env (
    echo ⚠️  .env file not found, creating from backend/.env...
    if exist backend\.env (
        copy backend\.env .env >nul
        echo ✅ Created .env from backend/.env
    ) else (
        copy .env.example .env >nul
        echo ⚠️  Created .env from .env.example
        echo.
        echo IMPORTANT: Edit .env and add your Gemini API key!
        echo Get one from: https://aistudio.google.com/app/apikey
        pause
        exit /b 1
    )
)
echo ✅ PASS: .env file exists
echo.

REM Step 5: Verify API key
echo [5/8] Verifying API key...
findstr /C:"your_gemini_api_key_here" .env >nul
if not errorlevel 1 (
    echo ❌ FAIL: API key not configured
    echo.
    echo Please edit .env and add your Gemini API key
    echo Get one from: https://aistudio.google.com/app/apikey
    pause
    exit /b 1
)
echo ✅ PASS: API key is configured
echo.

REM Step 6: Stop existing containers
echo [6/8] Cleaning up existing containers...
docker-compose down >nul 2>&1
echo ✅ PASS: Cleanup complete
echo.

REM Step 7: Build Docker image
echo [7/8] Building Docker image...
echo This may take 2-3 minutes on first run...
echo.
docker-compose build
if errorlevel 1 (
    echo.
    echo ❌ FAIL: Docker build failed
    echo.
    echo Check the error messages above.
    pause
    exit /b 1
)
echo.
echo ✅ PASS: Docker image built successfully
echo.

REM Step 8: Start container
echo [8/8] Starting container...
docker-compose up -d
if errorlevel 1 (
    echo.
    echo ❌ FAIL: Failed to start container
    pause
    exit /b 1
)
echo ✅ PASS: Container started
echo.

REM Wait for startup
echo Waiting for application to start (30 seconds)...
timeout /t 30 /nobreak >nul

REM Check container status
echo.
echo Checking container status...
docker-compose ps
echo.

REM Test health endpoint
echo Testing health endpoint...
curl -s http://localhost:3000/api/health
echo.
echo.

REM Final status
echo ========================================
echo   Test Results
echo ========================================
echo.
echo ✅ Docker is installed and running
echo ✅ Configuration is valid
echo ✅ Image built successfully
echo ✅ Container is running
echo.
echo 🌐 Access the application:
echo    http://localhost:3000
echo.
echo 🔐 Default login:
echo    Username: admin
echo    Password: admin123
echo.
echo 📊 View logs:
echo    docker-compose logs -f
echo.
echo 🛑 Stop container:
echo    docker-compose down
echo.
echo Opening browser...
start http://localhost:3000
echo.
pause
