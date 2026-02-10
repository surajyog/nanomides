import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import TrainingOrchestrator from '../services/TrainingOrchestrator.js';
import db from '../database/sqlite.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

/**
 * POST /api/training/start
 * Start a training session for a bot
 */
router.post('/start', async (req, res) => {
  try {
    const { studentBotId, skillName, duration, targetLevel } = req.body;
    
    if (!studentBotId || !skillName) {
      return res.status(400).json({ 
        error: 'studentBotId and skillName are required' 
      });
    }
    
    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }
    
    const orchestrator = new TrainingOrchestrator(apiKey);
    
    const result = await orchestrator.startTraining(
      req.user.id,
      studentBotId,
      skillName,
      {
        duration: duration || 24,
        targetLevel: targetLevel || 10
      }
    );
    
    res.json({
      success: true,
      session: result
    });
    
  } catch (error) {
    console.error('Start training error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/training/sessions
 * Get all training sessions for user
 */
router.get('/sessions', (req, res) => {
  try {
    const { status } = req.query;
    
    let query = 'SELECT * FROM training_sessions WHERE user_id = ?';
    const params = [req.user.id];
    
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY started_at DESC';
    
    const stmt = db.prepare(query);
    const sessions = stmt.all(...params);
    
    // Parse JSON fields
    const parsedSessions = sessions.map(s => ({
      ...s,
      teacher_bot_ids: JSON.parse(s.teacher_bot_ids),
      patterns_learned: JSON.parse(s.patterns_learned),
      algorithms_learned: JSON.parse(s.algorithms_learned),
      architectures_learned: JSON.parse(s.architectures_learned || '[]'),
      graphs_learned: JSON.parse(s.graphs_learned || '[]'),
      facts_verified: JSON.parse(s.facts_verified),
      metadata: JSON.parse(s.metadata)
    }));
    
    res.json({
      success: true,
      sessions: parsedSessions
    });
    
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/training/sessions/:id
 * Get specific training session
 */
router.get('/sessions/:id', (req, res) => {
  try {
    const stmt = db.prepare(`
      SELECT * FROM training_sessions 
      WHERE id = ? AND user_id = ?
    `);
    const session = stmt.get(req.params.id, req.user.id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    // Get iterations
    const iterStmt = db.prepare(`
      SELECT * FROM training_iterations 
      WHERE session_id = ? 
      ORDER BY iteration_number ASC
    `);
    const iterations = iterStmt.all(req.params.id);
    
    res.json({
      success: true,
      session: {
        ...session,
        teacher_bot_ids: JSON.parse(session.teacher_bot_ids),
        patterns_learned: JSON.parse(session.patterns_learned),
        algorithms_learned: JSON.parse(session.algorithms_learned),
        architectures_learned: JSON.parse(session.architectures_learned || '[]'),
        graphs_learned: JSON.parse(session.graphs_learned || '[]'),
        facts_verified: JSON.parse(session.facts_verified),
        metadata: JSON.parse(session.metadata),
        iterations: iterations.map(i => ({
          ...i,
          teacher_responses: JSON.parse(i.teacher_responses),
          student_response: i.student_response ? JSON.parse(i.student_response) : null,
          llm_verification: i.llm_verification ? JSON.parse(i.llm_verification) : null,
          web_verification: i.web_verification ? JSON.parse(i.web_verification) : null,
          patterns_identified: JSON.parse(i.patterns_identified),
          algorithms_identified: JSON.parse(i.algorithms_identified || '[]'),
          architectures_identified: JSON.parse(i.architectures_identified || '[]'),
          graphs_identified: JSON.parse(i.graphs_identified || '[]'),
          facts_verified: JSON.parse(i.facts_verified)
        }))
      }
    });
    
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/training/sessions/:id/pause
 * Pause a training session
 */
router.post('/sessions/:id/pause', (req, res) => {
  try {
    // Get session first to verify ownership
    const checkStmt = db.prepare(`
      SELECT * FROM training_sessions 
      WHERE id = ? AND user_id = ?
    `);
    const session = checkStmt.get(req.params.id, req.user.id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    if (session.status !== 'in_progress') {
      return res.status(400).json({ error: 'Can only pause in_progress sessions' });
    }
    
    // Update status to paused
    const stmt = db.prepare(`
      UPDATE training_sessions 
      SET status = 'paused',
          metadata = json_set(
            COALESCE(metadata, '{}'), 
            '$.pausedAt', 
            ?
          )
      WHERE id = ?
    `);
    
    stmt.run(Date.now(), req.params.id);
    
    console.log(`⏸️  Training session paused: ${req.params.id}`);
    
    res.json({
      success: true,
      message: 'Session paused successfully',
      sessionId: req.params.id
    });
    
  } catch (error) {
    console.error('Pause session error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/training/sessions/:id/resume
 * Resume a paused training session
 */
router.post('/sessions/:id/resume', async (req, res) => {
  try {
    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }
    
    // Get session
    const checkStmt = db.prepare(`
      SELECT * FROM training_sessions 
      WHERE id = ? AND user_id = ?
    `);
    const session = checkStmt.get(req.params.id, req.user.id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    if (session.status !== 'paused') {
      return res.status(400).json({ error: 'Can only resume paused sessions' });
    }
    
    // Update status to in_progress
    const stmt = db.prepare(`
      UPDATE training_sessions 
      SET status = 'in_progress',
          metadata = json_set(
            COALESCE(metadata, '{}'), 
            '$.resumedAt', 
            ?
          )
      WHERE id = ?
    `);
    
    stmt.run(Date.now(), req.params.id);
    
    console.log(`▶️  Resuming training session: ${req.params.id}`);
    
    // Get teacher bot IDs
    const teacherBotIds = JSON.parse(session.teacher_bot_ids);
    
    // Import Bot model
    const Bot = (await import('../models/Bot.js')).default;
    
    // Reconstruct teachers array (simplified - just IDs and basic info)
    const teachers = teacherBotIds.map(id => {
      if (id === 'llm-master') {
        return {
          id: 'llm-master',
          name: 'LLM Master Teacher',
          role: 'Master Teacher',
          type: 'llm',
          masteryLevel: 10,
          confidenceScore: 1.0
        };
      }
      // For bot teachers, fetch from database
      const bot = Bot.findById(id);
      return bot ? { ...bot, type: 'bot' } : null;
    }).filter(Boolean);
    
    // Resume training loop
    const orchestrator = new TrainingOrchestrator(apiKey);
    
    setImmediate(() => {
      orchestrator.executeTrainingLoop(req.params.id, teachers).catch(error => {
        console.error('Resume training loop error:', error);
        orchestrator.failSession(req.params.id, error.message);
      });
    });
    
    res.json({
      success: true,
      message: 'Session resumed successfully',
      sessionId: req.params.id
    });
    
  } catch (error) {
    console.error('Resume session error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/training/mastery/:botId
 * Get all mastered skills for a bot
 */
router.get('/mastery/:botId', (req, res) => {
  try {
    const stmt = db.prepare(`
      SELECT bsm.*, b.name as bot_name, b.role as bot_role
      FROM bot_skills_mastery bsm
      JOIN bots b ON bsm.bot_id = b.id
      WHERE bsm.bot_id = ? AND b.user_id = ?
      ORDER BY bsm.mastery_level DESC, bsm.unlocked_at DESC
    `);
    
    const skills = stmt.all(req.params.botId, req.user.id);
    
    // Parse JSON fields
    const parsedSkills = skills.map(s => ({
      ...s,
      patterns_mastered: JSON.parse(s.patterns_mastered),
      algorithms_mastered: JSON.parse(s.algorithms_mastered),
      architectures_mastered: JSON.parse(s.architectures_mastered || '[]'),
      graphs_mastered: JSON.parse(s.graphs_mastered || '[]'),
      facts_verified: JSON.parse(s.facts_verified),
      verification_sources: JSON.parse(s.verification_sources),
      metadata: JSON.parse(s.metadata)
    }));
    
    res.json({
      success: true,
      skills: parsedSkills
    });
    
  } catch (error) {
    console.error('Get mastery error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/training/stats
 * Get training statistics for user
 */
router.get('/stats', (req, res) => {
  try {
    // Total sessions
    const sessionsStmt = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
      FROM training_sessions
      WHERE user_id = ?
    `);
    const sessions = sessionsStmt.get(req.user.id);
    
    // Total skills mastered
    const skillsStmt = db.prepare(`
      SELECT COUNT(DISTINCT bsm.skill_name) as total_skills
      FROM bot_skills_mastery bsm
      JOIN bots b ON bsm.bot_id = b.id
      WHERE b.user_id = ? AND bsm.mastery_level >= 10
    `);
    const skills = skillsStmt.get(req.user.id);
    
    // Total training hours
    const hoursStmt = db.prepare(`
      SELECT SUM(training_hours) as total_hours
      FROM bot_skills_mastery bsm
      JOIN bots b ON bsm.bot_id = b.id
      WHERE b.user_id = ?
    `);
    const hours = hoursStmt.get(req.user.id);
    
    res.json({
      success: true,
      stats: {
        sessions: sessions,
        skillsMastered: skills.total_skills || 0,
        totalTrainingHours: hours.total_hours || 0
      }
    });
    
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
