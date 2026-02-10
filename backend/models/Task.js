import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

class Task {
  // Create a new task
  static create(userId, taskData) {
    const id = uuidv4();
    const now = Date.now();
    
    // Merge config into metadata to preserve batchSize and cooldownMs
    const metadata = {
      ...(taskData.metadata || {}),
      ...(taskData.config || {}),
      batchSize: taskData.batchSize,
      cooldownMs: taskData.cooldownMs,
      botIds: taskData.botIds
    };
    
    const stmt = db.prepare(`
      INSERT INTO tasks (
        id, user_id, title, description, task_type, status, priority,
        max_budget_tokens, max_budget_cost, tokens_used, cost_incurred,
        deadline, result, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      userId,
      taskData.title,
      taskData.description || '',
      taskData.taskType || 'research',
      'running',
      taskData.priority || 'normal',
      taskData.maxBudgetTokens || 50000,
      taskData.maxBudgetCost || 25.0,
      0,
      0,
      taskData.deadline || null,
      null,
      JSON.stringify(metadata),
      now
    );
    
    // Assign bots to task
    if (taskData.botTeam && taskData.botTeam.length > 0) {
      this.assignBots(id, taskData.botTeam);
    } else if (taskData.botIds && taskData.botIds.length > 0) {
      // Convert botIds array to botTeam format
      const botTeam = taskData.botIds.map(botId => ({
        botId: botId,
        role: 'worker',
        tokensAllocated: 1000
      }));
      this.assignBots(id, botTeam);
    }
    
    return this.findById(id);
  }
  
  // Find task by ID
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM tasks WHERE id = ?');
    const task = stmt.get(id);
    
    if (!task) return null;
    
    // Get assigned bots
    const botsStmt = db.prepare(`
      SELECT tb.*, b.name, b.role 
      FROM task_bots tb
      JOIN bots b ON tb.bot_id = b.id
      WHERE tb.task_id = ?
    `);
    const bots = botsStmt.all(id);
    
    return this.parseTask(task, bots);
  }
  
  // Find all tasks for a user
  static findByUserId(userId, options = {}) {
    let query = 'SELECT * FROM tasks WHERE user_id = ?';
    const params = [userId];
    
    if (options.status) {
      query += ' AND status = ?';
      params.push(options.status);
    }
    
    if (options.taskType) {
      query += ' AND task_type = ?';
      params.push(options.taskType);
    }
    
    query += ' ORDER BY created_at DESC';
    
    if (options.limit) {
      query += ' LIMIT ? OFFSET ?';
      params.push(options.limit, options.offset || 0);
    }
    
    const stmt = db.prepare(query);
    const tasks = stmt.all(...params);
    
    return tasks.map(task => this.parseTask(task));
  }
  
  // Assign bots to task
  static assignBots(taskId, botTeam) {
    const stmt = db.prepare(`
      INSERT INTO task_bots (
        id, task_id, bot_id, role_in_task, status, tokens_allocated
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    for (const bot of botTeam) {
      stmt.run(
        uuidv4(),
        taskId,
        bot.botId,
        bot.role || 'worker',
        'assigned',
        bot.tokensAllocated || 1000
      );
    }
  }
  
  // Update task
  static update(id, updates) {
    console.log(`🔄 Updating task ${id}:`, Object.keys(updates));
    
    const fields = [];
    const values = [];
    
    for (const [key, value] of Object.entries(updates)) {
      if (key === 'id' || key === 'user_id' || key === 'created_at') continue;
      
      fields.push(`${key} = ?`);
      
      if (typeof value === 'object' && value !== null) {
        values.push(JSON.stringify(value));
      } else {
        values.push(value);
      }
    }
    
    values.push(id);
    
    const query = `UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`;
    console.log(`📊 SQL Query:`, query);
    console.log(`📊 Values:`, values.slice(0, -1), '+ id');
    
    const stmt = db.prepare(query);
    const result = stmt.run(...values);
    console.log(`✅ Update result: ${result.changes} rows changed`);
    
    const task = this.findById(id);
    console.log(`📖 Task after update - status: ${task.status}`);
    
    // Save result to JSON file if completed
    if (task.status === 'completed' && task.result) {
      this.saveResultToFile(task);
    }
    
    return task;
  }
  
  // Start task
  static start(id) {
    return this.update(id, {
      status: 'running',
      started_at: Date.now()
    });
  }
  
  // Complete task
  static complete(id, result) {
    console.log(`📝 Completing task ${id} with status: completed`);
    const updated = this.update(id, {
      status: 'completed',
      completed_at: Date.now(),
      result: result
    });
    console.log(`✅ Task ${id} status updated to: ${updated.status}`);
    return updated;
  }
  
  // Fail task
  static fail(id, error) {
    return this.update(id, {
      status: 'failed',
      completed_at: Date.now(),
      result: { error: error }
    });
  }
  
  // Update bot progress in task
  static updateBotProgress(taskId, botId, updates) {
    const fields = [];
    const values = [];
    
    for (const [key, value] of Object.entries(updates)) {
      fields.push(`${key} = ?`);
      
      if (typeof value === 'object' && value !== null) {
        values.push(JSON.stringify(value));
      } else {
        values.push(value);
      }
    }
    
    values.push(taskId, botId);
    
    const query = `UPDATE task_bots SET ${fields.join(', ')} WHERE task_id = ? AND bot_id = ?`;
    const stmt = db.prepare(query);
    stmt.run(...values);
  }
  
  // Get task statistics
  static getStats(userId) {
    const stmt = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running,
        SUM(tokens_used) as total_tokens,
        SUM(cost_incurred) as total_cost
      FROM tasks
      WHERE user_id = ?
    `);
    
    return stmt.get(userId);
  }
  
  // Delete task
  static delete(id) {
    const stmt = db.prepare('DELETE FROM tasks WHERE id = ?');
    const result = stmt.run(id);
    
    // Delete result file
    this.deleteResultFile(id);
    
    return result.changes > 0;
  }
  
  // Parse task from database
  static parseTask(task, bots = []) {
    if (!task) return null;
    
    const parsedResult = task.result ? JSON.parse(task.result) : null;
    
    return {
      ...task,
      result: parsedResult,
      bot_responses: parsedResult?.bot_responses || [],
      metadata: JSON.parse(task.metadata || '{}'),
      config: JSON.parse(task.metadata || '{}'),
      bot_ids: bots.map(bot => bot.bot_id),
      botTeam: bots.map(bot => ({
        id: bot.id,
        botId: bot.bot_id,
        botName: bot.name,
        botRole: bot.role,
        roleInTask: bot.role_in_task,
        status: bot.status,
        tokensAllocated: bot.tokens_allocated,
        tokensUsed: bot.tokens_used,
        output: bot.output ? JSON.parse(bot.output) : null
      }))
    };
  }
  
  // Save result to JSON file
  static saveResultToFile(task) {
    const tasksDir = path.join(process.cwd(), 'data', 'tasks');
    if (!fs.existsSync(tasksDir)) {
      fs.mkdirSync(tasksDir, { recursive: true });
    }
    
    const filePath = path.join(tasksDir, `${task.id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(task, null, 2));
  }
  
  // Delete result file
  static deleteResultFile(id) {
    const filePath = path.join(process.cwd(), 'data', 'tasks', `${id}.json`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

export default Task;
