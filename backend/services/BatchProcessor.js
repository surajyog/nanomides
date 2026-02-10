import fs from 'fs';
import path from 'path';

/**
 * BatchProcessor - Intelligent batching with resume capability
 * 
 * Features:
 * - Batch processing (configurable batch size)
 * - Cooldown between batches (prevents rate limits)
 * - State saving (resume from interruption)
 * - Progress tracking
 * - Error handling with retry
 * 
 * OpenClaw Pattern: Protects API limits through intelligent batching
 */
class BatchProcessor {
  constructor(workspaceDir) {
    this.workspaceDir = workspaceDir || path.join(process.cwd(), 'data', 'batch-state');
    
    // Ensure workspace exists
    if (!fs.existsSync(this.workspaceDir)) {
      fs.mkdirSync(this.workspaceDir, { recursive: true });
    }
  }
  
  /**
   * Process items in batches with cooldown and resume
   * 
   * @param {Array} items - Items to process
   * @param {Function} operation - Async function to execute per item
   * @param {Object} options - Batch options
   * @returns {Promise<Array>} - Results array
   */
  async processBatch(items, operation, options = {}) {
    const {
      batchSize = 5,           // Items per batch
      cooldownMs = 5000,       // Cooldown between batches (5 seconds)
      maxRetries = 3,          // Max retries per batch
      stateId = 'default',     // Unique ID for this batch operation
      onProgress = null        // Progress callback
    } = options;
    
    const stateFile = path.join(this.workspaceDir, `${stateId}.json`);
    const results = [];
    
    // Load previous state (if interrupted)
    let state = this.loadBatchState(stateFile);
    const startIndex = state?.lastCompletedIndex !== undefined ? state.lastCompletedIndex + 1 : 0;
    
    console.log(`\n📦 Batch Processing Started`);
    console.log(`   Total items: ${items.length}`);
    console.log(`   Batch size: ${batchSize}`);
    console.log(`   Cooldown: ${cooldownMs}ms`);
    console.log(`   Resuming from index: ${startIndex}`);
    
    // Restore previous results if resuming
    if (state?.results) {
      results.push(...state.results);
      console.log(`   Restored ${state.results.length} previous results`);
    }
    
    const totalBatches = Math.ceil((items.length - startIndex) / batchSize);
    let currentBatch = 0;
    
    for (let i = startIndex; i < items.length; i += batchSize) {
      currentBatch++;
      const batch = items.slice(i, Math.min(i + batchSize, items.length));
      const batchNum = currentBatch;
      
      console.log(`\n📦 Batch ${batchNum}/${totalBatches}`);
      console.log(`   Items ${i + 1}-${i + batch.length} of ${items.length}`);
      console.log(`   Progress: ${Math.round((i / items.length) * 100)}%`);
      
      let retries = 0;
      let batchSuccess = false;
      let batchResults = [];
      
      while (!batchSuccess && retries < maxRetries) {
        try {
          // Execute batch
          batchResults = await Promise.all(
            batch.map(async (item, idx) => {
              try {
                const result = await operation(item, i + idx);
                console.log(`   ✅ Item ${i + idx + 1}: Success`);
                return { success: true, index: i + idx, result };
              } catch (error) {
                console.error(`   ❌ Item ${i + idx + 1}: ${error.message}`);
                return { success: false, index: i + idx, error: error.message };
              }
            })
          );
          
          batchSuccess = true;
          results.push(...batchResults);
          
          // Save state after successful batch
          this.saveBatchState(stateFile, {
            stateId,
            lastCompletedIndex: i + batch.length - 1,
            totalItems: items.length,
            completedItems: results.length,
            successCount: results.filter(r => r.success).length,
            failureCount: results.filter(r => !r.success).length,
            results,
            timestamp: Date.now()
          });
          
          console.log(`   💾 State saved (${results.length}/${items.length} items)`);
          
          // Progress callback
          if (onProgress) {
            onProgress({
              batch: batchNum,
              totalBatches,
              completed: results.length,
              total: items.length,
              progress: Math.round((results.length / items.length) * 100)
            });
          }
          
        } catch (error) {
          retries++;
          console.error(`   ❌ Batch ${batchNum} failed (attempt ${retries}/${maxRetries}): ${error.message}`);
          
          if (retries < maxRetries) {
            const retryDelay = cooldownMs * retries; // Exponential backoff
            console.log(`   ⏳ Retrying in ${retryDelay}ms...`);
            await this.wait(retryDelay);
          } else {
            // Max retries reached - save state and throw
            this.saveBatchState(stateFile, {
              stateId,
              lastCompletedIndex: i - 1,
              totalItems: items.length,
              completedItems: results.length,
              successCount: results.filter(r => r.success).length,
              failureCount: results.filter(r => !r.success).length,
              results,
              error: error.message,
              failedBatch: batchNum,
              timestamp: Date.now()
            });
            
            throw new Error(
              `Batch ${batchNum} failed after ${maxRetries} retries. ` +
              `State saved. Resume by calling again with stateId: "${stateId}"`
            );
          }
        }
      }
      
      // Cooldown between batches (except last batch)
      if (i + batchSize < items.length) {
        console.log(`   ⏳ Cooldown ${cooldownMs}ms before next batch...`);
        await this.wait(cooldownMs);
      }
    }
    
    // Clear state file on complete success
    this.clearBatchState(stateFile);
    
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;
    
    console.log(`\n✅ Batch Processing Complete`);
    console.log(`   Total: ${results.length}`);
    console.log(`   Success: ${successCount}`);
    console.log(`   Failed: ${failureCount}`);
    
    return results;
  }
  
  /**
   * Save batch state to file
   */
  saveBatchState(stateFile, state) {
    try {
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
    } catch (error) {
      console.error('Failed to save batch state:', error.message);
    }
  }
  
  /**
   * Load batch state from file
   */
  loadBatchState(stateFile) {
    if (!fs.existsSync(stateFile)) {
      return null;
    }
    
    try {
      const data = fs.readFileSync(stateFile, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load batch state:', error.message);
      return null;
    }
  }
  
  /**
   * Clear batch state file
   */
  clearBatchState(stateFile) {
    if (fs.existsSync(stateFile)) {
      try {
        fs.unlinkSync(stateFile);
        console.log('   🗑️  State file cleared');
      } catch (error) {
        console.error('Failed to clear batch state:', error.message);
      }
    }
  }
  
  /**
   * Get batch state info
   */
  getBatchState(stateId) {
    const stateFile = path.join(this.workspaceDir, `${stateId}.json`);
    return this.loadBatchState(stateFile);
  }
  
  /**
   * Check if batch is in progress
   */
  isBatchInProgress(stateId) {
    const state = this.getBatchState(stateId);
    return state !== null && state.lastCompletedIndex < state.totalItems - 1;
  }
  
  /**
   * Wait helper
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default BatchProcessor;
