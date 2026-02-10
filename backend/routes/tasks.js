import express from 'express';
import Task from '../models/Task.js';
import TaskExecutor from '../services/TaskExecutor.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Create task and start execution
router.post('/', async (req, res) => {
  try {
    const taskData = req.body;
    
    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }
    
    // Create task
    const task = Task.create(req.user.id, taskData);
    
    // Start execution immediately in background
    setImmediate(async () => {
      try {
        const executor = new TaskExecutor(apiKey);
        await executor.executeTask(task.id);
      } catch (error) {
        console.error('Task execution error:', error);
        Task.fail(task.id, error.message);
      }
    });
    
    res.status(201).json({
      success: true,
      task
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// Get all tasks for user
router.get('/', (req, res) => {
  try {
    const { status, taskType, limit, offset } = req.query;
    
    // Get user's own tasks
    const userTasks = Task.findByUserId(req.user.id, {
      status,
      taskType,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined
    });
    
    // Also get system tasks (WhatsApp tasks, shared tasks, etc.)
    const systemTasks = Task.findByUserId('f886f13e-6fe8-4390-9aa4-1da0f086c67a', {
      status,
      taskType
    });
    
    // Combine and deduplicate
    const allTasks = [...userTasks];
    const userTaskIds = new Set(userTasks.map(t => t.id));
    
    for (const task of systemTasks) {
      if (!userTaskIds.has(task.id)) {
        allTasks.push(task);
      }
    }
    
    // Sort by created_at descending
    allTasks.sort((a, b) => b.created_at - a.created_at);
    
    res.json({
      success: true,
      tasks: allTasks
    });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Failed to get tasks' });
  }
});

// Get task by ID
router.get('/:id', (req, res) => {
  try {
    const task = Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    // Allow access to own tasks OR system tasks (WhatsApp tasks)
    const systemUserId = 'f886f13e-6fe8-4390-9aa4-1da0f086c67a';
    if (task.user_id !== req.user.id && task.user_id !== systemUserId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.json({
      success: true,
      task
    });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({ error: 'Failed to get task' });
  }
});

// Start task execution (SSE)
router.post('/:id/execute', async (req, res) => {
  try {
    const task = Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    if (task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }
    
    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    // Create executor
    const executor = new TaskExecutor(apiKey);
    
    // Execute task with progress callback
    executor.executeTask(req.params.id, (progress) => {
      res.write(`data: ${JSON.stringify(progress)}\n\n`);
    }).then(() => {
      res.end();
    }).catch((error) => {
      res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
      res.end();
    });
    
  } catch (error) {
    console.error('Execute task error:', error);
    res.status(500).json({ error: 'Failed to execute task' });
  }
});

// Get task results
router.get('/:id/results', (req, res) => {
  try {
    const task = Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    if (task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (task.status !== 'completed') {
      return res.status(400).json({ error: 'Task not completed yet' });
    }
    
    res.json({
      success: true,
      results: task.result,
      stats: {
        tokensUsed: task.tokens_used,
        costIncurred: task.cost_incurred,
        duration: task.completed_at - task.started_at
      }
    });
  } catch (error) {
    console.error('Get results error:', error);
    res.status(500).json({ error: 'Failed to get results' });
  }
});

// Cancel task
router.post('/:id/cancel', (req, res) => {
  try {
    const task = Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    if (task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    Task.update(req.params.id, { status: 'cancelled' });
    
    res.json({
      success: true,
      message: 'Task cancelled'
    });
  } catch (error) {
    console.error('Cancel task error:', error);
    res.status(500).json({ error: 'Failed to cancel task' });
  }
});

// Delete task
router.delete('/:id', (req, res) => {
  try {
    const task = Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    if (task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    Task.delete(req.params.id);
    
    res.json({
      success: true,
      message: 'Task deleted'
    });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

// Get task statistics
router.get('/stats/summary', (req, res) => {
  try {
    const stats = Task.getStats(req.user.id);
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// Generate AI summary for task results
router.post('/:id/generate-summary', async (req, res) => {
  try {
    const task = Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    if (task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!task.bot_responses || task.bot_responses.length === 0) {
      return res.status(400).json({ error: 'No bot responses to summarize' });
    }

    const { summaryType = 'brief' } = req.body;

    // Use server-side API key from environment
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ 
        error: 'Server API key not configured. Please contact administrator.' 
      });
    }

    const executor = new TaskExecutor(apiKey);
    const summary = await executor.generateOverallSummary(
      task.bot_responses,
      task.config?.description || task.description,
      summaryType
    );

    // Save summary to task
    Task.update(req.params.id, {
      result: {
        ...task.result,
        aiSummary: summary,
        summaryType: summaryType,
        summaryGeneratedAt: Date.now()
      }
    });

    res.json({
      success: true,
      summary
    });

  } catch (error) {
    console.error('Generate summary error:', error);
    res.status(500).json({ error: 'Failed to generate summary' });
  }
});

export default router;
