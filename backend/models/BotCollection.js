import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

class BotCollection {
  // Create collection
  static create(userId, collectionData) {
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO bot_collections (
        id, user_id, name, description, tags, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      userId,
      collectionData.name,
      collectionData.description || '',
      JSON.stringify(collectionData.tags || []),
      now,
      now
    );
    
    return this.findById(id);
  }
  
  // Find collection by ID
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM bot_collections WHERE id = ?');
    const collection = stmt.get(id);
    
    if (!collection) return null;
    
    // Get bots in collection
    const botsStmt = db.prepare(`
      SELECT b.*, cb.added_at
      FROM bots b
      JOIN collection_bots cb ON b.id = cb.bot_id
      WHERE cb.collection_id = ?
      ORDER BY cb.added_at DESC
    `);
    const bots = botsStmt.all(id);
    
    return this.parseCollection(collection, bots);
  }
  
  // Find all collections for a user
  static findByUserId(userId) {
    const stmt = db.prepare(`
      SELECT * FROM bot_collections 
      WHERE user_id = ? 
      ORDER BY updated_at DESC
    `);
    const collections = stmt.all(userId);
    
    return collections.map(c => this.parseCollection(c));
  }
  
  // Add bot to collection
  static addBot(collectionId, botId) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO collection_bots (collection_id, bot_id, added_at)
      VALUES (?, ?, ?)
    `);
    
    stmt.run(collectionId, botId, Date.now());
    
    // Update collection timestamp
    this.touch(collectionId);
  }
  
  // Remove bot from collection
  static removeBot(collectionId, botId) {
    const stmt = db.prepare(`
      DELETE FROM collection_bots 
      WHERE collection_id = ? AND bot_id = ?
    `);
    
    const result = stmt.run(collectionId, botId);
    
    // Update collection timestamp
    this.touch(collectionId);
    
    return result.changes > 0;
  }
  
  // Get bots in collection
  static getBots(collectionId) {
    const stmt = db.prepare(`
      SELECT b.*, cb.added_at
      FROM bots b
      JOIN collection_bots cb ON b.id = cb.bot_id
      WHERE cb.collection_id = ?
      ORDER BY cb.added_at DESC
    `);
    
    return stmt.all(collectionId);
  }
  
  // Update collection
  static update(id, updates) {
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
    
    fields.push('updated_at = ?');
    values.push(Date.now());
    values.push(id);
    
    const query = `UPDATE bot_collections SET ${fields.join(', ')} WHERE id = ?`;
    const stmt = db.prepare(query);
    stmt.run(...values);
    
    return this.findById(id);
  }
  
  // Touch collection (update timestamp)
  static touch(id) {
    const stmt = db.prepare('UPDATE bot_collections SET updated_at = ? WHERE id = ?');
    stmt.run(Date.now(), id);
  }
  
  // Delete collection
  static delete(id) {
    const stmt = db.prepare('DELETE FROM bot_collections WHERE id = ?');
    const result = stmt.run(id);
    
    // Delete JSON file
    this.deleteFile(id);
    
    return result.changes > 0;
  }
  
  // Export collection
  static export(id) {
    const collection = this.findById(id);
    if (!collection) return null;
    
    // Save to file
    this.saveToFile(collection);
    
    return collection;
  }
  
  // Parse collection from database
  static parseCollection(collection, bots = []) {
    if (!collection) return null;
    
    return {
      ...collection,
      tags: JSON.parse(collection.tags || '[]'),
      bots: bots.map(bot => ({
        ...bot,
        knowledge: JSON.parse(bot.knowledge || '[]'),
        skills: JSON.parse(bot.skills || '[]'),
        social_topics: JSON.parse(bot.social_topics || '[]'),
        metadata: JSON.parse(bot.metadata || '{}')
      })),
      botCount: bots.length
    };
  }
  
  // Save collection to JSON file
  static saveToFile(collection) {
    const collectionsDir = path.join(process.cwd(), 'data', 'bots', 'collections');
    if (!fs.existsSync(collectionsDir)) {
      fs.mkdirSync(collectionsDir, { recursive: true });
    }
    
    const filePath = path.join(collectionsDir, `${collection.id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(collection, null, 2));
  }
  
  // Delete collection file
  static deleteFile(id) {
    const filePath = path.join(process.cwd(), 'data', 'bots', 'collections', `${id}.json`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

export default BotCollection;
