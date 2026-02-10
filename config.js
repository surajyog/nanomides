export const CONFIG = {
  BATCH_SIZE: 10,              // Reduced from 20 to 10
  COOLDOWN_MS: 3000,
  MODEL: 'gemini-3-pro-preview',
  THINKING_LEVEL: 'HIGH',
  MAX_OUTPUT_TOKENS_WORLD: 8192,
  MAX_OUTPUT_TOKENS_ROLE: 4096,
  MAX_OUTPUT_TOKENS_REVIEW: 4096,
  TEMPERATURE: 0.3,
  MIN_TEMPERATURE: 0.1,
  MAX_TEMPERATURE: 0.9,
};

// JSON Schema for bot validation
export const BOT_SCHEMA = {
  type: 'object',
  required: ['bots', 'metadata'],
  properties: {
    bots: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'role', 'name', 'personality', 'knowledge', 'confidence'],
        properties: {
          id: { type: 'number' },
          role: { type: 'string', maxLength: 100 },
          name: { type: 'string', maxLength: 100 },
          personality: { type: 'string', maxLength: 50 },
          knowledge: { type: 'array', items: { type: 'string', maxLength: 100 }, maxItems: 10 },
          bias: { type: 'string', maxLength: 100 },
          confidence: { type: 'number', minimum: 0, maximum: 1 }
        }
      },
      maxItems: 10000
    },
    metadata: {
      type: 'object',
      properties: {
        totalBots: { type: 'number' },
        topic: { type: 'string', maxLength: 500 },
        roles: { type: 'array', items: { type: 'string' } }
      }
    }
  }
};

// Validate bot data against schema
export function validateBotData(data) {
  try {
    // Basic type checks
    if (!data || typeof data !== 'object') {
      return { valid: false, error: 'Invalid data format' };
    }
    
    if (!Array.isArray(data.bots)) {
      return { valid: false, error: 'Bots must be an array' };
    }
    
    if (data.bots.length === 0) {
      return { valid: false, error: 'No bots found' };
    }
    
    if (data.bots.length > 10000) {
      return { valid: false, error: 'Too many bots (max 10000)' };
    }
    
    // Validate each bot
    for (let i = 0; i < data.bots.length; i++) {
      const bot = data.bots[i];
      
      if (!bot.id || typeof bot.id !== 'number') {
        return { valid: false, error: `Bot ${i}: Invalid ID` };
      }
      
      if (!bot.role || typeof bot.role !== 'string' || bot.role.length > 100) {
        return { valid: false, error: `Bot ${i}: Invalid role` };
      }
      
      if (!bot.name || typeof bot.name !== 'string' || bot.name.length > 100) {
        return { valid: false, error: `Bot ${i}: Invalid name` };
      }
      
      if (!bot.personality || typeof bot.personality !== 'string') {
        return { valid: false, error: `Bot ${i}: Invalid personality` };
      }
      
      if (!Array.isArray(bot.knowledge)) {
        return { valid: false, error: `Bot ${i}: Knowledge must be an array` };
      }
      
      if (typeof bot.confidence !== 'number' || bot.confidence < 0 || bot.confidence > 1) {
        return { valid: false, error: `Bot ${i}: Invalid confidence (must be 0-1)` };
      }
    }
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}
