import { runMigrations } from '../backend/database/migrate.js';
import User from '../backend/models/User.js';
import fs from 'fs';
import path from 'path';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function setup() {
  console.log('\n🚀 Bot Civilization Platform - Setup\n');
  console.log('═'.repeat(50));
  console.log('\n');
  
  // Create necessary directories
  console.log('📁 Creating directories...');
  const dirs = [
    'data',
    'data/bots',
    'data/tasks',
    'data/memory',
    'data/exports',
    'backups'
  ];
  
  for (const dir of dirs) {
    const dirPath = path.join(process.cwd(), dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`  ✅ Created: ${dir}/`);
    } else {
      console.log(`  ⏭️  Exists: ${dir}/`);
    }
  }
  
  console.log('\n');
  
  // Run database migrations
  console.log('🗄️  Setting up database...\n');
  runMigrations();
  
  // Check if admin user exists
  const adminExists = User.findByUsername('admin');
  
  if (!adminExists) {
    console.log('👤 Create admin user\n');
    
    const username = await question('Username (default: admin): ') || 'admin';
    const email = await question('Email (default: admin@localhost): ') || 'admin@localhost';
    const password = await question('Password (default: admin123): ') || 'admin123';
    
    console.log('\n');
    
    try {
      const user = await User.create({
        username,
        email,
        password,
        settings: {
          theme: 'light',
          notifications: true
        }
      });
      
      console.log('✅ Admin user created successfully!');
      console.log(`   Username: ${user.username}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   API Key: ${user.api_key}`);
      console.log('\n   ⚠️  Save your API key - you\'ll need it to connect!\n');
    } catch (error) {
      console.error('❌ Error creating admin user:', error.message);
    }
  } else {
    console.log('✅ Admin user already exists\n');
  }
  
  // Create .env file if it doesn't exist
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    console.log('📝 Creating .env file...');
    
    const geminiKey = await question('Gemini API Key (optional, can add later): ');
    const port = await question('Port (default: 3001): ') || '3001';
    
    const envContent = `# Bot Civilization Platform Configuration
PORT=${port}
NODE_ENV=development

# Gemini API Configuration
GEMINI_API_KEY=${geminiKey || 'your_gemini_api_key_here'}

# JWT Secret (auto-generated)
JWT_SECRET=${require('crypto').randomBytes(64).toString('hex')}

# Database
DATABASE_PATH=./data/bot-civilization.db

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3001
`;
    
    fs.writeFileSync(envPath, envContent);
    console.log('✅ .env file created\n');
  } else {
    console.log('⏭️  .env file already exists\n');
  }
  
  console.log('═'.repeat(50));
  console.log('\n✨ Setup complete!\n');
  console.log('Next steps:');
  console.log('  1. npm run dev       - Start development server');
  console.log('  2. npm run build     - Build for production');
  console.log('  3. npm start         - Start production server\n');
  console.log('Access the app at: http://localhost:' + (process.env.PORT || '3001'));
  console.log('\n');
  
  rl.close();
}

setup().catch(error => {
  console.error('❌ Setup failed:', error);
  process.exit(1);
});
