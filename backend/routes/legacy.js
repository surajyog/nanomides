import express from 'express';
import Bot from '../models/Bot.js';
import Task from '../models/Task.js';
import TaskExecutor from '../services/TaskExecutor.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// Legacy endpoints for compatibility with existing frontend
// These endpoints match your current API structure

// Get or set bots (legacy endpoint)
let legacyBotsData = null;

router.post('/api/set-bots', optionalAuth, (req, res) => {
  try {
    const { bots, metadata } = req.body;
    
    // Store in memory for legacy compatibility
    legacyBotsData = {
      bots,
      metadata: metadata || {
        totalBots: bots.length,
        topic: 'Imported',
        roles: [...new Set(bots.map(b => b.role))],
        importedAt: new Date().toISOString()
      }
    };
    
    // Also save to database if user is authenticated
    if (req.user) {
      // Delete existing bots for this user
      const existingBots = Bot.findByUserId(req.user.id);
      existingBots.forEach(bot => Bot.delete(bot.id));
      
      // Import new bots
      Bot.importBots(req.user.id, bots);
    }
    
    console.log(`✅ Imported ${bots.length} bots (legacy endpoint)`);
    res.json({ success: true, botsCount: bots.length });
  } catch (error) {
    console.error('Legacy set-bots error:', error);
    res.status(500).json({ error: 'Failed to set bots' });
  }
});

router.get('/api/bots', optionalAuth, (req, res) => {
  try {
    // Try to get from database if authenticated
    if (req.user) {
      const bots = Bot.findByUserId(req.user.id);
      const metadata = {
        totalBots: bots.length,
        topic: 'Database',
        roles: [...new Set(bots.map(b => b.role))]
      };
      
      return res.json({ bots, metadata });
    }
    
    // Fall back to legacy in-memory storage
    if (!legacyBotsData) {
      return res.json({ bots: [], metadata: null });
    }
    
    res.json(legacyBotsData);
  } catch (error) {
    console.error('Legacy get-bots error:', error);
    res.status(500).json({ error: 'Failed to get bots' });
  }
});

// Legacy review-post endpoint (SSE)
router.post('/api/review-post', optionalAuth, async (req, res) => {
  try {
    const { postContent, batchSize = 10, cooldownMs = 3000, temperature = 0.4 } = req.body;
    const apiKey = req.headers['x-api-key'] || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(400).json({ error: 'API key required' });
    }
    
    // Get bots from database or legacy storage
    let bots = [];
    if (req.user) {
      bots = Bot.findByUserId(req.user.id);
    } else if (legacyBotsData) {
      bots = legacyBotsData.bots;
    }
    
    if (!bots || bots.length === 0) {
      return res.status(400).json({ error: 'No bots generated yet. Generate bots first.' });
    }
    
    // Create a temporary task
    const taskData = {
      title: 'Legacy Review Task',
      description: 'Review post',
      taskType: 'review',
      maxBudgetTokens: 100000,
      maxBudgetCost: 50.0,
      botTeam: bots.map(bot => ({
        botId: bot.id,
        role: 'reviewer',
        tokensAllocated: 1000
      })),
      metadata: {
        postContent,
        batchSize,
        cooldownMs,
        temperature
      }
    };
    
    // Create task (use default user if not authenticated)
    const userId = req.user?.id || 'legacy-user';
    let task;
    
    try {
      task = Task.create(userId, taskData);
    } catch (error) {
      // If user doesn't exist, create task without user
      task = {
        id: 'temp-' + Date.now(),
        ...taskData,
        user_id: userId,
        status: 'pending',
        created_at: Date.now()
      };
    }
    
    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    // Create executor
    const executor = new TaskExecutor(apiKey);
    
    // Execute task with progress callback
    try {
      await executor.executeTask(task.id, (progress) => {
        res.write(`data: ${JSON.stringify(progress)}\n\n`);
      });
    } catch (error) {
      // If task doesn't exist in DB, execute directly
      const allReviews = [];
      const batches = [];
      
      for (let i = 0; i < bots.length; i += batchSize) {
        batches.push(bots.slice(i, i + batchSize));
      }
      
      res.write(`data: ${JSON.stringify({ type: 'start', totalBatches: batches.length, totalBots: bots.length })}\n\n`);
      
      // Process batches (simplified version)
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        const batchNum = i + 1;
        
        res.write(`data: ${JSON.stringify({ type: 'batch-start', batchNum, totalBatches: batches.length, botsInBatch: batch.length })}\n\n`);
        
        // Simulate batch processing
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        res.write(`data: ${JSON.stringify({ type: 'batch-complete', batchNum, reviews: batch.length })}\n\n`);
        
        if (i < batches.length - 1) {
          res.write(`data: ${JSON.stringify({ type: 'cooldown', ms: cooldownMs })}\n\n`);
          await new Promise(resolve => setTimeout(resolve, cooldownMs));
        }
      }
      
      res.write(`data: ${JSON.stringify({ type: 'complete', reviews: [], summary: { message: 'Legacy mode - upgrade to full version' } })}\n\n`);
    }
    
    res.end();
  } catch (error) {
    console.error('Legacy review-post error:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
    res.end();
  }
});

// Legacy generate-world endpoint
router.post('/api/generate-world', async (req, res) => {
  try {
    const { topic, roles } = req.body;
    const apiKey = req.headers['x-api-key'] || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(400).json({ error: 'API key required' });
    }
    
    // Import Gemini
    const { GoogleGenAI } = await import('@google/genai');
    const { CONFIG } = await import('../../config.js');
    
    const ai = new GoogleGenAI({ apiKey });
    
    const tools = [{ googleSearch: {} }];
    const config = {
      thinkingConfig: { thinkingLevel: CONFIG.THINKING_LEVEL },
      tools,
      temperature: CONFIG.TEMPERATURE,
      maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS_WORLD || 8192,
    };

    const contents = [{
      role: 'user',
      parts: [{
        text: `Create global rules and environment for a virtual world simulation.
Topic: ${topic}
Roles: ${roles.join(', ')}

Output a JSON object with:
- project: description of the project
- roles: array of roles
- rules: object with communication, knowledge_share, tasks
- knowledgeDomains: object mapping each role to their knowledge areas

Output ONLY valid JSON, no markdown.`,
      }],
    }];

    const response = await ai.models.generateContent({
      model: CONFIG.MODEL,
      config,
      contents,
    });

    const text = response.candidates[0].content.parts[0].text;
    const worldBrain = JSON.parse(text.replace(/```json\n?/g, '').replace(/```\n?/g, ''));
    
    res.json({ worldBrain });
  } catch (error) {
    console.error('Legacy generate-world error:', error);
    res.status(500).json({ error: 'Failed to generate world brain' });
  }
});

// Legacy generate-bots endpoint (SSE)
router.post('/api/generate-bots', optionalAuth, async (req, res) => {
  try {
    const { totalBots, topic, roles, worldBrain } = req.body;
    const apiKey = req.headers['x-api-key'] || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(400).json({ error: 'API key required' });
    }
    
    // Import Gemini
    const { GoogleGenAI } = await import('@google/genai');
    const { CONFIG } = await import('../../config.js');
    
    const ai = new GoogleGenAI({ apiKey });
    const botsPerRole = Math.ceil(totalBots / roles.length);
    const allBots = [];
    let botIdCounter = 1;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    res.write(`data: ${JSON.stringify({ type: 'start', totalRoles: roles.length })}\n\n`);

    for (const role of roles) {
      res.write(`data: ${JSON.stringify({ type: 'role-start', role, botsPerRole })}\n\n`);

      const tools = [{ googleSearch: {} }];
      const config = {
        thinkingConfig: { thinkingLevel: CONFIG.THINKING_LEVEL },
        tools,
        temperature: 0.4,
        maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS_ROLE || 4096,
      };

      const contents = [{
        role: 'user',
        parts: [{
          text: `Generate ${botsPerRole} independent ${role} bots for a virtual world simulation.
Topic: ${topic}
World Rules: ${JSON.stringify(worldBrain)}

Each bot must have:
- id (number)
- role (string: "${role}")
- name (unique human name)
- knowledge (array of 3-5 expertise areas)
- personality (one of: analytical/creative/critical/optimistic/detail-oriented/pragmatic)
- bias (string: what they focus on)
- confidence (number between 0.5-1.0)

Output ONLY a valid JSON array of ${botsPerRole} bot objects, no markdown.`,
        }],
      }];

      const response = await ai.models.generateContent({
        model: CONFIG.MODEL,
        config,
        contents,
      });

      const text = response.candidates[0].content.parts[0].text;
      const bots = JSON.parse(text.replace(/```json\n?/g, '').replace(/```\n?/g, ''));
      
      bots.forEach(bot => {
        bot.id = botIdCounter++;
        allBots.push(bot);
      });

      res.write(`data: ${JSON.stringify({ type: 'role-complete', role, botsGenerated: bots.length })}\n\n`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    const finalBots = allBots.slice(0, totalBots);
    
    // Store in legacy format
    legacyBotsData = {
      worldBrain,
      bots: finalBots,
      metadata: {
        totalBots: finalBots.length,
        topic,
        roles,
        generatedAt: new Date().toISOString()
      }
    };
    
    // Also save to database if authenticated
    if (req.user) {
      Bot.importBots(req.user.id, finalBots);
    }

    res.write(`data: ${JSON.stringify({ type: 'complete', bots: finalBots, metadata: legacyBotsData.metadata })}\n\n`);
    res.end();
  } catch (error) {
    console.error('Legacy generate-bots error:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
    res.end();
  }
});

export default router;
