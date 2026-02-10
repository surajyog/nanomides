import sqlite3 from 'better-sqlite3';
const db = sqlite3('backend/data/bot-civilization.db');

console.log('🔍 Checking for stuck tasks...\n');

// Check ALL tasks (not just recent)
const allTasks = db.prepare('SELECT id, title, task_type, status, created_at FROM tasks ORDER BY created_at DESC').all();

console.log(`Total tasks in database: ${allTasks.length}\n`);

if (allTasks.length === 0) {
  console.log('❌ NO TASKS FOUND IN DATABASE!');
  console.log('\nThis means:');
  console.log('1. Either Task.create() is NOT being called');
  console.log('2. Or there\'s a database connection issue');
  console.log('3. Or tasks are being created in a different database file');
} else {
  allTasks.forEach((task, idx) => {
    console.log(`${idx + 1}. ${task.title || task.task_type}`);
    console.log(`   ID: ${task.id}`);
    console.log(`   Status: ${task.status}`);
    console.log(`   Created: ${new Date(task.created_at).toLocaleString()}`);
    console.log('');
  });
  
  // Count by status
  const statusCounts = db.prepare(`
    SELECT status, COUNT(*) as count
    FROM tasks
    GROUP BY status
  `).all();
  
  console.log('\n📊 Tasks by status:');
  statusCounts.forEach(s => {
    console.log(`   ${s.status}: ${s.count}`);
  });
}

// Check if there are any bots
const botCount = db.prepare('SELECT COUNT(*) as count FROM bots').get();
console.log(`\n🤖 Total bots in database: ${botCount.count}`);

db.close();
