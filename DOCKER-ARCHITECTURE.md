# 🏗️ Docker Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         JUDGE'S SYSTEM                          │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                    Docker Container                       │ │
│  │                  (bot-civilization)                       │ │
│  │                                                           │ │
│  │  ┌─────────────────────────────────────────────────────┐ │ │
│  │  │              Frontend (React + Vite)                │ │ │
│  │  │                                                     │ │ │
│  │  │  • Bot Library UI                                  │ │ │
│  │  │  • Task Management UI                              │ │ │
│  │  │  • Chatbot Interface                               │ │ │
│  │  │  • Training Lab UI                                 │ │ │
│  │  │  • Analytics Dashboard                             │ │ │
│  │  │                                                     │ │ │
│  │  │  Built: /app/dist                                  │ │ │
│  │  └─────────────────────────────────────────────────────┘ │ │
│  │                          ↓                                │ │
│  │  ┌─────────────────────────────────────────────────────┐ │ │
│  │  │           Backend API (Express.js)                  │ │ │
│  │  │                                                     │ │ │
│  │  │  • REST API Endpoints                              │ │ │
│  │  │  • Authentication (JWT)                            │ │ │
│  │  │  • Bot Management                                  │ │ │
│  │  │  • Task Execution                                  │ │ │
│  │  │  • Chatbot (OpenClaw)                              │ │ │
│  │  │  • Training Orchestrator                           │ │ │
│  │  │  • WhatsApp Integration                            │ │ │
│  │  │                                                     │ │ │
│  │  │  Port: 3000                                        │ │ │
│  │  └─────────────────────────────────────────────────────┘ │ │
│  │                          ↓                                │ │
│  │  ┌─────────────────────────────────────────────────────┐ │ │
│  │  │              SQLite Database                        │ │ │
│  │  │                                                     │ │ │
│  │  │  • Users & Authentication                          │ │ │
│  │  │  • Bots & Categories                               │ │ │
│  │  │  • Tasks & Results                                 │ │ │
│  │  │  • Training Sessions                               │ │ │
│  │  │  • Chat Memory                                     │ │ │
│  │  │                                                     │ │ │
│  │  │  Location: /app/data/bot-civilization.db          │ │ │
│  │  └─────────────────────────────────────────────────────┘ │ │
│  │                          ↓                                │ │
│  │  ┌─────────────────────────────────────────────────────┐ │ │
│  │  │            External Services                        │ │ │
│  │  │                                                     │ │ │
│  │  │  • Gemini API (AI Processing)                      │ │ │
│  │  │  • Serper API (Web Search)                         │ │ │
│  │  │  • WhatsApp Web (Optional)                         │ │ │
│  │  └─────────────────────────────────────────────────────┘ │ │
│  │                                                           │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                  Persistent Volumes                       │ │
│  │                                                           │ │
│  │  ./data              → Bot configs & tasks               │ │
│  │  ./backend/data      → SQLite database                   │ │
│  │  ./.wwebjs_cache     → WhatsApp session                  │ │
│  │  ./.wwebjs_auth      → WhatsApp auth                     │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
                    http://localhost:3000
```

## Build Process

```
┌─────────────────────────────────────────────────────────────────┐
│                    Multi-Stage Docker Build                     │
└─────────────────────────────────────────────────────────────────┘

Stage 1: Builder
┌─────────────────────────────────────────────────────────────────┐
│  FROM node:20-alpine                                            │
│                                                                 │
│  1. Install build dependencies                                 │
│     • Python3, make, g++                                       │
│     • Cairo, Pango (for canvas)                                │
│     • Chromium (for WhatsApp)                                  │
│                                                                 │
│  2. Copy package files                                         │
│     • package.json, package-lock.json                          │
│                                                                 │
│  3. Install dependencies                                       │
│     • npm ci --only=production                                 │
│                                                                 │
│  4. Copy source code                                           │
│     • All application files                                    │
│                                                                 │
│  5. Build frontend                                             │
│     • npm run build → /app/dist                                │
└─────────────────────────────────────────────────────────────────┘
                              ↓
Stage 2: Production
┌─────────────────────────────────────────────────────────────────┐
│  FROM node:20-alpine                                            │
│                                                                 │
│  1. Install runtime dependencies                               │
│     • Chromium, fonts, libraries                               │
│                                                                 │
│  2. Create non-root user                                       │
│     • nodejs:nodejs (UID 1001)                                 │
│                                                                 │
│  3. Copy from builder                                          │
│     • node_modules                                             │
│     • Built frontend (dist)                                    │
│     • Application code                                         │
│                                                                 │
│  4. Set permissions                                            │
│     • chown nodejs:nodejs                                      │
│                                                                 │
│  5. Configure health check                                     │
│     • Every 30s check /api/health                              │
│                                                                 │
│  6. Start application                                          │
│     • CMD ["node", "backend/server-new.js"]                    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
                    Running Container
```

## Deployment Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                      Judge's Actions                            │
└─────────────────────────────────────────────────────────────────┘

Step 1: Get API Key
┌─────────────────────────────────────────────────────────────────┐
│  Visit: https://aistudio.google.com/app/apikey                 │
│  Click: "Create API Key"                                       │
│  Copy: AIzaSy...                                               │
└─────────────────────────────────────────────────────────────────┘
                              ↓
Step 2: Configure
┌─────────────────────────────────────────────────────────────────┐
│  cp .env.example .env                                          │
│  Edit .env:                                                    │
│    GEMINI_API_KEY=AIzaSy...                                    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
Step 3: Run Docker
┌─────────────────────────────────────────────────────────────────┐
│  docker-compose up -d                                          │
│                                                                 │
│  OR use automated script:                                      │
│    Windows: start-docker.bat                                   │
│    Linux/Mac: ./start-docker.sh                                │
└─────────────────────────────────────────────────────────────────┘
                              ↓
Step 4: Wait for Startup
┌─────────────────────────────────────────────────────────────────┐
│  Container starts (~30 seconds)                                │
│  • Database migrations run                                     │
│  • Default admin user created                                  │
│  • Health checks pass                                          │
└─────────────────────────────────────────────────────────────────┘
                              ↓
Step 5: Access Application
┌─────────────────────────────────────────────────────────────────┐
│  Open: http://localhost:3000                                   │
│  Login: admin / admin123                                       │
│  Explore: All features ready!                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Network Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Host System                             │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Browser                              │   │
│  │              http://localhost:3000                      │   │
│  └─────────────────────────────────────────────────────────┘   │
│                          ↓                                      │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              Docker Network Bridge                      │   │
│  │                  (bot-network)                          │   │
│  └─────────────────────────────────────────────────────────┘   │
│                          ↓                                      │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              Container Port Mapping                     │   │
│  │            Host:3000 → Container:3000                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                          ↓                                      │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │           Bot Civilization Container                    │   │
│  │                                                         │   │
│  │  Express Server listening on 0.0.0.0:3000              │   │
│  │  • Serves frontend from /app/dist                      │   │
│  │  • Handles API requests                                │   │
│  │  • Connects to external APIs                           │   │
│  └─────────────────────────────────────────────────────────┘   │
│                          ↓                                      │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              External Internet                          │   │
│  │                                                         │   │
│  │  • Gemini API (generativelanguage.googleapis.com)      │   │
│  │  • Serper API (serper.dev)                             │   │
│  │  • WhatsApp Web (web.whatsapp.com)                     │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    User Request Flow                            │
└─────────────────────────────────────────────────────────────────┘

1. User Action (Browser)
   ↓
2. HTTP Request → localhost:3000
   ↓
3. Docker Port Mapping (3000:3000)
   ↓
4. Express Router
   ↓
5. Authentication Middleware (JWT)
   ↓
6. Route Handler
   ↓
7. Service Layer
   • BotSelectionEngine
   • TaskExecutor
   • ChatbotGateway
   • TrainingOrchestrator
   ↓
8. External API Calls
   • Gemini API (AI processing)
   • Serper API (web search)
   ↓
9. Database Operations
   • SQLite queries
   • Data persistence
   ↓
10. Response Processing
    ↓
11. JSON Response → Browser
    ↓
12. UI Update (React)
```

## Health Check Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Health Check System                          │
└─────────────────────────────────────────────────────────────────┘

Every 30 seconds:

Docker → GET /api/health
         ↓
    Express Handler
         ↓
    Check Database Connection
         ↓
    Return Status
         ↓
    {
      "status": "healthy",
      "timestamp": "2026-02-10T...",
      "database": "sqlite",
      "version": "1.0.0"
    }
         ↓
    Docker marks container as:
    • healthy (if 200 OK)
    • unhealthy (if error)
         ↓
    Restart if unhealthy (3 retries)
```

## Volume Mounting

```
┌─────────────────────────────────────────────────────────────────┐
│                    Data Persistence                             │
└─────────────────────────────────────────────────────────────────┘

Host System                    Container
─────────────────────────────────────────────────────────────────

./data                    →    /app/data
├── bots/                      ├── bots/
│   └── *.json                 │   └── *.json
├── batch-state/               ├── batch-state/
└── chat-memory/               └── chat-memory/

./backend/data            →    /app/backend/data
└── bot-civilization.db        └── bot-civilization.db

./.wwebjs_cache           →    /app/.wwebjs_cache
└── session files              └── session files

./.wwebjs_auth            →    /app/.wwebjs_auth
└── auth files                 └── auth files

Benefits:
• Data survives container restarts
• Easy backup (copy host folders)
• Can inspect data from host
• Database accessible from host
```

## Security Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                    Security Architecture                        │
└─────────────────────────────────────────────────────────────────┘

Layer 1: Container Isolation
┌─────────────────────────────────────────────────────────────────┐
│  • Non-root user (nodejs:nodejs)                               │
│  • Limited file system access                                  │
│  • Network isolation                                           │
└─────────────────────────────────────────────────────────────────┘

Layer 2: Application Security
┌─────────────────────────────────────────────────────────────────┐
│  • JWT authentication                                          │
│  • Helmet security headers                                     │
│  • CORS configuration                                          │
│  • Rate limiting                                               │
│  • Input validation                                            │
└─────────────────────────────────────────────────────────────────┘

Layer 3: Environment Security
┌─────────────────────────────────────────────────────────────────┐
│  • API keys in .env (not in code)                              │
│  • .env excluded from git                                      │
│  • Strong JWT secret required                                  │
│  • WhatsApp whitelist                                          │
└─────────────────────────────────────────────────────────────────┘

Layer 4: Network Security
┌─────────────────────────────────────────────────────────────────┐
│  • Only port 3000 exposed                                      │
│  • HTTPS for external APIs                                     │
│  • No direct database access                                   │
└─────────────────────────────────────────────────────────────────┘
```

## Resource Management

```
┌─────────────────────────────────────────────────────────────────┐
│                    Resource Allocation                          │
└─────────────────────────────────────────────────────────────────┘

CPU Usage:
├── Idle: ~5%
├── Bot Generation: ~30-50%
├── Task Execution: ~40-60%
└── Training Lab: ~50-70%

Memory Usage:
├── Base: ~200MB
├── Runtime: ~300-500MB
├── Peak: ~600-800MB
└── Limit: None (configurable)

Disk Usage:
├── Image: ~500MB
├── Data: ~50-200MB (grows with use)
├── Cache: ~10-50MB
└── Logs: ~1-10MB

Network:
├── API Calls: ~1-10 KB per request
├── Responses: ~1-100 KB per response
└── Bandwidth: Minimal (API-based)
```

---

## Summary

This Docker architecture provides:

✅ **Isolation** - Container runs independently
✅ **Portability** - Works on any system with Docker
✅ **Security** - Multiple security layers
✅ **Persistence** - Data survives restarts
✅ **Monitoring** - Health checks and logging
✅ **Scalability** - Easy to scale horizontally
✅ **Maintainability** - Clean separation of concerns

**Perfect for judges to evaluate your project!** 🎉
