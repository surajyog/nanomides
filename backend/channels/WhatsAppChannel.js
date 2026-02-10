import pkg from 'whatsapp-web.js';
const { Client, LocalAuth } = pkg;
import qrcode from 'qrcode-terminal';
import fs from 'fs';
import path from 'path';

/**
 * WhatsAppChannel - OpenClaw pattern
 * Uses ReplyResolver (stateless) instead of ChatbotGateway (stateful)
 */
class WhatsAppChannel {
  constructor(replyResolver, config = {}) {
    this.replyResolver = replyResolver;
    this.config = config;
    this.client = null;
    this.isReady = false;
    this.isInitializing = false;
    this.qrCode = null;
    this.sessionPath = config.sessionPath || './data/whatsapp-session';
    this.phoneNumber = null;
    this.lastMessageAt = null;
    this.processedMessageIds = new Set(); // Track processed message IDs (OpenClaw pattern)
    this.messageCount = 0;
    this.lastBotReplyTime = null; // Track when bot last replied (loop prevention)
    this.lastBotReplyText = null; // Track bot's last reply text (loop prevention)
    
    this.ensureSessionDirectory();
  }
  
  ensureSessionDirectory() {
    const dir = path.dirname(this.sessionPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  
  /**
   * Initialize WhatsApp client (OpenClaw pattern)
   */
  async initialize() {
    if (this.isInitializing || this.isReady) {
      console.log('⚠️  WhatsApp already initializing or ready');
      return;
    }
    
    this.isInitializing = true;
    console.log('🟢 Initializing WhatsApp channel...');
    
    // Show security status
    const allowedNumbers = process.env.WHATSAPP_ALLOWED_NUMBERS || '';
    const isAllowAll = allowedNumbers === '*' || allowedNumbers === '';
    
    if (isAllowAll) {
      console.log('⚠️  WARNING: WhatsApp whitelist disabled - ALL numbers can interact!');
      console.log('   Set WHATSAPP_ALLOWED_NUMBERS in .env to enable security');
    } else {
      const whitelist = allowedNumbers.split(',').map(n => n.trim()).filter(Boolean);
      console.log(`🔒 WhatsApp whitelist enabled: ${whitelist.length} number(s) allowed`);
      console.log(`   Allowed: ${whitelist.join(', ')}`);
    }
    
    try {
      this.client = new Client({
        authStrategy: new LocalAuth({
          dataPath: this.sessionPath
        }),
        puppeteer: {
          headless: true,
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu'
          ]
        }
      });
      
      // QR Code event (OpenClaw pattern: display QR for linking)
      this.client.on('qr', (qr) => {
        console.log('\n📱 WhatsApp QR Code - Scan with your phone:\n');
        qrcode.generate(qr, { small: true });
        this.qrCode = qr;
        console.log('\n✅ QR Code ready - scan with WhatsApp app');
      });
      
      // Authenticated event
      this.client.on('authenticated', () => {
        console.log('✅ WhatsApp authenticated successfully');
        this.qrCode = null;
      });
      
      // Ready event (OpenClaw pattern: channel is active)
      this.client.on('ready', async () => {
        console.log('✅ WhatsApp client is ready!');
        this.isReady = true;
        this.isInitializing = false;
        
        // Get phone number
        const info = this.client.info;
        this.phoneNumber = info?.wid?.user || 'unknown';
        console.log(`📞 Connected as: ${this.phoneNumber}`);
        
        // DEBUG: Log ALL available events
        console.log('📋 Available client events:', Object.keys(this.client._events || {}));
        
        // DEBUG: Check client state
        console.log('📊 Client state:', {
          isReady: this.client.info ? 'YES' : 'NO',
          platform: this.client.info?.platform,
          pushname: this.client.info?.pushname,
          wid: this.client.info?.wid?.user
        });
        
        // CRITICAL: Try to fetch chats to ensure client is fully initialized
        try {
          const chats = await this.client.getChats();
          console.log(`💬 Found ${chats.length} chats - client is fully initialized`);
        } catch (error) {
          console.error('❌ Failed to fetch chats:', error.message);
        }
      });
      
      // Message event (whatsapp-web.js pattern)
      this.client.on('message', async (msg) => {
        console.log('🔔 RAW MESSAGE EVENT FIRED');
        console.log('   From:', msg.from);
        console.log('   Body:', msg.body);
        console.log('   FromMe:', msg.fromMe);
        console.log('   Type:', msg.type);
        console.log('   HasMedia:', msg.hasMedia);
        console.log('   IsStatus:', msg.isStatus);
        console.log('   Broadcast:', msg.broadcast);
        
        // Check if self-chat
        const isSelfChat = msg.from === msg.to;
        await this.handleIncomingMessage(msg, isSelfChat);
      });
      
      // CRITICAL: Also listen to message_create event (catches ALL messages including own)
      this.client.on('message_create', async (msg) => {
        console.log('🔔 MESSAGE_CREATE EVENT FIRED');
        console.log('   From:', msg.from);
        console.log('   Body:', msg.body);
        console.log('   FromMe:', msg.fromMe);
        console.log('   Type:', msg.type);
        console.log('   ID:', msg.id?._serialized || msg.id);
        
        // OpenClaw Pattern: Deduplicate by message ID
        const messageId = msg.id?._serialized || msg.id;
        if (messageId && this.processedMessageIds.has(messageId)) {
          console.log('🚫 Ignoring duplicate message (already processed)');
          return;
        }
        
        // Check if self-chat mode is enabled (optional feature)
        const selfChatEnabled = process.env.WHATSAPP_SELF_CHAT_ENABLED === 'true';
        
        // SELF-CHAT MODE: If sending to yourself, process ALL messages
        const isSelfChat = msg.from === msg.to;
        
        if (isSelfChat && msg.fromMe && selfChatEnabled) {
          // CRITICAL FIX: Track bot's own replies to prevent loop
          // If this message was sent by the bot (via reply), skip it
          const isRecentBotReply = this.lastBotReplyTime && (Date.now() - this.lastBotReplyTime < 5000);
          const bodyMatchesLastReply = this.lastBotReplyText && msg.body === this.lastBotReplyText;
          
          if (isRecentBotReply && bodyMatchesLastReply) {
            console.log('🚫 Skipping bot\'s own reply (loop prevention)');
            return;
          }
          
          // Mark as processed BEFORE handling (prevents race conditions)
          if (messageId) {
            this.processedMessageIds.add(messageId);
            // Clean up old IDs after 20 minutes (OpenClaw uses 20 min TTL)
            setTimeout(() => this.processedMessageIds.delete(messageId), 20 * 60 * 1000);
          }
          
          console.log('💬 Self-chat detected - processing YOUR message');
          await this.handleIncomingMessage(msg, true);
        } else if (!msg.fromMe) {
          // Normal mode: only process messages from others
          if (messageId) {
            this.processedMessageIds.add(messageId);
            setTimeout(() => this.processedMessageIds.delete(messageId), 20 * 60 * 1000);
          }
          await this.handleIncomingMessage(msg, false);
        }
      });
      
      // DEBUG: Listen to ALL events to see what's firing
      const originalEmit = this.client.emit.bind(this.client);
      this.client.emit = function(event, ...args) {
        if (event !== 'qr' && event !== 'loading_screen' && event !== 'contact_changed') {
          console.log(`🎯 EVENT EMITTED: ${event}`);
        }
        return originalEmit(event, ...args);
      };
      
      // Disconnected event (OpenClaw pattern: handle reconnection)
      this.client.on('disconnected', (reason) => {
        console.log('❌ WhatsApp disconnected:', reason);
        this.isReady = false;
        this.isInitializing = false;
        
        // Auto-reconnect after 5 seconds
        setTimeout(() => {
          console.log('🔄 Attempting to reconnect...');
          this.initialize();
        }, 5000);
      });
      
      // Auth failure event
      this.client.on('auth_failure', (msg) => {
        console.error('❌ WhatsApp authentication failed:', msg);
        this.isReady = false;
        this.isInitializing = false;
        this.qrCode = null;
      });
      
      // Initialize client
      await this.client.initialize();
      
    } catch (error) {
      console.error('❌ WhatsApp initialization error:', error);
      this.isInitializing = false;
      throw error;
    }
  }
  
  /**
   * Handle incoming WhatsApp message (OpenClaw pattern)
   */
  async handleIncomingMessage(msg, isSelfChat = false) {
    try {
      // Ignore own messages UNLESS in self-chat mode
      if (msg.fromMe && !isSelfChat) {
        return;
      }
      
      // Get sender info
      const contact = await msg.getContact();
      const chat = await msg.getChat();
      
      // Determine if group or direct message
      const isGroup = chat.isGroup;
      const chatId = msg.from;
      const userId = contact.id.user; // Phone number without @c.us
      const userName = contact.pushname || contact.name || userId;
      
      // SECURITY: Check if sender is allowed (whitelist)
      const allowedNumbers = process.env.WHATSAPP_ALLOWED_NUMBERS || '';
      const isAllowAll = allowedNumbers === '*' || allowedNumbers === '';
      
      if (!isAllowAll) {
        const whitelist = allowedNumbers.split(',').map(n => n.trim()).filter(Boolean);
        
        if (!whitelist.includes(userId)) {
          console.log(`🚫 Blocked message from ${userName} (${userId}) - not in whitelist`);
          // Silently ignore - don't send any response
          return;
        }
      }
      
      console.log(`✅ Allowed sender: ${userName} (${userId})`);
      
      // WHATSAPP USER MAPPING: Create/get system user for WhatsApp
      // WhatsApp users don't have accounts, so we use a special system user
      const User = (await import('../models/User.js')).default;
      let systemUser = User.findByUsername('whatsapp-system');
      
      if (!systemUser) {
        // Create system user for WhatsApp bots (one-time)
        console.log('🔧 Creating system user for WhatsApp bots...');
        systemUser = await User.create({
          username: 'whatsapp-system',
          email: 'whatsapp@system.local',
          password: 'not-used-' + Math.random().toString(36)
        });
        console.log(`✅ System user created: ${systemUser.id}`);
      }
      
      // Use system user ID for all WhatsApp bot creations
      const dbUserId = systemUser.id;
      
      // For groups, check if bot was mentioned
      if (isGroup) {
        const mentionedIds = msg.mentionedIds || [];
        const selfId = this.client.info.wid._serialized;
        
        // Only respond if mentioned in group
        if (!mentionedIds.includes(selfId)) {
          return;
        }
      }
      
      const message = msg.body;
      
      // Check for empty message
      if (!message || message.trim() === '') {
        console.log(`⚠️  Empty message body, skipping`);
        return;
      }
      
      console.log(`\n📨 WhatsApp message from ${userName} (${userId}):`);
      console.log(`   Message: "${message}"`);
      console.log(`   Chat: ${isGroup ? 'Group' : 'Direct'}`);
      
      // Update stats
      this.messageCount++;
      this.lastMessageAt = Date.now();
      
      // Create session ID (OpenClaw pattern: channel-userId)
      const sessionId = `whatsapp-${userId}`;
      
      // Show typing indicator
      await chat.sendStateTyping();
      
      try {
        // Route to ChatbotGateway or ReplyResolver
        console.log(`🔄 Sending to ${this.replyResolver.chat ? 'ChatbotGateway' : 'ReplyResolver'}...`);
        
        const result = this.replyResolver.chat 
          ? await this.replyResolver.chat(dbUserId, sessionId, message) // Use system user ID
          : await this.replyResolver.getReply(dbUserId, sessionId, message); // Use system user ID
        
        console.log(`📤 Reply:`, {
          hasResponse: !!result,
          hasResponseField: !!result?.response,
          responsePreview: result?.response?.substring(0, 100)
        });
        
        // Send response back to WhatsApp
        if (result && result.response) {
          // Track bot reply (loop prevention for self-chat mode)
          this.lastBotReplyText = result.response;
          this.lastBotReplyTime = Date.now();
          
          await msg.reply(result.response);
          console.log(`✅ Response sent to ${userName}`);
        } else {
          console.error('❌ No response from resolver:', result);
          
          const errorMsg = 'Sorry, I received an empty response. Please try again.';
          this.lastBotReplyText = errorMsg;
          this.lastBotReplyTime = Date.now();
          
          await msg.reply(errorMsg);
        }
        
      } catch (error) {
        console.error('❌ Error processing message:', error);
        
        // Track error message (loop prevention)
        const errorMsg = 'Sorry, I encountered an error processing your request. Please try again.';
        this.lastBotReplyText = errorMsg;
        this.lastBotReplyTime = Date.now();
        
        // Send error message
        await msg.reply(errorMsg);
      }
      
    } catch (error) {
      console.error('❌ Error handling WhatsApp message:', error);
    }
  }
  
  /**
   * Send message to WhatsApp user (OpenClaw pattern)
   */
  async sendMessage(to, message, options = {}) {
    if (!this.isReady) {
      throw new Error('WhatsApp client not ready');
    }
    
    try {
      // Normalize phone number
      const chatId = to.includes('@c.us') ? to : `${to}@c.us`;
      
      // Send message
      const result = await this.client.sendMessage(chatId, message);
      
      console.log(`✅ Message sent to ${to}`);
      
      return {
        success: true,
        messageId: result.id._serialized,
        timestamp: result.timestamp
      };
      
    } catch (error) {
      console.error('❌ Error sending message:', error);
      throw error;
    }
  }
  
  /**
   * Get channel status (OpenClaw pattern)
   */
  getStatus() {
    const allowedNumbers = process.env.WHATSAPP_ALLOWED_NUMBERS || '';
    const isAllowAll = allowedNumbers === '*' || allowedNumbers === '';
    
    return {
      channel: 'whatsapp',
      connected: this.isReady,
      initializing: this.isInitializing,
      phoneNumber: this.phoneNumber,
      qrCode: this.qrCode,
      lastMessageAt: this.lastMessageAt,
      messageCount: this.messageCount,
      sessionPath: this.sessionPath,
      security: {
        allowAll: isAllowAll,
        allowedNumbers: isAllowAll ? ['*'] : allowedNumbers.split(',').map(n => n.trim()).filter(Boolean),
        whitelistEnabled: !isAllowAll
      }
    };
  }
  
  /**
   * Logout and clear session (OpenClaw pattern)
   */
  async logout() {
    if (!this.client) {
      return { success: true, message: 'No active session' };
    }
    
    try {
      await this.client.logout();
      this.isReady = false;
      this.phoneNumber = null;
      this.qrCode = null;
      
      console.log('✅ WhatsApp logged out successfully');
      
      return { success: true, message: 'Logged out successfully' };
      
    } catch (error) {
      console.error('❌ Logout error:', error);
      throw error;
    }
  }
  
  /**
   * Destroy client (OpenClaw pattern)
   */
  async destroy() {
    if (this.client) {
      await this.client.destroy();
      this.client = null;
      this.isReady = false;
      this.isInitializing = false;
    }
  }
}

export default WhatsAppChannel;
