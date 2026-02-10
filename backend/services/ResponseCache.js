import db from '../database/sqlite.js';

/**
 * ResponseCache - Caches chatbot responses to reduce API costs
 * 
 * Features:
 * - SHA-256 hash-based cache keys
 * - TTL (Time To Live) support
 * - SQLite storage for persistence
 * - Cache statistics tracking
 */
class ResponseCache {
  constructor() {
    this.initializeDatabase();
  }
  
  /**
   * Initialize cache table in SQLite
   */
  initializeDatabase() {
    const createTable = `
      CREATE TABLE IF NOT EXISTS response_cache (
        cache_key TEXT PRIMARY KEY,
        response TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        hit_count INTEGER DEFAULT 0,
        last_hit_at INTEGER
      )
    `;
    
    db.exec(createTable);
    
    // Create index for expiration cleanup
    db.exec('CREATE INDEX IF NOT EXISTS idx_expires_at ON response_cache(expires_at)');
    
    console.log('✅ Response cache initialized');
  }
  
  /**
   * Get cached response
   * @param {string} cacheKey - Cache key (SHA-256 hash)
   * @returns {Promise<object|null>} - Cached response or null
   */
  async get(cacheKey) {
    const now = Date.now();
    
    const stmt = db.prepare(`
      SELECT * FROM response_cache 
      WHERE cache_key = ? AND expires_at > ?
    `);
    
    const cached = stmt.get(cacheKey, now);
    
    if (!cached) {
      return null;
    }
    
    // Update hit count
    const updateStmt = db.prepare(`
      UPDATE response_cache 
      SET hit_count = hit_count + 1, last_hit_at = ?
      WHERE cache_key = ?
    `);
    updateStmt.run(now, cacheKey);
    
    // Parse and return response
    return JSON.parse(cached.response);
  }
  
  /**
   * Set cached response
   * @param {string} cacheKey - Cache key
   * @param {object} response - Response to cache
   * @param {number} ttl - Time to live in milliseconds
   */
  async set(cacheKey, response, ttl) {
    const now = Date.now();
    const expiresAt = now + ttl;
    
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO response_cache 
      (cache_key, response, created_at, expires_at, hit_count, last_hit_at)
      VALUES (?, ?, ?, ?, 0, NULL)
    `);
    
    stmt.run(
      cacheKey,
      JSON.stringify(response),
      now,
      expiresAt
    );
  }
  
  /**
   * Delete cached response
   * @param {string} cacheKey - Cache key
   */
  async delete(cacheKey) {
    const stmt = db.prepare('DELETE FROM response_cache WHERE cache_key = ?');
    stmt.run(cacheKey);
  }
  
  /**
   * Clear all expired cache entries
   */
  async clearExpired() {
    const now = Date.now();
    const stmt = db.prepare('DELETE FROM response_cache WHERE expires_at <= ?');
    const result = stmt.run(now);
    
    console.log(`🗑️  Cleared ${result.changes} expired cache entries`);
    return result.changes;
  }
  
  /**
   * Clear all cache entries
   */
  async clearAll() {
    const stmt = db.prepare('DELETE FROM response_cache');
    const result = stmt.run();
    
    console.log(`🗑️  Cleared all ${result.changes} cache entries`);
    return result.changes;
  }
  
  /**
   * Get cache statistics
   */
  async getStats() {
    const now = Date.now();
    
    // Total entries
    const totalStmt = db.prepare('SELECT COUNT(*) as count FROM response_cache');
    const total = totalStmt.get().count;
    
    // Active (non-expired) entries
    const activeStmt = db.prepare('SELECT COUNT(*) as count FROM response_cache WHERE expires_at > ?');
    const active = activeStmt.get(now).count;
    
    // Total hits
    const hitsStmt = db.prepare('SELECT SUM(hit_count) as total FROM response_cache');
    const totalHits = hitsStmt.get().total || 0;
    
    // Cache hit rate (approximate)
    const hitRate = total > 0 ? (totalHits / (totalHits + total)) : 0;
    
    // Most hit entries
    const topStmt = db.prepare(`
      SELECT cache_key, hit_count, created_at, last_hit_at
      FROM response_cache
      ORDER BY hit_count DESC
      LIMIT 10
    `);
    const topEntries = topStmt.all();
    
    return {
      totalEntries: total,
      activeEntries: active,
      expiredEntries: total - active,
      totalHits,
      hitRate: (hitRate * 100).toFixed(2) + '%',
      topEntries
    };
  }
  
  /**
   * Get cache size in bytes
   */
  async getSize() {
    const stmt = db.prepare('SELECT SUM(LENGTH(response)) as size FROM response_cache');
    const result = stmt.get();
    return result.size || 0;
  }
}

export default ResponseCache;
