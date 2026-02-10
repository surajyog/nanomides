/**
 * ActionProtocol - OpenClaw-style action protocol
 * 
 * Enforces strict JSON-only responses with schema validation
 * One action per LLM call, tight perception loop
 */

class ActionProtocol {
  constructor() {
    // Define allowed actions (OpenClaw pattern: enum-limited)
    this.ALLOWED_ACTIONS = {
      // Bot actions
      BOT_CREATE: 'bot_create',
      BOT_LIST: 'bot_list',
      BOT_EDIT: 'bot_edit',
      BOT_DELETE: 'bot_delete',
      
      // Task actions
      TASK_CREATE: 'task_create',
      TASK_LIST: 'task_list',
      TASK_EXECUTE: 'task_execute',
      
      // Category actions
      CATEGORY_LIST: 'category_list',
      CATEGORY_CREATE: 'category_create',
      
      // Response action (when no tool needed)
      RESPOND: 'respond'
    };
    
    // Action schemas (strict validation)
    this.ACTION_SCHEMAS = {
      bot_create: {
        required: ['name', 'role'],
        optional: ['skills', 'knowledge', 'personality', 'category']
      },
      bot_list: {
        required: [],
        optional: ['category', 'limit']
      },
      task_create: {
        required: ['title', 'description'],
        optional: ['botIds', 'priority', 'type']
      },
      task_list: {
        required: [],
        optional: ['status', 'limit']
      },
      category_list: {
        required: [],
        optional: []
      },
      respond: {
        required: ['message'],
        optional: []
      }
    };
  }
  
  /**
   * Get simplified tool definitions for Gemini (OpenClaw pattern)
   */
  getToolDefinitions() {
    return [
      {
        name: 'execute_action',
        description: 'Execute ONE action. You MUST respond with a single action in JSON format. Available actions: bot_create, bot_list, bot_edit, bot_delete, task_create, task_list, task_execute, category_list, category_create, respond.',
        parameters: {
          type: 'object',
          properties: {
            thought: {
              type: 'string',
              description: 'Brief explanation of why this action is needed'
            },
            action: {
              type: 'string',
              description: 'Action type (bot_create, bot_list, task_create, task_list, category_list, respond)',
              enum: Object.values(this.ALLOWED_ACTIONS)
            },
            parameters: {
              type: 'object',
              description: 'Action parameters as key-value pairs'
            }
          },
          required: ['thought', 'action', 'parameters']
        }
      }
    ];
  }
  
  /**
   * Validate action response (OpenClaw pattern: strict validation)
   */
  validateAction(actionResponse) {
    // Check structure
    if (!actionResponse || typeof actionResponse !== 'object') {
      return { valid: false, error: 'Action must be an object' };
    }
    
    const { thought, action, parameters } = actionResponse;
    
    // Validate required fields
    if (!thought || typeof thought !== 'string') {
      return { valid: false, error: 'Missing or invalid "thought" field' };
    }
    
    if (!action || typeof action !== 'string') {
      return { valid: false, error: 'Missing or invalid "action" field' };
    }
    
    // Validate action is allowed
    if (!Object.values(this.ALLOWED_ACTIONS).includes(action)) {
      return { 
        valid: false, 
        error: `Unknown action "${action}". Allowed: ${Object.values(this.ALLOWED_ACTIONS).join(', ')}` 
      };
    }
    
    // Validate parameters
    if (!parameters || typeof parameters !== 'object') {
      return { valid: false, error: 'Missing or invalid "parameters" field' };
    }
    
    // Validate action-specific schema
    const schema = this.ACTION_SCHEMAS[action];
    if (schema) {
      // Check required fields
      for (const field of schema.required) {
        if (!(field in parameters)) {
          return { valid: false, error: `Missing required parameter "${field}" for action "${action}"` };
        }
      }
    }
    
    return { valid: true, action: { thought, action, parameters } };
  }
  
  /**
   * Build action prompt (OpenClaw pattern: enforce JSON response)
   */
  buildActionPrompt(userMessage, context = {}) {
    const { lastAction, lastResult } = context;
    
    // OpenClaw pattern: FORCE tool use by making it the ONLY way to respond
    let prompt = `CRITICAL: You MUST call the execute_action tool. DO NOT respond with text.

USER REQUEST: ${userMessage}`;
    
    if (lastAction && lastResult) {
      prompt += `\n\nPREVIOUS ACTION: ${lastAction}
RESULT: ${JSON.stringify(lastResult).substring(0, 300)}`;
    }
    
    prompt += `\n\nYou MUST call execute_action tool with:
- thought: brief explanation
- action: one of (bot_create, bot_list, task_create, task_list, category_list, respond)
- parameters: object with required fields

CALL THE TOOL NOW. Do not respond with text.`;
    
    return prompt;
  }
  
  /**
   * Parse LLM response and extract action (OpenClaw pattern: strict parsing)
   */
  parseResponse(llmResponse) {
    try {
      // Try to parse as JSON
      const parsed = JSON.parse(llmResponse);
      return this.validateAction(parsed);
    } catch (error) {
      // Try to extract JSON from text
      const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          return this.validateAction(parsed);
        } catch (e) {
          return { valid: false, error: 'Could not parse JSON from response' };
        }
      }
      
      return { valid: false, error: 'Response is not valid JSON' };
    }
  }
}

export default ActionProtocol;
