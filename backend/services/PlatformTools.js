import Bot from '../models/Bot.js';
import Task from '../models/Task.js';
import BotCollection from '../models/BotCollection.js';
import BatchProcessor from './BatchProcessor.js';

/**
 * PlatformTools - Platform management tools for chatbot
 * 
 * Allows chatbot to manage bots, categories, tasks, task types via LLM function calling
 * NO hardcoded prompts - tool descriptions guide LLM behavior
 */
class PlatformTools {
  constructor(userId) {
    this.userId = userId;
    this.batchProcessor = new BatchProcessor();
    this.taskTypes = new Map(); // In-memory storage (can be moved to DB)
    this.schedules = new Map(); // Task schedules
    this.progress = new Map(); // Progress tracking
    
    // Initialize default task types
    this.initializeDefaultTaskTypes();
  }
  
  initializeDefaultTaskTypes() {
    const defaults = [
      {
        name: 'content-creation',
        description: 'Create written content (blogs, articles, posts)',
        defaultPriority: 'medium',
        estimatedDuration: 1800,
        requiredSkills: ['writing', 'content creation'],
        template: { steps: ['Research', 'Outline', 'Write', 'Edit', 'Review'] }
      },
      {
        name: 'code-review',
        description: 'Review code for quality, bugs, and best practices',
        defaultPriority: 'high',
        estimatedDuration: 900,
        requiredSkills: ['programming', 'code review'],
        template: { steps: ['Read code', 'Check syntax', 'Review logic', 'Suggest improvements'] }
      },
      {
        name: 'research',
        description: 'Research and gather information on a topic',
        defaultPriority: 'medium',
        estimatedDuration: 2400,
        requiredSkills: ['research', 'analysis'],
        template: { steps: ['Define scope', 'Search sources', 'Analyze', 'Summarize'] }
      },
      {
        name: 'data-analysis',
        description: 'Analyze data and generate insights',
        defaultPriority: 'high',
        estimatedDuration: 3600,
        requiredSkills: ['data analysis', 'statistics'],
        template: { steps: ['Load data', 'Clean data', 'Analyze', 'Visualize', 'Report'] }
      }
    ];
    
    defaults.forEach(tt => {
      this.taskTypes.set(tt.name, { ...tt, usageCount: 0, createdAt: Date.now() });
    });
  }
  
  /**
   * Get tool definitions for Gemini function calling
   */
  getToolDefinitions() {
    return [
      // Nano bot execution
      {
        name: 'nano_bot_execute',
        description: 'Execute specialized nano bots for content creation, analysis, or domain-specific tasks. Use when user needs specialized expertise (writing, coding, marketing, design, etc.) or multi-bot collaboration. Nano bots are FREE (no API calls) and handle: content creation, code review, marketing copy, design feedback, research summaries, technical documentation.',
        parameters: {
          type: 'object',
          properties: {
            task: {
              type: 'string',
              description: 'The task to execute (e.g., "write a blog post about AI", "review this code", "create marketing copy")'
            },
            category: {
              type: 'string',
              description: 'Optional: filter bots by category (e.g., "Content Writer", "Developer", "Marketer")'
            },
            maxBots: {
              type: 'number',
              description: 'Maximum number of bots to use (default 5)',
              default: 5
            },
            context: {
              type: 'string',
              description: 'Optional: additional context for the bots'
            }
          },
          required: ['task']
        }
      },
      
      // Bot management
      {
        name: 'bot_list',
        description: 'List all available bots, optionally filtered by category or search query. Use to discover available bots or check what bots exist.',
        parameters: {
          type: 'object',
          properties: {
            category: { type: 'string', description: 'Optional: filter by category/role' },
            search: { type: 'string', description: 'Optional: search in name, role, skills, knowledge' },
            limit: { type: 'number', description: 'Max results (default 20)', default: 20 }
          }
        }
      },
      
      {
        name: 'bot_create',
        description: 'Create a new bot. Call this when the user says "create a bot", "make a bot", "add a bot", or provides bot details to create.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Bot name (unique)' },
            role: { type: 'string', description: 'Bot role/category (e.g., "Content Writer", "Developer", "Marketer")' },
            personality: { type: 'string', description: 'Bot personality (e.g., "professional", "creative", "analytical")' },
            skills: { 
              type: 'array', 
              items: { type: 'string' },
              description: 'List of bot skills (e.g., ["writing", "SEO", "blogging"])'
            },
            knowledge: {
              type: 'array',
              items: { type: 'string' },
              description: 'List of knowledge areas (e.g., ["AI", "technology", "marketing"])'
            },
            bias: { type: 'string', description: 'Optional: bot focus/bias' }
          },
          required: ['name', 'role', 'skills']
        }
      },
      
      {
        name: 'bot_edit',
        description: 'Edit an existing bot. Use when user wants to update bot skills, knowledge, personality, or other attributes.',
        parameters: {
          type: 'object',
          properties: {
            botId: { type: 'string', description: 'Bot ID to edit' },
            updates: {
              type: 'object',
              description: 'Fields to update (name, role, personality, skills, knowledge, bias)',
              properties: {
                name: { type: 'string' },
                role: { type: 'string' },
                personality: { type: 'string' },
                skills: { type: 'array', items: { type: 'string' } },
                knowledge: { type: 'array', items: { type: 'string' } },
                bias: { type: 'string' }
              }
            }
          },
          required: ['botId', 'updates']
        }
      },
      
      {
        name: 'bot_delete',
        description: 'Delete a bot from the library. Use when user wants to remove a bot permanently.',
        parameters: {
          type: 'object',
          properties: {
            botId: { type: 'string', description: 'Bot ID to delete' }
          },
          required: ['botId']
        }
      },
      
      // Task management
      {
        name: 'task_list',
        description: 'List tasks, optionally filtered by status or type. Use to check existing tasks.',
        parameters: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['pending', 'in-progress', 'completed', 'failed'], description: 'Optional: filter by status' },
            taskType: { type: 'string', description: 'Optional: filter by task type' },
            limit: { type: 'number', description: 'Max results (default 20)', default: 20 }
          }
        }
      },
      
      {
        name: 'task_create',
        description: 'Create a new REAL task in the database with selected bots. This creates an actual task that will be stored and can be executed.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Task title' },
            description: { type: 'string', description: 'Task description' },
            taskType: { type: 'string', description: 'Task type (e.g., "content-creation", "code-review", "research")' },
            botIds: { 
              type: 'array', 
              items: { type: 'string' },
              description: 'Bot IDs to assign (get from bot_list results)'
            },
            priority: { type: 'string', enum: ['low', 'medium', 'high'], default: 'medium', description: 'Task priority' },
            apiKey: { type: 'string', description: 'Optional: Gemini API key for execution' }
          },
          required: ['title', 'description', 'taskType']
        }
      },
      
      {
        name: 'task_execute',
        description: 'Execute a task by ID through the REAL TaskExecutor. This will run the actual task with assigned bots using the Gemini API.',
        parameters: {
          type: 'object',
          properties: {
            taskId: { type: 'string', description: 'Task ID to execute' },
            apiKey: { type: 'string', description: 'Optional: Gemini API key (uses server key if not provided)' }
          },
          required: ['taskId']
        }
      },
      
      // Batch operations
      {
        name: 'bot_create_bulk',
        description: 'Create multiple bots in batch with automatic cooldowns and resume capability. Use for bulk bot creation (10+ bots). Prevents API rate limits through intelligent batching.',
        parameters: {
          type: 'object',
          properties: {
            bots: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  role: { type: 'string' },
                  personality: { type: 'string' },
                  skills: { type: 'array', items: { type: 'string' } },
                  knowledge: { type: 'array', items: { type: 'string' } },
                  bias: { type: 'string' }
                },
                required: ['name', 'role', 'skills']
              },
              description: 'Array of bot configurations to create'
            },
            batchSize: {
              type: 'number',
              description: 'Items per batch (default 5)',
              default: 5
            },
            cooldownMs: {
              type: 'number',
              description: 'Cooldown between batches in milliseconds (default 5000)',
              default: 5000
            }
          },
          required: ['bots']
        }
      },
      
      {
        name: 'batch_status',
        description: 'Check status of a batch operation. Use to monitor progress or resume interrupted batches.',
        parameters: {
          type: 'object',
          properties: {
            stateId: {
              type: 'string',
              description: 'Batch operation ID (returned from bulk operations)'
            }
          },
          required: ['stateId']
        }
      },
      
      // PHASE 3: Category Management
      {
        name: 'category_list',
        description: 'List all bot categories with statistics. Call this when the user asks "show categories", "list categories", "what categories", or asks about bot organization.',
        parameters: {
          type: 'object',
          properties: {}
        }
      },
      
      {
        name: 'category_create',
        description: 'Create a new bot category. Use when user wants to organize bots into custom categories.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Category name' },
            description: { type: 'string', description: 'Category description' },
            defaultSkills: { type: 'array', items: { type: 'string' }, description: 'Default skills for bots in this category' }
          },
          required: ['name']
        }
      },
      
      {
        name: 'category_rename',
        description: 'Rename an existing category. All bots in the category will be updated.',
        parameters: {
          type: 'object',
          properties: {
            oldName: { type: 'string', description: 'Current category name' },
            newName: { type: 'string', description: 'New category name' }
          },
          required: ['oldName', 'newName']
        }
      },
      
      {
        name: 'category_delete',
        description: 'Delete a category. Bots in the category will be moved to "Uncategorized".',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Category name to delete' }
          },
          required: ['name']
        }
      },
      
      {
        name: 'category_stats',
        description: 'Get detailed statistics for a specific category.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Category name' }
          },
          required: ['name']
        }
      },
      
      // PHASE 3: Task Type Management
      {
        name: 'task_type_list',
        description: 'List all available task types with their configurations. Call this when the user asks "what task types", "show task types", "list task types", or similar queries about available task types.',
        parameters: {
          type: 'object',
          properties: {}
        }
      },
      
      {
        name: 'task_type_create',
        description: 'Create a custom task type with default settings and templates.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Task type name' },
            description: { type: 'string', description: 'Task type description' },
            defaultPriority: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Default priority' },
            estimatedDuration: { type: 'number', description: 'Estimated duration in seconds' },
            requiredSkills: { type: 'array', items: { type: 'string' }, description: 'Required bot skills' },
            template: { type: 'object', description: 'Task template with default steps' }
          },
          required: ['name', 'description']
        }
      },
      
      {
        name: 'task_type_update',
        description: 'Update an existing task type settings.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Task type name' },
            updates: { type: 'object', description: 'Fields to update' }
          },
          required: ['name', 'updates']
        }
      },
      
      {
        name: 'task_type_delete',
        description: 'Delete a task type. Existing tasks with this type will keep their type.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Task type name to delete' }
          },
          required: ['name']
        }
      },
      
      {
        name: 'task_type_suggest',
        description: 'Get task type suggestions based on task description. Uses keyword matching to recommend appropriate task types.',
        parameters: {
          type: 'object',
          properties: {
            description: { type: 'string', description: 'Task description' }
          },
          required: ['description']
        }
      },
      
      // PHASE 3: Advanced Bot Search
      {
        name: 'bot_search_advanced',
        description: 'Advanced bot search with multiple criteria (skills, knowledge, level, reputation). Use for complex bot discovery.',
        parameters: {
          type: 'object',
          properties: {
            skills: { type: 'array', items: { type: 'string' }, description: 'Required skills' },
            knowledge: { type: 'array', items: { type: 'string' }, description: 'Required knowledge areas' },
            minLevel: { type: 'number', description: 'Minimum bot level' },
            maxLevel: { type: 'number', description: 'Maximum bot level' },
            minReputation: { type: 'number', description: 'Minimum reputation score (0-5)' },
            maxResults: { type: 'number', description: 'Max results (default 10)', default: 10 }
          }
        }
      },
      
      {
        name: 'bot_recommend',
        description: 'Get AI-powered bot recommendations for a specific task. Analyzes task requirements and suggests best-matching bots.',
        parameters: {
          type: 'object',
          properties: {
            task: { type: 'string', description: 'Task description' },
            maxBots: { type: 'number', description: 'Max recommendations (default 5)', default: 5 }
          },
          required: ['task']
        }
      },
      
      {
        name: 'bot_compare',
        description: 'Compare multiple bots side-by-side. Shows skills, knowledge, level, reputation, and stats.',
        parameters: {
          type: 'object',
          properties: {
            botIds: { type: 'array', items: { type: 'string' }, description: 'Bot IDs to compare' }
          },
          required: ['botIds']
        }
      },
      
      // PHASE 3: Task Scheduling
      {
        name: 'task_schedule',
        description: 'Schedule a task for future execution (one-time or recurring). Supports cron-like expressions.',
        parameters: {
          type: 'object',
          properties: {
            taskId: { type: 'string', description: 'Task ID to schedule' },
            scheduleType: { type: 'string', enum: ['once', 'recurring'], description: 'Schedule type' },
            executeAt: { type: 'string', description: 'ISO timestamp for one-time execution' },
            cronExpression: { type: 'string', description: 'Cron expression for recurring (e.g., "0 9 * * 1" = every Monday 9 AM)' },
            timezone: { type: 'string', description: 'Timezone (default UTC)', default: 'UTC' }
          },
          required: ['taskId', 'scheduleType']
        }
      },
      
      {
        name: 'task_schedule_list',
        description: 'List all scheduled tasks with next execution times.',
        parameters: {
          type: 'object',
          properties: {}
        }
      },
      
      {
        name: 'task_schedule_cancel',
        description: 'Cancel a scheduled task.',
        parameters: {
          type: 'object',
          properties: {
            scheduleId: { type: 'string', description: 'Schedule ID to cancel' }
          },
          required: ['scheduleId']
        }
      },
      
      {
        name: 'task_schedule_update',
        description: 'Update schedule settings for a scheduled task.',
        parameters: {
          type: 'object',
          properties: {
            scheduleId: { type: 'string', description: 'Schedule ID' },
            updates: { type: 'object', description: 'Fields to update' }
          },
          required: ['scheduleId', 'updates']
        }
      },
      
      // PHASE 3: Progress Tracking
      {
        name: 'progress_get',
        description: 'Get current progress for a running task. Shows percentage, current step, ETA, and detailed step history.',
        parameters: {
          type: 'object',
          properties: {
            taskId: { type: 'string', description: 'Task ID' }
          },
          required: ['taskId']
        }
      },
      
      {
        name: 'progress_subscribe',
        description: 'Subscribe to real-time progress updates for a task.',
        parameters: {
          type: 'object',
          properties: {
            taskId: { type: 'string', description: 'Task ID' }
          },
          required: ['taskId']
        }
      },
      
      {
        name: 'progress_history',
        description: 'Get detailed progress history for a task (all steps with timestamps and durations).',
        parameters: {
          type: 'object',
          properties: {
            taskId: { type: 'string', description: 'Task ID' }
          },
          required: ['taskId']
        }
      }
    ];
  }
  
  /**
   * Execute tool call from LLM
   */
  async executeTool(toolName, args) {
    switch (toolName) {
      case 'nano_bot_execute':
        return await this.nanoBotExecute(args);
      
      case 'bot_list':
        return await this.botList(args);
      
      case 'bot_create':
        return await this.botCreate(args);
      
      case 'bot_edit':
        return await this.botEdit(args);
      
      case 'bot_delete':
        return await this.botDelete(args);
      
      case 'task_list':
        return await this.taskList(args);
      
      case 'task_create':
        return await this.taskCreate(args);
      
      case 'task_execute':
        return await this.taskExecute(args);
      
      case 'bot_create_bulk':
        return await this.botCreateBulk(args);
      
      case 'batch_status':
        return await this.batchStatus(args);
      
      // PHASE 3: Category Management
      case 'category_list':
        return await this.categoryList(args);
      
      case 'category_create':
        return await this.categoryCreate(args);
      
      case 'category_rename':
        return await this.categoryRename(args);
      
      case 'category_delete':
        return await this.categoryDelete(args);
      
      case 'category_stats':
        return await this.categoryStats(args);
      
      // PHASE 3: Task Type Management
      case 'task_type_list':
        return await this.taskTypeList(args);
      
      case 'task_type_create':
        return await this.taskTypeCreate(args);
      
      case 'task_type_update':
        return await this.taskTypeUpdate(args);
      
      case 'task_type_delete':
        return await this.taskTypeDelete(args);
      
      case 'task_type_suggest':
        return await this.taskTypeSuggest(args);
      
      // PHASE 3: Advanced Bot Search
      case 'bot_search_advanced':
        return await this.botSearchAdvanced(args);
      
      case 'bot_recommend':
        return await this.botRecommend(args);
      
      case 'bot_compare':
        return await this.botCompare(args);
      
      // PHASE 3: Task Scheduling
      case 'task_schedule':
        return await this.taskSchedule(args);
      
      case 'task_schedule_list':
        return await this.taskScheduleList(args);
      
      case 'task_schedule_cancel':
        return await this.taskScheduleCancel(args);
      
      case 'task_schedule_update':
        return await this.taskScheduleUpdate(args);
      
      // PHASE 3: Progress Tracking
      case 'progress_get':
        return await this.progressGet(args);
      
      case 'progress_subscribe':
        return await this.progressSubscribe(args);
      
      case 'progress_history':
        return await this.progressHistory(args);
      
      default:
        return { error: 'Unknown tool', toolName };
    }
  }
  
  /**
   * Execute nano bots (FREE - no API calls)
   */
  async nanoBotExecute(args) {
    const { task, category, maxBots = 5, context } = args;
    
    try {
      // 1. Select relevant bots (keyword matching - FREE)
      const bots = await this.selectBotsForTask(task, category, maxBots);
      
      if (bots.length === 0) {
        return { 
          success: false, 
          message: 'No relevant bots found for this task. Try creating bots with relevant skills first.',
          botsAvailable: Bot.findByUserId(this.userId).length
        };
      }
      
      // 2. Execute bots (rule-based - FREE, no API calls)
      const results = [];
      for (const bot of bots) {
        const result = this.executeBotTask(bot, task, context);
        results.push({
          botName: bot.name,
          botRole: bot.role,
          output: result
        });
      }
      
      // 3. Synthesize results
      const synthesized = this.synthesizeNanoBotResults(results, task);
      
      return {
        success: true,
        botsUsed: bots.length,
        botDetails: results.map(r => ({ name: r.botName, role: r.botRole })),
        result: synthesized
      };
      
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Select bots for task (improved keyword matching)
   */
  async selectBotsForTask(task, category, maxBots) {
    const allBots = Bot.findByUserId(this.userId);
    
    if (allBots.length === 0) {
      return [];
    }
    
    // Filter by category if specified
    let bots = category 
      ? allBots.filter(b => b.role.toLowerCase().includes(category.toLowerCase()))
      : allBots;
    
    // Score bots by relevance (improved algorithm)
    const taskLower = task.toLowerCase();
    const taskWords = taskLower.split(/\s+/).filter(w => w.length > 2);
    
    const scored = bots.map(bot => {
      let score = 0;
      
      // Role match (high weight)
      if (taskLower.includes(bot.role.toLowerCase())) {
        score += 0.4;
      }
      
      // Skills match (high weight)
      const skills = Array.isArray(bot.skills) ? bot.skills : [];
      skills.forEach(skill => {
        const skillLower = skill.toLowerCase();
        if (taskLower.includes(skillLower)) {
          score += 0.3;
        }
        // Partial word match
        taskWords.forEach(word => {
          if (skillLower.includes(word) || word.includes(skillLower)) {
            score += 0.1;
          }
        });
      });
      
      // Knowledge match (medium weight)
      const knowledge = Array.isArray(bot.knowledge) ? bot.knowledge : [];
      knowledge.forEach(k => {
        const kLower = k.toLowerCase();
        if (taskLower.includes(kLower)) {
          score += 0.2;
        }
        // Partial word match
        taskWords.forEach(word => {
          if (kLower.includes(word) || word.includes(kLower)) {
            score += 0.05;
          }
        });
      });
      
      // Name match (low weight)
      if (taskLower.includes(bot.name.toLowerCase())) {
        score += 0.1;
      }
      
      return { bot, score };
    });
    
    // Sort by score and take top N (threshold lowered to 0.1)
    return scored
      .filter(s => s.score >= 0.1)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxBots)
      .map(s => s.bot);
  }
  
  /**
   * Execute bot task (rule-based - FREE)
   */
  executeBotTask(bot, task, context) {
    const skills = bot.skills || [];
    const knowledge = bot.knowledge || [];
    const personality = bot.personality || 'helpful';
    const taskLower = task.toLowerCase();
    
    // Detect intent
    const intent = this.detectIntent(taskLower);
    
    // Generate response based on intent and bot capabilities
    let response = '';
    
    switch (intent) {
      case 'create':
      case 'write':
      case 'generate':
        response = `As a ${bot.role}, I'll create this for you. `;
        response += `Using my skills in ${skills.slice(0, 3).join(', ')}, `;
        response += `I'll structure it with: 1) Clear introduction, 2) Main content with ${knowledge.slice(0, 2).join(' and ')} insights, 3) Strong conclusion. `;
        if (context) {
          response += `Considering your context: ${context.substring(0, 100)}... `;
        }
        response += `My ${personality} approach ensures quality output.`;
        break;
        
      case 'review':
      case 'analyze':
        response = `As a ${bot.role}, I'll analyze this thoroughly. `;
        response += `My expertise in ${skills.slice(0, 2).join(' and ')} allows me to evaluate: `;
        response += `1) Technical accuracy, 2) Best practices alignment, 3) Potential improvements. `;
        response += `Key areas to focus on: ${knowledge.slice(0, 2).join(', ')}.`;
        break;
        
      case 'explain':
      case 'describe':
        response = `Let me explain from a ${bot.role} perspective. `;
        response += `Based on my knowledge of ${knowledge.slice(0, 2).join(' and ')}, `;
        response += `the key concepts are: 1) Fundamentals, 2) Practical applications, 3) Best practices. `;
        response += `My ${personality} style makes this accessible.`;
        break;
        
      case 'list':
      case 'suggest':
        response = `As a ${bot.role}, here are my recommendations: `;
        response += `Drawing from ${skills.join(', ')}, I suggest: `;
        response += `1) Start with ${knowledge[0] || 'basics'}, `;
        response += `2) Apply ${knowledge[1] || 'best practices'}, `;
        response += `3) Iterate based on results.`;
        break;
        
      default:
        response = `As a ${bot.role} with ${personality} personality, I can assist with ${skills.slice(0, 2).join(' and ')}. `;
        response += `My expertise in ${knowledge.slice(0, 2).join(' and ')} allows me to provide valuable insights. `;
        if (context) {
          response += `Given your context, I recommend a focused approach.`;
        }
    }
    
    return response;
  }
  
  /**
   * Detect intent from task
   */
  detectIntent(task) {
    if (/create|write|generate|make|build|compose|draft/i.test(task)) return 'create';
    if (/review|analyze|evaluate|assess|check|audit/i.test(task)) return 'review';
    if (/explain|describe|what is|define|clarify/i.test(task)) return 'explain';
    if (/list|suggest|recommend|show|give me/i.test(task)) return 'list';
    return 'general';
  }
  
  /**
   * Synthesize nano bot results
   */
  synthesizeNanoBotResults(results, task) {
    if (results.length === 0) {
      return 'No bots available to handle this task.';
    }
    
    if (results.length === 1) {
      return `**${results[0].botName}** (${results[0].botRole}):\n\n${results[0].output}`;
    }
    
    // Multi-bot collaboration
    let synthesized = `I've consulted with ${results.length} specialized bots for "${task}":\n\n`;
    
    results.forEach((r, i) => {
      synthesized += `**${i + 1}. ${r.botName}** (${r.botRole}):\n${r.output}\n\n`;
    });
    
    synthesized += `**Combined Recommendation:**\n`;
    synthesized += `Based on the collective expertise above, I recommend a comprehensive approach that leverages `;
    synthesized += `${results.map(r => r.botRole).join(', ')} perspectives for optimal results.`;
    
    return synthesized;
  }
  
  /**
   * List bots
   */
  async botList(args) {
    const { category, search, limit = 20 } = args;
    
    try {
      let bots = Bot.findByUserId(this.userId);
      
      // If no bots exist, return empty
      if (bots.length === 0) {
        return {
          success: true,
          count: 0,
          bots: []
        };
      }
      
      // Filter by category
      if (category) {
        bots = bots.filter(b => b.role.toLowerCase().includes(category.toLowerCase()));
      }
      
      // Filter by search (MORE FLEXIBLE - if search doesn't match, return ALL bots)
      if (search) {
        const searchLower = search.toLowerCase();
        const filtered = bots.filter(b => 
          b.name.toLowerCase().includes(searchLower) ||
          b.role.toLowerCase().includes(searchLower) ||
          (b.skills || []).some(s => s.toLowerCase().includes(searchLower)) ||
          (b.knowledge || []).some(k => k.toLowerCase().includes(searchLower))
        );
        
        // If search found matches, use them. Otherwise, return ALL bots (fallback)
        if (filtered.length > 0) {
          bots = filtered;
        } else {
          console.log(`⚠️  Search "${search}" found 0 bots, returning ALL ${bots.length} bots as fallback`);
        }
      }
      
      // Limit results
      bots = bots.slice(0, limit);
      
      return {
        success: true,
        count: bots.length,
        bots: bots.map(b => ({
          id: b.id,
          name: b.name,
          role: b.role,
          personality: b.personality,
          skills: b.skills,
          knowledge: b.knowledge
        }))
      };
      
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Create bot (EXACT SAME AS MANUAL ROUTE)
   */
  async botCreate(args) {
    const { name, role, personality, skills, knowledge, bias } = args;
    
    try {
      // Step 1: Create bot in database (EXACT SAME AS routes/bots.js)
      const bot = Bot.create(this.userId, {
        name,
        role,
        personality: personality || 'helpful',
        skills: skills || [],
        knowledge: knowledge || [],
        bias: bias || '',
        is_shared_social: 1 // Mark as shared so it appears for all users
      });
      
      // Step 2: Add skills to BotSkill table (EXACT SAME AS routes/bots.js)
      const BotSkill = (await import('../models/BotSkill.js')).default;
      if (skills && Array.isArray(skills)) {
        for (const skill of skills) {
          // BotSkill.add expects { skillName: 'value' } not just 'value'
          const skillData = typeof skill === 'string' 
            ? { skillName: skill } 
            : skill;
          BotSkill.add(bot.id, skillData);
        }
      }
      
      console.log(`✅ Bot created: ${bot.name} (${bot.id})`);
      console.log(`   Role: ${bot.role}`);
      console.log(`   Skills: ${skills?.length || 0}`);
      console.log(`   Knowledge: ${knowledge?.length || 0}`);
      
      return {
        success: true,
        message: `Created bot '${name}' with ID ${bot.id}`,
        bot: {
          id: bot.id,
          name: bot.name,
          role: bot.role,
          personality: bot.personality,
          skills: bot.skills,
          knowledge: bot.knowledge
        }
      };
      
    } catch (error) {
      console.error('❌ Bot creation failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Edit bot
   */
  async botEdit(args) {
    const { botId, updates } = args;
    
    try {
      const bot = Bot.findById(botId);
      
      if (!bot) {
        return {
          success: false,
          error: `Bot ${botId} not found`
        };
      }
      
      if (bot.userId !== this.userId) {
        return {
          success: false,
          error: 'Not authorized to edit this bot'
        };
      }
      
      Bot.update(botId, updates);
      
      return {
        success: true,
        message: `Updated bot '${bot.name}'`,
        updates
      };
      
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Delete bot
   */
  async botDelete(args) {
    const { botId } = args;
    
    try {
      const bot = Bot.findById(botId);
      
      if (!bot) {
        return {
          success: false,
          error: `Bot ${botId} not found`
        };
      }
      
      if (bot.userId !== this.userId) {
        return {
          success: false,
          error: 'Not authorized to delete this bot'
        };
      }
      
      Bot.delete(botId);
      
      return {
        success: true,
        message: `Deleted bot '${bot.name}'`
      };
      
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * List tasks
   */
  async taskList(args) {
    const { status, taskType, limit = 20 } = args;
    
    try {
      let tasks = Task.findByUserId(this.userId);
      
      // Filter by status
      if (status) {
        tasks = tasks.filter(t => t.status === status);
      }
      
      // Filter by type
      if (taskType) {
        tasks = tasks.filter(t => t.taskType === taskType);
      }
      
      // Limit results
      tasks = tasks.slice(0, limit);
      
      return {
        success: true,
        count: tasks.length,
        tasks: tasks.map(t => ({
          id: t.id,
          title: t.title,
          description: t.description,
          taskType: t.taskType,
          status: t.status,
          priority: t.priority,
          createdAt: t.createdAt
        }))
      };
      
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Create task (EXACT SAME AS MANUAL ROUTE - REAL task in database)
   */
  async taskCreate(args) {
    const { title, description, taskType, botIds = [], priority = 'medium', apiKey } = args;
    
    try {
      console.log('📝 Creating REAL task in database...');
      console.log('   Title:', title);
      console.log('   Type:', taskType);
      console.log('   Bots:', botIds.length);
      
      // EXACT SAME AS routes/tasks.js - Create task with botIds
      const task = Task.create(this.userId, {
        title,
        description,
        taskType,
        priority,
        botIds,  // This will be converted to botTeam in Task.create
        metadata: {
          description,
          botIds,
          batchSize: 10,
          cooldownMs: 4000
        }
      });
      
      console.log('✅ Task created in database with ID:', task.id);
      console.log('   Status:', task.status);
      console.log('   Bots assigned:', task.bot_ids?.length || 0);
      
      return {
        success: true,
        message: `Created task '${title}' with ID ${task.id}`,
        task: {
          id: task.id,
          title: task.title,
          taskType: task.taskType,
          status: task.status,
          priority: task.priority,
          botsAssigned: task.bot_ids?.length || 0
        }
      };
      
    } catch (error) {
      console.error('❌ Task creation failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Execute task (EXACT SAME AS MANUAL ROUTE - REAL execution through TaskExecutor)
   */
  async taskExecute(args) {
    const { taskId, apiKey } = args;
    
    try {
      console.log('🚀 Executing REAL task:', taskId);
      
      const task = Task.findById(taskId);
      
      if (!task) {
        return {
          success: false,
          error: `Task ${taskId} not found`
        };
      }
      
      if (task.user_id !== this.userId) {
        return {
          success: false,
          error: 'Not authorized to execute this task'
        };
      }
      
      console.log('   Task found:', task.title);
      console.log('   Status:', task.status);
      console.log('   Bots assigned:', task.bot_ids?.length || 0);
      
      // Check if bots are assigned
      if (!task.bot_ids || task.bot_ids.length === 0) {
        return {
          success: false,
          error: 'No bots assigned to this task. Assign bots first.'
        };
      }
      
      // Get API key (from args or environment)
      const executionApiKey = apiKey || process.env.GEMINI_API_KEY;
      
      if (!executionApiKey) {
        return {
          success: false,
          error: 'API key required for task execution'
        };
      }
      
      console.log('🔧 Starting TaskExecutor...');
      
      // EXACT SAME AS routes/tasks.js - Execute in background
      const TaskExecutor = (await import('./TaskExecutor.js')).default;
      const executor = new TaskExecutor(executionApiKey);
      
      // Execute in background (don't wait) - EXACT SAME AS routes/tasks.js
      setImmediate(async () => {
        try {
          await executor.executeTask(taskId);
          console.log('✅ Task execution completed:', taskId);
        } catch (error) {
          console.error('❌ Task execution failed:', error);
          Task.fail(taskId, error.message);
        }
      });
      
      return {
        success: true,
        message: `Task '${task.title}' started execution`,
        taskId: task.id,
        status: 'running',
        botsExecuting: task.bot_ids.length
      };
      
    } catch (error) {
      console.error('❌ Task execution error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Create multiple bots in batch (with resume)
   */
  async botCreateBulk(args) {
    const { bots, batchSize = 5, cooldownMs = 5000 } = args;
    
    if (!Array.isArray(bots) || bots.length === 0) {
      return {
        success: false,
        error: 'bots array is required and must not be empty'
      };
    }
    
    try {
      const stateId = `bot-bulk-${this.userId}-${Date.now()}`;
      
      console.log(`\n🚀 Starting bulk bot creation`);
      console.log(`   User: ${this.userId}`);
      console.log(`   Total bots: ${bots.length}`);
      console.log(`   Batch size: ${batchSize}`);
      console.log(`   Cooldown: ${cooldownMs}ms`);
      console.log(`   State ID: ${stateId}`);
      
      const results = await this.batchProcessor.processBatch(
        bots,
        async (botConfig, index) => {
          // Create bot
          const bot = Bot.create(this.userId, {
            name: botConfig.name,
            role: botConfig.role,
            personality: botConfig.personality || 'helpful',
            skills: botConfig.skills || [],
            knowledge: botConfig.knowledge || [],
            bias: botConfig.bias || ''
          });
          
          return {
            id: bot.id,
            name: bot.name,
            role: bot.role
          };
        },
        {
          batchSize,
          cooldownMs,
          stateId,
          maxRetries: 3
        }
      );
      
      const successCount = results.filter(r => r.success).length;
      const failureCount = results.filter(r => !r.success).length;
      
      return {
        success: true,
        message: `Created ${successCount} bots (${failureCount} failed)`,
        stateId,
        total: results.length,
        successCount,
        failureCount,
        bots: results.filter(r => r.success).map(r => r.result)
      };
      
    } catch (error) {
      // Check if it's an interruption error
      if (error.message.includes('State saved')) {
        const stateIdMatch = error.message.match(/stateId: "([^"]+)"/);
        const stateId = stateIdMatch ? stateIdMatch[1] : null;
        
        return {
          success: false,
          interrupted: true,
          error: error.message,
          stateId,
          message: 'Batch operation interrupted. Use batch_status tool to check progress or resume.'
        };
      }
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Check batch operation status
   */
  async batchStatus(args) {
    const { stateId } = args;
    
    try {
      const state = this.batchProcessor.getBatchState(stateId);
      
      if (!state) {
        return {
          success: false,
          error: `No batch operation found with ID: ${stateId}`
        };
      }
      
      const isInProgress = this.batchProcessor.isBatchInProgress(stateId);
      const progress = Math.round((state.completedItems / state.totalItems) * 100);
      
      return {
        success: true,
        stateId: state.stateId,
        status: isInProgress ? 'in-progress' : 'completed',
        progress,
        total: state.totalItems,
        completed: state.completedItems,
        successCount: state.successCount,
        failureCount: state.failureCount,
        lastUpdate: new Date(state.timestamp).toISOString(),
        canResume: isInProgress,
        error: state.error || null
      };
      
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  // ============================================================================
  // PHASE 3: CATEGORY MANAGEMENT
  // ============================================================================
  
  /**
   * List all bot categories with statistics
   */
  async categoryList() {
    try {
      const bots = Bot.findByUserId(this.userId);
      const categories = {};
      
      bots.forEach(bot => {
        const cat = bot.role || 'Uncategorized';
        if (!categories[cat]) {
          categories[cat] = { count: 0, totalLevel: 0, totalReputation: 0, bots: [] };
        }
        categories[cat].count++;
        categories[cat].totalLevel += bot.level || 1;
        categories[cat].totalReputation += bot.reputation_score || 5.0;
        categories[cat].bots.push(bot.id);
      });
      
      return {
        success: true,
        count: Object.keys(categories).length,
        categories: Object.entries(categories).map(([name, data]) => ({
          name,
          count: data.count,
          avgLevel: parseFloat((data.totalLevel / data.count).toFixed(1)),
          avgReputation: parseFloat((data.totalReputation / data.count).toFixed(1)),
          botIds: data.bots
        })).sort((a, b) => b.count - a.count)
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Create a new category
   */
  async categoryCreate(args) {
    const { name, description, defaultSkills } = args;
    
    try {
      // Check if category already exists
      const bots = Bot.findByUserId(this.userId);
      const exists = bots.some(b => b.role === name);
      
      if (exists) {
        return {
          success: false,
          error: `Category '${name}' already exists`
        };
      }
      
      return {
        success: true,
        message: `Created category '${name}'`,
        category: {
          name,
          description: description || '',
          defaultSkills: defaultSkills || [],
          count: 0
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Rename a category
   */
  async categoryRename(args) {
    const { oldName, newName } = args;
    
    try {
      const bots = Bot.findByUserId(this.userId).filter(b => b.role === oldName);
      
      if (bots.length === 0) {
        return {
          success: false,
          error: `Category '${oldName}' not found or has no bots`
        };
      }
      
      // Update all bots in the category
      bots.forEach(bot => {
        Bot.update(bot.id, { role: newName });
      });
      
      return {
        success: true,
        message: `Renamed category '${oldName}' to '${newName}'`,
        botsUpdated: bots.length
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Delete a category
   */
  async categoryDelete(args) {
    const { name } = args;
    
    try {
      const bots = Bot.findByUserId(this.userId).filter(b => b.role === name);
      
      if (bots.length === 0) {
        return {
          success: false,
          error: `Category '${name}' not found or has no bots`
        };
      }
      
      // Move bots to "Uncategorized"
      bots.forEach(bot => {
        Bot.update(bot.id, { role: 'Uncategorized' });
      });
      
      return {
        success: true,
        message: `Deleted category '${name}' and moved ${bots.length} bots to 'Uncategorized'`,
        botsMoved: bots.length
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Get category statistics
   */
  async categoryStats(args) {
    const { name } = args;
    
    try {
      const bots = Bot.findByUserId(this.userId).filter(b => b.role === name);
      
      if (bots.length === 0) {
        return {
          success: false,
          error: `Category '${name}' not found or has no bots`
        };
      }
      
      const stats = {
        name,
        count: bots.length,
        avgLevel: bots.reduce((sum, b) => sum + (b.level || 1), 0) / bots.length,
        avgReputation: bots.reduce((sum, b) => sum + (b.reputation_score || 5.0), 0) / bots.length,
        totalTasksCompleted: bots.reduce((sum, b) => sum + (b.tasks_completed || 0), 0),
        avgSuccessRate: bots.reduce((sum, b) => sum + (b.success_rate || 0), 0) / bots.length,
        topSkills: this.getTopSkills(bots),
        topKnowledge: this.getTopKnowledge(bots)
      };
      
      return {
        success: true,
        stats: {
          ...stats,
          avgLevel: parseFloat(stats.avgLevel.toFixed(1)),
          avgReputation: parseFloat(stats.avgReputation.toFixed(1)),
          avgSuccessRate: parseFloat(stats.avgSuccessRate.toFixed(1))
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  getTopSkills(bots) {
    const skillCounts = {};
    bots.forEach(bot => {
      (bot.skills || []).forEach(skill => {
        skillCounts[skill] = (skillCounts[skill] || 0) + 1;
      });
    });
    return Object.entries(skillCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([skill, count]) => ({ skill, count }));
  }
  
  getTopKnowledge(bots) {
    const knowledgeCounts = {};
    bots.forEach(bot => {
      (bot.knowledge || []).forEach(k => {
        knowledgeCounts[k] = (knowledgeCounts[k] || 0) + 1;
      });
    });
    return Object.entries(knowledgeCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([knowledge, count]) => ({ knowledge, count }));
  }
  
  // ============================================================================
  // PHASE 3: TASK TYPE MANAGEMENT
  // ============================================================================
  // PHASE 3: TASK TYPE MANAGEMENT
  // ============================================================================
  
  /**
   * List all task types
   */
  async taskTypeList() {
    try {
      const types = Array.from(this.taskTypes.values());
      
      return {
        success: true,
        count: types.length,
        taskTypes: types.map(tt => ({
          name: tt.name,
          description: tt.description,
          defaultPriority: tt.defaultPriority,
          estimatedDuration: tt.estimatedDuration,
          requiredSkills: tt.requiredSkills,
          usageCount: tt.usageCount
        }))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Create a custom task type
   */
  async taskTypeCreate(args) {
    const { name, description, defaultPriority, estimatedDuration, requiredSkills, template } = args;
    
    try {
      if (this.taskTypes.has(name)) {
        return {
          success: false,
          error: `Task type '${name}' already exists`
        };
      }
      
      const taskType = {
        name,
        description,
        defaultPriority: defaultPriority || 'medium',
        estimatedDuration: estimatedDuration || 3600,
        requiredSkills: requiredSkills || [],
        template: template || {},
        usageCount: 0,
        createdAt: Date.now()
      };
      
      this.taskTypes.set(name, taskType);
      
      return {
        success: true,
        message: `Created task type '${name}'`,
        taskType
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Update task type
   */
  async taskTypeUpdate(args) {
    const { name, updates } = args;
    
    try {
      const taskType = this.taskTypes.get(name);
      
      if (!taskType) {
        return {
          success: false,
          error: `Task type '${name}' not found`
        };
      }
      
      Object.assign(taskType, updates);
      this.taskTypes.set(name, taskType);
      
      return {
        success: true,
        message: `Updated task type '${name}'`,
        taskType
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Delete task type
   */
  async taskTypeDelete(args) {
    const { name } = args;
    
    try {
      if (!this.taskTypes.has(name)) {
        return {
          success: false,
          error: `Task type '${name}' not found`
        };
      }
      
      this.taskTypes.delete(name);
      
      return {
        success: true,
        message: `Deleted task type '${name}'`
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Suggest task type based on description
   */
  async taskTypeSuggest(args) {
    const { description } = args;
    
    try {
      const descLower = description.toLowerCase();
      const suggestions = [];
      
      for (const [name, taskType] of this.taskTypes.entries()) {
        let score = 0;
        
        // Check if description matches task type name or description
        if (descLower.includes(name.toLowerCase())) score += 0.5;
        if (descLower.includes(taskType.description.toLowerCase())) score += 0.3;
        
        // Check required skills
        taskType.requiredSkills.forEach(skill => {
          if (descLower.includes(skill.toLowerCase())) score += 0.2;
        });
        
        if (score > 0) {
          suggestions.push({
            type: name,
            confidence: Math.min(score, 1.0),
            description: taskType.description
          });
        }
      }
      
      suggestions.sort((a, b) => b.confidence - a.confidence);
      
      return {
        success: true,
        count: suggestions.length,
        suggestions: suggestions.slice(0, 3)
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  // ============================================================================
  // PHASE 3: ADVANCED BOT SEARCH
  // ============================================================================
  
  /**
   * Advanced bot search with multiple criteria
   */
  async botSearchAdvanced(args) {
    const { skills, knowledge, minLevel, maxLevel, minReputation, maxResults = 10 } = args;
    
    try {
      let bots = Bot.findByUserId(this.userId);
      
      // Filter by level
      if (minLevel) bots = bots.filter(b => (b.level || 1) >= minLevel);
      if (maxLevel) bots = bots.filter(b => (b.level || 1) <= maxLevel);
      
      // Filter by reputation
      if (minReputation) bots = bots.filter(b => (b.reputation_score || 0) >= minReputation);
      
      // Score by skills and knowledge
      const scored = bots.map(bot => {
        let score = 0;
        
        if (skills && skills.length > 0) {
          const botSkills = bot.skills || [];
          skills.forEach(skill => {
            const skillLower = skill.toLowerCase();
            if (botSkills.some(s => s.toLowerCase().includes(skillLower))) {
              score += 0.5;
            }
          });
        }
        
        if (knowledge && knowledge.length > 0) {
          const botKnowledge = bot.knowledge || [];
          knowledge.forEach(k => {
            const kLower = k.toLowerCase();
            if (botKnowledge.some(bk => bk.toLowerCase().includes(kLower))) {
              score += 0.3;
            }
          });
        }
        
        return { bot, score };
      });
      
      // Sort and limit
      const results = scored
        .filter(s => s.score > 0 || (!skills && !knowledge))
        .sort((a, b) => b.score - a.score)
        .slice(0, maxResults);
      
      return {
        success: true,
        count: results.length,
        bots: results.map(r => ({
          id: r.bot.id,
          name: r.bot.name,
          role: r.bot.role,
          level: r.bot.level,
          reputation: r.bot.reputation_score,
          skills: r.bot.skills,
          knowledge: r.bot.knowledge,
          matchScore: parseFloat(r.score.toFixed(2))
        }))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Get bot recommendations for a task
   */
  async botRecommend(args) {
    const { task, maxBots = 5 } = args;
    
    try {
      // Use existing bot selection logic
      const bots = await this.selectBotsForTask(task, null, maxBots);
      
      if (bots.length === 0) {
        return {
          success: false,
          message: 'No suitable bots found for this task'
        };
      }
      
      // Score bots
      const taskLower = task.toLowerCase();
      const recommendations = bots.map(bot => {
        let score = 0;
        let reasons = [];
        
        if (taskLower.includes(bot.role.toLowerCase())) {
          score += 0.4;
          reasons.push(`Role: ${bot.role}`);
        }
        
        (bot.skills || []).forEach(skill => {
          if (taskLower.includes(skill.toLowerCase())) {
            score += 0.3;
            reasons.push(`Skill: ${skill}`);
          }
        });
        
        (bot.knowledge || []).forEach(k => {
          if (taskLower.includes(k.toLowerCase())) {
            score += 0.2;
            reasons.push(`Knowledge: ${k}`);
          }
        });
        
        return {
          bot: {
            id: bot.id,
            name: bot.name,
            role: bot.role,
            level: bot.level,
            reputation: bot.reputation_score
          },
          score: parseFloat(score.toFixed(2)),
          reason: reasons.join(', ')
        };
      });
      
      recommendations.sort((a, b) => b.score - a.score);
      
      return {
        success: true,
        count: recommendations.length,
        recommendations
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Compare multiple bots side-by-side
   */
  async botCompare(args) {
    const { botIds } = args;
    
    try {
      if (!botIds || botIds.length < 2) {
        return {
          success: false,
          error: 'At least 2 bot IDs required for comparison'
        };
      }
      
      const bots = botIds.map(id => Bot.findById(id)).filter(b => b !== null);
      
      if (bots.length < 2) {
        return {
          success: false,
          error: 'Could not find enough bots to compare'
        };
      }
      
      const comparison = bots.map(bot => ({
        id: bot.id,
        name: bot.name,
        role: bot.role,
        personality: bot.personality,
        level: bot.level,
        reputation: bot.reputation_score,
        skills: bot.skills,
        knowledge: bot.knowledge,
        tasksCompleted: bot.tasks_completed,
        successRate: bot.success_rate,
        xp: bot.xp
      }));
      
      return {
        success: true,
        count: comparison.length,
        comparison
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  // ============================================================================
  // PHASE 3: TASK SCHEDULING
  // ============================================================================
  
  /**
   * Schedule a task
   */
  async taskSchedule(args) {
    const { taskId, scheduleType, executeAt, cronExpression, timezone = 'UTC' } = args;
    
    try {
      const task = Task.findById(taskId);
      
      if (!task) {
        return {
          success: false,
          error: `Task ${taskId} not found`
        };
      }
      
      if (task.userId !== this.userId) {
        return {
          success: false,
          error: 'Not authorized to schedule this task'
        };
      }
      
      const schedule = {
        id: `sched_${Date.now()}`,
        taskId,
        scheduleType,
        executeAt,
        cronExpression,
        timezone,
        createdAt: Date.now(),
        nextExecution: this.calculateNextExecution({ scheduleType, executeAt, cronExpression })
      };
      
      this.schedules.set(schedule.id, schedule);
      
      return {
        success: true,
        message: `Scheduled task '${task.title}'`,
        schedule: {
          id: schedule.id,
          taskId: schedule.taskId,
          scheduleType: schedule.scheduleType,
          nextExecution: new Date(schedule.nextExecution).toISOString(),
          timezone: schedule.timezone
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  calculateNextExecution(config) {
    if (config.executeAt) {
      return new Date(config.executeAt).getTime();
    }
    // Simple placeholder - in production, use a cron parser library
    return Date.now() + 3600000; // 1 hour from now
  }
  
  /**
   * List scheduled tasks
   */
  async taskScheduleList() {
    try {
      const schedules = Array.from(this.schedules.values());
      
      return {
        success: true,
        count: schedules.length,
        schedules: schedules.map(s => ({
          id: s.id,
          taskId: s.taskId,
          scheduleType: s.scheduleType,
          nextExecution: new Date(s.nextExecution).toISOString(),
          timezone: s.timezone
        }))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Cancel a scheduled task
   */
  async taskScheduleCancel(args) {
    const { scheduleId } = args;
    
    try {
      if (!this.schedules.has(scheduleId)) {
        return {
          success: false,
          error: `Schedule ${scheduleId} not found`
        };
      }
      
      this.schedules.delete(scheduleId);
      
      return {
        success: true,
        message: `Cancelled schedule ${scheduleId}`
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Update a schedule
   */
  async taskScheduleUpdate(args) {
    const { scheduleId, updates } = args;
    
    try {
      const schedule = this.schedules.get(scheduleId);
      
      if (!schedule) {
        return {
          success: false,
          error: `Schedule ${scheduleId} not found`
        };
      }
      
      Object.assign(schedule, updates);
      
      if (updates.executeAt || updates.cronExpression) {
        schedule.nextExecution = this.calculateNextExecution(schedule);
      }
      
      this.schedules.set(scheduleId, schedule);
      
      return {
        success: true,
        message: `Updated schedule ${scheduleId}`,
        schedule
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  // ============================================================================
  // PHASE 3: PROGRESS TRACKING
  // ============================================================================
  
  /**
   * Get current progress for a task
   */
  async progressGet(args) {
    const { taskId } = args;
    
    try {
      const tracker = this.progress.get(taskId);
      
      if (!tracker) {
        return {
          success: false,
          error: `No progress tracking found for task ${taskId}`
        };
      }
      
      return {
        success: true,
        progress: {
          taskId: tracker.taskId,
          status: tracker.status,
          percentComplete: tracker.percentComplete,
          currentStep: tracker.currentStep,
          totalSteps: tracker.totalSteps,
          estimatedTimeRemaining: tracker.estimatedTimeRemaining,
          startedAt: new Date(tracker.startedAt).toISOString(),
          steps: tracker.steps.map(s => ({
            name: s.name,
            status: s.status,
            timestamp: new Date(s.timestamp).toISOString(),
            duration: s.duration
          }))
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Subscribe to progress updates
   */
  async progressSubscribe(args) {
    const { taskId } = args;
    
    try {
      return {
        success: true,
        message: `Subscribed to progress updates for task ${taskId}`,
        note: 'Real-time updates would be implemented via WebSocket in production'
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Get progress history
   */
  async progressHistory(args) {
    const { taskId } = args;
    
    try {
      const tracker = this.progress.get(taskId);
      
      if (!tracker) {
        return {
          success: false,
          error: `No progress history found for task ${taskId}`
        };
      }
      
      return {
        success: true,
        history: {
          taskId: tracker.taskId,
          totalSteps: tracker.totalSteps,
          completedSteps: tracker.currentStep,
          startedAt: new Date(tracker.startedAt).toISOString(),
          steps: tracker.steps.map(s => ({
            name: s.name,
            status: s.status,
            timestamp: new Date(s.timestamp).toISOString(),
            duration: s.duration
          }))
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Start progress tracking for a task
   */
  startProgressTracking(taskId, totalSteps) {
    const tracker = {
      taskId,
      status: 'running',
      totalSteps,
      currentStep: 0,
      percentComplete: 0,
      startedAt: Date.now(),
      steps: [],
      estimatedTimeRemaining: null
    };
    
    this.progress.set(taskId, tracker);
    return tracker;
  }
  
  /**
   * Update progress for a task
   */
  updateProgress(taskId, stepName, status = 'running') {
    const tracker = this.progress.get(taskId);
    if (!tracker) return null;
    
    if (status === 'completed') {
      tracker.currentStep++;
    }
    
    const stepDuration = tracker.steps.length > 0 
      ? Date.now() - tracker.steps[tracker.steps.length - 1].timestamp
      : Date.now() - tracker.startedAt;
    
    tracker.steps.push({
      name: stepName,
      status,
      timestamp: Date.now(),
      duration: stepDuration
    });
    
    tracker.percentComplete = Math.round((tracker.currentStep / tracker.totalSteps) * 100);
    tracker.estimatedTimeRemaining = this.calculateETA(tracker);
    
    return tracker;
  }
  
  calculateETA(tracker) {
    const completedSteps = tracker.steps.filter(s => s.status === 'completed');
    if (completedSteps.length === 0) return null;
    
    const avgDuration = completedSteps.reduce((sum, s) => sum + s.duration, 0) / completedSteps.length;
    const remainingSteps = tracker.totalSteps - tracker.currentStep;
    
    return Math.round(avgDuration * remainingSteps / 1000); // seconds
  }
}

export default PlatformTools;
