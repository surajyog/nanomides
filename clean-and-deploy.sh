#!/bin/bash

echo "========================================"
echo "FAST GITHUB DEPLOYMENT"
echo "========================================"
echo ""

echo "[1/5] Cleaning database and cache..."
rm -f data/bot-civilization.db
rm -f data/bot-civilization.db-shm
rm -f data/bot-civilization.db-wal
rm -f backend/data/bot-civilization.db
rm -f backend/data/bot-civilization.db-shm
rm -f backend/data/bot-civilization.db-wal
rm -rf data/bots
rm -rf data/chat-memory
rm -rf data/batch-state
rm -rf .wwebjs_cache
rm -rf .wwebjs_auth
echo "Database cleaned!"
echo ""

echo "[2/5] Creating necessary directories..."
mkdir -p data/bots
mkdir -p data/chat-memory
mkdir -p data/batch-state
mkdir -p backend/data
echo "Directories created!"
echo ""

echo "[3/5] Adding all files to git..."
git add .
echo "Files added!"
echo ""

echo "[4/5] Committing changes..."
git commit -m "Complete Bot Civilization Platform - Gemini 3 Hackathon Submission"
echo "Committed!"
echo ""

echo "[5/5] Pushing to GitHub..."
git push origin main
echo ""

echo "========================================"
echo "DEPLOYMENT COMPLETE!"
echo "========================================"
echo ""
echo "Your project is now on GitHub!"
echo ""
