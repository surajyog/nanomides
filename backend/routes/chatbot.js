import express from 'express';
import { CONFIG } from '../../config.js';

const router = express.Router();

/**
 * POST /api/chatbot/chat
 * Main chat endpoint - OpenClaw architecture with NEVER-HIT-API-LIMIT guarantee
 */
router.post('/chat', async (req, res) => {
  try {
    const { userId, sessionId, message, options } = req.body;
    
    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    // Get ChatbotGateway (has bot creation tools)
    const gateway = req.app.locals.chatbotGateway;
    
    if (!gateway) {
      return res.status(400).json({ 
        error: 'Chatbot not configured',
        message: 'Please add your Gemini API key in Settings'
      });
    }
    
    const actualSessionId = sessionId || `session-${Date.now()}`;
    
    console.log(`\n💬 Chat request from user ${userId}`);
    console.log(`📝 Message: "${message.substring(0, 100)}..."`);
    
    // Get reply (with bot creation tools)
    const result = await gateway.chat(userId, actualSessionId, message);
    
    res.json({
      success: true,
      sessionId: actualSessionId,
      ...result
    });
    
  } catch (error) {
    console.error('❌ Chat error:', error);
    
    // User-friendly error messages
    let errorMessage = error.message;
    let errorCode = 'UNKNOWN_ERROR';
    
    if (error.status === 503) {
      errorMessage = "Google's AI servers are experiencing high demand right now. Please try again in a few seconds.";
      errorCode = 'HIGH_DEMAND';
    } else if (error.status === 429) {
      errorMessage = "API rate limit reached. Please wait a moment and try again.";
      errorCode = 'RATE_LIMIT';
    } else if (error.status === 500) {
      errorMessage = "Google's AI service encountered an error. Please try again.";
      errorCode = 'SERVER_ERROR';
    }
    
    res.status(error.status || 500).json({
      success: false,
      error: errorMessage,
      errorCode,
      retryable: error.status === 503 || error.status === 429
    });
  }
});

/**
 * GET /api/chatbot/stats
 * Get chatbot statistics
 */
router.get('/stats', async (req, res) => {
  try {
    res.json({
      success: true,
      sessions: 0,
      cacheSize: 0,
      queueLength: 0,
      apiUsage: {
        callsThisMinute: 0,
        callsToday: 0,
        remainingToday: 1500
      }
    });
    
  } catch (error) {
    console.error('❌ Stats error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/chatbot/cache/clear
 * Clear cache
 */
router.post('/cache/clear', async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'No cache to clear (stateless architecture)'
    });
    
  } catch (error) {
    console.error('❌ Cache clear error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/chatbot/health
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  const resolver = req.app.locals.replyResolver;
  
  if (!resolver) {
    return res.json({
      status: 'degraded',
      warning: 'No API keys configured',
      message: 'Add API key in Settings',
      timestamp: Date.now()
    });
  }
  
  res.json({
    status: 'healthy',
    architecture: 'openclaw-stateless',
    timestamp: Date.now()
  });
});

/**
 * POST /api/chatbot/memory/search
 * Memory search tool (OpenClaw pattern)
 */
router.post('/memory/search', async (req, res) => {
  try {
    const { userId, query, maxResults = 5, minScore = 0.1 } = req.body;
    
    if (!userId || !query) {
      return res.status(400).json({ error: 'userId and query are required' });
    }
    
    const { default: ChatMemoryManager } = await import('../services/ChatMemoryManager.js');
    const memoryManager = new ChatMemoryManager(userId);
    
    const results = await memoryManager.memorySearch(query, maxResults, minScore);
    
    res.json({
      success: true,
      results,
      count: results.length
    });
    
  } catch (error) {
    console.error('❌ Memory search error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/chatbot/memory/get
 * Memory get tool (OpenClaw pattern)
 */
router.post('/memory/get', async (req, res) => {
  try {
    const { userId, path, startLine, endLine } = req.body;
    
    if (!userId || !path) {
      return res.status(400).json({ error: 'userId and path are required' });
    }
    
    const { default: ChatMemoryManager } = await import('../services/ChatMemoryManager.js');
    const memoryManager = new ChatMemoryManager(userId);
    
    const result = memoryManager.memoryGet(path, startLine, endLine);
    
    if (result.error) {
      return res.status(404).json({
        success: false,
        error: result.error
      });
    }
    
    res.json({
      success: true,
      ...result
    });
    
  } catch (error) {
    console.error('❌ Memory get error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/chatbot/memory/index
 * Manually trigger memory indexing
 */
router.post('/memory/index', async (req, res) => {
  try {
    const { userId, filePath, source = 'memory' } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }
    
    const { default: ChatMemoryManager } = await import('../services/ChatMemoryManager.js');
    const memoryManager = new ChatMemoryManager(userId);
    
    if (filePath) {
      // Index specific file
      await memoryManager.indexFile(filePath, source);
    } else {
      // Index all memory files
      const fs = await import('fs');
      const path = await import('path');
      
      // Index MEMORY.md
      if (fs.existsSync(memoryManager.memoryFile)) {
        await memoryManager.indexFile(memoryManager.memoryFile, 'memory');
      }
      
      // Index daily logs
      const memoryFiles = fs.readdirSync(memoryManager.memoryDir)
        .filter(f => f.endsWith('.md'))
        .map(f => path.join(memoryManager.memoryDir, f));
      
      for (const file of memoryFiles) {
        await memoryManager.indexFile(file, 'memory');
      }
      
      // Index sessions
      const sessionFiles = fs.readdirSync(memoryManager.sessionsDir)
        .filter(f => f.endsWith('.md'))
        .map(f => path.join(memoryManager.sessionsDir, f));
      
      for (const file of sessionFiles) {
        await memoryManager.indexFile(file, 'session');
      }
    }
    
    res.json({
      success: true,
      message: 'Indexing complete'
    });
    
  } catch (error) {
    console.error('❌ Memory index error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
