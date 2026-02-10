import { GoogleGenAI } from '@google/genai';
import Task from '../models/Task.js';
import Bot from '../models/Bot.js';
import { CONFIG } from '../../config.js';

class TaskExecutor {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.ai = new GoogleGenAI({ apiKey });
  }
  
  // Execute task with bot team (PRESERVES EXISTING BATCH SYSTEM)
  async executeTask(taskId, onProgress) {
    const task = Task.findById(taskId);
    if (!task) throw new Error('Task not found');
    
    // Start task
    Task.start(taskId);
    
    try {
      const result = await this.processTask(task, onProgress);
      
      // Complete task
      Task.complete(taskId, result);
      
      // Update bot stats
      for (const bot of task.botTeam) {
        Bot.updateStats(bot.botId, {
          tokensUsed: bot.tokensUsed || 0,
          success: true,
          xpGained: 100
        });
      }
      
      return result;
    } catch (error) {
      Task.fail(taskId, error.message);
      throw error;
    }
  }
  
  // Process task based on type
  async processTask(task, onProgress) {
    // Check if it's a content creation task
    const contentTaskTypes = [
      'blog-post', 'default-blog-post', 'social-media-post', 'social-media-campaign',
      'article', 'copywriting', 'content-writing'
    ];
    
    if (contentTaskTypes.includes(task.task_type)) {
      // Use ContentCreationExecutor for content tasks
      const ContentCreationExecutor = (await import('./ContentCreationExecutor.js')).default;
      const contentExecutor = new ContentCreationExecutor(this.apiKey);
      return await contentExecutor.executeContentTask(task.id, onProgress);
    }
    
    // Regular task execution
    switch (task.task_type) {
      case 'review':
        return await this.executeReview(task, onProgress);
      case 'research':
        return await this.executeResearch(task, onProgress);
      case 'debate':
        return await this.executeDebate(task, onProgress);
      case 'analysis':
        return await this.executeAnalysis(task, onProgress);
      default:
        return await this.executeGeneric(task, onProgress);
    }
  }
  
  // Execute review task (EXISTING SYSTEM - PRESERVED)
  async executeReview(task, onProgress) {
    const { postContent, batchSize = 10, cooldownMs = 3000, temperature = 0.4 } = task.metadata;
    const bots = task.botTeam.map(tb => Bot.findById(tb.botId));
    
    const allReviews = [];
    const batches = [];
    
    // Split into batches (PRESERVE EXISTING LOGIC)
    for (let i = 0; i < bots.length; i += batchSize) {
      batches.push(bots.slice(i, i + batchSize));
    }
    
    onProgress?.({ type: 'start', totalBatches: batches.length, totalBots: bots.length });
    
    // Process each batch (PRESERVE EXISTING LOGIC)
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const batchNum = i + 1;
      
      onProgress?.({ type: 'batch-start', batchNum, totalBatches: batches.length, botsInBatch: batch.length });
      
      try {
        const botDescriptions = batch.map(b => 
          `Bot ${b.id}: ${b.name} (${b.role}) - Personality: ${b.personality}, Focus: ${b.bias || 'general'}, Confidence: ${b.confidence}`
        ).join('\n');
        
        const tools = [{ googleSearch: {} }];
        const config = {
          thinkingConfig: { thinkingLevel: CONFIG.THINKING_LEVEL },
          tools,
          temperature: temperature || 0.4,
          maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS_REVIEW,
          responseMimeType: 'application/json',
        };
        
        const contents = [{
          role: 'user',
          parts: [{
            text: `You are simulating ${batch.length} independent AI bots reviewing a post.

BOTS:
${botDescriptions}

POST TO REVIEW:
${postContent}

Each bot must independently review this post based on their role, personality, and focus area.

Output ONLY a valid JSON array with ${batch.length} objects, one per bot:
[
  {
    "botId": "${batch[0].id}",
    "botName": "${batch[0].name}",
    "role": "${batch[0].role}",
    "review": "Brief review in 1-2 sentences",
    "score": 8,
    "sentiment": "positive",
    "keyPoints": ["point1", "point2"],
    "suggestions": "One brief suggestion"
  }
]

CRITICAL: 
- Output ONLY the JSON array, nothing else
- No markdown, no explanations, no extra text
- Keep reviews SHORT (1-2 sentences max)
- Each review must be unique and independent
- Ensure all JSON is properly closed with brackets`,
          }],
        }];
        
        const response = await this.ai.models.generateContent({
          model: CONFIG.MODEL,
          config,
          contents,
        });
        
        if (!response.candidates || !response.candidates[0]) {
          throw new Error('No response from Gemini API');
        }
        
        const candidate = response.candidates[0];
        if (!candidate.content || !candidate.content.parts || !candidate.content.parts[0]) {
          throw new Error('Invalid response structure from Gemini');
        }
        
        const text = candidate.content.parts[0].text;
        let cleanedText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        
        const jsonMatch = cleanedText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
          throw new Error('No JSON array found in response');
        }
        
        const reviews = JSON.parse(jsonMatch[0]);
        allReviews.push(...reviews);
        
        // Update task progress
        Task.update(task.id, {
          tokens_used: task.tokens_used + (CONFIG.MAX_OUTPUT_TOKENS_REVIEW * batch.length),
          cost_incurred: task.cost_incurred + ((CONFIG.MAX_OUTPUT_TOKENS_REVIEW * batch.length) * 0.0001)
        });
        
        onProgress?.({ type: 'batch-complete', batchNum, reviews: reviews.length });
      } catch (error) {
        console.error(`[Batch ${batchNum}] Error:`, error.message);
        onProgress?.({ type: 'batch-error', batchNum, error: error.message });
      }
      
      // Cooldown between batches (PRESERVE EXISTING LOGIC)
      if (i < batches.length - 1) {
        onProgress?.({ type: 'cooldown', ms: cooldownMs });
        await this.wait(cooldownMs);
      }
    }
    
    onProgress?.({ type: 'generating-summary', totalReviews: allReviews.length });
    
    if (allReviews.length === 0) {
      throw new Error('No reviews were successfully generated');
    }
    
    // Generate summary
    const summary = await this.generateSummary(allReviews, postContent);
    
    onProgress?.({ type: 'complete', reviews: allReviews, summary });
    
    return {
      reviews: allReviews,
      summary,
      stats: {
        totalBots: bots.length,
        successfulReviews: allReviews.length,
        avgScore: (allReviews.reduce((sum, r) => sum + r.score, 0) / allReviews.length).toFixed(2)
      }
    };
  }
  
  // Execute research task
  async executeResearch(task, onProgress) {
    // Similar to review but focused on research
    // Implementation here...
    return { message: 'Research task completed' };
  }
  
  // Execute debate task
  async executeDebate(task, onProgress) {
    // Bots debate with each other
    // Implementation here...
    return { message: 'Debate task completed' };
  }
  
  // Execute analysis task
  async executeAnalysis(task, onProgress) {
    // Bots analyze data
    // Implementation here...
    return { message: 'Analysis task completed' };
  }
  
  // Execute generic task
  async executeGeneric(task, onProgress) {
    const config = task.config || {};
    const description = config.description || task.description;
    const botIds = config.botIds || task.bot_ids || [];
    const BATCH_SIZE = config.batchSize || task.batchSize || 10;
    const COOLDOWN_MS = config.cooldownMs || task.cooldownMs || 4000;
    const images = config.images || [];
    
    console.log('📋 Task Config:', {
      batchSize: BATCH_SIZE,
      cooldownMs: COOLDOWN_MS,
      botIds: botIds.length,
      images: images.length,
      config: config
    });
    
    if (!description) {
      throw new Error('Task description is required');
    }
    
    if (botIds.length === 0) {
      throw new Error('No bots assigned to task');
    }
    
    // Get bots
    const bots = botIds.map(id => Bot.findById(id)).filter(Boolean);
    
    if (bots.length === 0) {
      throw new Error('No valid bots found');
    }
    
    // BATCH PROCESSING with user-defined settings
    const batches = [];
    for (let i = 0; i < bots.length; i += BATCH_SIZE) {
      batches.push(bots.slice(i, i + BATCH_SIZE));
    }
    
    console.log(`⚙️  Task settings: ${BATCH_SIZE} bots/batch, ${COOLDOWN_MS}ms cooldown`);
    console.log(`📊 Processing ${bots.length} bots in ${batches.length} batches`);
    if (images.length > 0) {
      console.log(`🖼️  ${images.length} images attached to task`);
    }
    
    onProgress?.({ type: 'start', totalBots: bots.length, totalBatches: batches.length, batchSize: BATCH_SIZE, cooldownMs: COOLDOWN_MS, images: images.length });
    
    const botResponses = [];
    
    // Process each batch
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      
      console.log(`\n🔄 Batch ${batchIndex + 1}/${batches.length}: Processing ${batch.length} bots...`);
      
      onProgress?.({ 
        type: 'batch-start', 
        batchIndex: batchIndex + 1, 
        totalBatches: batches.length,
        botsInBatch: batch.length 
      });
      
      // Process all bots in batch together (single API call)
      try {
        const botDescriptions = batch.map(b => 
          `${b.name} (${b.role}): ${b.personality} personality, expertise in ${JSON.stringify(b.knowledge)}, focus on ${b.bias || 'general'}`
        ).join('\n');
        
        const tools = [{ googleSearch: {} }];
        const apiConfig = {
          thinkingConfig: { thinkingLevel: 'HIGH' },
          tools,
          temperature: 0.4,
          maxOutputTokens: 4096,
        };
        
        // Build content parts (text + images)
        const parts = [];
        
        // Add text prompt
        const textPrompt = `You are simulating ${batch.length} independent AI bots working on a task.

BOTS:
${botDescriptions}

TASK: ${description}

${images.length > 0 ? `\n📸 IMAGES PROVIDED: ${images.length} image(s) are attached. Analyze them carefully and incorporate visual insights into your responses.\n` : ''}

Each bot must provide their independent response based on their role and expertise${images.length > 0 ? ' and the provided images' : ''}.

Output ONLY a valid JSON array with ${batch.length} objects:
[
  {
    "bot_name": "${batch[0].name}",
    "bot_role": "${batch[0].role}",
    "response": "Bot's detailed response to the task${images.length > 0 ? ' including analysis of the images' : ''}"
  }
]

CRITICAL: Output ONLY the JSON array, no markdown, no extra text.`;
        
        parts.push({ text: textPrompt });
        
        // Add images if provided
        if (images.length > 0) {
          for (const image of images) {
            // Convert base64 data URL to inline data format for Gemini
            const base64Data = image.data.split(',')[1]; // Remove data:image/xxx;base64, prefix
            const mimeType = image.type || 'image/jpeg';
            
            parts.push({
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            });
          }
          console.log(`🖼️  Added ${images.length} images to API request`);
        }
        
        const contents = [{
          role: 'user',
          parts: parts
        }];
        
        console.log(`🤖 Calling Gemini API for batch ${batchIndex + 1}${images.length > 0 ? ` with ${images.length} images` : ''}...`);
        
        const response = await this.ai.models.generateContent({
          model: 'gemini-3-pro-preview',
          config: apiConfig,
          contents,
        });
        
        console.log(`✅ Gemini API response received for batch ${batchIndex + 1}`);
        
        const text = response.candidates[0].content.parts[0].text;
        const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const jsonMatch = cleanText.match(/\[[\s\S]*\]/);
        
        if (jsonMatch) {
          const batchResponses = JSON.parse(jsonMatch[0]);
          botResponses.push(...batchResponses.map((r, idx) => ({
            bot_id: batch[idx].id,
            bot_name: r.bot_name || batch[idx].name,
            bot_role: r.bot_role || batch[idx].role,
            response: r.response
          })));
          console.log(`💾 Saved ${batchResponses.length} bot responses from batch ${batchIndex + 1}`);
        }
        
        onProgress?.({ 
          type: 'batch-complete', 
          batchIndex: batchIndex + 1,
          responsesGenerated: batch.length 
        });
        
      } catch (error) {
        console.error(`❌ Batch ${batchIndex + 1} error:`, error.message);
        // Add error responses for this batch
        batch.forEach(bot => {
          botResponses.push({
            bot_id: bot.id,
            bot_name: bot.name,
            bot_role: bot.role,
            response: `Error: ${error.message}`
          });
        });
      }
      
      // COOLDOWN between batches (user-configurable)
      if (batchIndex < batches.length - 1) {
        console.log(`⏳ Waiting ${COOLDOWN_MS}ms before next batch...`);
        onProgress?.({ type: 'cooldown', ms: COOLDOWN_MS });
        await this.wait(COOLDOWN_MS);
      }
    }
    
    console.log(`\n🎉 Task complete! Generated ${botResponses.length} bot responses`);
    
    onProgress?.({ type: 'complete', responses: botResponses.length });
    
    // Generate a proper summary object for frontend display
    const summaryObject = {
      overallVerdict: `Task completed successfully`,
      totalBots: bots.length,
      successfulResponses: botResponses.filter(r => !r.response.startsWith('Error:')).length,
      taskType: task.task_type,
      description: description.substring(0, 200)
    };
    
    return {
      task_type: task.task_type,
      description,
      bot_responses: botResponses,
      summary: summaryObject, // Return object instead of string
      stats: {
        totalBots: bots.length,
        successfulResponses: botResponses.filter(r => !r.response.startsWith('Error:')).length,
        batches: batches.length
      }
    };
  }
  
  // Generate summary (PRESERVE EXISTING LOGIC)
  async generateSummary(reviews, postContent) {
    const avgScore = (reviews.reduce((sum, r) => sum + r.score, 0) / reviews.length).toFixed(2);
    const sentimentCounts = reviews.reduce((acc, r) => {
      acc[r.sentiment] = (acc[r.sentiment] || 0) + 1;
      return acc;
    }, {});
    
    const tools = [{ googleSearch: {} }];
    const config = {
      thinkingConfig: { thinkingLevel: CONFIG.THINKING_LEVEL },
      tools,
      temperature: 0.3,
      maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS_REVIEW,
      responseMimeType: 'application/json',
    };
    
    const contents = [{
      role: 'user',
      parts: [{
        text: `Analyze ${reviews.length} bot reviews and create a comprehensive summary.

POST:
${postContent}

REVIEWS DATA:
- Average Score: ${avgScore}/10
- Sentiment: ${JSON.stringify(sentimentCounts)}
- Sample Reviews: ${JSON.stringify(reviews.slice(0, 10))}

Create a final summary with:
1. Overall verdict (good/bad/mixed)
2. Top 3 strengths
3. Top 3 weaknesses
4. Key improvement suggestions
5. Role-specific insights
6. Actionable next steps

Output as JSON:
{
  "overallVerdict": "string",
  "averageScore": ${avgScore},
  "sentiment": ${JSON.stringify(sentimentCounts)},
  "strengths": ["str1", "str2", "str3"],
  "weaknesses": ["weak1", "weak2", "weak3"],
  "suggestions": ["sug1", "sug2", "sug3"],
  "roleInsights": {"role": "insight"},
  "nextSteps": ["step1", "step2"]
}

Output ONLY valid JSON, no markdown.`,
      }],
    }];
    
    const summaryResponse = await this.ai.models.generateContent({
      model: CONFIG.MODEL,
      config,
      contents,
    });
    
    const summaryText = summaryResponse.candidates[0].content.parts[0].text;
    let cleanedSummary = summaryText.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const summaryMatch = cleanedSummary.match(/\{[\s\S]*\}/);
    
    return summaryMatch ? JSON.parse(summaryMatch[0]) : { 
      overallVerdict: 'Analysis complete', 
      averageScore: avgScore 
    };
  }
  
  // Helper: wait function
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  // Generate AI-powered overall summary from bot responses
  async generateOverallSummary(botResponses, taskDescription, summaryType = 'brief') {
    if (!botResponses || botResponses.length === 0) {
      return { error: 'No bot responses to summarize' };
    }

    console.log(`📝 Generating ${summaryType} summary from ${botResponses.length} bot responses...`);

    // For large datasets (1000+), use batching
    const BATCH_SIZE = 100; // Process 100 responses per batch
    const batches = [];
    
    if (botResponses.length > 1000) {
      console.log(`⚠️  Large dataset detected (${botResponses.length} responses). Using batch processing...`);
      
      for (let i = 0; i < botResponses.length; i += BATCH_SIZE) {
        batches.push(botResponses.slice(i, i + BATCH_SIZE));
      }
    } else {
      // For smaller datasets, process all at once
      batches.push(botResponses);
    }

    const batchSummaries = [];

    // Process each batch
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      console.log(`📊 Processing batch ${i + 1}/${batches.length} (${batch.length} responses)...`);

      try {
        // Create condensed version of responses for API
        const condensedResponses = batch.map(r => ({
          role: r.bot_role,
          response: r.response.substring(0, 500) // First 500 chars
        }));

        const tools = [{ googleSearch: {} }];
        const config = {
          thinkingConfig: { thinkingLevel: 'HIGH' },
          tools,
          temperature: 0.3,
          maxOutputTokens: summaryType === 'detailed' ? 8192 : 4096,
        };

        const summaryPrompt = summaryType === 'detailed' 
          ? `Create a COMPREHENSIVE RESEARCH DOCUMENT from these bot responses.

TASK: ${taskDescription}

BOT RESPONSES (${batch.length} responses):
${JSON.stringify(condensedResponses, null, 2)}

Create a DETAILED DOCUMENT with:
1. Executive Summary (2-3 paragraphs)
2. Key Findings (detailed analysis)
3. Insights by Role (what each role contributed)
4. Consensus Points (what bots agreed on)
5. Divergent Views (where bots disagreed)
6. Recommendations (actionable steps)
7. Risk Assessment (potential issues)
8. Implementation Plan (how to proceed)
9. Conclusion (final thoughts)

Make it COMPREHENSIVE and DETAILED. This is for a research project.
Output as JSON with these sections.`
          : `Create a BRIEF SUMMARY from these bot responses.

TASK: ${taskDescription}

BOT RESPONSES (${batch.length} responses):
${JSON.stringify(condensedResponses, null, 2)}

Create a CONCISE summary with:
1. Overall Conclusion (1-2 sentences)
2. Key Points (3-5 bullet points)
3. Main Insights (2-3 sentences)
4. Recommendations (2-3 action items)

Keep it SHORT and ACTIONABLE.
Output as JSON.`;

        const contents = [{
          role: 'user',
          parts: [{ text: summaryPrompt }]
        }];

        const response = await this.ai.models.generateContent({
          model: 'gemini-3-pro-preview',
          config,
          contents,
        });

        const text = response.candidates[0].content.parts[0].text;
        const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const jsonMatch = cleanText.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
          const batchSummary = JSON.parse(jsonMatch[0]);
          batchSummaries.push(batchSummary);
          console.log(`✅ Batch ${i + 1} summary generated`);
        }

        // Cooldown between batches for large datasets
        if (i < batches.length - 1 && batches.length > 1) {
          console.log(`⏳ Waiting 4 seconds before next batch...`);
          await this.wait(4000);
        }

      } catch (error) {
        console.error(`❌ Error generating summary for batch ${i + 1}:`, error.message);
        batchSummaries.push({ error: error.message });
      }
    }

    // If multiple batches, combine them
    if (batchSummaries.length > 1) {
      console.log(`🔄 Combining ${batchSummaries.length} batch summaries...`);
      
      try {
        const tools = [{ googleSearch: {} }];
        const config = {
          thinkingConfig: { thinkingLevel: 'HIGH' },
          tools,
          temperature: 0.3,
          maxOutputTokens: summaryType === 'detailed' ? 8192 : 4096,
        };

        const contents = [{
          role: 'user',
          parts: [{
            text: `Combine these ${batchSummaries.length} batch summaries into ONE ${summaryType} summary.

BATCH SUMMARIES:
${JSON.stringify(batchSummaries, null, 2)}

Create a UNIFIED ${summaryType.toUpperCase()} summary that synthesizes all batches.
Output as JSON with the same structure.`
          }]
        }];

        const response = await this.ai.models.generateContent({
          model: 'gemini-3-pro-preview',
          config,
          contents,
        });

        const text = response.candidates[0].content.parts[0].text;
        const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const jsonMatch = cleanText.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
          const finalSummary = JSON.parse(jsonMatch[0]);
          console.log(`✅ Final combined summary generated`);
          return finalSummary;
        }
      } catch (error) {
        console.error(`❌ Error combining summaries:`, error.message);
        return { batchSummaries, error: 'Failed to combine summaries' };
      }
    }

    console.log(`✅ Summary generation complete`);
    return batchSummaries[0] || { error: 'No summary generated' };
  }
}

export default TaskExecutor;
