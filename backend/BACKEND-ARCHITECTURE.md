# Backend Architecture Documentation
## Bot Civilization Platform - Complete Technical Reference

> **Version:** 2.0  
> **Last Updated:** February 10, 2026  
> **Architecture:** OpenClaw-Inspired Intelligent Bot Management System

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture Patterns](#architecture-patterns)
3. [Core Services](#core-services)
4. [API Routes](#api-routes)
5. [Data Models](#data-models)
6. [Database Schema](#database-schema)
7. [Channel Integrations](#channel-integrations)
8. [AGI Training Lab](#agi-training-lab)
9. [Environment Configuration](#environment-configuration)
10. [Deployment Guide](#deployment-guide)
11. [API Reference](#api-reference)

---

## System Overview

### What is Bot Civilization Platform?

A sophisticated AI-powered bot management system that enables users to:
- **Create and manage AI bots** with unique personalities, skills, and knowledge
- **Execute complex tasks** using multi-bot collaboration
- **Intelligent chatbot interface** with OpenClaw-inspired architecture
- **WhatsApp integration** for bot creation and task execution via messaging
- **4-phase content creation** workflow (Think → Plan → Write → Review)
- **Memory management** with semantic search and context preservation
- **Rate limit protection** with Almost NEVER-HIT-API-LIMIT guarantee

### Technology Stack

- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** SQLite3 (with FTS5 for full-text search)
- **AI Provider:** Google Gemini 3 (Flash & Pro models)
- **Authentication:** JWT (JSON Web Tokens)
- **WhatsApp:** whatsapp-web.js
- **File Storage:** JSON + SQLite hybrid approach

### Key Features

1. **OpenClaw Architecture**
   - LLM Planner (decides what to do)
   - Operator Executor (executes actions)
   - Memory Manager (context preservation)
   - Rate Limit Protection (never hits API limits)

2. **Multi-Bot Collaboration**
   - Bots work together on tasks
   - Role-based task assignment
   - XP and leveling system
   - Skill progression

3. **Intelligent Task Execution**
   - 4-phase content creation workflow
   - Real-time progress tracking (SSE)
   - Batch processing with cooldowns
   - Cost and token tracking

4. **WhatsApp Integration**
   - Create bots via WhatsApp messages
   - Execute tasks from mobile
   - Whitelist security
   - Loop prevention

---

## Architecture Patterns

### 1. OpenClaw Pattern (Chatbot Gateway)

```
User Message
    ↓
ChatbotGateway (TIER 1: Cache Check)
    ↓
TIER 2: LLM PLANNER + OPERATOR
    ↓
LLM Planner → Creates 5-step action plan
    ↓
Operator Executor → Executes each action
    ↓
Response Formatter → Human-readable output
    ↓
User Response
```

**Key Components:**
- **ChatbotGateway**: Main orchestrator
- **ActionPlanner**: LLM-based planning (Gemini 3 Pro)
- **OperatorExecutor**: Direct action execution
- **PlatformTools**: 34 platform management tools
- **ChatMemoryManager**: Context and memory management

### 2. Task Execution Pattern

```
Task Creation
    ↓
TaskExecutor.executeTask()
    ↓
Determine Task Type (writer vs non-writer)
    ↓
Writer Task: ContentCreationExecutor (4 phases)
    ├─ Phase 1: Think (research & planning)
    ├─ Phase 2: Plan (outline creation)
    ├─ Phase 3: Write (content generation)
    └─ Phase 4: Review (quality check)
    ↓
Non-Writer Task: Direct bot execution
    ↓
Save Results to Database
```

### 3. WhatsApp Integration Pattern

```
WhatsApp Message Received
    ↓
WhatsAppChannel.handleMessage()
    ↓
Whitelist Check (security)
    ↓
Loop Prevention (avoid bot replies)
    ↓
ChatbotGateway.chat()
    ↓
LLM Planner creates action plan
    ↓
Operator executes (bot_create, task_create, task_execute)
    ↓
Response sent to WhatsApp
```

---

## Core Services

### 1. ChatbotGateway.js
**Purpose:** Main chatbot orchestrator with OpenClaw architecture

**Key Methods:**

```javascript
async chat(userId, sessionId, message, options = {})
```
- **TIER 1:** Check response cache (FREE)
- **TIER 2:** LLM Planner + Operator (intelligent action execution)
- **TIER 3:** Simple LLM response (fallback, no tools)
- **Returns:** `{ response, source, cost, tokensUsed, responseTime }`

```javascript
async executePlannerOperator(message, session)
```
- Uses LLM to create 5-step action plan
- Operator executes each action sequentially
- Handles bot_create, bot_list, task_create, task_execute
- Replaces placeholders (TASK_ID_FROM_PREVIOUS)
- Returns formatted response

```javascript
async llmPlanActions(message, session)
```
- Analyzes user request with Gemini 3 Pro
- Creates JSON action plan (up to 5 steps)
- Detects conversation vs action requests
- Returns: `[{action, parameters}, ...]`

**Configuration:**
- Model: `gemini-3-pro-preview` (planning), `gemini-3-flash-preview` (conversation)
- Max Output Tokens: 4000 (planning), 2048 (conversation)
- Temperature: 0.1 (planning), 0.7 (conversation)
- Rate Limits: 15 RPM, 1500 daily

---

### 2. TaskExecutor.js
**Purpose:** Executes tasks with real bot collaboration

**Key Methods:**

```javascript
async executeTask(taskId, progressCallback)
```
- Main task execution method
- Determines task type (writer vs non-writer)
- Routes to ContentCreationExecutor or direct execution
- Tracks progress with SSE
- Saves results to database

```javascript
async executeBotBatch(bots, task, batchIndex, totalBatches)
```
- Executes batch of bots in parallel
- Respects batch size and cooldown
- Tracks tokens and cost
- Returns bot responses

```javascript
async generateOverallSummary(botResponses, taskDescription, summaryType)
```
- Creates AI summary of all bot responses
- Types: 'brief', 'detailed', 'executive'
- Uses Gemini 3 Flash for cost efficiency

**Configuration:**
- Default Batch Size: 3 bots
- Default Cooldown: 5000ms (5 seconds)
- Max Budget: 50,000 tokens, $25 cost
- Model: `gemini-3-flash-preview`

---

### 3. ContentCreationExecutor.js
**Purpose:** 4-phase content creation workflow

**Phases:**

**Phase 1: Think (Research & Planning)**
```javascript
async executeThinkPhase(task, bots)
```
- Research and gather information
- Analyze topic from multiple angles
- Generate key insights
- Output: Research findings

**Phase 2: Plan (Outline Creation)**
```javascript
async executePlanPhase(task, thinkResults)
```
- Create detailed outline
- Structure content flow
- Define sections and subsections
- Output: Content outline

**Phase 3: Write (Content Generation)**
```javascript
async executeWritePhase(task, planResults)
```
- Generate actual content
- Follow outline structure
- Apply writing style
- Output: Draft content

**Phase 4: Review (Quality Check)**
```javascript
async executeReviewPhase(task, writeResults)
```
- Review for quality and accuracy
- Check grammar and style
- Suggest improvements
- Output: Final polished content

**Configuration:**
- Model: `gemini-3-flash-preview`
- Temperature: 0.7 (creative writing)
- Max Tokens: 4096 per phase
- Total Phases: 4 (sequential execution)

---

### 4. PlatformTools.js
**Purpose:** 34 platform management tools for LLM

**Tool Categories:**

**Bot Management (8 tools):**
- `bot_create`: Create new bot
- `bot_list`: List/search bots
- `bot_edit`: Modify bot properties
- `bot_delete`: Remove bot
- `bot_stats`: Get bot statistics
- `bot_recommend`: AI-powered bot recommendations
- `bot_create_bulk`: Create multiple bots
- `bot_export`: Export bots to JSON

**Task Management (10 tools):**
- `task_create`: Create new task
- `task_list`: List/filter tasks
- `task_execute`: Execute task
- `task_status`: Get task status
- `task_cancel`: Cancel running task
- `task_delete`: Remove task
- `task_stats`: Get task statistics
- `task_schedule`: Schedule task for later
- `task_assign_bots`: Assign bots to task
- `task_results`: Get task results

**Category Management (4 tools):**
- `category_list`: List bot categories
- `category_create`: Create category
- `category_stats`: Get category statistics
- `category_bots`: Get bots in category

**Task Type Management (4 tools):**
- `task_type_list`: List task types
- `task_type_create`: Create custom task type
- `task_type_suggest`: AI suggestions for task types
- `task_type_delete`: Remove task type

**Batch Operations (4 tools):**
- `batch_create_bots`: Create multiple bots
- `batch_delete_bots`: Delete multiple bots
- `batch_assign_tasks`: Assign tasks to multiple bots
- `batch_execute_tasks`: Execute multiple tasks

**Progress Tracking (4 tools):**
- `progress_get`: Get task progress
- `progress_subscribe`: Subscribe to updates
- `progress_history`: Get progress history
- `progress_stats`: Get progress statistics

---

### 5. ChatMemoryManager.js
**Purpose:** OpenClaw-inspired memory management

**Key Features:**
- Semantic search with FTS5
- Session management
- Daily logs
- Context compression
- Memory indexing

**Key Methods:**

```javascript
createSession()
```
- Creates new chat session with UUID
- Returns session ID for tracking

```javascript
async memorySearch(query, maxResults, minScore)
```
- Searches across MEMORY.md, daily logs, sessions
- Uses FTS5 full-text search
- Returns ranked results with scores

```javascript
async loadSmartContext(sessionId, currentMessage)
```
- Loads today + yesterday's context
- Includes relevant session history
- Compresses to fit context window

```javascript
appendToSession(sessionId, role, content)
```
- Appends message to session transcript
- Saves to markdown file
- Updates session metadata

```javascript
appendToDailyLog(content)
```
- Appends to today's daily log
- Creates file if doesn't exist
- Indexes for search

**File Structure:**
```
data/chat-memory/users/{userId}/
  ├── MEMORY.md (long-term memory)
  ├── memory-index.db (FTS5 search index)
  ├── memory/
  │   └── YYYY-MM-DD.md (daily logs)
  └── sessions/
      └── YYYY-MM-DD-chat-{timestamp}.md
```

---

### 6. OperatorExecutor.js
**Purpose:** Executes actions from LLM planner

**Key Methods:**

```javascript
async executeAction(action, parameters)
```
- Routes action to appropriate tool
- Handles bot_create, task_create, task_execute, etc.
- Returns structured result

**Supported Actions:**
- All 34 PlatformTools actions
- Error handling and validation
- Result formatting

---

### 7. WebTools.js
**Purpose:** Web search and content fetching

**Tools:**
- `web_search`: Search the web (Google)
- `web_fetch`: Fetch webpage content

**Configuration:**
- Search API: Google Custom Search
- Rate Limits: Respects API quotas
- Caching: Results cached for 24 hours

---

### 8. WhatsAppChannel.js
**Purpose:** WhatsApp integration with loop prevention

**Key Features:**
- QR code authentication
- Message handling
- Whitelist security
- Loop prevention (tracks bot replies)
- System user creation

**Key Methods:**

```javascript
async initialize()
```
- Initializes WhatsApp client
- Sets up event listeners
- Handles authentication

```javascript
async handleMessage(msg)
```
- Processes incoming messages
- Checks whitelist
- Prevents loops
- Routes to ChatbotGateway

```javascript
async sendMessage(to, message)
```
- Sends WhatsApp message
- Formats phone numbers
- Handles errors

**Security:**
- Whitelist: Only allowed phone numbers
- Loop Prevention: Tracks bot's own messages
- System User: All WhatsApp bots belong to system user

---

## API Routes

### Authentication Routes (`/api/auth`)

**POST /api/auth/register**
- Register new user
- Body: `{ username, email, password }`
- Returns: `{ token, user }`

**POST /api/auth/login**
- Login user
- Body: `{ email, password }`
- Returns: `{ token, user }`

**GET /api/auth/me**
- Get current user
- Headers: `Authorization: Bearer {token}`
- Returns: `{ user }`

**POST /api/auth/regenerate-api-key**
- Regenerate API key
- Headers: `Authorization: Bearer {token}`
- Returns: `{ apiKey }`

---

### Bot Routes (`/api/bots`)

**POST /api/bots**
- Create bot
- Body: `{ name, role, personality, skills[], knowledge[] }`
- Returns: `{ bot }`

**GET /api/bots**
- List bots (user's + shared)
- Query: `?role=&search=&sortBy=&sortOrder=&limit=&offset=`
- Returns: `{ bots[], total }`

**GET /api/bots/:id**
- Get bot by ID
- Returns: `{ bot }`

**PUT /api/bots/:id**
- Update bot
- Body: `{ name, role, personality, ... }`
- Returns: `{ bot }`

**DELETE /api/bots/:id**
- Delete bot
- Returns: `{ success: true }`

**GET /api/bots/export/all**
- Export all bots
- Returns: `{ bots[], exportedAt }`

**POST /api/bots/import**
- Import bots
- Body: `{ bots[] }`
- Returns: `{ imported, bots[] }`

---

### Task Routes (`/api/tasks`)

**POST /api/tasks**
- Create and execute task
- Body: `{ title, description, taskType, priority, botIds[], apiKey }`
- Returns: `{ task }`

**GET /api/tasks**
- List tasks (user's + system)
- Query: `?status=&taskType=&limit=&offset=`
- Returns: `{ tasks[] }`

**GET /api/tasks/:id**
- Get task by ID
- Returns: `{ task }`

**POST /api/tasks/:id/execute**
- Execute task (SSE)
- Body: `{ apiKey }`
- Returns: Server-Sent Events stream

**GET /api/tasks/:id/results**
- Get task results
- Returns: `{ results, stats }`

**POST /api/tasks/:id/cancel**
- Cancel task
- Returns: `{ success: true }`

**DELETE /api/tasks/:id**
- Delete task
- Returns: `{ success: true }`

**GET /api/tasks/stats/summary**
- Get task statistics
- Returns: `{ stats }`

**POST /api/tasks/:id/generate-summary**
- Generate AI summary
- Body: `{ summaryType, apiKey }`
- Returns: `{ summary }`

---

### Chatbot Routes (`/api/chatbot`)

**POST /api/chatbot/chat**
- Main chat endpoint
- Body: `{ userId, sessionId, message, options, apiKey }`
- Returns: `{ response, source, cost, tokensUsed, responseTime }`

**GET /api/chatbot/stats**
- Get chatbot statistics
- Returns: `{ sessions, cacheSize, queueLength, apiUsage }`

**POST /api/chatbot/cache/clear**
- Clear response cache
- Returns: `{ success: true }`

**GET /api/chatbot/health**
- Health check
- Returns: `{ status, architecture, timestamp }`

**POST /api/chatbot/memory/search**
- Search memory
- Body: `{ userId, query, maxResults, minScore }`
- Returns: `{ results[], count }`

**POST /api/chatbot/memory/get**
- Get memory file
- Body: `{ userId, path, startLine, endLine }`
- Returns: `{ content, path }`

**POST /api/chatbot/memory/index**
- Index memory files
- Body: `{ userId, filePath, source }`
- Returns: `{ success: true }`

---

### Channel Routes (`/api/channels`)

**GET /api/channels**
- List all channels
- Returns: `{ channels[], count }`

**GET /api/channels/whatsapp/status**
- WhatsApp status
- Returns: `{ connected, phoneNumber, qrCode }`

**GET /api/channels/whatsapp/qr**
- Get QR code
- Returns: `{ qrCode, connected, phoneNumber }`

**POST /api/channels/whatsapp/send**
- Send message
- Body: `{ to, message }`
- Returns: `{ success: true }`

**POST /api/channels/whatsapp/logout**
- Logout WhatsApp
- Returns: `{ success: true }`

---

### Task Type Routes (`/api/task-types`)

**GET /api/task-types**
- List task types
- Returns: `{ taskTypes[] }`

**POST /api/task-types/categories**
- Create category
- Body: `{ name, icon, color }`
- Returns: `{ category }`

**PUT /api/task-types/categories/:id**
- Update category
- Body: `{ name, icon, color }`
- Returns: `{ success: true }`

**DELETE /api/task-types/categories/:id**
- Delete category
- Returns: `{ success: true }`

**POST /api/task-types/types**
- Create task type
- Body: `{ categoryId, name, description, icon, isWriter }`
- Returns: `{ taskType }`

**PUT /api/task-types/types/:id**
- Update task type
- Body: `{ name, description, icon, isWriter }`
- Returns: `{ success: true }`

**DELETE /api/task-types/types/:id**
- Delete task type
- Returns: `{ success: true }`

**POST /api/task-types/reset**
- Reset to defaults
- Returns: `{ success: true }`

---

### Generate Routes (`/api/generate`)

**POST /api/generate/generate-bots**
- Generate bots with AI (SSE)
- Body: `{ totalBots, topic, roles[], worldBrain, apiKey }`
- Returns: Server-Sent Events stream

---

## Data Models

### User Model

**Fields:**
- `id` (UUID): Unique identifier
- `username` (string): Username
- `email` (string): Email address
- `password_hash` (string): Bcrypt hashed password
- `api_key` (string): API key for external access
- `settings` (JSON): User preferences
- `created_at` (timestamp): Creation time
- `updated_at` (timestamp): Last update time

**Methods:**
- `create(userData)`: Create new user
- `findById(id)`: Find by ID
- `findByEmail(email)`: Find by email
- `findByUsername(username)`: Find by username
- `findByApiKey(apiKey)`: Find by API key
- `verifyPassword(user, password)`: Verify password
- `update(id, updates)`: Update user
- `updatePassword(id, newPassword)`: Update password
- `regenerateApiKey(id)`: Regenerate API key
- `delete(id)`: Delete user
- `sanitize(user)`: Remove sensitive data

---

### Bot Model

**Fields:**
- `id` (UUID): Unique identifier
- `user_id` (UUID): Owner user ID
- `name` (string): Bot name
- `role` (string): Bot role/profession
- `personality` (string): Personality type
- `confidence` (float): Confidence level (0-1)
- `bias` (string): Focus area
- `knowledge` (JSON array): Knowledge areas
- `skills` (JSON array): Skills
- `xp` (integer): Experience points
- `level` (integer): Current level
- `reputation_score` (float): Reputation (0-10)
- `autonomy_level` (string): Autonomy level
- `token_budget` (integer): Token budget
- `tokens_used` (integer): Tokens used
- `tasks_completed` (integer): Tasks completed
- `success_rate` (float): Success rate (0-100)
- `memory_enabled` (boolean): Memory enabled
- `is_shared_social` (boolean): Shared bot (WhatsApp)
- `social_topics` (JSON array): Social topics
- `social_budget` (integer): Social budget
- `metadata` (JSON): Additional metadata
- `created_at` (timestamp): Creation time
- `updated_at` (timestamp): Last update time

**Methods:**
- `create(userId, botData)`: Create bot
- `findById(id)`: Find by ID
- `findByUserId(userId, options)`: Find user's bots
- `findShared(options)`: Find shared bots
- `update(id, updates)`: Update bot
- `delete(id)`: Delete bot
- `addXP(id, xp)`: Add experience points
- `updateStats(id, stats)`: Update statistics
- `countByUserId(userId)`: Count user's bots
- `exportBots(userId)`: Export to JSON
- `importBots(userId, botsData)`: Import from JSON

---

### Task Model

**Fields:**
- `id` (UUID): Unique identifier
- `user_id` (UUID): Owner user ID
- `title` (string): Task title
- `description` (string): Task description
- `task_type` (string): Task type
- `status` (string): Status (running, completed, failed)
- `priority` (string): Priority (low, normal, high)
- `max_budget_tokens` (integer): Max token budget
- `max_budget_cost` (float): Max cost budget
- `tokens_used` (integer): Tokens used
- `cost_incurred` (float): Cost incurred
- `deadline` (timestamp): Deadline
- `result` (JSON): Task results
- `metadata` (JSON): Additional metadata
- `created_at` (timestamp): Creation time
- `started_at` (timestamp): Start time
- `completed_at` (timestamp): Completion time

**Methods:**
- `create(userId, taskData)`: Create task
- `findById(id)`: Find by ID
- `findByUserId(userId, options)`: Find user's tasks
- `assignBots(taskId, botTeam)`: Assign bots
- `update(id, updates)`: Update task
- `start(id)`: Start task
- `complete(id, result)`: Complete task
- `fail(id, error)`: Fail task
- `updateBotProgress(taskId, botId, updates)`: Update bot progress
- `getStats(userId)`: Get statistics
- `delete(id)`: Delete task

---

## Database Schema

### Tables

**users**
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  api_key TEXT UNIQUE NOT NULL,
  settings TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
```

**bots**
```sql
CREATE TABLE bots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  personality TEXT DEFAULT 'analytical',
  confidence REAL DEFAULT 0.5,
  bias TEXT DEFAULT '',
  knowledge TEXT DEFAULT '[]',
  skills TEXT DEFAULT '[]',
  xp INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  reputation_score REAL DEFAULT 5.0,
  autonomy_level TEXT DEFAULT 'supervised',
  token_budget INTEGER DEFAULT 1000,
  tokens_used INTEGER DEFAULT 0,
  tasks_completed INTEGER DEFAULT 0,
  success_rate REAL DEFAULT 0,
  memory_enabled INTEGER DEFAULT 0,
  is_shared_social INTEGER DEFAULT 0,
  social_topics TEXT DEFAULT '[]',
  social_budget INTEGER DEFAULT 0,
  metadata TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

**tasks**
```sql
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  task_type TEXT DEFAULT 'research',
  status TEXT DEFAULT 'pending',
  priority TEXT DEFAULT 'normal',
  max_budget_tokens INTEGER DEFAULT 50000,
  max_budget_cost REAL DEFAULT 25.0,
  tokens_used INTEGER DEFAULT 0,
  cost_incurred REAL DEFAULT 0,
  deadline INTEGER,
  result TEXT,
  metadata TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  completed_at INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

**task_bots**
```sql
CREATE TABLE task_bots (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  bot_id TEXT NOT NULL,
  role_in_task TEXT DEFAULT 'worker',
  status TEXT DEFAULT 'assigned',
  tokens_allocated INTEGER DEFAULT 1000,
  tokens_used INTEGER DEFAULT 0,
  output TEXT,
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (bot_id) REFERENCES bots(id)
);
```

**bot_skills**
```sql
CREATE TABLE bot_skills (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  skill_category TEXT DEFAULT 'general',
  level INTEGER DEFAULT 1,
  xp INTEGER DEFAULT 0,
  unlocked_at INTEGER NOT NULL,
  last_used INTEGER,
  FOREIGN KEY (bot_id) REFERENCES bots(id),
  UNIQUE(bot_id, skill_name)
);
```

**bot_memory**
```sql
CREATE TABLE bot_memory (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  memory_type TEXT DEFAULT 'short_term',
  content TEXT NOT NULL,
  importance_score REAL DEFAULT 0.5,
  access_count INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_accessed INTEGER,
  expires_at INTEGER,
  metadata TEXT DEFAULT '{}',
  FOREIGN KEY (bot_id) REFERENCES bots(id)
);
```

**bot_collections**
```sql
CREATE TABLE bot_collections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  tags TEXT DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

**collection_bots**
```sql
CREATE TABLE collection_bots (
  collection_id TEXT NOT NULL,
  bot_id TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (collection_id, bot_id),
  FOREIGN KEY (collection_id) REFERENCES bot_collections(id),
  FOREIGN KEY (bot_id) REFERENCES bots(id)
);
```

**task_type_categories**
```sql
CREATE TABLE task_type_categories (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  name TEXT NOT NULL,
  icon TEXT DEFAULT 'Folder',
  color TEXT DEFAULT 'blue',
  is_default INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
```

**task_types**
```sql
CREATE TABLE task_types (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL,
  user_id TEXT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT DEFAULT 'FileText',
  is_writer INTEGER DEFAULT 0,
  is_default INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (category_id) REFERENCES task_type_categories(id)
);
```

---

## Channel Integrations

### WhatsApp Integration

**Setup:**
1. Install dependencies: `npm install whatsapp-web.js qrcode-terminal`
2. Enable in `server-new.js`: `WHATSAPP_ENABLED=true`
3. Scan QR code on first run
4. Configure whitelist in `WhatsAppChannel.js`

**Features:**
- QR code authentication
- Message handling
- Bot creation via chat
- Task execution via chat
- Whitelist security
- Loop prevention

**System User:**
- ID: `f886f13e-6fe8-4390-9aa4-1da0f086c67a`
- Username: `whatsapp-system`
- All WhatsApp bots belong to this user
- Tasks are marked as shared (`is_shared_social = 1`)

**Security:**
- Whitelist: Only allowed phone numbers can interact
- Loop Prevention: Bot tracks its own messages to avoid infinite loops
- Message Validation: Checks message type and sender

**Example Usage:**
```
User: "Create 2 bots for blog writing"
Bot: Creates bots → Lists bots → Confirms creation

User: "Create task for natural resources blog"
Bot: Creates task → Assigns bots → Executes task → Returns results
```

---

## AGI Training Lab

### Overview

The AGI Training Lab is an advanced system for training bots to master skills through verified, pattern-based learning. Unlike traditional text memorization, this system teaches bots to understand patterns, algorithms, and systems - achieving AGI-like learning capabilities.

### Architecture

**Core Components:**
1. **TrainingOrchestrator** - Manages training sessions and iterations
2. **Teacher Selection** - Selects expert bots + LLM as teachers
3. **5-Phase Training** - Structured learning with verification
4. **Web Verification** - Real-time fact checking (NO FAKE DATA)
5. **Skill Mastery** - Progressive skill unlocking system

### 5-Phase Training Iteration

Each training iteration follows a rigorous 5-phase process:

**Phase 1: TEACH**
- Expert bots + LLM present patterns and concepts
- Focus on algorithms, principles, and real-world applications
- Multiple teachers collaborate to provide comprehensive knowledge

**Phase 2: ANALYZE**
- Student bot analyzes teaching content
- Identifies patterns and algorithms
- Formulates understanding (not memorization)

**Phase 3: DEBATE**
- Teachers debate and refine student's understanding
- Correct misconceptions
- Emphasize critical patterns
- Provide real-world examples

**Phase 4: VERIFY (CRITICAL)**
- Extract factual claims from teaching
- Web search verifies each claim
- Only verified facts are accepted
- 90% verification threshold required
- **NO FAKE DATA, NO SIMULATION, REALITY ONLY**

**Phase 5: ASSESS**
- LLM assesses mastery level (0-10)
- Evaluates pattern recognition
- Checks algorithm understanding
- Determines if ready for next level

### Database Schema

**training_sessions**
```sql
CREATE TABLE training_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  student_bot_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  teacher_bot_ids TEXT NOT NULL, -- JSON array
  status TEXT DEFAULT 'in_progress',
  current_level INTEGER DEFAULT 0,
  target_level INTEGER DEFAULT 10,
  confidence_score REAL DEFAULT 0,
  iterations_completed INTEGER DEFAULT 0,
  patterns_learned TEXT DEFAULT '[]',
  algorithms_learned TEXT DEFAULT '[]',
  facts_verified TEXT DEFAULT '[]',
  training_duration INTEGER,
  batch_size INTEGER DEFAULT 1,
  cooldown_ms INTEGER DEFAULT 30000,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  metadata TEXT DEFAULT '{}'
);
```

**training_iterations**
```sql
CREATE TABLE training_iterations (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  iteration_number INTEGER NOT NULL,
  phase TEXT NOT NULL,
  teacher_responses TEXT NOT NULL, -- JSON
  student_response TEXT,
  llm_verification TEXT,
  web_verification TEXT,
  confidence_score REAL,
  patterns_identified TEXT DEFAULT '[]',
  facts_verified TEXT DEFAULT '[]',
  passed INTEGER DEFAULT 0,
  feedback TEXT,
  created_at INTEGER NOT NULL,
  duration_ms INTEGER
);
```

**bot_skills_mastery**
```sql
CREATE TABLE bot_skills_mastery (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  mastery_level INTEGER DEFAULT 0,
  patterns_mastered TEXT DEFAULT '[]',
  algorithms_mastered TEXT DEFAULT '[]',
  facts_verified TEXT DEFAULT '[]',
  verification_sources TEXT DEFAULT '[]',
  unlocked_at INTEGER NOT NULL,
  last_trained_at INTEGER NOT NULL,
  training_hours INTEGER DEFAULT 0,
  total_iterations INTEGER DEFAULT 0,
  confidence_score REAL DEFAULT 0,
  metadata TEXT DEFAULT '{}'
);
```

### API Endpoints

**POST /api/training/start**
Start a training session for a bot.

Request:
```json
{
  "studentBotId": "bot-uuid",
  "skillName": "Content Writing",
  "apiKey": "your-gemini-api-key",
  "duration": 24,
  "targetLevel": 10
}
```

Response:
```json
{
  "success": true,
  "session": {
    "sessionId": "session-uuid",
    "studentBot": { ... },
    "teachers": [ ... ],
    "skillName": "Content Writing",
    "status": "in_progress"
  }
}
```

**GET /api/training/sessions**
Get all training sessions for user.

Query Parameters:
- `status` (optional): Filter by status (in_progress, completed, failed, paused)

**GET /api/training/sessions/:id**
Get specific training session with all iterations.

**POST /api/training/sessions/:id/pause**
Pause an active training session.

**GET /api/training/mastery/:botId**
Get all mastered skills for a bot.

**GET /api/training/stats**
Get training statistics for user.

Response:
```json
{
  "success": true,
  "stats": {
    "sessions": {
      "total": 10,
      "completed": 7,
      "in_progress": 2,
      "failed": 1
    },
    "skillsMastered": 15,
    "totalTrainingHours": 48
  }
}
```

### Rate Limit Protection

The Training Lab implements aggressive rate limit protection:

**Configuration:**
- Batch Size: 1 (one iteration at a time)
- Cooldown: 30 seconds between iterations
- Max Iterations: 1000 (safety limit)
- Verification Threshold: 90% fact verification required

**Why This Works:**
- Slow, deliberate training prevents API spam
- Long cooldowns ensure API limits are never hit
- Quality over speed - mastery takes time
- User sends bots to "school" daily for gradual learning

### Teacher Selection Algorithm

```javascript
// 1. Find bots with matching skills/knowledge
const potentialTeachers = allBots.filter(bot => {
  const hasSkill = bot.skills?.some(s => 
    s.toLowerCase().includes(skillName.toLowerCase())
  );
  const hasKnowledge = bot.knowledge?.some(k => 
    k.toLowerCase().includes(skillName.toLowerCase())
  );
  return hasSkill || hasKnowledge;
});

// 2. Get mastery levels from database
const teachersWithMastery = potentialTeachers.map(bot => ({
  ...bot,
  masteryLevel: getMasteryLevel(bot.id, skillName),
  confidenceScore: getConfidenceScore(bot.id, skillName)
}));

// 3. Select top 5 teachers (mastery level >= 5)
const topTeachers = teachersWithMastery
  .filter(t => t.masteryLevel >= 5)
  .sort((a, b) => b.masteryLevel - a.masteryLevel)
  .slice(0, 5);

// 4. Add LLM as master teacher
topTeachers.push({
  id: 'llm-master',
  name: 'LLM Master Teacher',
  type: 'llm',
  masteryLevel: 10,
  confidenceScore: 1.0
});
```

### Skill Unlocking System

When a bot achieves 10/10 mastery:

1. **Skill Record Created** in `bot_skills_mastery` table
2. **Patterns Saved** - All identified patterns stored
3. **Algorithms Saved** - All mastered algorithms stored
4. **Facts Verified** - All verified facts with sources stored
5. **Bot Becomes Teacher** - Can now teach this skill to others

### Usage Example

```javascript
// Frontend: Start training session
const response = await fetch('/api/training/start', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    studentBotId: 'bot-123',
    skillName: 'Data Analysis',
    apiKey: 'your-api-key',
    duration: 24,
    targetLevel: 10
  })
});

// Backend: Training loop runs automatically
// - Selects teachers
// - Executes 5-phase iterations
// - Verifies facts with web search
// - Assesses mastery
// - Unlocks skill at 10/10
```

### Key Principles

1. **Pattern-Based Learning** - Not text memorization
2. **Real Verification** - Web search validates all facts
3. **Collaborative Teaching** - Multiple teachers + LLM
4. **Iterative Refinement** - Repeat until 10/10 mastery
5. **Progressive Unlocking** - Skills unlock as mastery increases
6. **Rate Limit Safe** - Long cooldowns prevent API limits
7. **AGI-Like Learning** - Understanding systems, not memorizing text

### Models Used

- **Teaching & Analysis:** `gemini-3-flash-preview` (fast, cost-effective)
- **Debate & Assessment:** `gemini-3-pro-preview` (better reasoning)
- **Web Verification:** Real-time web search (no simulation)

---

## Environment Configuration

### Required Environment Variables

```env
# Database
DATABASE_PATH=./data/bot-civilization.db

# JWT Secret
JWT_SECRET=your-secret-key-here

# Gemini API Keys (comma-separated for multiple keys)
GEMINI_API_KEY=your-gemini-api-key-here

# Server Configuration
PORT=3001
NODE_ENV=development

# WhatsApp Integration
WHATSAPP_ENABLED=true
WHATSAPP_WHITELIST=9779816766240

# Rate Limits
RATE_LIMIT_RPM=15
RATE_LIMIT_DAILY=1500

# Task Execution
DEFAULT_BATCH_SIZE=3
DEFAULT_COOLDOWN_MS=5000
MAX_BUDGET_TOKENS=50000
MAX_BUDGET_COST=25.0

# Memory Management
MEMORY_CONTEXT_WINDOW=200000
MEMORY_FLUSH_THRESHOLD=176000
```

### Configuration Files

**backend/.env**
- Main environment configuration
- API keys and secrets
- Database paths
- Feature flags

**config.js**
- Application configuration
- Default values
- Feature toggles

---

## Deployment Guide

### Prerequisites

1. Node.js 18+ installed
2. SQLite3 installed
3. Gemini API key
4. (Optional) WhatsApp account for integration

### Installation Steps

```bash
# 1. Clone repository
git clone <repository-url>
cd virtualworld

# 2. Install dependencies
npm install

# 3. Set up environment
cp backend/.env.example backend/.env
# Edit backend/.env with your API keys

# 4. Run database migrations
npm run migrate

# 5. Start backend server
npm run server:new

# 6. Start frontend (in another terminal)
npm run client

# 7. Access application
# Frontend: http://localhost:5173
# Backend: http://localhost:3001
```

### Production Deployment

```bash
# 1. Build frontend
npm run build

# 2. Set production environment
export NODE_ENV=production

# 3. Start with PM2
pm2 start backend/server-new.js --name bot-civilization

# 4. Set up reverse proxy (nginx)
# Configure nginx to proxy to port 3001

# 5. Enable SSL
# Use Let's Encrypt or your SSL provider

# 6. Monitor logs
pm2 logs bot-civilization
```

### Docker Deployment

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .

EXPOSE 3001

CMD ["node", "backend/server-new.js"]
```

```bash
# Build image
docker build -t bot-civilization .

# Run container
docker run -d \
  -p 3001:3001 \
  -v $(pwd)/data:/app/data \
  -e GEMINI_API_KEY=your-key \
  --name bot-civilization \
  bot-civilization
```

---

## API Reference

### Response Format

**Success Response:**
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Error message",
  "errorCode": "ERROR_CODE",
  "details": { ... }
}
```

### Authentication

All protected routes require JWT token:

```http
Authorization: Bearer <token>
```

### Rate Limiting

- **Per User:** 100 requests/minute
- **Global:** 1000 requests/minute
- **Gemini API:** 15 RPM, 1500 daily

### Error Codes

- `AUTH_REQUIRED`: Authentication required
- `INVALID_TOKEN`: Invalid or expired token
- `RATE_LIMIT`: Rate limit exceeded
- `NOT_FOUND`: Resource not found
- `VALIDATION_ERROR`: Invalid input
- `SERVER_ERROR`: Internal server error
- `HIGH_DEMAND`: Gemini API high demand (503)
- `QUOTA_EXCEEDED`: API quota exceeded

---

## Performance Optimization

### Caching Strategy

1. **Response Cache:** In-memory cache for chatbot responses (24h TTL)
2. **Memory Index:** FTS5 index for fast semantic search
3. **Bot Data:** JSON files + SQLite for fast access

### Rate Limit Protection

1. **Queue-based Processing:** Requests queued and processed sequentially
2. **Cooldown Management:** 5s cooldown between API calls
3. **Batch Processing:** Bots executed in batches of 3
4. **Automatic Backoff:** Exponential backoff on 503 errors

### Database Optimization

1. **Indexes:** All foreign keys and frequently queried fields indexed
2. **FTS5:** Full-text search for memory and content
3. **JSON Storage:** Hybrid JSON + SQLite for flexibility
4. **Connection Pooling:** Single connection with prepared statements

---

## Security Best Practices

### Authentication & Authorization

1. **JWT Tokens:** 7-day expiration
2. **Password Hashing:** Bcrypt with 12 rounds
3. **API Keys:** 32-byte random hex strings
4. **Role-Based Access:** User-level permissions

### Data Protection

1. **Input Validation:** All inputs validated and sanitized
2. **SQL Injection:** Prepared statements only
3. **XSS Protection:** Content sanitization
4. **CORS:** Configured for frontend origin only

### WhatsApp Security

1. **Whitelist:** Only allowed phone numbers
2. **Loop Prevention:** Tracks bot messages
3. **Message Validation:** Type and sender checks
4. **Rate Limiting:** Per-user message limits

---

## Monitoring & Logging

### Log Levels

- **INFO:** General information
- **WARN:** Warnings and non-critical issues
- **ERROR:** Errors and exceptions
- **DEBUG:** Detailed debugging information

### Key Metrics

1. **API Usage:** Calls per minute/day
2. **Task Execution:** Success rate, duration, cost
3. **Bot Performance:** Tasks completed, success rate
4. **Memory Usage:** Context size, search performance
5. **WhatsApp:** Messages sent/received, errors

### Health Checks

```bash
# Backend health
curl http://localhost:3001/api/chatbot/health

# Database health
curl http://localhost:3001/api/health/database

# WhatsApp status
curl http://localhost:3001/api/channels/whatsapp/status
```

---

## Troubleshooting

### Common Issues

**1. "API key not valid"**
- Check `GEMINI_API_KEY` in `.env`
- Verify API key is active in Google AI Studio
- Ensure no extra spaces or quotes

**2. "FOREIGN KEY constraint failed"**
- Ensure user exists before creating bots/tasks
- Check system user exists for WhatsApp
- Run migrations: `npm run migrate`

**3. "WhatsApp not connecting"**
- Delete `.wwebjs_cache` folder
- Restart server and scan QR code
- Check WhatsApp Web is not open elsewhere

**4. "Task execution failed"**
- Check bot IDs are valid
- Verify API key has quota remaining
- Check task type is valid

**5. "Memory search not working"**
- Run memory indexing: `POST /api/chatbot/memory/index`
- Check FTS5 extension is enabled
- Verify memory files exist

### Debug Mode

```bash
# Enable debug logging
export DEBUG=bot-civilization:*

# Run with verbose logging
npm run server:new --verbose
```

---

## Future Enhancements

### Planned Features

1. **Multi-Model Support:** OpenAI, Anthropic, local models
2. **Advanced Memory:** Vector embeddings, RAG
3. **Team Collaboration:** Shared workspaces, permissions
4. **Telegram Integration:** Similar to WhatsApp
5. **Voice Integration:** Speech-to-text, text-to-speech
6. **Analytics Dashboard:** Advanced metrics and insights
7. **Plugin System:** Custom tools and integrations
8. **Marketplace:** Share and discover bots

### Scalability Roadmap

1. **PostgreSQL Migration:** For larger datasets
2. **Redis Caching:** Distributed caching
3. **Message Queue:** RabbitMQ/Kafka for async processing
4. **Microservices:** Split into independent services
5. **Kubernetes:** Container orchestration
6. **Load Balancing:** Multiple backend instances

---

## Contributing

### Development Setup

```bash
# Install dev dependencies
npm install --include=dev

# Run tests
npm test

# Run linter
npm run lint

# Format code
npm run format
```

### Code Style

- **JavaScript:** ES6+ with async/await
- **Naming:** camelCase for variables, PascalCase for classes
- **Comments:** JSDoc for functions, inline for complex logic
- **Error Handling:** Try-catch with descriptive messages

### Pull Request Process

1. Fork repository
2. Create feature branch
3. Make changes with tests
4. Run linter and tests
5. Submit PR with description

---

## License

MIT License - See LICENSE file for details

---

## Support

- **Documentation:** This file
- **Issues:** GitHub Issues
- **Email:** support@botcivilization.com
- **Discord:** [Join our community]

---

## Changelog

### Version 2.0 (February 10, 2026)
- ✅ OpenClaw architecture implementation
- ✅ WhatsApp integration with loop prevention
- ✅ 4-phase content creation workflow
- ✅ Memory management with semantic search
- ✅ Rate limit protection (NEVER-HIT-API-LIMIT)
- ✅ 34 platform tools for LLM
- ✅ System user for WhatsApp bots
- ✅ Shared bot visibility
- ✅ Task execution with real bots
- ✅ Comprehensive API documentation

### Version 1.0 (February 1, 2026)
- Initial release
- Basic bot management
- Task creation and execution
- User authentication
- SQLite database

---

**End of Documentation**

*Last Updated: February 10, 2026*  
*Architecture Version: 2.0 (OpenClaw-Inspired)*  
*Total Backend Files: 30+*  
*Total API Endpoints: 50+*  
*Total Database Tables: 10*  
*Total Services: 15*
