import { GoogleGenAI } from '@google/genai';
import ChatMemoryManager from './ChatMemoryManager.js';

/**
 * ReplyResolver - OpenClaw pattern
 * Stateless function that resolves replies (no gateway object)
 */
class ReplyResolver {
  constructor(apiKeys) {
    this.apiKeys = apiKeys || [];
    this.currentApiKey = this.apiKeys[0];
    this.ai = new GoogleGenAI({ apiKey: this.currentApiKey });
    this.testMode = process.env.WHATSAPP_TEST_MODE === 'true'; // Test mode without API calls
    
    // DEBUG: Show which API key is being used (masked)
    if (this.currentApiKey) {
      const masked = this.currentApiKey.substring(0, 10) + '...' + this.currentApiKey.substring(this.currentApiKey.length - 4);
      console.log(`🔑 ReplyResolver using API key: ${masked}`);
    } else {
      console.log('⚠️  WARNING: No API key configured!');
    }
  }
  
  /**
   * Get reply for a message (OpenClaw pattern)
   */
  async getReply(userId, sessionId, message) {
    console.log(`📨 ReplyResolver.getReply called`);
    console.log(`   userId: ${userId}`);
    console.log(`   sessionId: ${sessionId}`);
    console.log(`   message: "${message}"`);
    
    try {
      // Create memory manager for this user
      const memoryManager = new ChatMemoryManager(userId);
      
      // Load context
      const sessionHistory = await memoryManager.loadSessionHistory(sessionId, 20) || [];
      const context = await memoryManager.loadSmartContext(sessionId, message);
      context.sessionHistory = Array.isArray(sessionHistory) ? sessionHistory : [];
      
      console.log(`📚 Loaded ${context.sessionHistory.length} history messages`);
      
      // TEST MODE: Return mock response without calling API
      if (this.testMode) {
        console.log(`🧪 TEST MODE: Returning mock response (no API call)`);
        const mockResponse = `Test response to: "${message.substring(0, 50)}..." (Loop prevention is working!)`;
        
        // Save to memory (appendToSession handles file writing)
        memoryManager.appendToSession(sessionId, 'user', message);
        memoryManager.appendToSession(sessionId, 'assistant', mockResponse);
        
        return { response: mockResponse };
      }
      
      // Build conversation
      const contents = this.buildContents(message, context, memoryManager);
      
      console.log(`🤖 Calling LLM...`);
      console.log(`   Model: gemini-3-pro-preview`);
      console.log(`   API Key: ${this.currentApiKey.substring(0, 10)}...${this.currentApiKey.substring(this.currentApiKey.length - 4)}`);
      
      // Call LLM
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        config: {
          temperature: 0.7,
          maxOutputTokens: 2048
        },
        contents
      });
      
      const candidate = response.candidates?.[0];
      if (!candidate || !candidate.content || !candidate.content.parts) {
        console.error('❌ Invalid LLM response structure:', response);
        throw new Error('Invalid LLM response');
      }
      
      const text = candidate.content.parts.find(p => p.text)?.text || 'No response generated';
      
      console.log(`✅ LLM response: "${text.substring(0, 100)}..."`);
      
      // Save to memory
      memoryManager.appendToSession(sessionId, 'user', message);
      memoryManager.appendToSession(sessionId, 'assistant', text);
      
      console.log(`💾 Saved to memory`);
      
      return { response: text };
      
    } catch (error) {
      console.error(`❌ ReplyResolver.getReply error:`, error);
      throw error;
    }
  }
  
  buildContents(message, context, memoryManager) {
    const contents = [];
    
    // System prompt
    contents.push({
      role: 'user',
      parts: [{
        text: `You are a helpful AI assistant. Be concise and friendly.

Current conversation context:
${context.sessionHistory.slice(-5).map(m => `${m.role}: ${m.content}`).join('\n')}`
      }]
    });
    
    // User message
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });
    
    return contents;
  }
}

export default ReplyResolver;
