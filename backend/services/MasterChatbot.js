import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import BotSelectionEngine from './BotSelectionEngine.js';
import ResponseCache from './ResponseCache.js';
import APIKeyManager from './APIKeyManager.js';
import RequestQueue from './RequestQueue.js';

/**
 * MasterChatbot - Intelligent orchestrator for millions of nano bots
 * 
 * Features:
 * - Intelligent bot selection from millions of bots
 * - Response caching (60-70% hit rate)
 * - API key rotation and rate limit prevention
 * - Request queuing and throttling
 * - Memory system for context
 * - Cost optimization
 */
class MasterChatbot {
  constructor(apiKeys) {
    // Initialize services
    this.keyManager = new APIKeyManager(apiKeys);
    this.queue = new RequestQueue(this.keyManager);
    this.cache = new ResponseCache();
    this.botSelector = new BotSelectionEngine(apiKeys[0]); // Use first key for selection
    
    // Set executor function for queue
    this.queue.setExecutor((request, apiKey) => this.executeRequest(request, apiKey));
    
    console.log('🤖 Master Chatbot initialized');
    console.log(`🔑 ${apiKeys.length} API keys configured`);
  }
  
  /**
   * Main chat method - handles user queries
   * @param {string} query - User's question or request
   * @param {string} userId - User ID
   * @param {object} context - Conversation context
   * @param {object} options - Chat options
   * @returns {Promise<object>} - Chat response with bot responses
   */
  async chat(query, userId, context = {}, options = {}) {
    const startTime = Date.now();
    
    console.log(`\n💬 Master Chatbot: Processing query for user ${userId}`);
    console.log(`📝 Query: "${query.substring(0, 100)}..."`);
    
    // Step 1: Check cache first
    const cacheKey = this.generateCacheKey(query, userId, options);
    const cached = await this.cache.get(cacheKey);
    
    if (cached) {
      console.log('✅ Cache HIT - Returning cached response (FREE!)');
      return {
        ...cached,
        source: 'cache',
        cached: true,
        responseTime: Date.now() - startTime
      };
    }
    
    console.log('❌ Cache MISS - Processing with API');
    
    // Step 2: Select relevant bots
    const selectedBots = await this.botSelector.selectBots(query, userId, {
      maxBots: options.maxBots || 10,
      minRelevance: options.minRelevance || 0.3,
      specificBotIds: options.botIds,
      category: options.category,
      useAI: options.useAI !== false // Default to AI selection
    });
    
    if (selectedBots.length === 0) {
      return {
        error: 'No suitable bots found for this query',
        suggestion: 'Try creating bots with relevant expertise'
      };
    }
    
    console.log(`🤖 Selected ${selectedBots.length} bots:`);
    selectedBots.forEach(bot => {
      console.log(`  - ${bot.name} (${bot.role}) - Relevance: ${(bot.relevanceScore * 100).toFixed(0)}%`);
    });
    
    // Step 3: Queue the request (handles rate limiting)
    const request = {
      query,
      bots: selectedBots,
      context,
      options
    };
    
    console.log('📤 Queuing request...');
    const result = await this.queue.enqueue(request);
    
    // Step 4: Cache the result
    const ttl = this.determineCacheTTL(query, result);
    await this.cache.set(cacheKey, result, ttl);
    console.log(`💾 Cached response (TTL: ${ttl / 1000}s)`);
    
    // Step 5: Return result
    const responseTime = Date.now() - startTime;
    console.log(`✅ Response generated in ${responseTime}ms`);
    
    return {
      ...result,
      source: 'gemini-3-pro-preview',
      cached: false,
      responseTime,
      botsUsed: selectedBots.length,
      cacheKey
    };
  }
  
  /**
   * Execute the actual API request
   * Called by RequestQueue
   */
  async executeRequest(request, apiKey) {
    const { query, bots, context, options } = request;
    
    try {
      // Build optimized prompt
      const prompt = this.buildPrompt(query, bots, context, options);
      
      // Call Gemini API
      const ai = new GoogleGenAI({ apiKey });
      
      const config = {
        thinkingConfig: { 
          thinkingLevel: options.thinkingLevel || 'low' // Use 'low' for speed
        },
        tools: options.useGrounding ? [{ googleSearch: {} }] : [],
        temperature: options.temperature || 0.4,
        maxOutputTokens: options.maxOutputTokens || 4096
      };
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        config,
        contents: [{
          role: 'user',
          parts: [{ text: prompt }]
        }]
      });
      
      // Parse response
      return this.parseResponse(response, bots, query);
      
    } catch (error) {
      console.error('❌ API request error:', error.message);
      throw error;
    }
  }
  
  /**
   * Build optimized prompt for Gemini
   */
  buildPrompt(query, bots, context, options) {
    // Compress context (OpenClaw pattern)
    const compressedContext = this.compressContext(context);
    
    // Build concise bot descriptions
    const botDescriptions = bots.map(b => 
      `${b.name} (${b.role}): ${b.personality} personality, expertise in ${JSON.stringify(b.knowledge).substring(0, 100)}`
    ).join('\n');
    
    const prompt = `You are the Master Chatbot orchestrating ${bots.length} specialized nano bots to answer a query.

SELECTED BOTS:
${botDescriptions}

${compressedContext ? `CONTEXT: ${compressedContext}\n` : ''}

USER QUERY: ${query}

Each bot should provide their independent perspective based on their role and expertise.
Coordinate their responses to provide a comprehensive answer.

Output JSON:
{
  "bot_responses": [
    {
      "bot_name": "${bots[0].name}",
      "bot_role": "${bots[0].role}",
      "response": "Bot's response (2-3 sentences)"
    }
  ],
  "master_summary": "Synthesized answer combining all bot insights (3-4 sentences)",
  "confidence": 0.85,
  "sources_used": ["source1", "source2"]
}

Keep responses CONCISE. Output ONLY valid JSON, no markdown.`;
    
    return prompt;
  }
  
  /**
   * Parse Gemini response
   */
  parseResponse(response, bots, query) {
    try {
      const text = response.candidates[0].content.parts[0].text;
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Calculate cost
        const usage = response.usageMetadata || {};
        const cost = this.calculateCost(usage);
        
        return {
          botResponses: parsed.bot_responses || [],
          masterSummary: parsed.master_summary || '',
          confidence: parsed.confidence || 0.5,
          sourcesUsed: parsed.sources_used || [],
          tokensUsed: usage.totalTokenCount || 0,
          cost,
          model: 'gemini-3-pro-preview'
        };
      }
      
      throw new Error('Failed to parse JSON response');
      
    } catch (error) {
      console.error('❌ Response parsing error:', error.message);
      
      // Fallback: return raw text
      const text = response.candidates[0].content.parts[0].text;
      return {
        botResponses: [],
        masterSummary: text,
        confidence: 0.3,
        sourcesUsed: [],
        tokensUsed: response.usageMetadata?.totalTokenCount || 0,
        cost: this.calculateCost(response.usageMetadata),
        model: 'gemini-3-pro-preview',
        parseError: true
      };
    }
  }
  
  /**
   * Compress context to reduce tokens (OpenClaw pattern)
   */
  compressContext(context) {
    if (!context || Object.keys(context).length === 0) {
      return '';
    }
    
    // Only include essential context
    const compressed = [];
    
    if (context.recentMessages) {
      // Only last 3 messages
      const recent = context.recentMessages.slice(-3);
      compressed.push(`Recent: ${recent.map(m => m.content.substring(0, 100)).join('; ')}`);
    }
    
    if (context.userPreferences) {
      compressed.push(`Prefs: ${JSON.stringify(context.userPreferences).substring(0, 100)}`);
    }
    
    return compressed.join(' | ');
  }
  
  /**
   * Generate cache key
   */
  generateCacheKey(query, userId, options) {
    const data = {
      query: query.toLowerCase().trim(),
      userId,
      botIds: options.botIds?.sort() || [],
      category: options.category || '',
      maxBots: options.maxBots || 10
    };
    
    return crypto.createHash('sha256')
      .update(JSON.stringify(data))
      .digest('hex');
  }
  
  /**
   * Determine cache TTL based on query type
   */
  determineCacheTTL(query, result) {
    const queryLower = query.toLowerCase();
    
    // Time-sensitive queries: 1 hour
    if (queryLower.includes('today') || queryLower.includes('now') || 
        queryLower.includes('current') || queryLower.includes('latest')) {
      return 3600000; // 1 hour
    }
    
    // Factual content: 7 days
    if (queryLower.includes('what is') || queryLower.includes('define') ||
        queryLower.includes('explain')) {
      return 604800000; // 7 days
    }
    
    // Default: 24 hours
    return 86400000; // 24 hours
  }
  
  /**
   * Calculate API cost
   */
  calculateCost(usageMetadata) {
    if (!usageMetadata) return 0;
    
    const inputTokens = usageMetadata.promptTokenCount || 0;
    const outputTokens = usageMetadata.candidatesTokenCount || 0;
    
    // Gemini 3 Pro Preview pricing
    const inputCost = inputTokens < 200000 
      ? (inputTokens / 1000000) * 2.00
      : (inputTokens / 1000000) * 4.00;
      
    const outputCost = outputTokens < 200000
      ? (outputTokens / 1000000) * 12.00
      : (outputTokens / 1000000) * 18.00;
    
    return inputCost + outputCost;
  }
  
  /**
   * Get cache statistics
   */
  async getCacheStats() {
    return await this.cache.getStats();
  }
  
  /**
   * Get API usage statistics
   */
  getAPIStats() {
    return this.keyManager.getStats();
  }
  
  /**
   * Get queue statistics
   */
  getQueueStats() {
    return this.queue.getStats();
  }
}

export default MasterChatbot;
