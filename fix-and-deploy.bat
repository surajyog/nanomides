@echo off
echo Removing problematic files...
rmdir /s /q data\whatsapp-session 2>nul
rmdir /s /q data\tasks 2>nul
echo.
echo Adding files to git...
git add .
echo.
echo Committing...
git commit -m "Bot Civilization Platform - Gemini 3 Hackathon Submission"
echo.
echo Pushing to GitHub...
git push origin main
echo.
echo DONE!
pause
