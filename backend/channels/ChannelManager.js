import WhatsAppChannel from './WhatsAppChannel.js';

/**
 * ChannelManager - OpenClaw pattern
 * Manages channels with ReplyResolver (stateless)
 */
class ChannelManager {
  constructor(replyResolver) {
    this.replyResolver = replyResolver;
    this.channels = new Map();
    
    console.log('📡 Channel Manager initialized');
  }
  
  /**
   * Initialize WhatsApp channel (OpenClaw pattern)
   */
  async initializeWhatsApp(config = {}) {
    console.log('🟢 Setting up WhatsApp channel...');
    
    try {
      const whatsapp = new WhatsAppChannel(this.replyResolver, config);
      await whatsapp.initialize();
      
      this.channels.set('whatsapp', whatsapp);
      
      console.log('✅ WhatsApp channel registered');
      
      return whatsapp;
      
    } catch (error) {
      console.error('❌ WhatsApp initialization failed:', error);
      throw error;
    }
  }
  
  /**
   * Get specific channel
   */
  getChannel(name) {
    return this.channels.get(name);
  }
  
  /**
   * Get all channels status (OpenClaw pattern)
   */
  getAllChannels() {
    const channels = [];
    
    for (const [name, channel] of this.channels.entries()) {
      channels.push({
        name,
        ...channel.getStatus()
      });
    }
    
    return channels;
  }
  
  /**
   * Check if channel is active
   */
  isChannelActive(name) {
    const channel = this.channels.get(name);
    return channel && channel.isReady;
  }
  
  /**
   * Send message through specific channel
   */
  async sendMessage(channelName, to, message, options = {}) {
    const channel = this.channels.get(channelName);
    
    if (!channel) {
      throw new Error(`Channel ${channelName} not found`);
    }
    
    if (!channel.isReady) {
      throw new Error(`Channel ${channelName} not ready`);
    }
    
    return await channel.sendMessage(to, message, options);
  }
  
  /**
   * Shutdown all channels (OpenClaw pattern)
   */
  async shutdown() {
    console.log('🔴 Shutting down all channels...');
    
    for (const [name, channel] of this.channels.entries()) {
      try {
        await channel.destroy();
        console.log(`✅ ${name} channel shut down`);
      } catch (error) {
        console.error(`❌ Error shutting down ${name}:`, error);
      }
    }
    
    this.channels.clear();
  }
}

export default ChannelManager;
