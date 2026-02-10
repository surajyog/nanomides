import express from 'express';
import Bot from '../models/Bot.js';
import BotSkill from '../models/BotSkill.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Create bot
router.post('/', (req, res) => {
  try {
    const bot = Bot.create(req.user.id, req.body);
    
    // Add skills if provided
    if (req.body.skills && Array.isArray(req.body.skills)) {
      for (const skill of req.body.skills) {
        BotSkill.add(bot.id, skill);
      }
    }
    
    res.status(201).json({
      success: true,
      bot
    });
  } catch (error) {
    console.error('Create bot error:', error);
    res.status(500).json({ error: 'Failed to create bot' });
  }
});

// Get all bots for user
router.get('/', (req, res) => {
  try {
    const { role, search, sortBy, sortOrder, limit, offset } = req.query;
    
    // Get user's own bots
    const userBots = Bot.findByUserId(req.user.id, {
      role,
      search,
      sortBy,
      sortOrder,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined
    });
    
    // Also get shared bots (WhatsApp bots, system bots, etc.)
    const sharedBots = Bot.findShared({
      role,
      search,
      sortBy,
      sortOrder
    });
    
    // Combine and deduplicate
    const allBots = [...userBots];
    const userBotIds = new Set(userBots.map(b => b.id));
    
    for (const bot of sharedBots) {
      if (!userBotIds.has(bot.id)) {
        allBots.push(bot);
      }
    }
    
    // Get skills for each bot
    const botsWithSkills = allBots.map(bot => ({
      ...bot,
      skills: BotSkill.findByBotId(bot.id)
    }));
    
    res.json({
      success: true,
      bots: botsWithSkills,
      total: Bot.countByUserId(req.user.id)
    });
  } catch (error) {
    console.error('Get bots error:', error);
    res.status(500).json({ error: 'Failed to get bots' });
  }
});

// Get bot by ID
router.get('/:id', (req, res) => {
  try {
    const bot = Bot.findById(req.params.id);
    
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }
    
    // Check ownership
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Get skills
    const skills = BotSkill.findByBotId(bot.id);
    
    res.json({
      success: true,
      bot: {
        ...bot,
        skills
      }
    });
  } catch (error) {
    console.error('Get bot error:', error);
    res.status(500).json({ error: 'Failed to get bot' });
  }
});

// Update bot
router.put('/:id', (req, res) => {
  try {
    const bot = Bot.findById(req.params.id);
    
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }
    
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const updated = Bot.update(req.params.id, req.body);
    
    res.json({
      success: true,
      bot: updated
    });
  } catch (error) {
    console.error('Update bot error:', error);
    res.status(500).json({ error: 'Failed to update bot' });
  }
});

// Delete bot
router.delete('/:id', (req, res) => {
  try {
    const bot = Bot.findById(req.params.id);
    
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }
    
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    Bot.delete(req.params.id);
    
    res.json({
      success: true,
      message: 'Bot deleted'
    });
  } catch (error) {
    console.error('Delete bot error:', error);
    res.status(500).json({ error: 'Failed to delete bot' });
  }
});

// Export bots
router.get('/export/all', (req, res) => {
  try {
    const bots = Bot.exportBots(req.user.id);
    
    res.json({
      success: true,
      bots,
      exportedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Export bots error:', error);
    res.status(500).json({ error: 'Failed to export bots' });
  }
});

// Import bots
router.post('/import', (req, res) => {
  try {
    const { bots } = req.body;
    
    if (!Array.isArray(bots)) {
      return res.status(400).json({ error: 'Invalid bots data' });
    }
    
    const imported = Bot.importBots(req.user.id, bots);
    
    res.json({
      success: true,
      imported: imported.length,
      bots: imported
    });
  } catch (error) {
    console.error('Import bots error:', error);
    res.status(500).json({ error: 'Failed to import bots' });
  }
});

// Add skill to bot
router.post('/:id/skills', (req, res) => {
  try {
    const bot = Bot.findById(req.params.id);
    
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }
    
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const skill = BotSkill.add(req.params.id, req.body);
    
    res.status(201).json({
      success: true,
      skill
    });
  } catch (error) {
    console.error('Add skill error:', error);
    res.status(500).json({ error: 'Failed to add skill' });
  }
});

// Level up skill
router.post('/:id/skills/:skillId/level-up', (req, res) => {
  try {
    const bot = Bot.findById(req.params.id);
    
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }
    
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const skill = BotSkill.levelUp(req.params.skillId);
    
    res.json({
      success: true,
      skill
    });
  } catch (error) {
    console.error('Level up skill error:', error);
    res.status(500).json({ error: 'Failed to level up skill' });
  }
});

export default router;
