import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcrypt';
import crypto from 'crypto';

class User {
  // Create a new user
  static async create(userData) {
    const id = uuidv4();
    const now = Date.now();
    
    // Hash password
    const passwordHash = await bcrypt.hash(userData.password, 12);
    
    // Generate API key
    const apiKey = crypto.randomBytes(32).toString('hex');
    
    const stmt = db.prepare(`
      INSERT INTO users (
        id, username, email, password_hash, api_key, created_at, updated_at, settings
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      userData.username,
      userData.email,
      passwordHash,
      apiKey,
      now,
      now,
      JSON.stringify(userData.settings || {})
    );
    
    return this.findById(id);
  }
  
  // Find user by ID
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
    const user = stmt.get(id);
    
    if (!user) return null;
    
    return this.parseUser(user);
  }
  
  // Find user by email
  static findByEmail(email) {
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    const user = stmt.get(email);
    
    if (!user) return null;
    
    return this.parseUser(user);
  }
  
  // Find user by username
  static findByUsername(username) {
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    const user = stmt.get(username);
    
    if (!user) return null;
    
    return this.parseUser(user);
  }
  
  // Find user by API key
  static findByApiKey(apiKey) {
    const stmt = db.prepare('SELECT * FROM users WHERE api_key = ?');
    const user = stmt.get(apiKey);
    
    if (!user) return null;
    
    return this.parseUser(user);
  }
  
  // Verify password
  static async verifyPassword(user, password) {
    return await bcrypt.compare(password, user.password_hash);
  }
  
  // Update user
  static update(id, updates) {
    const now = Date.now();
    const fields = [];
    const values = [];
    
    for (const [key, value] of Object.entries(updates)) {
      if (key === 'id' || key === 'created_at') continue;
      
      fields.push(`${key} = ?`);
      
      if (typeof value === 'object' && value !== null) {
        values.push(JSON.stringify(value));
      } else {
        values.push(value);
      }
    }
    
    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);
    
    const query = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    const stmt = db.prepare(query);
    stmt.run(...values);
    
    return this.findById(id);
  }
  
  // Update password
  static async updatePassword(id, newPassword) {
    const passwordHash = await bcrypt.hash(newPassword, 12);
    return this.update(id, { password_hash: passwordHash });
  }
  
  // Regenerate API key
  static regenerateApiKey(id) {
    const apiKey = crypto.randomBytes(32).toString('hex');
    return this.update(id, { api_key: apiKey });
  }
  
  // Delete user
  static delete(id) {
    const stmt = db.prepare('DELETE FROM users WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
  
  // Parse user from database
  static parseUser(user) {
    if (!user) return null;
    
    return {
      ...user,
      settings: JSON.parse(user.settings || '{}')
    };
  }
  
  // Get user without sensitive data
  static sanitize(user) {
    if (!user) return null;
    
    const { password_hash, ...sanitized } = user;
    return sanitized;
  }
}

export default User;
