-- Task Types Management Migration

-- Drop existing tables if they exist (to fix foreign key issues)
DROP TABLE IF EXISTS task_types;
DROP TABLE IF EXISTS task_type_categories;

-- Task Type Categories table (no foreign key constraint on user_id for system defaults)
CREATE TABLE task_type_categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT DEFAULT 'Folder',
  color TEXT DEFAULT 'blue',
  sort_order INTEGER DEFAULT 0,
  is_default INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_task_type_categories_user_id ON task_type_categories(user_id);
CREATE INDEX idx_task_type_categories_sort_order ON task_type_categories(sort_order);
CREATE INDEX idx_task_type_categories_is_default ON task_type_categories(is_default);

-- Task Types table (only category_id has foreign key)
CREATE TABLE task_types (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'FileText',
  is_writer INTEGER DEFAULT 0,
  is_default INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (category_id) REFERENCES task_type_categories(id) ON DELETE CASCADE
);

CREATE INDEX idx_task_types_category_id ON task_types(category_id);
CREATE INDEX idx_task_types_user_id ON task_types(user_id);
CREATE INDEX idx_task_types_sort_order ON task_types(sort_order);
CREATE INDEX idx_task_types_is_default ON task_types(is_default);

-- Insert default categories
INSERT INTO task_type_categories (id, user_id, name, icon, color, sort_order, is_default, created_at, updated_at)
VALUES 
  ('default-general', 'system', 'General Tasks', 'FileText', 'blue', 1, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-content', 'system', 'Content Creation', 'PenTool', 'purple', 2, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-technical', 'system', 'Technical', 'Code', 'green', 3, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-business', 'system', 'Business', 'Briefcase', 'orange', 4, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000);

-- Insert default task types
INSERT INTO task_types (id, category_id, user_id, name, description, icon, is_writer, is_default, sort_order, created_at, updated_at)
VALUES 
  -- General Tasks
  ('default-review', 'default-general', 'system', 'Review Content', 'Analyze and provide feedback on content', 'FileText', 0, 1, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-analysis', 'default-general', 'system', 'Analysis', 'Deep dive analysis of topics or data', 'BarChart', 0, 1, 2, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-research', 'default-general', 'system', 'Research', 'Comprehensive research with sources', 'Lightbulb', 0, 1, 3, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-discussion', 'default-general', 'system', 'Discussion', 'Collaborative discussion on topics', 'MessageSquare', 0, 1, 4, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-debate', 'default-general', 'system', 'Debate', 'Structured debate with arguments', 'MessageSquare', 0, 1, 5, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-brainstorm', 'default-general', 'system', 'Brainstorming', 'Generate creative ideas and solutions', 'Lightbulb', 0, 1, 6, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-problem-solving', 'default-general', 'system', 'Problem Solving', 'Find solutions to complex problems', 'Lightbulb', 0, 1, 7, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  
  -- Content Creation
  ('default-blog-post', 'default-content', 'system', 'Blog Post', 'SEO-optimized blog posts with research', 'PenTool', 1, 1, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-article', 'default-content', 'system', 'Article Writing', 'Professional articles and essays', 'FileText', 1, 1, 2, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-social-media-post', 'default-content', 'system', 'Social Media Post', 'Platform-specific social content', 'Megaphone', 1, 1, 3, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-social-media-campaign', 'default-content', 'system', 'Social Campaign', 'Multi-platform marketing campaign', 'TrendingUp', 1, 1, 4, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-copywriting', 'default-content', 'system', 'Copywriting', 'Persuasive marketing copy', 'PenTool', 1, 1, 5, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-content-writing', 'default-content', 'system', 'Content Writing', 'General content creation', 'FileText', 1, 1, 6, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  
  -- Technical
  ('default-code-review', 'default-technical', 'system', 'Code Review', 'Review code quality and best practices', 'Code', 0, 1, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-design-critique', 'default-technical', 'system', 'Design Critique', 'Evaluate UI/UX designs', 'Code', 0, 1, 2, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-scientific-research', 'default-technical', 'system', 'Scientific Research', 'Academic and scientific analysis', 'Lightbulb', 0, 1, 3, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  
  -- Business
  ('default-market-analysis', 'default-business', 'system', 'Market Analysis', 'Analyze market trends and competitors', 'TrendingUp', 0, 1, 1, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-risk-assessment', 'default-business', 'system', 'Risk Assessment', 'Identify and evaluate risks', 'Shield', 0, 1, 2, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('default-strategy-planning', 'default-business', 'system', 'Strategy Planning', 'Develop business strategies', 'Briefcase', 0, 1, 3, strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000);

-- Record migration
INSERT INTO migrations (name, applied_at) VALUES ('002_task_types', strftime('%s', 'now') * 1000);
