import { GoogleGenAI } from '@google/genai';
import { CONFIG } from './config.js';
import { readFileSync, writeFileSync } from 'fs';

async function reviewPostBatch(ai, bots, postContent) {
  const botDescriptions = bots.map(b => 
    `Bot ${b.id}: ${b.name} (${b.role}) - Personality: ${b.personality}, Focus: ${b.bias || 'general'}`
  ).join('\n');

  const prompt = `You are simulating ${bots.length} independent AI bots reviewing a post.

BOTS:
${botDescriptions}

POST TO REVIEW:
${postContent}

Each bot must independently review this post based on their role, personality, and focus area.

Output ONLY a valid JSON array with ${bots.length} objects, one per bot:
[
  {
    "botId": number,
    "botName": "string",
    "role": "string",
    "review": "detailed independent review (2-3 sentences)",
    "score": number (1-10),
    "sentiment": "positive/negative/neutral",
    "keyPoints": ["point1", "point2"],
    "suggestions": "improvement suggestion"
  }
]

CRITICAL: Each review must be unique and independent. No markdown, only JSON.`;

  const response = await ai.models.generateContent({
    model: CONFIG.MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      thinkingConfig: { thinkingLevel: CONFIG.THINKING_LEVEL },
      temperature: 0.4,
      maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS,
    }
  });

  const text = response.candidates[0].content.parts[0].text;
  return JSON.parse(text.replace(/```json\n?/g, '').replace(/```\n?/g, ''));
}

async function generateFinalSummary(ai, allReviews, postContent) {
  const avgScore = (allReviews.reduce((sum, r) => sum + r.score, 0) / allReviews.length).toFixed(2);
  const sentimentCounts = allReviews.reduce((acc, r) => {
    acc[r.sentiment] = (acc[r.sentiment] || 0) + 1;
    return acc;
  }, {});

  const prompt = `Analyze ${allReviews.length} bot reviews and create a comprehensive summary.

POST:
${postContent}

REVIEWS DATA:
- Average Score: ${avgScore}/10
- Sentiment: ${JSON.stringify(sentimentCounts)}
- Reviews: ${JSON.stringify(allReviews.slice(0, 10))}... (showing first 10)

Create a final summary with:
1. Overall verdict (good/bad/mixed)
2. Top 3 strengths
3. Top 3 weaknesses
4. Key improvement suggestions
5. Role-specific insights (what each role type focused on)
6. Actionable next steps

Output as JSON:
{
  "overallVerdict": "string",
  "averageScore": number,
  "sentiment": {...},
  "strengths": ["string"],
  "weaknesses": ["string"],
  "suggestions": ["string"],
  "roleInsights": {...},
  "nextSteps": ["string"]
}`;

  const response = await ai.models.generateContent({
    model: CONFIG.MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      thinkingConfig: { thinkingLevel: CONFIG.THINKING_LEVEL },
      temperature: 0.3,
      maxOutputTokens: 2048,
    }
  });

  const text = response.candidates[0].content.parts[0].text;
  return JSON.parse(text.replace(/```json\n?/g, '').replace(/```\n?/g, ''));
}

async function reviewPost(postContent) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');

  const ai = new GoogleGenAI({ apiKey });
  
  const botsData = JSON.parse(readFileSync('bots.json', 'utf-8'));
  const bots = botsData.bots;
  
  console.log(`\n📝 Post Review Started`);
  console.log(`🤖 Total Bots: ${bots.length}`);
  console.log(`📦 Batch Size: ${CONFIG.BATCH_SIZE}`);
  console.log(`⏱️  Cooldown: ${CONFIG.COOLDOWN_MS}ms\n`);

  const allReviews = [];
  const batches = [];
  
  for (let i = 0; i < bots.length; i += CONFIG.BATCH_SIZE) {
    batches.push(bots.slice(i, i + CONFIG.BATCH_SIZE));
  }

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    const batchNum = i + 1;
    
    console.log(`🔄 Processing Batch ${batchNum}/${batches.length} (${batch.length} bots)...`);
    
    try {
      const reviews = await reviewPostBatch(ai, batch, postContent);
      allReviews.push(...reviews);
      console.log(`✅ Batch ${batchNum} completed (${reviews.length} reviews)`);
    } catch (error) {
      console.error(`❌ Batch ${batchNum} failed:`, error.message);
    }
    
    if (i < batches.length - 1) {
      console.log(`⏳ Cooling down for ${CONFIG.COOLDOWN_MS}ms...\n`);
      await new Promise(resolve => setTimeout(resolve, CONFIG.COOLDOWN_MS));
    }
  }

  console.log(`\n📊 All reviews collected: ${allReviews.length} total`);
  console.log(`🧠 Generating final summary...\n`);

  const summary = await generateFinalSummary(ai, allReviews, postContent);

  const output = {
    post: postContent,
    totalReviews: allReviews.length,
    reviews: allReviews,
    summary,
    processedAt: new Date().toISOString()
  };

  writeFileSync('review-results.json', JSON.stringify(output, null, 2));
  
  console.log('✅ Review Complete!\n');
  console.log('═══════════════════════════════════════');
  console.log('📊 FINAL SUMMARY');
  console.log('═══════════════════════════════════════');
  console.log(`Overall Verdict: ${summary.overallVerdict}`);
  console.log(`Average Score: ${summary.averageScore}/10`);
  console.log(`\n💪 Strengths:`);
  summary.strengths.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
  console.log(`\n⚠️  Weaknesses:`);
  summary.weaknesses.forEach((w, i) => console.log(`  ${i + 1}. ${w}`));
  console.log(`\n💡 Suggestions:`);
  summary.suggestions.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
  console.log('\n═══════════════════════════════════════');
  console.log(`\n📁 Full results saved to: review-results.json`);
  
  return output;
}

const postFile = process.argv[2];
if (!postFile) {
  console.error('Usage: node review-post.js <post-file.txt>');
  process.exit(1);
}

const postContent = readFileSync(postFile, 'utf-8');
reviewPost(postContent).catch(console.error);
