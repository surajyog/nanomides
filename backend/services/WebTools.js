/**
 * WebTools - OpenClaw-style web_search and web_fetch tools
 * 
 * Supports multiple search engines (NO API KEYS REQUIRED for free engines):
 * - DuckDuckGo (free, no API key)
 * - Brave Search API (requires API key, optional)
 * 
 * These are exposed to the LLM as function calls for real-time data.
 */

import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

class WebTools {
  constructor(braveApiKey = null) {
    this.braveApiKey = braveApiKey || process.env.BRAVE_API_KEY;
    this.cache = new Map();
    this.cacheTTL = 15 * 60 * 1000; // 15 minutes
    this.defaultEngine = 'duckduckgo'; // Free, no API key needed
  }
  
  /**
   * Get tool definitions for Gemini function calling
   */
  getToolDefinitions() {
    return [
      {
        name: 'web_search',
        description: 'Search the web for current, real-time information. Use this when the user asks about recent events, current data, news, weather, prices, or anything requiring up-to-date information. Supports DuckDuckGo (free) and Brave Search (if API key configured).',
        parameters: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'The search query'
            },
            count: {
              type: 'number',
              description: 'Number of results to return (1-10)',
              default: 5
            },
            engine: {
              type: 'string',
              description: 'Search engine to use: duckduckgo (free) or brave (requires API key)',
              default: 'duckduckgo'
            }
          },
          required: ['query']
        }
      },
      {
        name: 'web_fetch',
        description: 'Fetch and extract readable content from a specific URL. Use this to read articles, documentation, or web pages when you have a specific URL.',
        parameters: {
          type: 'object',
          properties: {
            url: {
              type: 'string',
              description: 'The URL to fetch content from'
            },
            maxChars: {
              type: 'number',
              description: 'Maximum characters to return (default 50000)',
              default: 50000
            }
          },
          required: ['url']
        }
      }
    ];
  }
  
  /**
   * web_search - Search using DuckDuckGo (free) or Brave (API key)
   */
  async webSearch(query, count = 5, engine = null) {
    const searchEngine = engine || this.defaultEngine;
    
    // Check cache
    const cacheKey = `search:${searchEngine}:${query}:${count}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data;
    }
    
    let result;
    
    try {
      if (searchEngine === 'brave' && this.braveApiKey) {
        result = await this.searchBrave(query, count);
      } else {
        // Default to DuckDuckGo (free, no API key)
        result = await this.searchDuckDuckGo(query, count);
      }
      
      // Cache result
      this.cache.set(cacheKey, {
        data: result,
        timestamp: Date.now()
      });
      
      return result;
      
    } catch (error) {
      console.error('Web search error:', error.message);
      return {
        error: 'Web search failed',
        message: error.message,
        engine: searchEngine
      };
    }
  }
  
  /**
   * Search using DuckDuckGo (FREE, no API key required)
   */
  async searchDuckDuckGo(query, count = 5) {
    try {
      // DuckDuckGo HTML search (no API key needed)
      const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (!response.ok) {
        throw new Error(`DuckDuckGo error: ${response.status}`);
      }
      
      const html = await response.text();
      const $ = cheerio.load(html);
      
      const results = [];
      $('.result').each((i, elem) => {
        if (results.length >= count) return false;
        
        const $elem = $(elem);
        const title = $elem.find('.result__title').text().trim();
        const url = $elem.find('.result__url').attr('href');
        const snippet = $elem.find('.result__snippet').text().trim();
        
        if (title && url) {
          results.push({
            title,
            url: url.startsWith('//') ? 'https:' + url : url,
            description: snippet,
            engine: 'duckduckgo'
          });
        }
      });
      
      return {
        query,
        results,
        count: results.length,
        engine: 'duckduckgo'
      };
      
    } catch (error) {
      console.error('DuckDuckGo search error:', error.message);
      throw error;
    }
  }
  
  /**
   * Search using Brave Search API (requires API key)
   */
  async searchBrave(query, count = 5) {
    if (!this.braveApiKey) {
      throw new Error('Brave API key not configured');
    }
    
    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${count}`,
      {
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': this.braveApiKey
        }
      }
    );
    
    if (!response.ok) {
      throw new Error(`Brave API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    const results = (data.web?.results || []).map(r => ({
      title: r.title,
      url: r.url,
      description: r.description,
      age: r.age,
      engine: 'brave'
    }));
    
    return {
      query,
      results,
      count: results.length,
      engine: 'brave'
    };
  }
  
  /**
   * web_fetch - Fetch content from a URL
   */
  async webFetch(url, maxChars = 50000) {
    // Check cache
    const cacheKey = `fetch:${url}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data;
    }
    
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; OpenClaw/1.0)'
        },
        timeout: 10000
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const contentType = response.headers.get('content-type') || '';
      
      if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
        return {
          error: 'Unsupported content type',
          contentType
        };
      }
      
      let content = await response.text();
      
      // Basic HTML to text conversion
      if (contentType.includes('text/html')) {
        content = this.htmlToText(content);
      }
      
      // Truncate if needed
      if (content.length > maxChars) {
        content = content.substring(0, maxChars) + '\n\n[Content truncated...]';
      }
      
      const result = {
        url,
        content,
        contentType,
        length: content.length
      };
      
      // Cache result
      this.cache.set(cacheKey, {
        data: result,
        timestamp: Date.now()
      });
      
      return result;
      
    } catch (error) {
      console.error('Web fetch error:', error.message);
      return {
        error: 'Web fetch failed',
        message: error.message,
        url
      };
    }
  }
  
  /**
   * Basic HTML to text conversion
   */
  htmlToText(html) {
    const $ = cheerio.load(html);
    
    // Remove unwanted elements
    $('script, style, nav, header, footer, iframe, noscript').remove();
    
    // Get text content
    let text = $('body').text();
    
    // Clean up whitespace
    text = text
      .replace(/\s+/g, ' ')
      .replace(/\n\s*\n/g, '\n\n')
      .trim();
    
    return text;
  }
  
  /**
   * Execute tool call from LLM
   */
  async executeTool(toolName, args) {
    switch (toolName) {
      case 'web_search':
        return await this.webSearch(args.query, args.count || 5, args.engine);
      
      case 'web_fetch':
        return await this.webFetch(args.url, args.maxChars || 50000);
      
      default:
        return { error: 'Unknown tool', toolName };
    }
  }
  
  /**
   * Clear cache
   */
  clearCache() {
    this.cache.clear();
  }
}

export default WebTools;
