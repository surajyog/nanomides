@echo off
echo ========================================
echo GITHUB AUTHENTICATION FIX
echo ========================================
echo.
echo You have 3 options:
echo.
echo 1. Use Personal Access Token (Recommended)
echo 2. Use SSH Key
echo 3. Login with correct account
echo.
echo ========================================
echo OPTION 1: Personal Access Token
echo ========================================
echo.
echo Step 1: Go to GitHub.com
echo Step 2: Settings > Developer settings > Personal access tokens > Tokens (classic)
echo Step 3: Generate new token (classic)
echo Step 4: Select: repo (all permissions)
echo Step 5: Copy the token
echo.
echo Then run this command:
echo git remote set-url origin https://YOUR_TOKEN@github.com/Yogesh1290/Nano-Mides.git
echo git push -u origin main
echo.
echo ========================================
echo OPTION 2: Use Your Own Repository
echo ========================================
echo.
echo If you want to push to YOUR account (surajyog):
echo.
echo 1. Create new repo on GitHub: https://github.com/new
echo 2. Name it: bot-civilization
echo 3. Run these commands:
echo.
echo git remote remove origin
echo git remote add origin https://github.com/surajyog/bot-civilization.git
echo git push -u origin main
echo.
echo ========================================
echo OPTION 3: Quick Fix (Use Token)
echo ========================================
echo.
set /p token="Paste your GitHub Personal Access Token here: "
echo.
echo Updating remote URL...
git remote set-url origin https://%token%@github.com/Yogesh1290/Nano-Mides.git
echo.
echo Pushing to GitHub...
git push -u origin main
echo.
echo DONE!
pause
