/**
 * ActionPlanner - The BRAIN that decides what to do
 * 
 * OpenClaw Pattern:
 * - Takes user intent
 * - Breaks it into atomic actions
 * - Returns action plan for Operator to execute
 * 
 * NO LLM FUNCTION CALLING - Just text analysis
 */

class ActionPlanner {
  constructor() {
    this.actionKeywords = {
      // Bot creation keywords
      bot_create: ['create bot', 'make bot', 'new bot', 'add bot', 'generate bot'],
      bot_list: ['list bots', 'show bots', 'my bots', 'all bots', 'get bots'],
      bot_edit: ['edit bot', 'update bot', 'modify bot', 'change bot'],
      bot_delete: ['delete bot', 'remove bot', 'kill bot'],
      
      // Task keywords
      task_create: ['create task', 'make task', 'new task', 'add task', 'assign task', 'give task'],
      task_list: ['list tasks', 'show tasks', 'my tasks', 'all tasks', 'get tasks'],
      task_execute: ['execute task', 'run task', 'do task', 'perform task'],
      
      // Category keywords
      category_list: ['list categories', 'show categories', 'what categories', 'available categories'],
      category_create: ['create category', 'new category', 'add category']
    };
  }
  
  /**
   * Analyze user intent and create action plan
   * Returns: [{ action, parameters, reasoning }]
   */
  planActions(userMessage) {
    const message = userMessage.toLowerCase();
    const plan = [];
    
    // Detect intent
    const intent = this.detectIntent(message);
    
    console.log(`🧠 PLANNER: Detected intent:`, intent);
    
    // Create action plan based on intent
    switch (intent.primary) {
      case 'create_bots_and_tasks':
        // Multi-step: list bots → create tasks
        plan.push({
          action: 'bot_list',
          parameters: {},
          reasoning: 'Need to see available bots first'
        });
        plan.push({
          action: 'task_create',
          parameters: this.extractTaskParameters(message),
          reasoning: 'Create task for the bots'
        });
        break;
      
      case 'create_task':
        plan.push({
          action: 'bot_list',
          parameters: {},
          reasoning: 'Get bots to assign task to'
        });
        plan.push({
          action: 'task_create',
          parameters: this.extractTaskParameters(message),
          reasoning: 'Create the task'
        });
        break;
      
      case 'create_bot':
        plan.push({
          action: 'bot_create',
          parameters: this.extractBotParameters(message),
          reasoning: 'Create new bot'
        });
        break;
      
      case 'list_bots':
        plan.push({
          action: 'bot_list',
          parameters: {},
          reasoning: 'List all bots'
        });
        break;
      
      case 'list_tasks':
        plan.push({
          action: 'task_list',
          parameters: {},
          reasoning: 'List all tasks'
        });
        break;
      
      default:
        // Default: try to help
        plan.push({
          action: 'bot_list',
          parameters: {},
          reasoning: 'Show available bots'
        });
    }
    
    return plan;
  }
  
  /**
   * Detect user intent from message
   */
  detectIntent(message) {
    // Check for task creation with bots
    if ((message.includes('task') || message.includes('assign')) && 
        (message.includes('bot') || message.includes('science') || message.includes('research'))) {
      return { primary: 'create_task', confidence: 0.9 };
    }
    
    // Check for bot creation
    if (message.includes('create') && message.includes('bot')) {
      return { primary: 'create_bot', confidence: 0.9 };
    }
    
    // Check for listing
    if (message.includes('list') || message.includes('show')) {
      if (message.includes('bot')) {
        return { primary: 'list_bots', confidence: 0.8 };
      }
      if (message.includes('task')) {
        return { primary: 'list_tasks', confidence: 0.8 };
      }
    }
    
    // Default
    return { primary: 'unknown', confidence: 0.3 };
  }
  
  /**
   * Extract task parameters from message
   */
  extractTaskParameters(message) {
    // Extract topic/description
    let description = 'Research task';
    
    if (message.includes('cancer')) {
      description = 'Cancer treatment research and analysis';
    } else if (message.includes('research')) {
      description = 'Scientific research task';
    }
    
    return {
      title: 'Research Task',
      description,
      priority: 'high',
      type: 'research'
    };
  }
  
  /**
   * Extract bot parameters from message
   */
  extractBotParameters(message) {
    return {
      name: 'New Bot',
      role: 'Research Assistant',
      skills: ['research', 'analysis'],
      knowledge: ['scientific research'],
      personality: 'analytical and thorough'
    };
  }
}

export default ActionPlanner;
