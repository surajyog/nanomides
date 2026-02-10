-- Initial database schema for Bot Civilization Platform

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  api_key TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  settings TEXT DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- Bots table
CREATE TABLE IF NOT EXISTS bots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  personality TEXT,
  confidence REAL DEFAULT 0.5,
  bias TEXT,
  knowledge TEXT,
  skills TEXT,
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
  social_topics TEXT,
  social_budget INTEGER DEFAULT 0,
  metadata TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_active INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bots_user_id ON bots(user_id);
CREATE INDEX IF NOT EXISTS idx_bots_role ON bots(role);
CREATE INDEX IF NOT EXISTS idx_bots_level ON bots(level DESC);
CREATE INDEX IF NOT EXISTS idx_bots_reputation ON bots(reputation_score DESC);

-- Bot Skills table
CREATE TABLE IF NOT EXISTS bot_skills (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  skill_category TEXT,
  level INTEGER DEFAULT 1,
  xp INTEGER DEFAULT 0,
  unlocked_at INTEGER NOT NULL,
  last_used INTEGER,
  FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE,
  UNIQUE(bot_id, skill_name)
);

CREATE INDEX IF NOT EXISTS idx_bot_skills_bot_id ON bot_skills(bot_id);
CREATE INDEX IF NOT EXISTS idx_bot_skills_category ON bot_skills(skill_category);

-- Tasks table
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  task_type TEXT,
  status TEXT DEFAULT 'pending',
  priority TEXT DEFAULT 'normal',
  max_budget_tokens INTEGER,
  max_budget_cost REAL,
  tokens_used INTEGER DEFAULT 0,
  cost_incurred REAL DEFAULT 0,
  deadline INTEGER,
  started_at INTEGER,
  completed_at INTEGER,
  result TEXT,
  metadata TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at DESC);

-- Task Bots (many-to-many)
CREATE TABLE IF NOT EXISTS task_bots (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  bot_id TEXT NOT NULL,
  role_in_task TEXT,
  status TEXT DEFAULT 'assigned',
  tokens_allocated INTEGER,
  tokens_used INTEGER DEFAULT 0,
  output TEXT,
  started_at INTEGER,
  completed_at INTEGER,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_task_bots_task_id ON task_bots(task_id);
CREATE INDEX IF NOT EXISTS idx_task_bots_bot_id ON task_bots(bot_id);

-- Bot Memory table
CREATE TABLE IF NOT EXISTS bot_memory (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  memory_type TEXT,
  content TEXT NOT NULL,
  importance_score REAL DEFAULT 0.5,
  access_count INTEGER DEFAULT 0,
  last_accessed INTEGER,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  metadata TEXT DEFAULT '{}',
  FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bot_memory_bot_id ON bot_memory(bot_id);
CREATE INDEX IF NOT EXISTS idx_bot_memory_type ON bot_memory(memory_type);
CREATE INDEX IF NOT EXISTS idx_bot_memory_importance ON bot_memory(importance_score DESC);

-- Bot Collections table
CREATE TABLE IF NOT EXISTS bot_collections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  tags TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bot_collections_user_id ON bot_collections(user_id);

-- Collection Bots (many-to-many)
CREATE TABLE IF NOT EXISTS collection_bots (
  collection_id TEXT NOT NULL,
  bot_id TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (collection_id, bot_id),
  FOREIGN KEY (collection_id) REFERENCES bot_collections(id) ON DELETE CASCADE,
  FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE
);

-- API Usage Tracking
CREATE TABLE IF NOT EXISTS api_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  task_id TEXT,
  bot_id TEXT,
  endpoint TEXT,
  tokens_used INTEGER,
  cost REAL,
  response_time_ms INTEGER,
  status_code INTEGER,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_api_usage_user_id ON api_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_api_usage_created_at ON api_usage(created_at DESC);

-- System Settings
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Social Media Connections (for future)
CREATE TABLE IF NOT EXISTS social_connections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  platform_user_id TEXT NOT NULL,
  api_token TEXT NOT NULL,
  endpoint_url TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  connected_at INTEGER NOT NULL,
  last_sync INTEGER,
  settings TEXT DEFAULT '{}',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_social_connections_user_id ON social_connections(user_id);

-- Migration tracking
CREATE TABLE IF NOT EXISTS migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  applied_at INTEGER NOT NULL
);
