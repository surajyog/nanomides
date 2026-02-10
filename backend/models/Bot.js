import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

class Bot {
  // Create a new bot
  static create(userId, botData) {
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO bots (
        id, user_id, name, role, personality, confidence, bias,
        knowledge, skills, xp, level, reputation_score, autonomy_level,
        token_budget, tokens_used, tasks_completed, success_rate,
        memory_enabled, is_shared_social, social_topics, social_budget,
        metadata, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      userId,
      botData.name,
      botData.role,
      botData.personality || 'analytical',
      botData.confidence || 0.5,
      botData.bias || '',
      JSON.stringify(botData.knowledge || []),
      JSON.stringify(botData.skills || []),
      0, // xp
      1, // level
      5.0, // reputation_score
      botData.autonomyLevel || 'supervised',
      botData.tokenBudget || 1000,
      0, // tokens_used
      0, // tasks_completed
      0, // success_rate
      botData.memoryEnabled ? 1 : 0,
      botData.is_shared_social || 0, // Allow setting shared status
      JSON.stringify(botData.socialTopics || []),
      botData.socialBudget || 0,
      JSON.stringify(botData.metadata || {}),
      now,
      now
    );
    
    const bot = this.findById(id);
    
    // Also save as JSON file for backup/export
    this.saveToFile(bot);
    
    return bot;
  }
  
  // Find bot by ID
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM bots WHERE id = ?');
    const bot = stmt.get(id);
    
    if (!bot) return null;
    
    return this.parseBot(bot);
  }
  
  // Find all bots for a user
  static findByUserId(userId, options = {}) {
    let query = 'SELECT * FROM bots WHERE user_id = ?';
    const params = [userId];
    
    // Add filters
    if (options.role) {
      query += ' AND role = ?';
      params.push(options.role);
    }
    
    if (options.search) {
      query += ' AND (name LIKE ? OR role LIKE ?)';
      params.push(`%${options.search}%`, `%${options.search}%`);
    }
    
    // Add sorting
    const sortBy = options.sortBy || 'created_at';
    const sortOrder = options.sortOrder || 'DESC';
    query += ` ORDER BY ${sortBy} ${sortOrder}`;
    
    // Add pagination
    if (options.limit) {
      query += ' LIMIT ? OFFSET ?';
      params.push(options.limit, options.offset || 0);
    }
    
    const stmt = db.prepare(query);
    const bots = stmt.all(...params);
    
    return bots.map(bot => this.parseBot(bot));
  }
  
  // Find shared bots (WhatsApp bots, system bots, etc.)
  static findShared(options = {}) {
    let query = 'SELECT * FROM bots WHERE is_shared_social = 1';
    const params = [];
    
    // Add filters
    if (options.role) {
      query += ' AND role = ?';
      params.push(options.role);
    }
    
    if (options.search) {
      query += ' AND (name LIKE ? OR role LIKE ?)';
      params.push(`%${options.search}%`, `%${options.search}%`);
    }
    
    // Add sorting
    const sortBy = options.sortBy || 'created_at';
    const sortOrder = options.sortOrder || 'DESC';
    query += ` ORDER BY ${sortBy} ${sortOrder}`;
    
    const stmt = db.prepare(query);
    const bots = stmt.all(...params);
    
    return bots.map(bot => this.parseBot(bot));
  }
  
  // Update bot
  static update(id, updates) {
    const now = Date.now();
    const fields = [];
    const values = [];
    
    // Build dynamic update query
    for (const [key, value] of Object.entries(updates)) {
      if (key === 'id' || key === 'user_id' || key === 'created_at') continue;
      
      fields.push(`${key} = ?`);
      
      // Stringify objects/arrays
      if (typeof value === 'object' && value !== null) {
        values.push(JSON.stringify(value));
      } else {
        values.push(value);
      }
    }
    
    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);
    
    const query = `UPDATE bots SET ${fields.join(', ')} WHERE id = ?`;
    const stmt = db.prepare(query);
    stmt.run(...values);
    
    const bot = this.findById(id);
    
    // Update JSON file
    this.saveToFile(bot);
    
    return bot;
  }
  
  // Delete bot
  static delete(id) {
    const stmt = db.prepare('DELETE FROM bots WHERE id = ?');
    const result = stmt.run(id);
    
    // Delete JSON file
    this.deleteFile(id);
    
    return result.changes > 0;
  }
  
  // Add XP to bot
  static addXP(id, xp) {
    const bot = this.findById(id);
    if (!bot) return null;
    
    const newXP = bot.xp + xp;
    const xpPerLevel = 1000;
    const newLevel = Math.floor(newXP / xpPerLevel) + 1;
    
    return this.update(id, {
      xp: newXP,
      level: newLevel
    });
  }
  
  // Update bot stats after task
  static updateStats(id, stats) {
    const bot = this.findById(id);
    if (!bot) return null;
    
    const updates = {
      tasks_completed: bot.tasks_completed + 1,
      tokens_used: bot.tokens_used + (stats.tokensUsed || 0),
      last_active: Date.now()
    };
    
    // Update success rate
    if (stats.success !== undefined) {
      const totalTasks = bot.tasks_completed + 1;
      const successfulTasks = Math.round(bot.success_rate * bot.tasks_completed / 100);
      const newSuccessful = successfulTasks + (stats.success ? 1 : 0);
      updates.success_rate = (newSuccessful / totalTasks) * 100;
    }
    
    // Add XP based on task complexity
    const xpGained = stats.xpGained || 100;
    updates.xp = bot.xp + xpGained;
    updates.level = Math.floor(updates.xp / 1000) + 1;
    
    return this.update(id, updates);
  }
  
  // Get bot count for user
  static countByUserId(userId) {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM bots WHERE user_id = ?');
    const result = stmt.get(userId);
    return result.count;
  }
  
  // Parse bot from database
  static parseBot(bot) {
    if (!bot) return null;
    
    return {
      ...bot,
      knowledge: JSON.parse(bot.knowledge || '[]'),
      skills: JSON.parse(bot.skills || '[]'),
      social_topics: JSON.parse(bot.social_topics || '[]'),
      metadata: JSON.parse(bot.metadata || '{}'),
      memory_enabled: Boolean(bot.memory_enabled),
      is_shared_social: Boolean(bot.is_shared_social)
    };
  }
  
  // Save bot to JSON file
  static saveToFile(bot) {
    const botsDir = path.join(process.cwd(), 'data', 'bots');
    if (!fs.existsSync(botsDir)) {
      fs.mkdirSync(botsDir, { recursive: true });
    }
    
    const filePath = path.join(botsDir, `${bot.id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(bot, null, 2));
  }
  
  // Delete bot JSON file
  static deleteFile(id) {
    const filePath = path.join(process.cwd(), 'data', 'bots', `${id}.json`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  
  // Export bots to JSON
  static exportBots(userId) {
    const bots = this.findByUserId(userId);
    return bots;
  }
  
  // Import bots from JSON
  static importBots(userId, botsData) {
    const imported = [];
    
    for (const botData of botsData) {
      // Remove old ID and create new one
      const { id, user_id, created_at, updated_at, ...cleanData } = botData;
      const bot = this.create(userId, cleanData);
      imported.push(bot);
    }
    
    return imported;
  }
}

export default Bot;
