/**
 * OperatorExecutor - The HANDS that execute actions
 * 
 * OpenClaw Pattern:
 * - Planner (LLM) decides WHAT to do
 * - Operator (this) EXECUTES it
 * - Reviewer validates if it worked
 * 
 * This is the missing piece!
 */

import PlatformTools from './PlatformTools.js';

class OperatorExecutor {
  constructor(userId) {
    this.userId = userId;
    this.platformTools = new PlatformTools(userId);
    this.executionLog = [];
  }
  
  /**
   * Execute a single atomic action
   * Returns: { success, result, error }
   * 
   * DYNAMIC: Handles ALL tools from PlatformTools automatically
   */
  async executeAction(action, parameters) {
    console.log(`🤖 OPERATOR: Executing ${action}`, parameters);
    
    const startTime = Date.now();
    
    try {
      // DYNAMIC EXECUTION: Just pass to PlatformTools
      // It knows how to handle ALL 34 tools
      const result = await this.platformTools.executeTool(action, parameters);
      
      if (!result) {
        throw new Error(`Tool ${action} returned no result`);
      }
      
      const executionTime = Date.now() - startTime;
      
      // Log execution
      this.executionLog.push({
        action,
        parameters,
        result,
        success: true,
        executionTime,
        timestamp: Date.now()
      });
      
      console.log(`✅ OPERATOR: ${action} completed in ${executionTime}ms`);
      
      return {
        success: true,
        result,
        executionTime
      };
      
    } catch (error) {
      const executionTime = Date.now() - startTime;
      
      // Log failure
      this.executionLog.push({
        action,
        parameters,
        error: error.message,
        success: false,
        executionTime,
        timestamp: Date.now()
      });
      
      console.error(`❌ OPERATOR: ${action} failed:`, error.message);
      
      return {
        success: false,
        error: error.message,
        executionTime
      };
    }
  }
  
  /**
   * Execute multiple actions in sequence
   */
  async executeSequence(actions) {
    const results = [];
    
    for (const { action, parameters } of actions) {
      const result = await this.executeAction(action, parameters);
      results.push(result);
      
      // Stop on first failure
      if (!result.success) {
        break;
      }
    }
    
    return results;
  }
  
  /**
   * Get execution log
   */
  getExecutionLog() {
    return this.executionLog;
  }
  
  /**
   * Clear execution log
   */
  clearLog() {
    this.executionLog = [];
  }
}

export default OperatorExecutor;
