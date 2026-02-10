-- AGI Training Lab Migration
-- Creates tables for bot training and skill mastery system

-- Training Sessions Table
CREATE TABLE IF NOT EXISTS training_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  student_bot_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  teacher_bot_ids TEXT NOT NULL, -- JSON array of teacher bot IDs
  status TEXT DEFAULT 'in_progress', -- in_progress, completed, paused, failed
  current_level INTEGER DEFAULT 0,
  target_level INTEGER DEFAULT 10,
  training_duration INTEGER, -- in hours
  batch_size INTEGER DEFAULT 1,
  cooldown_ms INTEGER DEFAULT 30000, -- 30 seconds between iterations
  patterns_learned TEXT DEFAULT '[]', -- JSON array of patterns
  algorithms_learned TEXT DEFAULT '[]', -- JSON array of algorithms
  architectures_learned TEXT DEFAULT '[]', -- JSON array of architectures
  graphs_learned TEXT DEFAULT '[]', -- JSON array of graphs
  facts_verified TEXT DEFAULT '[]', -- JSON array of verified facts
  confidence_score REAL DEFAULT 0,
  iterations_completed INTEGER DEFAULT 0,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  metadata TEXT DEFAULT '{}',
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (student_bot_id) REFERENCES bots(id)
);

-- Training Iterations Table
CREATE TABLE IF NOT EXISTS training_iterations (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  iteration_number INTEGER NOT NULL,
  phase TEXT NOT NULL, -- teach, analyze, debate, verify, assess
  teacher_responses TEXT NOT NULL, -- JSON array of teacher responses
  student_response TEXT,
  llm_verification TEXT,
  web_verification TEXT, -- JSON array of web search results
  confidence_score REAL DEFAULT 0,
  patterns_identified TEXT DEFAULT '[]', -- JSON array of patterns
  algorithms_identified TEXT DEFAULT '[]', -- JSON array of algorithms
  architectures_identified TEXT DEFAULT '[]', -- JSON array of architectures
  graphs_identified TEXT DEFAULT '[]', -- JSON array of graphs
  facts_verified TEXT DEFAULT '[]', -- JSON array
  passed BOOLEAN DEFAULT 0,
  feedback TEXT,
  created_at INTEGER NOT NULL,
  duration_ms INTEGER,
  FOREIGN KEY (session_id) REFERENCES training_sessions(id)
);

-- Bot Skills Mastery Table
CREATE TABLE IF NOT EXISTS bot_skills_mastery (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  mastery_level INTEGER DEFAULT 0, -- 0-10
  patterns_mastered TEXT DEFAULT '[]', -- JSON array of patterns
  algorithms_mastered TEXT DEFAULT '[]', -- JSON array of algorithms
  architectures_mastered TEXT DEFAULT '[]', -- JSON array of architectures
  graphs_mastered TEXT DEFAULT '[]', -- JSON array of graphs
  facts_verified TEXT DEFAULT '[]', -- JSON array of verified facts
  unlocked_at INTEGER,
  last_trained_at INTEGER,
  training_hours INTEGER DEFAULT 0,
  total_iterations INTEGER DEFAULT 0,
  confidence_score REAL DEFAULT 0,
  verification_sources TEXT DEFAULT '[]', -- JSON array of sources
  metadata TEXT DEFAULT '{}',
  FOREIGN KEY (bot_id) REFERENCES bots(id),
  UNIQUE(bot_id, skill_name)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_training_sessions_user ON training_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_training_sessions_student ON training_sessions(student_bot_id);
CREATE INDEX IF NOT EXISTS idx_training_sessions_status ON training_sessions(status);
CREATE INDEX IF NOT EXISTS idx_training_iterations_session ON training_iterations(session_id);
CREATE INDEX IF NOT EXISTS idx_bot_skills_mastery_bot ON bot_skills_mastery(bot_id);
CREATE INDEX IF NOT EXISTS idx_bot_skills_mastery_skill ON bot_skills_mastery(skill_name);
