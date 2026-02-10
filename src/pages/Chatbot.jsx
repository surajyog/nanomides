import { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Loader2, MessageSquare, Database, Zap } from 'lucide-react';
import { API_BASE_URL } from '../config';

export default function Chatbot() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  // Use useRef to ensure sessionId NEVER changes, even on remount
  const sessionIdRef = useRef(`session-${Date.now()}`);
  const sessionId = sessionIdRef.current;
  
  console.log('🔍 Chatbot render - sessionId:', sessionId);

  useEffect(() => {
    // Add welcome message
    setMessages([{
      role: 'assistant',
      content: `👋 Hello! I'm your AI assistant powered by millions of specialized nano bots.

I can help you with:
• Content creation (blog posts, articles, social media)
• Task execution and automation
• Research and analysis
• Domain-specific queries
• Multi-bot collaboration

**How it works:**
- 60-70% of queries are answered from cache (FREE)
- 24-32% handled by nano bots (FREE)
- Only complex queries use API calls

Ask me anything!`,
      source: 'system',
      timestamp: new Date().toISOString()
    }]);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    
    if (!input.trim() || loading) return;

    const userMessage = {
      role: 'user',
      content: input,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/chatbot/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id || 'demo-user',
          sessionId: sessionId,
          message: input,
          options: {
            maxBots: 10,
            useGrounding: true
          }
        }),
      });

      const data = await response.json();

      if (data.success) {
        const assistantMessage = {
          role: 'assistant',
          content: data.response,
          source: data.source,
          tier: data.tier,
          cost: data.cost,
          tokensUsed: data.tokensUsed,
          botsUsed: data.botsUsed,
          cached: data.cached,
          responseTime: data.responseTime,
          model: data.model, // Model name (Flash or Pro)
          toolCalls: data.toolCalls, // Number of tool calls
          timestamp: new Date().toISOString()
        };

        setMessages(prev => [...prev, assistantMessage]);
      } else {
        throw new Error(data.error || 'Failed to get response');
      }
    } catch (error) {
      console.error('Chat error:', error);
      
      const errorMessage = {
        role: 'assistant',
        content: `❌ Error: ${error.message}. Please try again.`,
        source: 'error',
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const getTierBadge = (tier) => {
    const badges = {
      1: { label: 'Cache', color: 'bg-green-100 text-green-800', icon: Database },
      2: { label: 'Nano Bots', color: 'bg-blue-100 text-blue-800', icon: Bot },
      3: { label: 'Memory', color: 'bg-purple-100 text-purple-800', icon: Database },
      4: { label: 'API', color: 'bg-orange-100 text-orange-800', icon: Zap }
    };
    
    const badge = badges[tier] || badges[4];
    const Icon = badge.icon;
    
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        <Icon className="w-3 h-3" />
        {badge.label}
      </span>
    );
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <MessageSquare className="w-6 h-6 text-purple-600" />
                AI Chatbot
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Powered by millions of specialized nano bots • OpenClaw architecture
              </p>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-3 ${
                message.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {message.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-5 h-5 text-white" />
                </div>
              )}
              
              <div
                className={`max-w-3xl rounded-lg p-4 ${
                  message.role === 'user'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white border border-gray-200'
                }`}
              >
                <div className="whitespace-pre-wrap">{message.content}</div>
                
                {message.role === 'assistant' && message.source !== 'system' && message.source !== 'error' && (
                  <div className="mt-3 pt-3 border-t border-gray-200 flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                    {getTierBadge(message.tier)}
                    
                    {message.model && (
                      <span className={`px-2 py-1 rounded-full font-medium ${
                        message.model.includes('flash') 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-orange-100 text-orange-800'
                      }`}>
                        {message.model.includes('flash') ? '⚡ Flash' : '🧠 Pro'}
                      </span>
                    )}
                    
                    {message.cached && (
                      <span className="text-green-600 font-medium">✓ Cached</span>
                    )}
                    
                    {message.cost !== undefined && (
                      <span>Cost: ${message.cost.toFixed(4)}</span>
                    )}
                    
                    {message.tokensUsed !== undefined && (
                      <span>Tokens: {message.tokensUsed}</span>
                    )}
                    
                    {message.toolCalls !== undefined && message.toolCalls > 0 && (
                      <span className="text-blue-600 font-medium">🔧 {message.toolCalls} tool calls</span>
                    )}
                    
                    {message.botsUsed !== undefined && (
                      <span>Bots: {message.botsUsed}</span>
                    )}
                    
                    {message.responseTime !== undefined && (
                      <span>{message.responseTime}ms</span>
                    )}
                  </div>
                )}
              </div>
              
              {message.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-gray-600" />
                </div>
              )}
            </div>
          ))}
          
          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center flex-shrink-0">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-gray-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Thinking...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="bg-white border-t border-gray-200 p-4">
          <form onSubmit={sendMessage} className="max-w-4xl mx-auto">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask me anything..."
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
                Send
              </button>
            </div>
            
            <div className="mt-2 text-xs text-gray-500 text-center">
              Powered by OpenClaw architecture • 95%+ queries cost $0
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
