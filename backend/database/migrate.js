import db from './sqlite.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationsDir = path.join(__dirname, 'migrations');

// Get all migration files
function getMigrationFiles() {
  return fs.readdirSync(migrationsDir)
    .filter(file => file.endsWith('.sql'))
    .sort();
}

// Get applied migrations
function getAppliedMigrations() {
  try {
    const rows = db.prepare('SELECT name FROM migrations ORDER BY id').all();
    return rows.map(row => row.name);
  } catch (error) {
    // Migrations table doesn't exist yet
    return [];
  }
}

// Apply a migration
function applyMigration(filename) {
  const filePath = path.join(migrationsDir, filename);
  const sql = fs.readFileSync(filePath, 'utf8');
  
  console.log(`📝 Applying migration: ${filename}`);
  
  // Execute migration in a transaction
  const transaction = db.transaction(() => {
    // Split by semicolon and execute each statement
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);
    
    for (const statement of statements) {
      db.prepare(statement).run();
    }
    
    // Record migration
    db.prepare('INSERT INTO migrations (name, applied_at) VALUES (?, ?)').run(
      filename,
      Date.now()
    );
  });
  
  transaction();
  console.log(`✅ Migration applied: ${filename}`);
}

// Run all pending migrations
export function runMigrations() {
  console.log('🔄 Running database migrations...\n');
  
  const migrationFiles = getMigrationFiles();
  const appliedMigrations = getAppliedMigrations();
  
  const pendingMigrations = migrationFiles.filter(
    file => !appliedMigrations.includes(file)
  );
  
  if (pendingMigrations.length === 0) {
    console.log('✅ No pending migrations\n');
    return;
  }
  
  console.log(`📋 Found ${pendingMigrations.length} pending migration(s)\n`);
  
  for (const migration of pendingMigrations) {
    applyMigration(migration);
  }
  
  console.log('\n✅ All migrations completed successfully!\n');
}

// Run migrations if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations();
}
