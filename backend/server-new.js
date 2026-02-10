import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { runMigrations } from './database/migrate.js';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import routes
import authRoutes from './routes/auth.js';
import botRoutes from './routes/bots.js';
import taskRoutes from './routes/tasks.js';
import taskTypesRoutes from './routes/taskTypes.js';
import legacyRoutes from './routes/legacy.js';
import generateRoutes from './routes/generate.js';
import chatbotRoutes from './routes/chatbot.js';
import channelsRoutes from './routes/channels.js';
import trainingRoutes from './routes/training.js';

// Import services
import ChannelManager from './channels/ChannelManager.js';
import ReplyResolver from './services/ReplyResolver.js';

// Load environment variables
console.log('🔍 DEBUG: Current working directory:', process.cwd());
console.log('🔍 DEBUG: Loading .env from: ./backend/.env');
dotenv.config({ path: './backend/.env', override: true }); // Force override system env vars
console.log('🔍 DEBUG: After dotenv.config()');
console.log('🔍 DEBUG: process.env.GEMINI_API_KEY =', process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.substring(0, 10) + '...' + process.env.GEMINI_API_KEY.substring(process.env.GEMINI_API_KEY.length - 4) : 'NOT SET');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static files from the React app (built frontend)
app.use(express.static(path.join(__dirname, '../dist')));

// Run migrations on startup
console.log('🔄 Running database migrations...');
runMigrations();

// Initialize ReplyResolver (OpenClaw pattern - stateless)
const serverApiKeys = [
  process.env.GEMINI_API_KEY,
  process.env.GEMINI_API_KEY_2,
  process.env.GEMINI_API_KEY_3
].filter(Boolean);

// DEBUG: Show API key being loaded from .env
console.log('🔍 DEBUG: Loading API keys from .env...');
if (process.env.GEMINI_API_KEY) {
  const masked = process.env.GEMINI_API_KEY.substring(0, 10) + '...' + process.env.GEMINI_API_KEY.substring(process.env.GEMINI_API_KEY.length - 4);
  console.log(`   GEMINI_API_KEY: ${masked}`);
} else {
  console.log('   GEMINI_API_KEY: NOT SET');
}

let replyResolver = null;
let chatbotGateway = null;

if (serverApiKeys.length > 0) {
  replyResolver = new ReplyResolver(serverApiKeys);
  console.log(`✅ ReplyResolver initialized with ${serverApiKeys.length} API keys`);
  
  // Import and initialize ChatbotGateway (has bot creation tools)
  const { default: ChatbotGateway } = await import('./services/ChatbotGateway.js');
  chatbotGateway = new ChatbotGateway(serverApiKeys); // Pass array, not single key
  console.log(`✅ ChatbotGateway initialized (bot creation enabled)`);
} else {
  console.warn('⚠️  No API keys found - chatbot features will be limited');
}

// Initialize ChannelManager with ChatbotGateway (has bot creation tools)
const channelManager = new ChannelManager(chatbotGateway || replyResolver);

// Make available to routes
app.locals.channelManager = channelManager;
app.locals.replyResolver = replyResolver;
app.locals.chatbotGateway = chatbotGateway;

// Initialize WhatsApp if enabled
if (process.env.ENABLE_WHATSAPP === 'true') {
  console.log('🟢 WhatsApp integration enabled');
  channelManager.initializeWhatsApp().catch(error => {
    console.error('❌ WhatsApp initialization failed:', error);
  });
}

// New API Routes (MUST come before legacy routes)
app.use('/api/auth', authRoutes);
app.use('/api/bots', botRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/task-types', taskTypesRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/channels', channelsRoutes);
app.use('/api/training', trainingRoutes);
app.use('/api', generateRoutes);

// Legacy routes (for existing frontend compatibility)
// These come AFTER new routes so new routes take precedence
app.use(legacyRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    database: 'sqlite',
    version: '1.0.0'
  });
});

// Legacy health check (for backward compatibility)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    database: 'sqlite',
    version: '1.0.0'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'Bot Civilization Platform API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      bots: '/api/bots',
      tasks: '/api/tasks',
      health: '/health'
    }
  });
});

// Catch-all route - serve React app for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log('\n🚀 Bot Civilization Platform API');
  console.log(`📡 Server: http://localhost:${PORT}`);
  console.log(`🗄️  Database: SQLite (data/bot-civilization.db)`);
  console.log(`🔑 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`📱 WhatsApp: ${process.env.ENABLE_WHATSAPP === 'true' ? 'Enabled' : 'Disabled'}\n`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🔴 Shutting down gracefully...');
  
  // Shutdown channels
  await channelManager.shutdown();
  
  // Close server
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('\n🔴 SIGTERM received, shutting down...');
  
  // Shutdown channels
  await channelManager.shutdown();
  
  // Close server
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

export default app;
