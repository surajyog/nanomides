/**
 * APIKeyManager - Manages multiple API keys with rotation and cooldown
 * 
 * Features:
 * - Multiple API key support
 * - Automatic key rotation
 * - Rate limit tracking (RPM and daily limits)
 * - Cooldown management for rate-limited keys
 * - Usage statistics
 */
class APIKeyManager {
  constructor(keys) {
    if (!keys || keys.length === 0) {
      throw new Error('At least one API key is required');
    }
    
    this.keys = keys.map(key => ({
      key,
      status: 'active',
      cooldownUntil: null,
      requestCount: { 
        minute: 0, 
        day: 0 
      },
      lastReset: { 
        minute: Date.now(), 
        day: Date.now() 
      },
      totalRequests: 0,
      rateLimitHits: 0
    }));
    
    this.currentIndex = 0;
    this.limits = {
      rpm: 15,      // Requests per minute (Gemini free tier)
      daily: 1500   // Requests per day (Gemini free tier)
    };
    
    console.log(`🔑 API Key Manager initialized with ${keys.length} keys`);
    console.log(`📊 Limits: ${this.limits.rpm} RPM, ${this.limits.daily} requests/day per key`);
    console.log(`💪 Total capacity: ${this.limits.rpm * keys.length} RPM, ${this.limits.daily * keys.length} requests/day`);
  }
  
  /**
   * Get an available API key
   * @returns {object|null} - Key object or null if all exhausted
   */
  getAvailableKey() {
    const now = Date.now();
    
    // Reset counters and clear cooldowns
    this.keys.forEach(k => {
      // Reset minute counter
      if (now - k.lastReset.minute >= 60000) {
        k.requestCount.minute = 0;
        k.lastReset.minute = now;
      }
      
      // Reset daily counter
      if (now - k.lastReset.day >= 86400000) {
        k.requestCount.day = 0;
        k.lastReset.day = now;
      }
      
      // Clear cooldown
      if (k.cooldownUntil && now >= k.cooldownUntil) {
        k.status = 'active';
        k.cooldownUntil = null;
        console.log(`✅ Key cooldown cleared`);
      }
    });
    
    // Try to find available key (round-robin)
    for (let i = 0; i < this.keys.length; i++) {
      const key = this.keys[this.currentIndex];
      
      if (key.status === 'active' && 
          key.requestCount.minute < this.limits.rpm && 
          key.requestCount.day < this.limits.daily) {
        
        // Found available key
        this.currentIndex = (this.currentIndex + 1) % this.keys.length;
        return key;
      }
      
      // Try next key
      this.currentIndex = (this.currentIndex + 1) % this.keys.length;
    }
    
    // All keys exhausted
    console.warn('⚠️  All API keys exhausted or in cooldown');
    return null;
  }
  
  /**
   * Mark a key as rate-limited
   * @param {string} key - API key that hit rate limit
   */
  markRateLimited(key) {
    const keyObj = this.keys.find(k => k.key === key);
    
    if (keyObj) {
      keyObj.status = 'cooldown';
      keyObj.cooldownUntil = Date.now() + 60000; // 60 second cooldown
      keyObj.rateLimitHits++;
      
      console.warn(`⚠️  Key marked as rate-limited (cooldown: 60s)`);
    }
  }
  
  /**
   * Increment usage counter for a key
   * @param {string} key - API key
   */
  incrementUsage(key) {
    const keyObj = this.keys.find(k => k.key === key);
    
    if (keyObj) {
      keyObj.requestCount.minute++;
      keyObj.requestCount.day++;
      keyObj.totalRequests++;
    }
  }
  
  /**
   * Get usage statistics
   */
  getStats() {
    const now = Date.now();
    
    return {
      totalKeys: this.keys.length,
      activeKeys: this.keys.filter(k => k.status === 'active').length,
      cooldownKeys: this.keys.filter(k => k.status === 'cooldown').length,
      limits: this.limits,
      totalCapacity: {
        rpm: this.limits.rpm * this.keys.length,
        daily: this.limits.daily * this.keys.length
      },
      keys: this.keys.map(k => ({
        status: k.status,
        requestsThisMinute: k.requestCount.minute,
        requestsToday: k.requestCount.day,
        totalRequests: k.totalRequests,
        rateLimitHits: k.rateLimitHits,
        cooldownRemaining: k.cooldownUntil ? Math.max(0, k.cooldownUntil - now) : 0
      }))
    };
  }
  
  /**
   * Get current usage percentage
   */
  getUsagePercentage() {
    const stats = this.getStats();
    const totalRequestsToday = this.keys.reduce((sum, k) => sum + k.requestCount.day, 0);
    const totalCapacity = this.limits.daily * this.keys.length;
    
    return {
      percentage: ((totalRequestsToday / totalCapacity) * 100).toFixed(2),
      used: totalRequestsToday,
      total: totalCapacity,
      remaining: totalCapacity - totalRequestsToday
    };
  }
  
  /**
   * Check if we're approaching rate limits
   */
  isApproachingLimit() {
    const usage = this.getUsagePercentage();
    return parseFloat(usage.percentage) > 80; // 80% threshold
  }
}

export default APIKeyManager;
