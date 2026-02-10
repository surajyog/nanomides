import { GoogleGenAI } from '@google/genai';
import Task from '../models/Task.js';
import Bot from '../models/Bot.js';

class ContentCreationExecutor {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.ai = new GoogleGenAI({ apiKey });
    this.RATE_LIMIT_DELAY = 4500; // 4.5 seconds between API calls (15 RPM = 4s minimum)
  }

  // Main execution method for content creation tasks
  async executeContentTask(taskId, onProgress) {
    const task = Task.findById(taskId);
    if (!task) throw new Error('Task not found');

    Task.start(taskId);

    try {
      console.log(`\n🎨 Starting content creation task: ${task.task_type}`);
      
      let result;
      
      switch (task.task_type) {
        case 'blog-post':
        case 'default-blog-post':
          result = await this.executeBlogPost(task, onProgress);
          break;
        case 'social-media-post':
          result = await this.executeSocialMediaPost(task, onProgress);
          break;
        case 'social-media-campaign':
          result = await this.executeSocialMediaCampaign(task, onProgress);
          break;
        case 'article':
          result = await this.executeArticle(task, onProgress);
          break;
        case 'copywriting':
          result = await this.executeCopywriting(task, onProgress);
          break;
        default:
          result = await this.executeGenericContent(task, onProgress);
      }

      Task.complete(taskId, result);
      console.log(`✅ Content creation complete!`);
      
      return result;
    } catch (error) {
      console.error(`❌ Content creation failed:`, error.message);
      Task.fail(taskId, error.message);
      throw error;
    }
  }

  // Execute blog post creation with MULTI-PHASE COLLABORATIVE WORKFLOW
  async executeBlogPost(task, onProgress) {
    const config = task.config || {};
    const description = config.description || task.description;
    const botIds = config.botIds || task.bot_ids || [];
    const batchSize = config.batchSize || 5;
    const cooldownMs = config.cooldownMs || 4000;
    
    const bots = botIds.map(id => Bot.findById(id)).filter(Boolean);

    if (bots.length === 0) {
      throw new Error('No bots assigned to task');
    }

    console.log(`📝 Blog Post Creation: ${bots.length} bots collaborating`);
    console.log(`⚙️  Workflow: Think → Plan → Write → Review`);
    
    // PHASE 1: Individual Thinking (each bot generates their thoughts)
    console.log(`\n💭 PHASE 1: Individual Thinking`);
    const thoughts = await this.phaseIndividualThinking(bots, description, batchSize, cooldownMs, onProgress);
    await this.wait(cooldownMs);
    
    // PHASE 2: Collaborative Planning (combine thoughts into unified plan)
    console.log(`\n📋 PHASE 2: Collaborative Planning`);
    const plan = await this.phaseCollaborativePlanning(bots, description, thoughts, onProgress);
    await this.wait(cooldownMs);
    
    // PHASE 3: Writing (bots write according to plan)
    console.log(`\n✍️  PHASE 3: Writing`);
    const drafts = await this.phaseWriting(bots, description, plan, batchSize, cooldownMs, onProgress);
    await this.wait(cooldownMs);
    
    // PHASE 4: Review & Finalize (bots review and produce final output)
    console.log(`\n🔍 PHASE 4: Review & Finalize`);
    const final = await this.phaseReviewFinalize(bots, description, plan, drafts, onProgress);
    
    console.log(`\n🎉 Blog post creation complete!`);

    return {
      task_type: 'blog-post',
      description: description,
      final_content: final.content,
      phases: {
        thoughts: thoughts,
        plan: plan,
        drafts: drafts,
        final: final
      },
      total_bots: bots.length
    };
  }

  // PHASE 1: Each bot generates their own thoughts independently
  async phaseIndividualThinking(bots, description, batchSize, cooldownMs, onProgress) {
    const batches = [];
    for (let i = 0; i < bots.length; i += batchSize) {
      batches.push(bots.slice(i, i + batchSize));
    }
    
    console.log(`📊 Processing ${bots.length} bots in ${batches.length} batches`);
    const allThoughts = [];
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      console.log(`🔄 Batch ${batchIndex + 1}/${batches.length}: ${batch.length} bots thinking...`);
      
      const botDescriptions = batch.map(b => 
        `${b.name} - Role: ${b.role}, Personality: ${b.personality}, Knowledge: ${JSON.stringify(b.knowledge)}, Bias: ${b.bias || 'none'}`
      ).join('\n');
      
      const prompt = `You are simulating ${batch.length} independent AI bots. Each bot thinks independently about the task based on their unique role, personality, and expertise.

BOTS:
${botDescriptions}

TASK: ${description}

Each bot generates their own thoughts, ideas, and approach. Let their role, personality, knowledge, and bias naturally influence their thinking.

Output JSON array:
[
  {
    "bot_name": "name",
    "bot_role": "role",
    "thoughts": "bot's independent thoughts and ideas based on their role and expertise"
  }
]`;
      
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: 'HIGH' },
          tools: [{ googleSearch: {} }],
          temperature: 0.8,
          maxOutputTokens: 4096
        }
      });
      
      const text = response.candidates[0].content.parts[0].text;
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      
      // Find JSON array - be more aggressive with cleaning
      let jsonMatch = cleanText.match(/\[[\s\S]*\]/);
      
      if (jsonMatch) {
        try {
          // Try to parse the matched JSON
          const batchThoughts = JSON.parse(jsonMatch[0]);
          allThoughts.push(...batchThoughts);
        } catch (parseError) {
          console.error(`❌ JSON parse error in batch ${batchIndex + 1}:`, parseError.message);
          console.error(`Raw text (first 500 chars):`, text.substring(0, 500));
          
          // Try to extract JSON more aggressively
          try {
            // Remove any text before first [ and after last ]
            const firstBracket = cleanText.indexOf('[');
            const lastBracket = cleanText.lastIndexOf(']');
            
            if (firstBracket !== -1 && lastBracket !== -1) {
              const jsonStr = cleanText.substring(firstBracket, lastBracket + 1);
              const batchThoughts = JSON.parse(jsonStr);
              allThoughts.push(...batchThoughts);
              console.log(`✅ Recovered ${batchThoughts.length} thoughts after aggressive cleaning`);
            } else {
              console.error(`❌ Could not find valid JSON array in response`);
            }
          } catch (recoveryError) {
            console.error(`❌ Recovery failed:`, recoveryError.message);
            // Continue with next batch instead of failing entire task
          }
        }
      } else {
        console.error(`❌ No JSON array found in batch ${batchIndex + 1} response`);
      }
      
      if (batchIndex < batches.length - 1) {
        console.log(`⏳ Waiting ${cooldownMs}ms...`);
        await this.wait(cooldownMs);
      }
    }
    
    console.log(`✅ Collected thoughts from ${allThoughts.length} bots`);
    return allThoughts;
  }

  // PHASE 2: Bots collaborate to create unified plan from all thoughts
  async phaseCollaborativePlanning(bots, description, thoughts, onProgress) {
    console.log(`🤝 Combining ${thoughts.length} bot thoughts into collaborative plan...`);
    
    const thoughtsSummary = thoughts.map(t => 
      `${t.bot_name} (${t.bot_role}): ${t.thoughts}`
    ).join('\n\n');
    
    const botRoles = bots.map(b => `${b.name} (${b.role})`).join(', ');
    
    const prompt = `A team of ${bots.length} bots with different roles has shared their thoughts. Now they collaborate to create a unified plan.

TEAM: ${botRoles}

TASK: ${description}

INDIVIDUAL THOUGHTS:
${thoughtsSummary}

The bots now work together, combining their diverse perspectives to create the best possible plan. Each bot's expertise contributes to different aspects.

Output JSON:
{
  "unified_plan": "the collaborative plan combining all bot perspectives",
  "key_points": ["point1", "point2"],
  "structure": "content structure",
  "approach": "writing approach"
}`;
    
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: 'HIGH' },
        temperature: 0.6,
        maxOutputTokens: 4096
      }
    });
    
    const text = response.candidates[0].content.parts[0].text;
    const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    
    let plan;
    try {
      plan = jsonMatch ? JSON.parse(jsonMatch[0]) : { unified_plan: 'Basic plan', key_points: [], structure: '', approach: '' };
    } catch (parseError) {
      console.error(`❌ Plan JSON parse error:`, parseError.message);
      plan = { unified_plan: 'Basic plan', key_points: [], structure: '', approach: '' };
    }
    
    console.log(`✅ Collaborative plan created`);
    return plan;
  }

  // PHASE 3: Bots write according to the collaborative plan
  async phaseWriting(bots, description, plan, batchSize, cooldownMs, onProgress) {
    const batches = [];
    for (let i = 0; i < bots.length; i += batchSize) {
      batches.push(bots.slice(i, i + batchSize));
    }
    
    console.log(`📊 ${bots.length} bots writing in ${batches.length} batches`);
    const allDrafts = [];
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      console.log(`🔄 Batch ${batchIndex + 1}/${batches.length}: ${batch.length} bots writing...`);
      
      const botDescriptions = batch.map(b => 
        `${b.name} - Role: ${b.role}, Personality: ${b.personality}, Knowledge: ${JSON.stringify(b.knowledge)}`
      ).join('\n');
      
      const prompt = `You are simulating ${batch.length} bots writing content according to a collaborative plan.

BOTS:
${botDescriptions}

TASK: ${description}

COLLABORATIVE PLAN:
${JSON.stringify(plan, null, 2)}

Each bot writes their version following the plan, but their unique role, personality, and expertise naturally influence their writing style and focus.

Output JSON array:
[
  {
    "bot_name": "name",
    "bot_role": "role",
    "draft": "bot's written content following the plan"
  }
]`;
      
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: 'HIGH' },
          tools: [{ googleSearch: {} }],
          temperature: 0.7,
          maxOutputTokens: 8192
        }
      });
      
      const text = response.candidates[0].content.parts[0].text;
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\[[\s\S]*\]/);
      
      if (jsonMatch) {
        try {
          const batchDrafts = JSON.parse(jsonMatch[0]);
          allDrafts.push(...batchDrafts);
        } catch (parseError) {
          console.error(`❌ JSON parse error in draft batch ${batchIndex + 1}:`, parseError.message);
          // Try aggressive cleaning
          try {
            const firstBracket = cleanText.indexOf('[');
            const lastBracket = cleanText.lastIndexOf(']');
            if (firstBracket !== -1 && lastBracket !== -1) {
              const jsonStr = cleanText.substring(firstBracket, lastBracket + 1);
              const batchDrafts = JSON.parse(jsonStr);
              allDrafts.push(...batchDrafts);
              console.log(`✅ Recovered ${batchDrafts.length} drafts`);
            }
          } catch (recoveryError) {
            console.error(`❌ Draft recovery failed, continuing...`);
          }
        }
      }
      
      if (batchIndex < batches.length - 1) {
        console.log(`⏳ Waiting ${cooldownMs}ms...`);
        await this.wait(cooldownMs);
      }
    }
    
    console.log(`✅ Collected ${allDrafts.length} drafts`);
    return allDrafts;
  }

  // PHASE 4: Bots review all drafts and produce final output
  async phaseReviewFinalize(bots, description, plan, drafts, onProgress) {
    console.log(`🔍 Bots reviewing ${drafts.length} drafts to produce final output...`);
    
    const draftsSummary = drafts.map(d => 
      `${d.bot_name} (${d.bot_role}):\n${d.draft}`
    ).join('\n\n---\n\n');
    
    const botRoles = bots.map(b => `${b.name} (${b.role})`).join(', ');
    
    const prompt = `The team of ${bots.length} bots has written drafts. Now they review each other's work and produce the final polished output.

TEAM: ${botRoles}

TASK: ${description}

PLAN: ${JSON.stringify(plan, null, 2)}

ALL DRAFTS:
${draftsSummary}

The bots collaborate to review, combine the best elements, fix issues, and produce the final professional output.

Output JSON:
{
  "content": "final polished content combining best elements from all drafts",
  "improvements_made": ["improvement1", "improvement2"],
  "quality_score": 95
}`;
    
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: 'HIGH' },
        temperature: 0.5,
        maxOutputTokens: 8192
      }
    });
    
    const text = response.candidates[0].content.parts[0].text;
    const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    
    let final;
    try {
      final = jsonMatch ? JSON.parse(jsonMatch[0]) : { content: drafts[0]?.draft || 'Content', improvements_made: [], quality_score: 0 };
    } catch (parseError) {
      console.error(`❌ Final output JSON parse error:`, parseError.message);
      final = { content: drafts[0]?.draft || 'Content', improvements_made: [], quality_score: 0 };
    }
    
    console.log(`✅ Final output produced (Quality: ${final.quality_score})`);
    return final;
  }

  // Planning phase with Google Search grounding
  async planningPhase(bots, description, onProgress) {
    onProgress?.({ type: 'phase-start', phase: 'planning' });

    const botDescriptions = bots.slice(0, 5).map(b => 
      `${b.name} (${b.role}): ${b.personality} personality`
    ).join('\n');

    const tools = [{ googleSearch: {} }]; // Enable Google Search
    
    const config = {
      tools: tools,
      thinkingConfig: { thinkingLevel: 'HIGH' },
      temperature: 0.4,
      maxOutputTokens: 4096
    };

    const prompt = `You are a team of content strategists planning a blog post.

TEAM:
${botDescriptions}

TOPIC: ${description}

Create a comprehensive content plan with:
1. Target audience analysis
2. SEO keyword research (use Google Search for current trends)
3. Content structure (sections and flow)
4. Tone and style guidelines
5. Key points to cover
6. Estimated word count per section

Use Google Search to find:
- Current trends and statistics
- Popular keywords and search volume
- Competitor content analysis
- Recent news and developments

IMPORTANT: Output ONLY valid JSON, no extra text.

{
  "audience": "target audience description",
  "keywords": {
    "primary": ["keyword1", "keyword2"],
    "secondary": ["keyword3", "keyword4"],
    "lsi": ["related1", "related2"]
  },
  "structure": [
    {"section": "Introduction", "wordCount": 200, "keyPoints": ["point1", "point2"]},
    {"section": "Main Content", "wordCount": 1500, "keyPoints": ["point1", "point2"]}
  ],
  "tone": "professional",
  "style": "informative",
  "totalWordCount": 2000,
  "researchFindings": ["finding1", "finding2"]
}`;

    console.log(`🔍 Researching with Google Search...`);
    
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config
    });

    const text = response.candidates[0].content.parts[0].text;
    console.log('📄 Raw planning response:', text.substring(0, 500));
    
    let plan = {};
    
    try {
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        plan = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.log('⚠️  JSON parsing failed, using fallback plan');
      plan = {
        audience: 'General audience',
        keywords: { primary: [description], secondary: [], lsi: [] },
        structure: [
          { section: 'Introduction', wordCount: 200, keyPoints: ['Overview'] },
          { section: 'Main Content', wordCount: 1500, keyPoints: ['Key information'] },
          { section: 'Conclusion', wordCount: 300, keyPoints: ['Summary'] }
        ],
        tone: 'professional',
        style: 'informative',
        totalWordCount: 2000,
        researchFindings: []
      };
    }

    // Extract grounding metadata (sources)
    const metadata = response.candidates[0].groundingMetadata;
    if (metadata) {
      plan.sources = metadata.groundingChunks?.map(chunk => ({
        url: chunk.web?.uri,
        title: chunk.web?.title
      })) || [];
      plan.searchQueries = metadata.webSearchQueries || [];
    } else {
      plan.sources = [];
      plan.searchQueries = [];
    }

    console.log(`✅ Planning complete with ${plan.sources?.length || 0} sources`);
    onProgress?.({ type: 'phase-complete', phase: 'planning', plan });

    return plan;
  }

  // Outline phase
  async outlinePhase(bots, description, plan, onProgress) {
    onProgress?.({ type: 'phase-start', phase: 'outline' });

    const config = {
      thinkingConfig: { thinkingLevel: 'HIGH' },
      temperature: 0.3,
      maxOutputTokens: 2048
    };

    const prompt = `Create a detailed outline for a blog post.

TOPIC: ${description}

PLAN: ${JSON.stringify(plan, null, 2)}

Create a detailed outline with:
- Engaging title
- Meta description (150-160 chars)
- Introduction hook
- Main sections with subsections
- Conclusion with CTA

IMPORTANT: Output ONLY valid JSON, no extra text.

{
  "title": "Engaging SEO-optimized title",
  "metaDescription": "150-160 character description",
  "outline": [
    {
      "section": "Introduction",
      "hook": "engaging opening",
      "subsections": ["subsection1", "subsection2"]
    }
  ]
}`;

    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config
    });

    const text = response.candidates[0].content.parts[0].text;
    console.log('📄 Raw outline response:', text.substring(0, 500));
    
    // Try multiple JSON extraction methods
    let outline = {};
    
    try {
      // Method 1: Clean and parse
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        outline = JSON.parse(jsonMatch[0]);
      }
    } catch (e1) {
      console.log('⚠️  Method 1 failed, trying method 2...');
      
      try {
        // Method 2: Find first { to last }
        const firstBrace = text.indexOf('{');
        const lastBrace = text.lastIndexOf('}');
        
        if (firstBrace !== -1 && lastBrace !== -1) {
          const jsonStr = text.substring(firstBrace, lastBrace + 1);
          outline = JSON.parse(jsonStr);
        }
      } catch (e2) {
        console.log('⚠️  Method 2 failed, using fallback...');
        
        // Fallback: Create basic outline
        outline = {
          title: description,
          metaDescription: `A comprehensive guide about ${description}`,
          outline: [
            { section: 'Introduction', hook: 'Opening statement', subsections: [] },
            { section: 'Main Content', hook: 'Key points', subsections: [] },
            { section: 'Conclusion', hook: 'Summary', subsections: [] }
          ]
        };
      }
    }

    console.log(`✅ Outline created: ${outline.title || 'Untitled'}`);
    onProgress?.({ type: 'phase-complete', phase: 'outline', outline });

    return outline;
  }

  // Writing phase with batch processing
  async writingPhase(bots, description, plan, outline, onProgress) {
    onProgress?.({ type: 'phase-start', phase: 'writing' });

    const tools = [{ googleSearch: {} }];
    
    const config = {
      tools: tools,
      thinkingConfig: { thinkingLevel: 'HIGH' },
      temperature: 0.6,
      maxOutputTokens: 8192
    };

    const prompt = `Write a complete blog post based on this outline.

TOPIC: ${description}

OUTLINE: ${JSON.stringify(outline, null, 2)}

PLAN: ${JSON.stringify(plan, null, 2)}

Write a comprehensive, engaging blog post that:
- Follows the outline structure
- Uses SEO keywords naturally
- Includes statistics and data (use Google Search for current data)
- Has clear headings and subheadings
- Includes examples and case studies
- Ends with a strong call-to-action

Format in Markdown with proper headings (# ## ###).`;

    console.log(`✍️  Writing content...`);
    
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config
    });

    const content = response.candidates[0].content.parts[0].text;

    // Extract sources
    const metadata = response.candidates[0].groundingMetadata;
    const sources = metadata?.groundingChunks?.map(chunk => ({
      url: chunk.web?.uri,
      title: chunk.web?.title
    })) || [];

    console.log(`✅ Draft written: ${content.length} characters`);
    onProgress?.({ type: 'phase-complete', phase: 'writing', wordCount: content.split(' ').length });

    return { content, sources };
  }

  // Review and optimization phase
  async reviewPhase(bots, draft, onProgress) {
    onProgress?.({ type: 'phase-start', phase: 'review' });

    const config = {
      thinkingConfig: { thinkingLevel: 'HIGH' },
      temperature: 0.3,
      maxOutputTokens: 8192
    };

    const prompt = `Review and optimize this blog post for SEO and readability.

CONTENT:
${draft.content}

Analyze and improve:
1. Grammar and spelling
2. Readability (Flesch score)
3. SEO optimization
4. Keyword density
5. Meta tags
6. Internal linking suggestions

IMPORTANT: Output ONLY valid JSON, no extra text.

{
  "content": "improved content in markdown",
  "seo": {
    "title": "SEO title",
    "metaDescription": "meta description",
    "keywords": ["keyword1", "keyword2"],
    "score": 85
  },
  "readability": {
    "fleschScore": 65,
    "grade": "Good",
    "improvements": ["improvement1", "improvement2"]
  },
  "grammarIssues": 0,
  "suggestions": ["suggestion1", "suggestion2"]
}`;

    console.log(`🔍 Reviewing and optimizing...`);
    
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config
    });

    const text = response.candidates[0].content.parts[0].text;
    console.log('📄 Raw review response:', text.substring(0, 500));
    
    let final = { content: draft.content };
    
    try {
      const cleanText = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        final = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.log('⚠️  JSON parsing failed, using draft content with basic SEO');
      final = {
        content: draft.content,
        seo: {
          title: 'Blog Post',
          metaDescription: 'A comprehensive blog post',
          keywords: [],
          score: 70
        },
        readability: {
          fleschScore: 60,
          grade: 'Good',
          improvements: []
        },
        grammarIssues: 0,
        suggestions: []
      };
    }

    console.log(`✅ Review complete - SEO Score: ${final.seo?.score || 'N/A'}`);
    onProgress?.({ type: 'phase-complete', phase: 'review', seoScore: final.seo?.score });

    return final;
  }

  // Execute social media post with 4-PHASE WORKFLOW
  async executeSocialMediaPost(task, onProgress) {
    return await this.executeWriterWorkflow(task, onProgress, 'social media post');
  }

  // Execute social media campaign with 4-PHASE WORKFLOW
  async executeSocialMediaCampaign(task, onProgress) {
    return await this.executeWriterWorkflow(task, onProgress, 'social media campaign');
  }

  // Execute article with 4-PHASE WORKFLOW
  async executeArticle(task, onProgress) {
    return await this.executeWriterWorkflow(task, onProgress, 'article');
  }

  // Execute copywriting with 4-PHASE WORKFLOW
  async executeCopywriting(task, onProgress) {
    return await this.executeWriterWorkflow(task, onProgress, 'copywriting');
  }

  // Execute generic content with 4-PHASE WORKFLOW
  async executeGenericContent(task, onProgress) {
    return await this.executeWriterWorkflow(task, onProgress, 'content');
  }

  // UNIFIED WRITER WORKFLOW: Think → Plan → Write → Review
  async executeWriterWorkflow(task, onProgress, contentType) {
    const config = task.config || {};
    const description = config.description || task.description;
    const botIds = config.botIds || task.bot_ids || [];
    const batchSize = config.batchSize || 5;
    const cooldownMs = config.cooldownMs || 4000;
    
    const bots = botIds.map(id => Bot.findById(id)).filter(Boolean);

    if (bots.length === 0) {
      throw new Error('No bots assigned to task');
    }

    console.log(`📝 ${contentType} Creation: ${bots.length} bots collaborating`);
    console.log(`⚙️  Workflow: Think → Plan → Write → Review`);
    
    // PHASE 1: Individual Thinking
    console.log(`\n💭 PHASE 1: Individual Thinking`);
    const thoughts = await this.phaseIndividualThinking(bots, description, batchSize, cooldownMs, onProgress);
    await this.wait(cooldownMs);
    
    // PHASE 2: Collaborative Planning
    console.log(`\n📋 PHASE 2: Collaborative Planning`);
    const plan = await this.phaseCollaborativePlanning(bots, description, thoughts, onProgress);
    await this.wait(cooldownMs);
    
    // PHASE 3: Writing
    console.log(`\n✍️  PHASE 3: Writing`);
    const drafts = await this.phaseWriting(bots, description, plan, batchSize, cooldownMs, onProgress);
    await this.wait(cooldownMs);
    
    // PHASE 4: Review & Finalize
    console.log(`\n🔍 PHASE 4: Review & Finalize`);
    const final = await this.phaseReviewFinalize(bots, description, plan, drafts, onProgress);
    
    console.log(`\n🎉 ${contentType} creation complete!`);

    return {
      task_type: task.task_type,
      description: description,
      final_content: final.content,
      phases: {
        thoughts: thoughts,
        plan: plan,
        drafts: drafts,
        final: final
      },
      total_bots: bots.length
    };
  }

  // OLD METHODS REMOVED - NOW USING UNIFIED 4-PHASE WORKFLOW ABOVE
  // The following old methods have been deleted to prevent conflicts:
  // - executeSocialMediaPost (old batch version)
  // - executeSocialMediaCampaign (old batch version)
  // - executeArticle (old batch version)
  // - executeCopywriting (old batch version)
  // - executeGenericContent (old batch version)

  // Helper: wait function
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default ContentCreationExecutor;

