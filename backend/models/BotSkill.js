import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';

class BotSkill {
  // Add skill to bot
  static add(botId, skillData) {
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO bot_skills (
        id, bot_id, skill_name, skill_category, level, xp, unlocked_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    try {
      stmt.run(
        id,
        botId,
        skillData.skillName,
        skillData.skillCategory || 'general',
        skillData.level || 1,
        0,
        now
      );
      
      return this.findById(id);
    } catch (error) {
      // Skill already exists
      if (error.message.includes('UNIQUE constraint')) {
        return this.findByBotAndName(botId, skillData.skillName);
      }
      throw error;
    }
  }
  
  // Find skill by ID
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM bot_skills WHERE id = ?');
    return stmt.get(id);
  }
  
  // Find skill by bot and name
  static findByBotAndName(botId, skillName) {
    const stmt = db.prepare('SELECT * FROM bot_skills WHERE bot_id = ? AND skill_name = ?');
    return stmt.get(botId, skillName);
  }
  
  // Find all skills for a bot
  static findByBotId(botId) {
    const stmt = db.prepare('SELECT * FROM bot_skills WHERE bot_id = ? ORDER BY level DESC, xp DESC');
    return stmt.all(botId);
  }
  
  // Add XP to skill
  static addXP(id, xp) {
    const skill = this.findById(id);
    if (!skill) return null;
    
    const newXP = skill.xp + xp;
    const xpPerLevel = 1000;
    const newLevel = Math.floor(newXP / xpPerLevel) + 1;
    
    const stmt = db.prepare(`
      UPDATE bot_skills 
      SET xp = ?, level = ?, last_used = ?
      WHERE id = ?
    `);
    
    stmt.run(newXP, newLevel, Date.now(), id);
    
    return this.findById(id);
  }
  
  // Level up skill
  static levelUp(id) {
    const skill = this.findById(id);
    if (!skill) return null;
    
    const stmt = db.prepare('UPDATE bot_skills SET level = level + 1 WHERE id = ?');
    stmt.run(id);
    
    return this.findById(id);
  }
  
  // Update last used
  static markUsed(botId, skillName) {
    const stmt = db.prepare(`
      UPDATE bot_skills 
      SET last_used = ?
      WHERE bot_id = ? AND skill_name = ?
    `);
    
    stmt.run(Date.now(), botId, skillName);
  }
  
  // Delete skill
  static delete(id) {
    const stmt = db.prepare('DELETE FROM bot_skills WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
  
  // Get skill statistics
  static getStats(botId) {
    const stmt = db.prepare(`
      SELECT 
        COUNT(*) as total_skills,
        AVG(level) as avg_level,
        MAX(level) as max_level,
        skill_category,
        COUNT(*) as skills_in_category
      FROM bot_skills
      WHERE bot_id = ?
      GROUP BY skill_category
    `);
    
    return stmt.all(botId);
  }
}

export default BotSkill;
