import { runMigrations } from '../backend/database/migrate.js';

console.log('🔄 Running database migrations...\n');

try {
  runMigrations();
  console.log('✅ Migrations completed successfully!\n');
  process.exit(0);
} catch (error) {
  console.error('❌ Migration failed:', error);
  process.exit(1);
}
