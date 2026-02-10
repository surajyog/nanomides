# 🐳 Docker Setup Guide - Bot Civilization Platform

This guide will help judges and users run the Bot Civilization Platform using Docker.

## 📋 Prerequisites

- Docker Desktop (Windows/Mac) or Docker Engine (Linux)
- Docker Compose v2.0+
- At least 2GB free disk space
- Gemini API Key (get from https://aistudio.google.com/app/apikey)

## 🚀 Quick Start (3 Steps)

### Step 1: Clone and Configure

```bash
# Clone the repository
git clone <your-repo-url>
cd bot-civilization

# Create environment file
cp .env.example .env

# Edit .env and add your API key
# GEMINI_API_KEY=your_actual_api_key_here
```

### Step 2: Build and Run

```bash
# Build and start the container
docker-compose up -d

# Check logs
docker-compose logs -f
```

### Step 3: Access the Application

Open your browser and navigate to:
- **Frontend**: http://localhost:3000
- **API**: http://localhost:3000/api/health

**Default Login Credentials:**
- Username: `admin`
- Password: `admin123`

## 📦 What's Included

The Docker setup includes:
- ✅ Node.js 20 Alpine (lightweight)
- ✅ All dependencies pre-installed
- ✅ SQLite database with auto-migrations
- ✅ WhatsApp integration support
- ✅ Persistent data volumes
- ✅ Health checks
- ✅ Production-optimized build

## 🔧 Configuration

### Environment Variables

Edit `.env` file before running:

```env
# Required
GEMINI_API_KEY=your_gemini_api_key_here

# Optional
JWT_SECRET=your-super-secret-jwt-key
SERPER_API_KEY=your_serper_api_key_for_web_search
PORT=3000
NODE_ENV=production
```

### Ports

By default, the application runs on port 3000. To change:

```yaml
# In docker-compose.yml
ports:
  - "8080:3000"  # Change 8080 to your preferred port
```

## 📊 Docker Commands

### Start the Application
```bash
docker-compose up -d
```

### Stop the Application
```bash
docker-compose down
```

### View Logs
```bash
# All logs
docker-compose logs -f

# Last 100 lines
docker-compose logs --tail=100 -f
```

### Restart the Application
```bash
docker-compose restart
```

### Rebuild After Code Changes
```bash
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Check Container Status
```bash
docker-compose ps
```

### Access Container Shell
```bash
docker exec -it bot-civilization sh
```

## 💾 Data Persistence

The following directories are persisted as volumes:
- `./data` - Bot configurations and task data
- `./backend/data` - SQLite database
- `./.wwebjs_cache` - WhatsApp session cache
- `./.wwebjs_auth` - WhatsApp authentication

**Important**: Don't delete these folders or you'll lose your data!

## 🔍 Troubleshooting

### Container Won't Start

```bash
# Check logs for errors
docker-compose logs

# Check if port 3000 is already in use
# Windows
netstat -ano | findstr :3000

# Linux/Mac
lsof -i :3000
```

### Database Issues

```bash
# Reset database (WARNING: Deletes all data)
docker-compose down
rm -rf data backend/data
docker-compose up -d
```

### API Key Not Working

```bash
# Verify environment variables
docker exec bot-civilization env | grep GEMINI

# Check if .env file is properly formatted (no spaces around =)
cat .env
```

### WhatsApp Not Connecting

```bash
# Check logs for QR code
docker-compose logs -f | grep QR

# Restart WhatsApp service
docker-compose restart
```

## 🏥 Health Check

The application includes automatic health checks:

```bash
# Manual health check
curl http://localhost:3000/api/health

# Expected response:
# {
#   "status": "healthy",
#   "timestamp": "2026-02-10T...",
#   "database": "sqlite",
#   "version": "1.0.0"
# }
```

## 🎯 For Judges

### Quick Demo Setup (5 minutes)

1. **Install Docker Desktop** (if not already installed)
   - Windows: https://docs.docker.com/desktop/install/windows-install/
   - Mac: https://docs.docker.com/desktop/install/mac-install/
   - Linux: https://docs.docker.com/engine/install/

2. **Get Gemini API Key** (free)
   - Visit: https://aistudio.google.com/app/apikey
   - Click "Create API Key"
   - Copy the key

3. **Run the Application**
   ```bash
   # Create .env file
   echo "GEMINI_API_KEY=your_key_here" > .env
   
   # Start application
   docker-compose up -d
   
   # Wait 30 seconds for startup
   timeout 30
   
   # Open browser
   start http://localhost:3000  # Windows
   open http://localhost:3000   # Mac
   ```

4. **Login and Explore**
   - Username: `admin`
   - Password: `admin123`
   - Try creating bots, tasks, or chatting with the AI

### Demo Features to Test

1. **Bot Library** - Create and manage AI bots
2. **Task System** - Create tasks with multiple bots
3. **Chatbot** - Chat with AI using OpenClaw architecture
4. **Training Lab** - AGI-style pattern learning system
5. **WhatsApp Integration** - Connect WhatsApp (optional)

## 🔒 Security Notes

- Change default admin password after first login
- Keep your `.env` file secure (never commit to git)
- Use strong JWT_SECRET in production
- The container runs as non-root user for security

## 📈 Performance

- **Startup Time**: ~30 seconds
- **Memory Usage**: ~300-500MB
- **CPU Usage**: Low (spikes during AI operations)
- **Disk Space**: ~500MB (container + data)

## 🆘 Support

If you encounter issues:

1. Check logs: `docker-compose logs -f`
2. Verify .env file has correct API key
3. Ensure port 3000 is not in use
4. Try rebuilding: `docker-compose build --no-cache`

## 📝 Notes

- First startup takes longer (building image)
- Subsequent starts are much faster
- Data persists between container restarts
- WhatsApp QR code appears in logs on first connection

---

**Built for Hackathon Judges** ❤️  
One-command deployment, zero configuration hassle!
