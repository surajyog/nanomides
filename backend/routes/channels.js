import express from 'express';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * Channels API Routes (OpenClaw pattern)
 * 
 * Endpoints:
 * - GET /api/channels - List all channels
 * - GET /api/channels/whatsapp/status - WhatsApp status
 * - GET /api/channels/whatsapp/qr - Get QR code
 * - POST /api/channels/whatsapp/send - Send message
 * - POST /api/channels/whatsapp/logout - Logout
 */

// Get all channels status
router.get('/', authenticateToken, (req, res) => {
  try {
    const channelManager = req.app.locals.channelManager;
    
    if (!channelManager) {
      return res.status(503).json({ 
        error: 'Channel manager not initialized' 
      });
    }
    
    const channels = channelManager.getAllChannels();
    
    res.json({ 
      success: true, 
      channels,
      count: channels.length
    });
    
  } catch (error) {
    console.error('Error getting channels:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get WhatsApp status
router.get('/whatsapp/status', authenticateToken, (req, res) => {
  try {
    const channelManager = req.app.locals.channelManager;
    const whatsapp = channelManager?.getChannel('whatsapp');
    
    if (!whatsapp) {
      return res.status(404).json({ 
        error: 'WhatsApp channel not initialized' 
      });
    }
    
    const status = whatsapp.getStatus();
    
    res.json({ 
      success: true, 
      ...status
    });
    
  } catch (error) {
    console.error('Error getting WhatsApp status:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get WhatsApp QR code
router.get('/whatsapp/qr', authenticateToken, (req, res) => {
  try {
    const channelManager = req.app.locals.channelManager;
    const whatsapp = channelManager?.getChannel('whatsapp');
    
    if (!whatsapp) {
      return res.status(404).json({ 
        error: 'WhatsApp channel not initialized' 
      });
    }
    
    const status = whatsapp.getStatus();
    
    res.json({ 
      success: true,
      qrCode: status.qrCode,
      connected: status.connected,
      phoneNumber: status.phoneNumber
    });
    
  } catch (error) {
    console.error('Error getting QR code:', error);
    res.status(500).json({ error: error.message });
  }
});

// Send WhatsApp message
router.post('/whatsapp/send', authenticateToken, async (req, res) => {
  try {
    const { to, message } = req.body;
    
    if (!to || !message) {
      return res.status(400).json({ 
        error: 'Missing required fields: to, message' 
      });
    }
    
    const channelManager = req.app.locals.channelManager;
    const whatsapp = channelManager?.getChannel('whatsapp');
    
    if (!whatsapp) {
      return res.status(404).json({ 
        error: 'WhatsApp channel not initialized' 
      });
    }
    
    if (!whatsapp.isReady) {
      return res.status(503).json({ 
        error: 'WhatsApp not connected' 
      });
    }
    
    const result = await whatsapp.sendMessage(to, message);
    
    res.json({ 
      success: true, 
      ...result
    });
    
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: error.message });
  }
});

// Logout WhatsApp
router.post('/whatsapp/logout', authenticateToken, async (req, res) => {
  try {
    const channelManager = req.app.locals.channelManager;
    const whatsapp = channelManager?.getChannel('whatsapp');
    
    if (!whatsapp) {
      return res.status(404).json({ 
        error: 'WhatsApp channel not initialized' 
      });
    }
    
    const result = await whatsapp.logout();
    
    res.json({ 
      success: true, 
      ...result
    });
    
  } catch (error) {
    console.error('Error logging out:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
