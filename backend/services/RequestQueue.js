/**
 * RequestQueue - Queues and throttles API requests to prevent rate limits
 * 
 * Features:
 * - Request queuing with FIFO processing
 * - Proactive throttling based on rate limits
 * - Automatic retry with exponential backoff
 * - Queue statistics
 */
class RequestQueue {
  constructor(keyManager) {
    this.keyManager = keyManager;
    this.queue = [];
    this.processing = false;
    this.stats = {
      totalQueued: 0,
      totalProcessed: 0,
      totalFailed: 0,
      avgWaitTime: 0
    };
    
    console.log('📋 Request Queue initialized');
  }
  
  /**
   * Enqueue a request
   * @param {object} request - Request object
   * @returns {Promise} - Resolves with response
   */
  async enqueue(request) {
    return new Promise((resolve, reject) => {
      const queueItem = {
        request,
        resolve,
        reject,
        queuedAt: Date.now(),
        retries: 0,
        maxRetries: 3
      };
      
      this.queue.push(queueItem);
      this.stats.totalQueued++;
      
      console.log(`📥 Request queued (queue length: ${this.queue.length})`);
      
      // Start processing if not already running
      this.processQueue();
    });
  }
  
  /**
   * Process the queue
   */
  async processQueue() {
    if (this.processing || this.queue.length === 0) {
      return;
    }
    
    this.processing = true;
    console.log(`🔄 Processing queue (${this.queue.length} requests pending)`);
    
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      const waitTime = Date.now() - item.queuedAt;
      
      // Update average wait time
      this.stats.avgWaitTime = (this.stats.avgWaitTime + waitTime) / 2;
      
      try {
        // Get available API key
        const keyObj = this.keyManager.getAvailableKey();
        
        if (!keyObj) {
          // No keys available - wait and retry
          console.warn('⚠️  No API keys available, waiting 5 seconds...');
          this.queue.unshift(item); // Put back at front
          await this.wait(5000);
          continue;
        }
        
        console.log(`🚀 Processing request (waited ${waitTime}ms)`);
        
        // Execute request (this will be implemented by MasterChatbot)
        const result = await this.executeRequest(item.request, keyObj.key);
        
        // Track usage
        this.keyManager.incrementUsage(keyObj.key);
        this.stats.totalProcessed++;
        
        // Resolve promise
        item.resolve(result);
        
        // Small delay between requests (100ms)
        await this.wait(100);
        
      } catch (error) {
        console.error('❌ Request processing error:', error.message);
        
        // Check if rate limit error
        if (error.status === 429 || error.message.includes('rate limit')) {
          console.warn('⚠️  Rate limit hit, marking key for cooldown');
          
          // Mark key as rate-limited
          const keyObj = this.keyManager.getAvailableKey();
          if (keyObj) {
            this.keyManager.markRateLimited(keyObj.key);
          }
          
          // Retry if under max retries
          if (item.retries < item.maxRetries) {
            item.retries++;
            const backoffDelay = Math.pow(2, item.retries) * 1000; // Exponential backoff
            
            console.log(`🔄 Retrying request (attempt ${item.retries}/${item.maxRetries}) after ${backoffDelay}ms`);
            
            await this.wait(backoffDelay);
            this.queue.unshift(item); // Put back at front
            continue;
          }
        }
        
        // Max retries exceeded or non-retryable error
        this.stats.totalFailed++;
        item.reject(error);
      }
    }
    
    this.processing = false;
    console.log('✅ Queue processing complete');
  }
  
  /**
   * Set the executor function (called by MasterChatbot)
   */
  setExecutor(executorFn) {
    this.executor = executorFn;
  }
  
  /**
   * Execute request using the executor function
   */
  async executeRequest(request, apiKey) {
    if (!this.executor) {
      throw new Error('Executor function not set');
    }
    return await this.executor(request, apiKey);
  }
  
  /**
   * Wait helper
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Get queue statistics
   */
  getStats() {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      totalQueued: this.stats.totalQueued,
      totalProcessed: this.stats.totalProcessed,
      totalFailed: this.stats.totalFailed,
      avgWaitTime: Math.round(this.stats.avgWaitTime),
      successRate: this.stats.totalProcessed > 0 
        ? ((this.stats.totalProcessed / (this.stats.totalProcessed + this.stats.totalFailed)) * 100).toFixed(2) + '%'
        : '0%'
    };
  }
  
  /**
   * Clear the queue
   */
  clear() {
    const cleared = this.queue.length;
    this.queue = [];
    console.log(`🗑️  Cleared ${cleared} pending requests`);
    return cleared;
  }
}

export default RequestQueue;
