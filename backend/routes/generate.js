import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { authenticateToken } from '../middleware/auth.js';
import Bot from '../models/Bot.js';

const router = express.Router();

// Helper: Wait function
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper: Clean and parse JSON with retry
async function parseJSONWithRetry(text, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Remove markdown code blocks
      let cleanText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      
      // Try to find JSON array
      const arrayMatch = cleanText.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        cleanText = arrayMatch[0];
      }
      
      // Parse JSON
      const parsed = JSON.parse(cleanText);
      
      // Validate it's an array
      if (!Array.isArray(parsed)) {
        throw new Error('Response is not an array');
      }
      
      return { success: true, data: parsed };
    } catch (error) {
      console.error(`❌ JSON parse attempt ${attempt}/${maxRetries} failed:`, error.message);
      
      if (attempt === maxRetries) {
        return { success: false, error: error.message };
      }
      
      // Wait before retry
      await wait(1000);
    }
  }
}

// Generate bots with AI (with proper error handling and rate limiting)
router.post('/generate-bots', authenticateToken, async (req, res) => {
  try {
    const { totalBots, topic, roles, worldBrain } = req.body;
    const userId = req.user.id;

    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }

    if (!totalBots || totalBots < 1 || totalBots > 1000) {
      return res.status(400).json({ error: 'Total bots must be between 1 and 1000' });
    }

    if (!roles || !Array.isArray(roles) || roles.length === 0) {
      return res.status(400).json({ error: 'Roles array required' });
    }

    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const ai = new GoogleGenAI({ apiKey });
    
    // BATCH CONFIGURATION for rate limiting
    const BOTS_PER_BATCH = 5; // Generate 5 bots per API call (safer)
    const COOLDOWN_MS = 5000; // 5 seconds between API calls (15 RPM = 4s minimum, we use 5s for safety)
    
    const allBots = [];
    let botIdCounter = 1;
    let totalGenerated = 0;

    res.write(`data: ${JSON.stringify({ type: 'start', totalRoles: roles.length, totalBots })}\n\n`);

    // Process each role
    for (let roleIndex = 0; roleIndex < roles.length; roleIndex++) {
      const role = roles[roleIndex];
      const botsPerRole = Math.ceil(totalBots / roles.length);
      const botsToGenerate = Math.min(botsPerRole, totalBots - totalGenerated);
      
      if (botsToGenerate <= 0) break;

      res.write(`data: ${JSON.stringify({ 
        type: 'role-start', 
        role, 
        botsToGenerate,
        totalGenerated,
        totalBots 
      })}\n\n`);

      // Split role bots into batches
      const batches = Math.ceil(botsToGenerate / BOTS_PER_BATCH);
      let roleBotsGenerated = 0;

      for (let batchIndex = 0; batchIndex < batches; batchIndex++) {
        const botsInThisBatch = Math.min(BOTS_PER_BATCH, botsToGenerate - roleBotsGenerated);
        
        if (botsInThisBatch <= 0) break;

        console.log(`🤖 Generating batch ${batchIndex + 1}/${batches} for ${role} (${botsInThisBatch} bots)...`);

        try {
          const tools = [{ googleSearch: {} }];
          const config = {
            thinkingConfig: { thinkingLevel: 'HIGH' },
            tools,
            temperature: 0.4,
            maxOutputTokens: 2048, // Reduced to avoid large responses
            responseMimeType: 'application/json', // Force JSON response
          };

          const contents = [{
            role: 'user',
            parts: [{
              text: `Generate exactly ${botsInThisBatch} ${role} bots for: ${topic}

World Context: ${JSON.stringify(worldBrain || {}).substring(0, 200)}

Output ONLY a JSON array with ${botsInThisBatch} objects. Each object must have:
{
  "id": number,
  "role": "${role}",
  "name": "unique name",
  "knowledge": ["skill1", "skill2", "skill3"],
  "personality": "analytical|creative|critical|optimistic|detail-oriented|pragmatic",
  "bias": "focus area",
  "confidence": 0.7
}

CRITICAL: Output ONLY the JSON array, no text before or after. Ensure all strings are properly closed.`,
            }],
          }];

          const response = await ai.models.generateContent({
            model: 'gemini-3-pro-preview',
            config,
            contents,
          });

          const text = response.candidates[0].content.parts[0].text;
          
          // Parse with retry logic
          const parseResult = await parseJSONWithRetry(text);
          
          if (!parseResult.success) {
            throw new Error(`JSON parsing failed: ${parseResult.error}`);
          }
          
          const bots = parseResult.data;
          
          // Validate bots
          if (!Array.isArray(bots) || bots.length === 0) {
            throw new Error('No valid bots in response');
          }
          
          // Assign IDs and add to collection
          bots.forEach(bot => {
            bot.id = botIdCounter++;
            bot.role = role; // Ensure role is correct
            allBots.push(bot);
          });

          roleBotsGenerated += bots.length;
          totalGenerated += bots.length;
          
          console.log(`✅ Generated ${bots.length} ${role} bots (${totalGenerated}/${totalBots})`);

          res.write(`data: ${JSON.stringify({ 
            type: 'progress', 
            role, 
            botsGenerated: bots.length,
            totalGenerated,
            totalBots
          })}\n\n`);
          
          // COOLDOWN between batches (respect 15 RPM rate limit)
          if (batchIndex < batches - 1 || roleIndex < roles.length - 1) {
            console.log(`⏳ Waiting ${COOLDOWN_MS}ms (rate limit protection)...`);
            await wait(COOLDOWN_MS);
          }

        } catch (error) {
          console.error(`❌ Error generating batch ${batchIndex + 1} for ${role}:`, error.message);
          res.write(`data: ${JSON.stringify({ 
            type: 'error', 
            error: `Batch ${batchIndex + 1} failed for ${role}: ${error.message}`,
            totalGenerated,
            totalBots
          })}\n\n`);
          
          // Wait before continuing to next batch
          await wait(COOLDOWN_MS);
        }
      }

      res.write(`data: ${JSON.stringify({ 
        type: 'role-complete', 
        role, 
        botsGenerated: roleBotsGenerated,
        totalGenerated,
        totalBots
      })}\n\n`);
    }

    const finalBots = allBots.slice(0, totalBots);
    
    console.log(`💾 Saving ${finalBots.length} bots to database...`);
    
    // Save to database with error handling
    let savedCount = 0;
    try {
      for (const bot of finalBots) {
        try {
          Bot.create(userId, {
            name: bot.name,
            role: bot.role,
            personality: bot.personality,
            confidence: bot.confidence || 0.7,
            bias: bot.bias || 'general',
            knowledge: bot.knowledge || [],
            skills: []
          });
          savedCount++;
        } catch (botError) {
          console.error(`❌ Failed to save bot ${bot.name}:`, botError.message);
          // Continue with next bot
        }
      }
      console.log(`✅ Saved ${savedCount}/${finalBots.length} bots to database`);
    } catch (dbError) {
      console.error('❌ Database save error:', dbError.message);
      // Continue anyway - bots are still returned to frontend
    }

    const metadata = {
      totalBots: finalBots.length,
      savedBots: savedCount,
      topic,
      roles,
      generatedAt: new Date().toISOString()
    };

    console.log(`🎉 Bot generation complete! Total: ${finalBots.length}, Saved: ${savedCount}`);
    res.write(`data: ${JSON.stringify({ type: 'complete', bots: finalBots, metadata })}\n\n`);
    res.end();

  } catch (error) {
    console.error('❌ Generate bots error:', error.message);
    console.error('Stack:', error.stack);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
      res.end();
    }
  }
});

export default router;
