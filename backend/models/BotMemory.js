import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

class BotMemory {
  // Store memory
  static store(botId, memoryData) {
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO bot_memory (
        id, bot_id, memory_type, content, importance_score,
        access_count, created_at, expires_at, metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      botId,
      memoryData.memoryType || 'short_term',
      memoryData.content,
      memoryData.importanceScore || 0.5,
      0,
      now,
      memoryData.expiresAt || null,
      JSON.stringify(memoryData.metadata || {})
    );
    
    // Also save to file for backup
    this.saveToFile(botId, id, memoryData);
    
    return this.findById(id);
  }
  
  // Find memory by ID
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM bot_memory WHERE id = ?');
    const memory = stmt.get(id);
    
    if (!memory) return null;
    
    return this.parseMemory(memory);
  }
  
  // Find all memories for a bot
  static findByBotId(botId, options = {}) {
    let query = 'SELECT * FROM bot_memory WHERE bot_id = ?';
    const params = [botId];
    
    if (options.memoryType) {
      query += ' AND memory_type = ?';
      params.push(options.memoryType);
    }
    
    // Filter expired memories
    query += ' AND (expires_at IS NULL OR expires_at > ?)';
    params.push(Date.now());
    
    // Sort by importance and recency
    query += ' ORDER BY importance_score DESC, created_at DESC';
    
    if (options.limit) {
      query += ' LIMIT ?';
      params.push(options.limit);
    }
    
    const stmt = db.prepare(query);
    const memories = stmt.all(...params);
    
    return memories.map(m => this.parseMemory(m));
  }
  
  // Search memories by content
  static search(botId, searchQuery, limit = 10) {
    const stmt = db.prepare(`
      SELECT * FROM bot_memory
      WHERE bot_id = ?
      AND content LIKE ?
      AND (expires_at IS NULL OR expires_at > ?)
      ORDER BY importance_score DESC, created_at DESC
      LIMIT ?
    `);
    
    const memories = stmt.all(
      botId,
      `%${searchQuery}%`,
      Date.now(),
      limit
    );
    
    return memories.map(m => this.parseMemory(m));
  }
  
  // Access memory (increment access count)
  static access(id) {
    const stmt = db.prepare(`
      UPDATE bot_memory 
      SET access_count = access_count + 1, last_accessed = ?
      WHERE id = ?
    `);
    
    stmt.run(Date.now(), id);
    
    return this.findById(id);
  }
  
  // Update importance score
  static updateImportance(id, score) {
    const stmt = db.prepare('UPDATE bot_memory SET importance_score = ? WHERE id = ?');
    stmt.run(score, id);
    
    return this.findById(id);
  }
  
  // Delete memory
  static delete(id) {
    const memory = this.findById(id);
    if (!memory) return false;
    
    const stmt = db.prepare('DELETE FROM bot_memory WHERE id = ?');
    const result = stmt.run(id);
    
    // Delete from file
    this.deleteFromFile(memory.bot_id, id);
    
    return result.changes > 0;
  }
  
  // Clean expired memories
  static cleanExpired(botId) {
    const stmt = db.prepare(`
      DELETE FROM bot_memory
      WHERE bot_id = ?
      AND expires_at IS NOT NULL
      AND expires_at < ?
    `);
    
    const result = stmt.run(botId, Date.now());
    return result.changes;
  }
  
  // Consolidate memories (keep most important)
  static consolidate(botId, maxMemories = 1000) {
    // Get count
    const countStmt = db.prepare('SELECT COUNT(*) as count FROM bot_memory WHERE bot_id = ?');
    const { count } = countStmt.get(botId);
    
    if (count <= maxMemories) return 0;
    
    // Delete least important memories
    const deleteStmt = db.prepare(`
      DELETE FROM bot_memory
      WHERE id IN (
        SELECT id FROM bot_memory
        WHERE bot_id = ?
        ORDER BY importance_score ASC, access_count ASC, created_at ASC
        LIMIT ?
      )
    `);
    
    const result = deleteStmt.run(botId, count - maxMemories);
    return result.changes;
  }
  
  // Get memory statistics
  static getStats(botId) {
    const stmt = db.prepare(`
      SELECT 
        COUNT(*) as total_memories,
        AVG(importance_score) as avg_importance,
        SUM(access_count) as total_accesses,
        memory_type,
        COUNT(*) as count_by_type
      FROM bot_memory
      WHERE bot_id = ?
      AND (expires_at IS NULL OR expires_at > ?)
      GROUP BY memory_type
    `);
    
    return stmt.all(botId, Date.now());
  }
  
  // Parse memory from database
  static parseMemory(memory) {
    if (!memory) return null;
    
    return {
      ...memory,
      metadata: JSON.parse(memory.metadata || '{}')
    };
  }
  
  // Save memory to file
  static saveToFile(botId, memoryId, memoryData) {
    const memoryDir = path.join(process.cwd(), 'data', 'memory', botId);
    if (!fs.existsSync(memoryDir)) {
      fs.mkdirSync(memoryDir, { recursive: true });
    }
    
    const memoriesFile = path.join(memoryDir, 'memories.json');
    let memories = {};
    
    if (fs.existsSync(memoriesFile)) {
      memories = JSON.parse(fs.readFileSync(memoriesFile, 'utf8'));
    }
    
    memories[memoryId] = {
      ...memoryData,
      timestamp: Date.now()
    };
    
    fs.writeFileSync(memoriesFile, JSON.stringify(memories, null, 2));
  }
  
  // Delete memory from file
  static deleteFromFile(botId, memoryId) {
    const memoriesFile = path.join(process.cwd(), 'data', 'memory', botId, 'memories.json');
    
    if (fs.existsSync(memoriesFile)) {
      const memories = JSON.parse(fs.readFileSync(memoriesFile, 'utf8'));
      delete memories[memoryId];
      fs.writeFileSync(memoriesFile, JSON.stringify(memories, null, 2));
    }
  }
}

export default BotMemory;
