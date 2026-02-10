@echo off
REM Bot Civilization Platform - Docker Startup Script (Windows)
REM For Judges and Quick Demo

echo.
echo 🤖 Bot Civilization Platform - Docker Setup
echo ============================================
echo.

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not installed!
    echo Please install Docker Desktop from: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)

echo ✅ Docker is installed
echo.

REM Check if .env file exists
if not exist .env (
    echo ⚠️  .env file not found!
    echo.
    echo Creating .env from .env.example...
    copy .env.example .env
    echo.
    echo 📝 IMPORTANT: Edit .env file and add your Gemini API key
    echo    Get your free API key from: https://aistudio.google.com/app/apikey
    echo.
    echo    Then run this script again!
    pause
    exit /b 1
)

REM Check if API key is set
findstr /C:"your_gemini_api_key_here" .env >nul
if not errorlevel 1 (
    echo ⚠️  Gemini API key not configured!
    echo.
    echo 📝 Please edit .env file and replace 'your_gemini_api_key_here' with your actual API key
    echo    Get your free API key from: https://aistudio.google.com/app/apikey
    echo.
    pause
    exit /b 1
)

echo ✅ Configuration file found
echo.

REM Stop any existing containers
echo 🛑 Stopping existing containers...
docker-compose down 2>nul

REM Build and start
echo 🏗️  Building Docker image (this may take a few minutes on first run)...
docker-compose build

echo.
echo 🚀 Starting Bot Civilization Platform...
docker-compose up -d

echo.
echo ⏳ Waiting for application to start (30 seconds)...
timeout /t 30 /nobreak >nul

REM Check if container is running
docker-compose ps | findstr "Up" >nul
if not errorlevel 1 (
    echo.
    echo ✅ SUCCESS! Bot Civilization Platform is running!
    echo.
    echo 🌐 Access the application:
    echo    Frontend: http://localhost:3000
    echo    API Health: http://localhost:3000/api/health
    echo.
    echo 🔐 Default Login:
    echo    Username: admin
    echo    Password: admin123
    echo.
    echo 📊 View logs:
    echo    docker-compose logs -f
    echo.
    echo 🛑 Stop application:
    echo    docker-compose down
    echo.
    echo Opening browser...
    start http://localhost:3000
) else (
    echo.
    echo ❌ Failed to start! Check logs:
    echo    docker-compose logs
    echo.
)

pause
