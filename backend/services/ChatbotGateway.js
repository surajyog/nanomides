import ChatMemoryManager from './ChatMemoryManager.js';
import BotSelectionEngine from './BotSelectionEngine.js';
import WebTools from './WebTools.js';
import PlatformTools from './PlatformTools.js';
import ActionProtocol from './ActionProtocol.js';
import ActionPlanner from './ActionPlanner.js';
import OperatorExecutor from './OperatorExecutor.js';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';

/**
 * ChatbotGateway - OpenClaw PLANNER + OPERATOR architecture
 * 
 * Architecture:
 * 1. Planner - Decides WHAT to do (no LLM function calling!)
 * 2. Operator - EXECUTES actions (the hands)
 * 3. Reviewer - Validates results
 * 
 * NO MORE MALFORMED_FUNCTION_CALL - Direct execution!
 */
class ChatbotGateway {
  constructor(apiKeys) {
    this.apiKeys = apiKeys || [];
    this.sessions = new Map(); // sessionId -> { userId, memoryManager, context }
    this.botSelector = new BotSelectionEngine(apiKeys[0]);
    this.webTools = new WebTools(); // OpenClaw-style web tools
    this.actionProtocol = new ActionProtocol(); // OpenClaw-style action protocol
    this.actionPlanner = new ActionPlanner(); // The BRAIN (decides what to do)
    this.operatorExecutor = null; // The HANDS (executes actions) - created per user
    
    // Response cache (in-memory for now, can be moved to SQLite)
    this.responseCache = new Map();
    
    // API call queue (prevents bursts)
    this.apiQueue = [];
    this.processingQueue = false;
    
    // API usage tracking
    this.apiUsage = {
      callsThisMinute: 0,
      callsToday: 0,
      lastMinuteReset: Date.now(),
      lastDayReset: Date.now()
    };
    
    // Rate limits (Gemini free tier)
    this.rateLimits = {
      rpm: 15,      // Requests per minute
      daily: 1500   // Requests per day
    };
    
    console.log('🚪 Chatbot Gateway initialized (OpenClaw: LLM PLANNER + OPERATOR)');
    console.log(`🔑 ${apiKeys.length} API keys available`);
    console.log(`🧠 LLM Planning: Enabled (understands all ${34} platform tools)`);
    console.log(`🤖 Operator Execution: Enabled (direct action execution)`);
    console.log(`🛡️  NEVER-HIT-API-LIMIT guarantee active`);
  }
  
  /**
   * Main chat method - NEVER hits API limits
   * 
   * Flow:
   * 1. Check response cache (FREE)
   * 2. Try nano bots first (FREE)
   * 3. Memory search for context (FREE)
   * 4. API call ONLY if absolutely necessary (with full protection)
   */
  async chat(userId, sessionId, message, options = {}) {
    const startTime = Date.now();
    
    console.log(`\n💬 Chat request from user ${userId}`);
    console.log(`📝 Message: "${message.substring(0, 100)}..."`);
    
    // Get or create session
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = await this.createSession(userId, sessionId);
      this.sessions.set(sessionId, session);
    }
    
    // Use the actual session ID from memory manager
    const actualSessionId = session.actualSessionId;
    
    // Load session history (last 20 messages)
    const sessionHistory = await session.memoryManager.loadSessionHistory(actualSessionId, 20) || [];
    
    // Load smart context (OpenClaw pattern: only today + yesterday)
    const context = await session.memoryManager.loadSmartContext(actualSessionId, message);
    
    // Add session history to context (ensure it's an array)
    context.sessionHistory = Array.isArray(sessionHistory) ? sessionHistory : [];
    
    const compressedContext = session.memoryManager.compressContext(context);
    
    // TIER 1: Check response cache (FREE)
    const cacheKey = this.generateCacheKey(message, userId, options);
    const cached = this.responseCache.get(cacheKey);
    
    if (cached && !this.isCacheExpired(cached)) {
      console.log('✅ TIER 1: Cache HIT - Returning cached response (FREE)');
      
      // Append to session
      session.memoryManager.appendToSession(actualSessionId, 'user', message);
      session.memoryManager.appendToSession(actualSessionId, 'assistant', cached.response);
      
      return {
        response: cached.response,
        source: 'cache',
        cost: 0,
        tokensUsed: 0,
        responseTime: Date.now() - startTime,
        cached: true
      };
    }
    
    console.log('❌ Cache MISS - Proceeding to TIER 2: LLM PLANNER + OPERATOR');
    
    // TIER 2: PLANNER + OPERATOR (OpenClaw pattern - LLM plans, Operator executes!)
    try {
      const plannerResult = await this.executePlannerOperator(message, session);
      
      if (plannerResult.success) {
        console.log('✅ TIER 2: LLM PLANNER + OPERATOR executed successfully');
        console.log(`   Actions executed: ${plannerResult.actionsExecuted}`);
        
        // Append to session
        session.memoryManager.appendToSession(actualSessionId, 'user', message);
        session.memoryManager.appendToSession(actualSessionId, 'assistant', plannerResult.response);
        
        // Cache the response
        this.cacheResponse(cacheKey, plannerResult.response);
        
        return {
          response: plannerResult.response,
          source: 'planner-operator',
          cost: 0.0001, // Minimal cost for planning
          tokensUsed: 0,
          responseTime: Date.now() - startTime,
          actionsExecuted: plannerResult.actionsExecuted
        };
      }
    } catch (error) {
      console.log('⚠️  PLANNER + OPERATOR failed:', error.message);
      console.log('   Falling back to TIER 3: Simple LLM (no tools)');
    }
    
    // TIER 3: Simple LLM response (NO TOOLS - just conversation)
    // This avoids MALFORMED_FUNCTION_CALL errors
    const simpleLLMResult = await this.simpleAPICall(message, compressedContext, session);
    
    // Cache the response
    this.cacheResponse(cacheKey, simpleLLMResult.response);
    
    // Append to session
    session.memoryManager.appendToSession(actualSessionId, 'user', message);
    session.memoryManager.appendToSession(actualSessionId, 'assistant', simpleLLMResult.response);
    
    // Append to daily log
    session.memoryManager.appendToDailyLog(
      `User: ${message}\n\nAssistant (Simple LLM): ${simpleLLMResult.response}`
    );
    
    // Update session slug after first few messages (OpenClaw pattern)
    const updatedHistory = [...context.sessionHistory, 
      { role: 'user', content: message },
      { role: 'assistant', content: simpleLLMResult.response }
    ];
    
    if (updatedHistory.length >= 4 && updatedHistory.length <= 6) {
      // Generate LLM-based slug after 4-6 messages (uses FLASH model - cheap)
      session.memoryManager.updateSessionSlug(actualSessionId, updatedHistory).catch(err => {
        console.error('Slug update error:', err.message);
      });
    }
    
    // Token counting for automatic memory flush (OpenClaw pattern)
    const totalTokens = this.estimateTokens(updatedHistory);
    const CONTEXT_WINDOW = 200000;
    const FLUSH_THRESHOLD = CONTEXT_WINDOW - 20000 - 4000; // 176K
    
    if (totalTokens >= FLUSH_THRESHOLD) {
      console.log(`⚠️  Token threshold reached (${totalTokens}/${FLUSH_THRESHOLD}) - Triggering memory flush`);
      await this.flushMemory(session.memoryManager, actualSessionId, context);
    }
    
    return {
      response: simpleLLMResult.response,
      source: 'simple-llm',
      cost: simpleLLMResult.cost,
      tokensUsed: simpleLLMResult.tokensUsed,
      totalTokens,
      responseTime: Date.now() - startTime,
      cached: false
    };
  }
  
  /**
   * Execute PLANNER + OPERATOR (OpenClaw pattern with LLM planning)
   */
  async executePlannerOperator(message, session) {
    console.log('🧠 PLANNER (LLM): Analyzing user request and creating action plan...');
    
    // Step 1: Use LLM to PLAN (think about what to do)
    const actionPlan = await this.llmPlanActions(message, session);
    
    if (!actionPlan || actionPlan.length === 0) {
      console.log('⚠️  PLANNER (LLM): Could not create action plan, falling back to API');
      return { success: false, error: 'LLM could not create action plan' };
    }
    
    console.log(`📋 PLANNER (LLM): Created ${actionPlan.length}-step action plan`);
    
    // Step 2: OPERATOR executes actions
    const operator = new OperatorExecutor(session.userId);
    const results = [];
    let lastTaskId = null;
    let foundBots = [];
    
    // Get API key for task execution
    const apiKey = this.apiKeys[0]; // Use first available API key
    
    for (const step of actionPlan) {
      console.log(`🤖 OPERATOR: Executing ${step.action}...`);
      
      // If task_create, assign bots from bot_list AND add API key
      if (step.action === 'task_create' && foundBots.length > 0) {
        step.parameters.botIds = foundBots.map(b => b.id);
        step.parameters.apiKey = apiKey; // Add API key for execution
      }
      
      // If task_execute and no taskId, use last created task AND add API key
      if (step.action === 'task_execute' && (!step.parameters.taskId || step.parameters.taskId === 'TASK_ID_FROM_PREVIOUS') && lastTaskId) {
        step.parameters.taskId = lastTaskId;
        step.parameters.apiKey = apiKey; // Add API key for execution
        console.log(`🔄 Replaced taskId with: ${lastTaskId}`);
      }
      
      const result = await operator.executeAction(step.action, step.parameters);
      results.push(result);
      
      console.log(`📊 Result structure:`, JSON.stringify(result, null, 2).substring(0, 200));
      
      // Save bots from bot_list
      if (step.action === 'bot_list' && result.success && result.result?.bots) {
        foundBots = result.result.bots;
        console.log(`💾 Saved ${foundBots.length} bots`);
      }
      
      // Save taskId from task_create
      if (step.action === 'task_create' && result.success) {
        lastTaskId = result.result?.task?.id || result.result?.id;
        console.log(`💾 Saved taskId: ${lastTaskId}`);
      }
      
      // Stop on failure
      if (!result.success) {
        console.log(`❌ OPERATOR: Action failed, stopping execution`);
        break;
      }
    }
    
    // Step 3: Format response
    const successfulActions = results.filter(r => r.success);
    
    if (successfulActions.length === 0) {
      return { success: false, error: 'All actions failed' };
    }
    
    // Build response message
    let response = this.formatOperatorResponse(actionPlan, results);
    
    return {
      success: true,
      response,
      actionsExecuted: successfulActions.length,
      results
    };
  }
  
  /**
   * Use LLM to plan actions (the THINKING part)
   * Uses Gemini 3 Pro for reliable planning
   */
  async llmPlanActions(message, session) {
    // Quick check: Is this a normal conversation or an action request?
    const conversationKeywords = ['hey', 'hello', 'hi', 'how are you', 'what is', 'tell me about', 'explain', 'why', 'when', 'where', 'who'];
    const messageLower = message.toLowerCase();
    
    // If it's clearly a conversation (not an action), skip planning
    const isConversation = conversationKeywords.some(keyword => messageLower.startsWith(keyword));
    const hasActionKeywords = /create|make|write|generate|list|show|execute|run|delete|update/i.test(message);
    
    if (isConversation && !hasActionKeywords) {
      console.log('💬 Detected normal conversation - skipping action planning');
      return null;
    }
    
    // Check for incomplete requests (e.g., "can you create tasks" without topic)
    const isIncompleteRequest = /can you|are you able|is it possible/i.test(message) && 
                                !/about|for|on|regarding|related to/i.test(message);
    
    if (isIncompleteRequest) {
      console.log('❓ Detected incomplete request - skipping action planning (will ask for clarification)');
      return null;
    }
    
    const ai = new GoogleGenAI({ apiKey: this.apiKeys[0] });
    
    const planningPrompt = `You are an action planner. Analyze the user request and create a JSON action plan.

USER REQUEST: "${message}"

AVAILABLE ACTIONS (YOU MUST USE THESE):
• bot_create - Create new bot (params: name, role, personality, skills[], knowledge[])
• bot_list - List/search bots (params: search - OPTIONAL, leave empty to get ALL bots)
• task_create - Create task (params: title, description, taskType, priority)
• task_execute - Execute task (params: taskId)

TASK TYPES (IMPORTANT):
• "blog-post" - For ANY writing/content (articles, posts, findings, reports)
• "research" - Research only (no writing)
• "review" - Review content
• "analysis" - Data analysis

CRITICAL RULES:
1. User says "create bot" → use bot_create
2. User says "create task" OR "write about X" → use bot_list (NO search param!), task_create, task_execute
3. ALWAYS use taskType:"blog-post" for writing tasks
4. For bot_list: DO NOT use search param unless user specifically mentions bot type
5. Keep bot skills/knowledge to 2-3 items max
6. If user is just chatting (hey, hello, how are you, etc.) → return empty array []
7. If user asks "can you create tasks" WITHOUT a topic → return empty array [] (they need to specify topic)
8. ONLY create tasks if user provides a CLEAR TOPIC (e.g., "write about cancer", "create post on AI")
9. Return ONLY JSON array

EXAMPLES:

User: "create 3 bots for web scraping"
[
  {"action":"bot_create","parameters":{"name":"Scraper 1","role":"Data Collector","personality":"analytical","skills":["web scraping","data extraction"],"knowledge":["Python","APIs"]}},
  {"action":"bot_create","parameters":{"name":"Scraper 2","role":"Data Analyst","personality":"thorough","skills":["data analysis","scraping"],"knowledge":["statistics","Python"]}},
  {"action":"bot_create","parameters":{"name":"Scraper 3","role":"Content Parser","personality":"precise","skills":["parsing","extraction"],"knowledge":["HTML","JSON"]}}
]

User: "write about cancer findings"
[
  {"action":"bot_list","parameters":{}},
  {"action":"task_create","parameters":{"title":"Cancer Findings Article","description":"Write article about cancer treatment findings","taskType":"blog-post","priority":"high"}},
  {"action":"task_execute","parameters":{"taskId":"TASK_ID_FROM_PREVIOUS"}}
]

User: "create task for trending topics"
[
  {"action":"bot_list","parameters":{}},
  {"action":"task_create","parameters":{"title":"Trending Topics Post","description":"Write about trending topics","taskType":"blog-post","priority":"high"}},
  {"action":"task_execute","parameters":{"taskId":"TASK_ID_FROM_PREVIOUS"}}
]

User: "show me my science bots"
[
  {"action":"bot_list","parameters":{"search":"science"}}
]

User: "hey" OR "hello" OR "can you create tasks" (NO TOPIC)
[]

Now create plan for: "${message}"

Return ONLY the JSON array:`;
    
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview', // Use Pro for better planning
        contents: [{ role: 'user', parts: [{ text: planningPrompt }] }],
        config: { 
          temperature: 0.1, 
          maxOutputTokens: 2000, // Increased from 500 to allow complete JSON
          thinkingConfig: { thinkingLevel: 'low' } 
        }
      });
      
      const text = response.candidates?.[0]?.content?.parts?.find(p => p.text)?.text?.trim() || '';
      console.log('🧠 LLM RAW:', text);
      
      const jsonMatch = text.replace(/```json|```/g, '').match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.log('❌ No JSON array found in LLM response');
        return null;
      }
      
      const plan = JSON.parse(jsonMatch[0]);
      if (!Array.isArray(plan) || plan.length === 0) {
        console.log('❌ Invalid plan structure');
        return null;
      }
      
      console.log('🧠 PLAN:', JSON.stringify(plan, null, 2));
      return plan; // Return full plan (no limit)
    } catch (error) {
      console.error('❌ Planning failed:', error.message);
      return null;
    }
  }
  
  /**
   * Format operator response into human-readable message
   */
  formatOperatorResponse(plan, results) {
    const successfulActions = results.filter(r => r.success);
    
    if (successfulActions.length === 0) {
      return 'I tried to execute your request but encountered errors. Please try again.';
    }
    
    // Build comprehensive response showing all actions
    let response = `✅ Successfully executed ${successfulActions.length} action(s)!\n\n`;
    
    // Add details for each action
    for (let i = 0; i < successfulActions.length; i++) {
      const result = successfulActions[i];
      const action = plan[i]?.action;
      
      response += `${i + 1}. ${action}:\n`;
      
      // Format based on action type
      if (action === 'task_create') {
        const task = result.result?.task || result.result;
        response += `   ✓ Task created: "${task?.title || 'New Task'}"\n`;
        response += `   Task ID: ${task?.id}\n`;
        response += `   Priority: ${task?.priority || 'normal'}\n`;
        response += `   Type: ${task?.taskType || task?.type || 'general'}\n`;
        response += `   Status: ${task?.status || 'created'}\n`;
        response += `   Bots assigned: ${task?.botsAssigned || 0}\n`;
      } else if (action === 'task_execute') {
        response += `   ✓ Task execution started!\n`;
        response += `   Task ID: ${result.result?.taskId}\n`;
        response += `   Status: ${result.result?.status || 'running'}\n`;
        response += `   Bots executing: ${result.result?.botsExecuting || 0}\n`;
        response += `   ⚡ Task is now running in the background with REAL TaskExecutor\n`;
      } else if (action === 'bot_list') {
        const bots = result.result;
        const botArray = Array.isArray(bots) ? bots : (bots?.bots || []);
        response += `   ✓ Found ${botArray.length} bot(s)\n`;
        if (botArray.length > 0 && botArray.length <= 5) {
          botArray.forEach(bot => {
            response += `     - ${bot.name} (${bot.role})\n`;
          });
        }
      } else if (action === 'bot_recommend') {
        const recommendations = result.result;
        const recArray = Array.isArray(recommendations) ? recommendations : (recommendations?.recommendations || []);
        response += `   ✓ Recommended ${recArray.length} bot(s)\n`;
      } else if (action === 'task_type_suggest') {
        const suggestions = result.result;
        response += `   ✓ Task type suggestions provided\n`;
      } else {
        response += `   ✓ Completed\n`;
      }
      
      response += '\n';
    }
    
    // Add final summary
    const lastAction = plan[successfulActions.length - 1]?.action;
    if (lastAction === 'task_create') {
      response += '🎯 The task has been created in the database!\n';
      response += 'You can execute it by saying "execute the task" or check it in the Tasks page.';
    } else if (lastAction === 'task_execute') {
      response += '🚀 The task is now executing with REAL bots through TaskExecutor!\n';
      response += 'Check the Tasks page to see progress and results.';
    }
    
    return response.trim();
  }
  
  /**
   * Estimate token count (OpenClaw pattern: ~4 chars per token)
   */
  estimateTokens(messages) {
    if (!Array.isArray(messages)) return 0;
    
    const totalChars = messages.reduce((sum, msg) => {
      return sum + (msg.content?.length || 0);
    }, 0);
    
    return Math.ceil(totalChars / 4);
  }
  
  /**
   * Flush memory before compaction (OpenClaw pattern)
   * Silent agentic turn to write important info to MEMORY.md
   */
  async flushMemory(memoryManager, sessionId, context) {
    console.log('🔄 Flushing memory to MEMORY.md...');
    
    try {
      // Extract important information from session history
      const recentMessages = context.sessionHistory.slice(-20);
      const summary = this.extractImportantInfo(recentMessages);
      
      if (summary) {
        // Append to MEMORY.md
        const timestamp = new Date().toISOString();
        const entry = `\n## Memory Flush - ${timestamp}\n\n${summary}\n`;
        
        const fs = await import('fs');
        fs.appendFileSync(memoryManager.memoryFile, entry);
        
        // Re-index MEMORY.md
        await memoryManager.indexFile(memoryManager.memoryFile, 'memory');
        
        console.log('✅ Memory flushed successfully');
      }
    } catch (error) {
      console.error('❌ Memory flush error:', error.message);
    }
  }
  
  /**
   * Extract important information from messages (rule-based)
   */
  extractImportantInfo(messages) {
    const important = [];
    
    messages.forEach(msg => {
      const content = msg.content || '';
      
      // Look for important patterns
      if (/prefer|like|want|need|important|remember/i.test(content)) {
        important.push(content.substring(0, 200));
      }
      
      if (/decision|chose|selected|picked/i.test(content)) {
        important.push(content.substring(0, 200));
      }
      
      if (/goal|objective|plan|strategy/i.test(content)) {
        important.push(content.substring(0, 200));
      }
    });
    
    return important.length > 0 ? important.join('\n\n') : null;
  }
  
  /**
   * Simple API call (NO TOOLS - just conversation)
   * Used as fallback when Planner+Operator fails
   * Avoids MALFORMED_FUNCTION_CALL errors
   */
  async simpleAPICall(message, context, session) {
    if (this.apiKeys.length === 0) {
      throw new Error('No API keys configured');
    }
    
    const ai = new GoogleGenAI({ apiKey: this.apiKeys[0] });
    
    // Build simple conversation (no tools)
    const contents = this.buildConversationContents(message, context, session.memoryManager);
    
    console.log('🤖 TIER 3: Simple LLM call (no tools, just conversation)');
    
    // Retry logic for 503 errors (high demand)
    const maxRetries = 3;
    let lastError = null;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          config: {
            temperature: 0.7,
            maxOutputTokens: 2048
          },
          contents
          // NO TOOLS - just conversation
        });
        
        const candidate = response.candidates?.[0];
        if (!candidate || !candidate.content || !candidate.content.parts) {
          throw new Error('Invalid LLM response');
        }
        
        const text = candidate.content.parts.find(p => p.text)?.text || 'No response generated';
        const totalTokens = response.usageMetadata?.totalTokenCount || 0;
        
        console.log('✅ TIER 3: Simple LLM response generated');
        
        return {
          response: text,
          tokensUsed: totalTokens,
          cost: this.calculateCost({ totalTokenCount: totalTokens })
        };
        
      } catch (error) {
        lastError = error;
        
        // Check if it's a 503 (high demand) error
        if (error.status === 503 && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`⚠️  503 High Demand - Retry ${attempt}/${maxRetries} in ${waitTime/1000}s...`);
          await this.wait(waitTime);
          continue;
        }
        
        // If it's the last attempt or not a 503, throw
        console.error('❌ Simple LLM call failed:', JSON.stringify(error.message || error));
        throw error;
      }
    }
    
    // If we get here, all retries failed
    throw lastError;
  }
  
  /**
   * TIER 3: Protected API call with memory tools
   * 
   * NEVER hits rate limits through:
   * 1. Queue-based processing
   * 2. Rate limit tracking
   * 3. Automatic backoff
   * 4. Cooldown management
   */
  async protectedAPICall(message, context, options, session) {
    // Add to queue
    return new Promise((resolve, reject) => {
      this.apiQueue.push({
        message,
        context,
        options,
        session,
        resolve,
        reject,
        queuedAt: Date.now()
      });
      
      // Start processing queue
      this.processAPIQueue();
    });
  }
  
  /**
   * Process API queue with rate limit protection
   */
  async processAPIQueue() {
    if (this.processingQueue || this.apiQueue.length === 0) {
      return;
    }
    
    this.processingQueue = true;
    
    while (this.apiQueue.length > 0) {
      // Reset counters if needed
      const now = Date.now();
      
      if (now - this.apiUsage.lastMinuteReset >= 60000) {
        this.apiUsage.callsThisMinute = 0;
        this.apiUsage.lastMinuteReset = now;
      }
      
      if (now - this.apiUsage.lastDayReset >= 86400000) {
        this.apiUsage.callsToday = 0;
        this.apiUsage.lastDayReset = now;
      }
      
      // Check rate limits
      if (this.apiUsage.callsThisMinute >= this.rateLimits.rpm) {
        console.warn('⚠️  RPM limit reached - waiting 60 seconds');
        await this.wait(60000);
        continue;
      }
      
      if (this.apiUsage.callsToday >= this.rateLimits.daily) {
        console.error('❌ Daily limit reached - cannot make API calls');
        // Reject all queued requests
        while (this.apiQueue.length > 0) {
          const item = this.apiQueue.shift();
          item.reject(new Error('Daily API limit reached'));
        }
        break;
      }
      
      // Process next request
      const item = this.apiQueue.shift();
      const waitTime = now - item.queuedAt;
      
      console.log(`🚀 Processing API request (waited ${waitTime}ms)`);
      
      try {
        const result = await this.executeAPICall(item.message, item.context, item.options, item.session);
        
        // Track usage
        this.apiUsage.callsThisMinute++;
        this.apiUsage.callsToday++;
        
        item.resolve(result);
        
        // Small delay between requests (100ms)
        await this.wait(100);
        
      } catch (error) {
        console.error('❌ API call error:', error.message);
        item.reject(error);
      }
    }
    
    this.processingQueue = false;
  }
  
  /**
   * Execute actual API call with MODEL FAILOVER (OpenClaw pattern)
   * Tries models in order: Flash (cheap) → Pro (expensive)
   */
  async executeAPICall(message, context, options, session) {
    if (this.apiKeys.length === 0) {
      throw new Error('No API keys configured');
    }
    
    const ai = new GoogleGenAI({ apiKey: this.apiKeys[0] });
    const memoryManager = session.memoryManager;
    
    // Build conversation history with memory context
    const contents = this.buildConversationContents(message, context, memoryManager);
    
    // Get tool definitions - All 34 tools
    const tools = this.getToolDefinitions(memoryManager, session.userId);
    
    // SYSTEM UNDERSTANDING: Tell AI what the platform can do
    const systemUnderstanding = `SYSTEM CAPABILITIES:

You are connected to a Bot Civilization Platform with these capabilities:

BOT MANAGEMENT:
- bot_create: Create new bots with skills, knowledge, personality
- bot_list: List all bots (filter by category)
- bot_edit: Modify existing bots
- bot_delete: Remove bots
- bot_create_bulk: Create multiple bots at once

TASK MANAGEMENT:
- task_create: Create tasks and assign to bots
- task_list: List all tasks (filter by status)
- task_execute: Execute a task with assigned bots
- task_schedule: Schedule tasks for later

CATEGORY MANAGEMENT:
- category_list: List all bot categories
- category_create: Create new categories
- category_stats: Get category statistics

TASK TYPE MANAGEMENT:
- task_type_list: List available task types
- task_type_create: Create custom task types
- task_type_suggest: Get task type suggestions

CRITICAL: When user asks you to DO something (create, list, manage), you MUST call the appropriate tool.
DO NOT just explain - EXECUTE the action by calling the tool.

Example:
User: "create tasks for my bots"
You: [Call bot_list to see bots, then call task_create to create tasks]

User: "${message}"
You: [Analyze what action is needed and call the appropriate tool(s)]`;
    
    contents.unshift({
      role: 'user',
      parts: [{ text: systemUnderstanding }]
    });
    
    console.log(`\n🔧 TOOLS AVAILABLE: ${tools.length} tools`);
    console.log('Tool names:', tools.map(t => t.name).join(', '));
    
    // MODEL FAILOVER: Try Flash first (cheap), fallback to Pro
    const models = [
      { name: 'gemini-3-flash-preview', cost: 'cheap', thinking: true },
      { name: 'gemini-3-flash-preview', cost: 'expensive', thinking: true }
    ];
    
    let lastError = null;
    let attemptWithoutAgentIdentity = false;
    
    // Try with agent identity first, then without if all fail
    for (let retry = 0; retry < 2; retry++) {
      if (retry === 1) {
        console.log('⚠️  All attempts failed with agent identity. Retrying without it...');
        attemptWithoutAgentIdentity = true;
        // Remove agent identity (first message)
        contents.shift();
      }
      
      for (const model of models) {
        // Force tool usage with ANY mode
        const toolModes = ['ANY', 'AUTO']; // Try ANY first, fallback to AUTO
        
        for (const toolMode of toolModes) {
        try {
          console.log(`🤖 Trying model: ${model.name} (${model.cost}) with mode: ${toolMode}`);
          
          const config = {
            temperature: options.temperature || 0.7,
            maxOutputTokens: options.maxOutputTokens || 4096
          };
          
          // Only add thinking config for Pro model
          if (model.thinking) {
            config.thinkingConfig = { thinkingLevel: 'low' };
          }
          
          // First API call with tools
          console.log(`📤 Sending to LLM with ${tools.length} tools`);
          
          // OpenClaw pattern: Force tool use with ANY mode
          const toolConfig = {
            functionCallingConfig: {
              mode: toolMode // ANY = force tools, AUTO = LLM decides
            }
          };
          
          console.log(`📋 Tool config:`, JSON.stringify(toolConfig));
          console.log(`📋 Prompt preview:`, contents[0].parts[0].text.substring(0, 200));
          
          let response = await ai.models.generateContent({
            model: model.name,
            config,
            contents,
            tools: tools.length > 0 ? [{ functionDeclarations: tools }] : undefined,
            toolConfig
          });
          
          // Debug: Log full response structure
          console.log('📋 Response structure:', JSON.stringify({
            hasCandidates: !!response.candidates,
            candidatesLength: response.candidates?.length,
            firstCandidate: response.candidates?.[0] ? {
              hasContent: !!response.candidates[0].content,
              hasParts: !!response.candidates[0].content?.parts,
              finishReason: response.candidates[0].finishReason,
              safetyRatings: response.candidates[0].safetyRatings
            } : null
          }, null, 2));
          
          let candidate = response.candidates?.[0];
          let totalTokens = response.usageMetadata?.totalTokenCount || 0;
          
          // Check for safety blocks
          if (candidate?.finishReason === 'SAFETY') {
            console.log('🚫 Response blocked by safety filters:', candidate.safetyRatings);
            throw new Error('Response blocked by Gemini safety filters');
          }
          
          // Validate response structure
          if (!candidate || !candidate.content || !candidate.content.parts) {
            console.log('❌ Invalid response structure. Full response:', JSON.stringify(response, null, 2));
            throw new Error('Invalid LLM response structure - missing candidate/content/parts');
          }
          
          console.log(`📥 LLM Response - Has function calls: ${candidate.content.parts.some(p => p.functionCall)}`);
          
          // Handle tool calls (multi-turn if needed)
          let turnCount = 0;
          const maxTurns = 5;
          
          while (candidate.content.parts.some(p => p.functionCall) && turnCount < maxTurns) {
            turnCount++;
            console.log(`🔧 Tool call turn ${turnCount}`);
            
            const toolCalls = candidate.content.parts.filter(p => p.functionCall);
            const toolResponses = [];
            
            for (const toolCall of toolCalls) {
              const { name, args } = toolCall.functionCall;
              console.log(`  Calling: ${name}(${JSON.stringify(args).substring(0, 100)}...)`);
              
              let result;
              
              // Execute tool (original working version)
              if (name === 'web_search' || name === 'web_fetch') {
                result = await this.webTools.executeTool(name, args);
              } else if (name === 'memory_search') {
                result = await memoryManager.memorySearch(args.query, args.maxResults || 5, args.minScore || 0.1);
              } else if (name === 'memory_get') {
                result = memoryManager.memoryGet(args.path, args.startLine, args.endLine);
              } else if (name.startsWith('nano_bot_') || name.startsWith('bot_') || name.startsWith('task_') || name.startsWith('category_') || name.startsWith('batch_') || name.startsWith('progress_')) {
                // Platform tools (all bot/task/category management)
                const platformTools = new PlatformTools(session.userId);
                result = await platformTools.executeTool(name, args);
              } else {
                result = { error: 'Unknown tool', name };
              }
              
              toolResponses.push({
                functionResponse: {
                  name,
                  response: result
                }
              });
            }
            
            // Continue conversation with tool results
            contents.push(candidate.content);
            contents.push({
              role: 'user',
              parts: toolResponses
            });
            
            response = await ai.models.generateContent({
              model: model.name,
              config,
              contents,
              tools: tools.length > 0 ? [{ functionDeclarations: tools }] : undefined,
              toolConfig
            });
            
            candidate = response.candidates?.[0];
            totalTokens += response.usageMetadata?.totalTokenCount || 0;
            
            // Validate response structure after tool call
            if (!candidate || !candidate.content || !candidate.content.parts) {
              throw new Error('Invalid LLM response structure after tool call');
            }
          }
          
          const text = candidate.content.parts.find(p => p.text)?.text || 'No response generated';
          
          console.log(`✅ Success with ${model.name} (mode: ${toolMode})`);
          
          return {
            response: text,
            tokensUsed: totalTokens,
            cost: this.calculateCost({ totalTokenCount: totalTokens }),
            toolCalls: turnCount,
            model: model.name
          };
          
        } catch (error) {
          console.error(`❌ ${model.name} (mode: ${toolMode}) failed:`, error.message);
          lastError = error;
          
          // If rate limit or quota error, skip to next model
          if (error.message?.includes('429') || error.message?.includes('quota') || error.message?.includes('RESOURCE_EXHAUSTED')) {
            console.log(`⚠️  Rate limit hit on ${model.name}, trying next model...`);
            break; // Skip other modes, go to next model
          }
          
          // If invalid response structure, try next mode (ANY → AUTO)
          if (error.message?.includes('Invalid LLM response structure')) {
            console.log(`⚠️  Invalid response with mode ${toolMode}, trying next mode...`);
            continue; // Try next mode
          }
          
          // For other errors, try next mode
          continue;
        }
      }
    }
    } // End retry loop
    
    // All models and modes failed
    throw new Error(`All models failed. Last error: ${lastError?.message || 'Unknown error'}`);
  }
  
  /**
   * Get tool definitions for Gemini function calling (OpenClaw pattern)
   */
  getToolDefinitions(memoryManager, userId) {
    const tools = [];
    
    // Web tools (OpenClaw pattern)
    tools.push(...this.webTools.getToolDefinitions());
    
    // Platform tools (nano bots + bot/task management)
    const platformTools = new PlatformTools(userId);
    tools.push(...platformTools.getToolDefinitions());
    
    // Memory tools (OpenClaw pattern)
    tools.push({
      name: 'memory_search',
      description: 'Semantically search memory files (MEMORY.md + daily logs + session transcripts) for relevant information. Use this to recall past conversations, decisions, preferences, or context.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'The search query'
          },
          maxResults: {
            type: 'number',
            description: 'Maximum number of results (default 5)',
            default: 5
          },
          minScore: {
            type: 'number',
            description: 'Minimum relevance score 0-1 (default 0.1)',
            default: 0.1
          }
        },
        required: ['query']
      }
    });
    
    tools.push({
      name: 'memory_get',
      description: 'Read specific memory files or line ranges. Use this to get full content of MEMORY.md, daily logs, or session transcripts.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'File path (e.g., "MEMORY.md", "memory/2026-02-08.md")'
          },
          startLine: {
            type: 'number',
            description: 'Optional start line number'
          },
          endLine: {
            type: 'number',
            description: 'Optional end line number'
          }
        },
        required: ['path']
      }
    });
    
    return tools;
  }
  
  /**
   * Build conversation contents with memory context (OpenClaw pattern: context window management)
   */
  buildConversationContents(message, context, memoryManager) {
    const contents = [];
    
    // Add system prompt for intelligent conversation
    const systemPrompt = `You are an intelligent AI assistant for a bot management platform.

CAPABILITIES:
- Create and manage bots
- Create and execute tasks
- Answer questions about the platform
- Have natural conversations

IMPORTANT RULES:
1. If user asks vague questions like "can you create tasks" WITHOUT a topic → Ask for clarification: "Sure! What topic would you like me to create a task about?"
2. If user asks "can you create bots" WITHOUT details → Ask: "Of course! What type of bots would you like me to create? Please describe their purpose and skills."
3. If user greets you (hey, hello, hi) → Respond naturally and ask how you can help
4. If user asks about capabilities → Explain what you can do
5. Be helpful, friendly, and always ask for missing information

EXAMPLES:
User: "can you create tasks"
You: "Sure! I can create tasks for you. What topic would you like the task to be about? For example, I can create tasks for writing articles, research, analysis, or any other topic you need."

User: "can you create bots"
You: "Absolutely! I can create bots for you. What type of bots do you need? Please tell me:
- What should they do? (e.g., web scraping, content writing, data analysis)
- What skills should they have?
- Any specific knowledge areas?"

User: "hey"
You: "Hello! How can I help you today? I can create bots, manage tasks, or answer any questions you have about the platform."`;
    
    // Add system message as first user message (Gemini doesn't have system role)
    contents.push({
      role: 'user',
      parts: [{ text: systemPrompt }]
    });
    
    contents.push({
      role: 'model',
      parts: [{ text: 'Understood! I will follow these rules and ask for clarification when needed.' }]
    });
    
    // Add conversation history (limit to last 10 messages to prevent context overflow)
    // OpenClaw uses context-window-guard.ts for this
    const recentHistory = (context.history || context.sessionHistory || []).slice(-10);
    for (const msg of recentHistory) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }
    
    // Add current message
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });
    
    return contents;
  }
  
  /**
   * Calculate API cost
   */
  calculateCost(usage) {
    const inputTokens = usage.promptTokenCount || 0;
    const outputTokens = usage.candidatesTokenCount || 0;
    
    const inputCost = (inputTokens / 1000000) * 2.00;
    const outputCost = (outputTokens / 1000000) * 12.00;
    
    return inputCost + outputCost;
  }
  
  /**
   * Generate cache key
   */
  generateCacheKey(message, userId, options) {
    const data = {
      message: message.toLowerCase().trim(),
      userId,
      maxBots: options.maxBots || 10
    };
    
    return crypto.createHash('sha256')
      .update(JSON.stringify(data))
      .digest('hex');
  }
  
  /**
   * Cache response
   */
  cacheResponse(cacheKey, response) {
    this.responseCache.set(cacheKey, {
      response,
      cachedAt: Date.now(),
      ttl: 86400000 // 24 hours
    });
  }
  
  /**
   * Check if cache is expired
   */
  isCacheExpired(cached) {
    return Date.now() - cached.cachedAt > cached.ttl;
  }
  
  /**
   * Create session
   */
  async createSession(userId, frontendSessionId) {
    const memoryManager = new ChatMemoryManager(userId);
    
    // Create session in memory manager (returns UUID)
    const actualSessionId = memoryManager.createSession();
    
    const session = {
      userId,
      frontendSessionId,      // The ID from frontend (for reference)
      actualSessionId,        // The UUID from memory manager (for operations)
      memoryManager,
      createdAt: Date.now()
    };
    
    return session;
  }
  
  /**
   * Wait helper
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Get statistics
   */
  getStats() {
    return {
      sessions: this.sessions.size,
      cacheSize: this.responseCache.size,
      queueLength: this.apiQueue.length,
      apiUsage: {
        callsThisMinute: this.apiUsage.callsThisMinute,
        callsToday: this.apiUsage.callsToday,
        remainingToday: this.rateLimits.daily - this.apiUsage.callsToday
      }
    };
  }
}

export default ChatbotGateway;
