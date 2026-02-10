@echo off
echo ========================================
echo FAST GITHUB DEPLOYMENT
echo ========================================
echo.

echo [1/5] Cleaning database and cache...
if exist data\bot-civilization.db del /f data\bot-civilization.db
if exist data\bot-civilization.db-shm del /f data\bot-civilization.db-shm
if exist data\bot-civilization.db-wal del /f data\bot-civilization.db-wal
if exist backend\data\bot-civilization.db del /f backend\data\bot-civilization.db
if exist backend\data\bot-civilization.db-shm del /f backend\data\bot-civilization.db-shm
if exist backend\data\bot-civilization.db-wal del /f backend\data\bot-civilization.db-wal
rmdir /s /q data\bots 2>nul
rmdir /s /q data\chat-memory 2>nul
rmdir /s /q data\batch-state 2>nul
rmdir /s /q .wwebjs_cache 2>nul
rmdir /s /q .wwebjs_auth 2>nul
echo Database cleaned!
echo.

echo [2/5] Creating necessary directories...
if not exist data mkdir data
if not exist data\bots mkdir data\bots
if not exist data\chat-memory mkdir data\chat-memory
if not exist data\batch-state mkdir data\batch-state
if not exist backend\data mkdir backend\data
echo Directories created!
echo.

echo [3/5] Adding all files to git...
git add .
echo Files added!
echo.

echo [4/5] Committing changes...
git commit -m "Complete Bot Civilization Platform - Gemini 3 Hackathon Submission"
echo Committed!
echo.

echo [5/5] Pushing to GitHub...
git push origin main
echo.

echo ========================================
echo DEPLOYMENT COMPLETE!
echo ========================================
echo.
echo Your project is now on GitHub!
echo.
pause
