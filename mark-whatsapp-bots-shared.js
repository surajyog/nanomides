import db from './backend/database/sqlite.js';

// Mark all WhatsApp bots as shared
const result = db.prepare(`
  UPDATE bots 
  SET is_shared_social = 1 
  WHERE user_id = (SELECT id FROM users WHERE username = 'whatsapp-system')
`).run();

console.log(`✅ Marked ${result.changes} WhatsApp bot(s) as shared`);

// Verify
const sharedBots = db.prepare('SELECT id, name, role FROM bots WHERE is_shared_social = 1').all();
console.log('Shared bots:', sharedBots);

