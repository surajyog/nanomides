import Bot from '../models/Bot.js';
import { GoogleGenAI } from '@google/genai';

/**
 * BotSelectionEngine - Intelligently selects the most relevant bots for a query
 * 
 * This engine analyzes user queries and ranks all available bots by relevance,
 * selecting the top N most suitable bots to handle the query.
 */
class BotSelectionEngine {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.ai = new GoogleGenAI({ apiKey });
  }
  
  /**
   * Analyze query and select most relevant bots
   * @param {string} query - User's question or request
   * @param {string} userId - User ID to get their bots
   * @param {object} options - Selection options
   * @returns {Promise<Array>} - Array of selected bots with relevance scores
   */
  async selectBots(query, userId, options = {}) {
    const {
      maxBots = 10,           // Maximum number of bots to select
      minRelevance = 0.3,     // Minimum relevance score (0-1)
      specificBotIds = null,  // Optional: specific bot IDs to use
      category = null,        // Optional: filter by category/role
      useAI = true            // Use AI for intelligent selection (vs simple keyword matching)
    } = options;
    
    console.log(`🔍 Selecting bots for query: "${query.substring(0, 50)}..."`);
    
    // If specific bots requested, use those
    if (specificBotIds && specificBotIds.length > 0) {
      console.log(`✅ Using ${specificBotIds.length} specific bots`);
      return specificBotIds.map(id => Bot.findById(id)).filter(Boolean);
    }
    
    // Get all user's bots
    let allBots = Bot.findByUserId(userId);
    
    // Filter by category if specified
    if (category) {
      allBots = allBots.filter(bot => bot.role === category);
      console.log(`📂 Filtered to ${allBots.length} bots in category: ${category}`);
    }
    
    if (allBots.length === 0) {
      console.warn('⚠️  No bots available for user');
      return [];
    }
    
    console.log(`📊 Analyzing ${allBots.length} bots for relevance...`);
    
    // Use AI-powered selection or simple keyword matching
    const rankedBots = useAI 
      ? await this.aiRanking(query, allBots, maxBots)
      : this.keywordRanking(query, allBots);
    
    // Filter by minimum relevance and limit to maxBots
    const selectedBots = rankedBots
      .filter(bot => bot.relevanceScore >= minRelevance)
      .slice(0, maxBots);
    
    console.log(`✅ Selected ${selectedBots.length} bots (relevance >= ${minRelevance})`);
    
    return selectedBots;
  }
  
  /**
   * AI-powered bot ranking using Gemini
   * Analyzes query intent and matches with bot capabilities
   */
  async aiRanking(query, bots, maxBots) {
    try {
      // Create concise bot descriptions for AI analysis
      const botDescriptions = bots.map(b => ({
        id: b.id,
        name: b.name,
        role: b.role,
        personality: b.personality,
        knowledge: b.knowledge,
        skills: b.skills,
        bias: b.bias
      }));
      
      const prompt = `Analyze this query and rank the bots by relevance.

QUERY: ${query}

AVAILABLE BOTS (${bots.length} total):
${JSON.stringify(botDescriptions, null, 2)}

Analyze the query to determine:
1. Intent (what user wants to accomplish)
2. Domain (topic area: tech, marketing, finance, etc.)
3. Complexity (simple, moderate, complex)
4. Required expertise

Then rank ALL bots by relevance (0.0 to 1.0 score).
Consider:
- Bot's role and expertise match
- Bot's knowledge areas
- Bot's skills
- Bot's personality fit for the task

Output ONLY a JSON array with top ${maxBots} bots:
[
  {
    "bot_id": "uuid",
    "relevance_score": 0.95,
    "reason": "Expert in X, perfect for Y"
  }
]

CRITICAL: Output ONLY the JSON array, no markdown, no extra text.`;
      
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        config: {
          temperature: 0.2, // Low temperature for consistent ranking
          maxOutputTokens: 2048
        },
        contents: [{
          role: 'user',
          parts: [{ text: prompt }]
        }]
      });
      
      const text = response.candidates[0].content.parts[0].text;
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\[[\s\S]*\]/);
      
      if (jsonMatch) {
        const rankings = JSON.parse(jsonMatch[0]);
        
        // Map rankings back to full bot objects
        return rankings.map(ranking => {
          const bot = bots.find(b => b.id === ranking.bot_id);
          return {
            ...bot,
            relevanceScore: ranking.relevance_score,
            selectionReason: ranking.reason
          };
        }).filter(Boolean);
      }
      
      // Fallback to keyword ranking if AI fails
      console.warn('⚠️  AI ranking failed, falling back to keyword matching');
      return this.keywordRanking(query, bots);
      
    } catch (error) {
      console.error('❌ AI ranking error:', error.message);
      // Fallback to keyword ranking
      return this.keywordRanking(query, bots);
    }
  }
  
  /**
   * Simple keyword-based ranking (fallback)
   * Matches query keywords with bot attributes
   */
  keywordRanking(query, bots) {
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/);
    
    return bots.map(bot => {
      let score = 0;
      
      // Check role match
      if (queryLower.includes(bot.role.toLowerCase())) {
        score += 0.3;
      }
      
      // Check knowledge areas
      const knowledge = Array.isArray(bot.knowledge) ? bot.knowledge : [];
      knowledge.forEach(k => {
        if (queryLower.includes(k.toLowerCase())) {
          score += 0.2;
        }
      });
      
      // Check skills
      const skills = Array.isArray(bot.skills) ? bot.skills : [];
      skills.forEach(s => {
        if (queryLower.includes(s.toLowerCase())) {
          score += 0.2;
        }
      });
      
      // Check bias/focus
      if (bot.bias && queryLower.includes(bot.bias.toLowerCase())) {
        score += 0.2;
      }
      
      // Check name
      if (queryLower.includes(bot.name.toLowerCase())) {
        score += 0.1;
      }
      
      return {
        ...bot,
        relevanceScore: Math.min(score, 1.0),
        selectionReason: 'Keyword match'
      };
    }).sort((a, b) => b.relevanceScore - a.relevanceScore);
  }
  
  /**
   * Analyze query to extract intent, domain, and complexity
   * (Used for logging and optimization)
   */
  async analyzeQuery(query) {
    try {
      const prompt = `Analyze this query and extract key information.

QUERY: ${query}

Output JSON:
{
  "intent": "create|analyze|research|review|general",
  "domain": "tech|marketing|finance|general|etc",
  "complexity": "simple|moderate|complex",
  "keywords": ["key", "words"]
}

Output ONLY valid JSON, no markdown.`;
      
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        config: {
          temperature: 0.1,
          maxOutputTokens: 512
        },
        contents: [{
          role: 'user',
          parts: [{ text: prompt }]
        }]
      });
      
      const text = response.candidates[0].content.parts[0].text;
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      return {
        intent: 'general',
        domain: 'general',
        complexity: 'moderate',
        keywords: []
      };
      
    } catch (error) {
      console.error('❌ Query analysis error:', error.message);
      return {
        intent: 'general',
        domain: 'general',
        complexity: 'moderate',
        keywords: []
      };
    }
  }
}

export default BotSelectionEngine;
