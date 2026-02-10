import sqlite3 from 'better-sqlite3';
const db = sqlite3('backend/data/bot-civilization.db');

console.log('🔍 Checking recent tasks in database...\n');

try {
  const tasks = db.prepare(`
    SELECT id, title, task_type, status, created_at, completed_at, result
    FROM tasks 
    ORDER BY created_at DESC 
    LIMIT 10
  `).all();
  
  console.log(`Found ${tasks.length} tasks\n`);
  
  tasks.forEach((task, idx) => {
    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`TASK ${idx + 1}: ${task.title || task.task_type}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`ID: ${task.id}`);
    console.log(`Type: ${task.task_type}`);
    console.log(`Status: ${task.status}`);
    console.log(`Created: ${task.created_at}`);
    console.log(`Completed: ${task.completed_at || 'N/A'}`);
    
    if (task.result) {
      try {
        const result = JSON.parse(task.result);
        console.log(`\nResult Structure:`);
        console.log(`  - Has reviews: ${!!result.reviews}`);
        console.log(`  - Has summary: ${!!result.summary}`);
        console.log(`  - Summary type: ${typeof result.summary}`);
        console.log(`  - Has bot_responses: ${!!result.bot_responses}`);
        console.log(`  - Has final_content: ${!!result.final_content}`);
        
        if (result.summary) {
          if (typeof result.summary === 'object') {
            console.log(`\nSummary Object:`);
            console.log(`  - overallVerdict: ${result.summary.overallVerdict || 'N/A'}`);
            console.log(`  - totalBots: ${result.summary.totalBots || 'N/A'}`);
            console.log(`  - averageScore: ${result.summary.averageScore || 'N/A'}`);
          } else {
            console.log(`\nSummary String: "${result.summary}"`);
          }
        }
        
        if (result.bot_responses) {
          console.log(`\nBot Responses: ${result.bot_responses.length} responses`);
          result.bot_responses.slice(0, 2).forEach((r, i) => {
            console.log(`  ${i + 1}. ${r.bot_name} (${r.bot_role}): ${r.response.substring(0, 50)}...`);
          });
        }
        
        if (result.reviews) {
          console.log(`\nReviews: ${result.reviews.length} reviews`);
        }
        
      } catch (e) {
        console.log(`\n❌ Result parsing error: ${e.message}`);
        console.log(`Raw result: ${task.result.substring(0, 200)}...`);
      }
    } else {
      console.log(`\n⚠️  No result data (task may not have executed)`);
    }
  });
  
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
  
  // Check if there are any completed tasks with blank results
  const completedWithoutResults = db.prepare(`
    SELECT COUNT(*) as count
    FROM tasks 
    WHERE status = 'completed' AND (result IS NULL OR result = '')
  `).get();
  
  console.log(`📊 Statistics:`);
  console.log(`   Completed tasks with no result: ${completedWithoutResults.count}`);
  
  const statusCounts = db.prepare(`
    SELECT status, COUNT(*) as count
    FROM tasks
    GROUP BY status
  `).all();
  
  console.log(`\n   Tasks by status:`);
  statusCounts.forEach(s => {
    console.log(`     ${s.status}: ${s.count}`);
  });
  
} catch (error) {
  console.error('❌ Database error:', error.message);
}

db.close();
