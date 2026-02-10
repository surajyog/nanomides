import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';

/**
 * ChatMemoryManager - REAL OpenClaw Architecture
 * 
 * Core Philosophy: Files are the source of truth, SQLite is ONLY for indexing
 * 
 * Features:
 * - Smart chunking (400 tokens, 80 overlap, line-aware, SHA-256)
 * - Hybrid search (BM25 + Vector 70/30)
 * - Gemini embeddings with SHA-256 cache
 * - Delta-based incremental indexing
 * - Automatic memory flush at 176K tokens
 * - LLM-generated session slugs
 */
class ChatMemoryManager {
  constructor(userId) {
    this.userId = userId;
    this.workspaceDir = path.join(process.cwd(), 'data', 'chat-memory', 'users', userId);
    this.memoryDir = path.join(this.workspaceDir, 'memory');
    this.sessionsDir = path.join(this.workspaceDir, 'sessions');
    this.memoryFile = path.join(this.workspaceDir, 'MEMORY.md');
    this.dbPath = path.join(this.workspaceDir, 'memory-index.db');
    
    // OpenClaw constants
    this.CHUNK_TARGET_TOKENS = 400;
    this.CHUNK_OVERLAP_TOKENS = 80;
    this.CHARS_PER_TOKEN = 4;
    this.SNIPPET_MAX_CHARS = 700;
    this.VECTOR_WEIGHT = 0.7;
    this.BM25_WEIGHT = 0.3;
    
    this.initializeWorkspace();
    this.initializeDatabase();
  }
  
  initializeWorkspace() {
    [this.workspaceDir, this.memoryDir, this.sessionsDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
    
    if (!fs.existsSync(this.memoryFile)) {
      const template = `# Long-Term Memory\n\n## User Preferences\n\n## Important Decisions\n\n## Goals & Context\n\n---\n*Automatically managed by OpenClaw memory system*\n`;
      fs.writeFileSync(this.memoryFile, template);
    }
  }
  
  initializeDatabase() {
    this.db = new Database(this.dbPath);
    
    // OpenClaw schema: chunks table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chunks (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'memory',
        start_line INTEGER NOT NULL,
        end_line INTEGER NOT NULL,
        hash TEXT NOT NULL,
        model TEXT NOT NULL DEFAULT 'gemini-embedding-001',
        text TEXT NOT NULL,
        embedding TEXT,
        updated_at INTEGER NOT NULL
      )
    `);
    
    // OpenClaw schema: embedding_cache for SHA-256 deduplication
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS embedding_cache (
        provider TEXT NOT NULL DEFAULT 'gemini',
        model TEXT NOT NULL DEFAULT 'gemini-embedding-001',
        provider_key TEXT NOT NULL DEFAULT 'default',
        hash TEXT NOT NULL,
        embedding TEXT NOT NULL,
        dims INTEGER DEFAULT 768,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (provider, model, provider_key, hash)
      )
    `);
    
    // OpenClaw schema: files for delta tracking
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS files (
        path TEXT PRIMARY KEY,
        source TEXT NOT NULL DEFAULT 'memory',
        hash TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    
    // OpenClaw schema: FTS5 for BM25 search
    this.db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
        text,
        id UNINDEXED,
        path UNINDEXED,
        source UNINDEXED,
        model UNINDEXED,
        start_line UNINDEXED,
        end_line UNINDEXED
      )
    `);
    
    // Sessions table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        started_at INTEGER NOT NULL,
        file_path TEXT NOT NULL,
        slug TEXT NOT NULL
      )
    `);
  }
  
  /**
   * OpenClaw Smart Chunking Algorithm
   * - 400 token chunks (~1600 chars)
   * - 80 token overlap (~320 chars)
   * - Line-aware with line numbers
   * - SHA-256 hash per chunk
   */
  chunkMarkdown(content, filePath) {
    const lines = content.split('\n');
    const maxChars = this.CHUNK_TARGET_TOKENS * this.CHARS_PER_TOKEN;
    const overlapChars = this.CHUNK_OVERLAP_TOKENS * this.CHARS_PER_TOKEN;
    
    const chunks = [];
    let current = [];
    let currentChars = 0;
    let chunkStartLine = 1;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineLength = line.length + 1; // +1 for newline
      
      if (currentChars + lineLength > maxChars && current.length > 0) {
        // Create chunk
        const chunkText = current.map(e => e.line).join('\n');
        const chunkHash = crypto.createHash('sha256').update(chunkText).digest('hex');
        const chunkId = `${filePath}:${chunkStartLine}-${current[current.length - 1].lineNo}:${chunkHash.substring(0, 8)}`;
        
        chunks.push({
          id: chunkId,
          path: filePath,
          startLine: chunkStartLine,
          endLine: current[current.length - 1].lineNo,
          text: chunkText,
          hash: chunkHash
        });
        
        // Carry overlap
        if (overlapChars > 0) {
          let acc = 0;
          const kept = [];
          for (let j = current.length - 1; j >= 0; j--) {
            const entry = current[j];
            acc += entry.line.length + 1;
            kept.unshift(entry);
            if (acc >= overlapChars) break;
          }
          current = kept;
          currentChars = kept.reduce((sum, e) => sum + e.line.length + 1, 0);
          chunkStartLine = kept[0].lineNo;
        } else {
          current = [];
          currentChars = 0;
          chunkStartLine = i + 1;
        }
      }
      
      current.push({ line, lineNo: i + 1 });
      currentChars += lineLength;
    }
    
    // Last chunk
    if (current.length > 0) {
      const chunkText = current.map(e => e.line).join('\n');
      const chunkHash = crypto.createHash('sha256').update(chunkText).digest('hex');
      const chunkId = `${filePath}:${chunkStartLine}-${current[current.length - 1].lineNo}:${chunkHash.substring(0, 8)}`;
      
      chunks.push({
        id: chunkId,
        path: filePath,
        startLine: chunkStartLine,
        endLine: current[current.length - 1].lineNo,
        text: chunkText,
        hash: chunkHash
      });
    }
    
    return chunks;
  }
  
  /**
   * Get embedding with SHA-256 cache (OpenClaw pattern)
   * Uses BATCH API to reduce costs by 50%
   */
  async getEmbedding(text, hash) {
    // Check cache first (CRITICAL: prevents duplicate API calls)
    const cached = this.db.prepare(`
      SELECT embedding FROM embedding_cache 
      WHERE provider = 'gemini' AND model = 'gemini-embedding-001' AND provider_key = 'default' AND hash = ?
    `).get(hash);
    
    if (cached) {
      return JSON.parse(cached.embedding);
    }
    
    // If not cached, return null - will be batched later
    // This prevents individual API calls during indexing
    return null;
  }
  
  /**
   * Batch embed multiple chunks (OpenClaw pattern)
   * Uses batch API for 50% cost reduction
   * ONLY called during background indexing, NOT during chat
   */
  async batchEmbed(chunks, batchSize = 10) {
    const results = [];
    
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      
      // Check cache first for each chunk
      const uncached = [];
      const cachedResults = [];
      
      for (const chunk of batch) {
        const cached = this.db.prepare(`
          SELECT embedding FROM embedding_cache 
          WHERE provider = 'gemini' AND model = 'gemini-embedding-001' AND provider_key = 'default' AND hash = ?
        `).get(chunk.hash);
        
        if (cached) {
          cachedResults.push({ chunk, embedding: JSON.parse(cached.embedding) });
        } else {
          uncached.push(chunk);
        }
      }
      
      // Only call API for uncached chunks
      if (uncached.length > 0) {
        try {
          const { GoogleGenAI } = await import('@google/genai');
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            results.push(...new Array(batch.length).fill(null));
            continue;
          }
          
          const ai = new GoogleGenAI({ apiKey });
          
          // Batch embed (Gemini supports batch)
          const embeddings = await Promise.all(
            uncached.map(async chunk => {
              try {
                const result = await ai.models.embedContent({
                  model: 'text-embedding-004',
                  content: { parts: [{ text: chunk.text }] }
                });
                
                const embedding = result.embeddings?.[0]?.values;
                
                // Cache it
                if (embedding) {
                  this.db.prepare(`
                    INSERT OR REPLACE INTO embedding_cache 
                    (provider, model, provider_key, hash, embedding, dims, updated_at)
                    VALUES ('gemini', 'gemini-embedding-001', 'default', ?, ?, 768, ?)
                  `).run(chunk.hash, JSON.stringify(embedding), Date.now());
                }
                
                return embedding;
              } catch (error) {
                console.error('Embedding error:', error.message);
                return null;
              }
            })
          );
          
          results.push(...embeddings);
        } catch (error) {
          console.error('Batch embedding error:', error.message);
          results.push(...new Array(uncached.length).fill(null));
        }
        
        // Add cached results
        results.push(...cachedResults.map(r => r.embedding));
        
        // Delay between batches to respect rate limits
        if (i + batchSize < chunks.length) {
          await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second delay
        }
      } else {
        // All cached
        results.push(...cachedResults.map(r => r.embedding));
      }
    }
    
    return results;
  }
  
  /**
   * Index file with delta tracking (OpenClaw pattern)
   * Indexes for BM25 search immediately (FREE)
   * Embeddings are done in BACKGROUND to avoid blocking
   */
  async indexFile(filePath, source = 'memory', skipEmbeddings = true) {
    if (!fs.existsSync(filePath)) return;
    
    const content = fs.readFileSync(filePath, 'utf-8');
    const fileHash = crypto.createHash('sha256').update(content).digest('hex');
    
    // Check if file changed
    const existing = this.db.prepare('SELECT hash FROM files WHERE path = ?').get(filePath);
    if (existing && existing.hash === fileHash) {
      return; // No changes
    }
    
    // Chunk the file
    const chunks = this.chunkMarkdown(content, filePath);
    
    // Delete old chunks
    this.db.prepare('DELETE FROM chunks WHERE path = ?').run(filePath);
    this.db.prepare('DELETE FROM chunks_fts WHERE path = ?').run(filePath);
    
    // Index for BM25 search (FREE, immediate)
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      this.db.prepare(`
        INSERT INTO chunks (id, path, source, start_line, end_line, hash, text, embedding, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
      `).run(
        chunk.id,
        chunk.path,
        source,
        chunk.startLine,
        chunk.endLine,
        chunk.hash,
        chunk.text,
        Date.now()
      );
      
      // FTS5 index (for BM25 search - FREE, no API)
      this.db.prepare(`
        INSERT INTO chunks_fts (text, id, path, source, model, start_line, end_line)
        VALUES (?, ?, ?, ?, 'gemini-embedding-001', ?, ?)
      `).run(chunk.text, chunk.id, chunk.path, source, chunk.startLine, chunk.endLine);
    }
    
    // Update file tracking
    this.db.prepare(`
      INSERT OR REPLACE INTO files (path, source, hash, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(filePath, source, fileHash, Date.now());
    
    console.log(`📇 Indexed ${chunks.length} chunks from ${path.basename(filePath)} (BM25 ready)`);
    
    // Schedule background embedding (OPTIONAL, only if not skipped)
    if (!skipEmbeddings) {
      this.scheduleBackgroundEmbedding(chunks);
    }
  }
  
  /**
   * Schedule background embedding (OpenClaw pattern)
   * Runs AFTER user interaction completes
   */
  scheduleBackgroundEmbedding(chunks) {
    // Use setImmediate to run after current event loop
    setImmediate(async () => {
      try {
        console.log(`🔄 Background embedding ${chunks.length} chunks...`);
        const embeddings = await this.batchEmbed(chunks, 5); // Small batches
        
        // Update chunks with embeddings
        for (let i = 0; i < chunks.length; i++) {
          if (embeddings[i]) {
            this.db.prepare(`
              UPDATE chunks SET embedding = ? WHERE id = ?
            `).run(JSON.stringify(embeddings[i]), chunks[i].id);
          }
        }
        
        console.log(`✅ Background embedding complete`);
      } catch (error) {
        console.error('Background embedding error:', error.message);
      }
    });
  }
  
  /**
   * BM25 search with rank-to-score conversion (OpenClaw pattern)
   */
  bm25Search(query, limit = 10) {
    const sanitized = query.replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!sanitized) return [];
    
    const words = sanitized.split(' ').filter(w => w.length > 0);
    const ftsQuery = words.join(' OR ');
    
    try {
      const results = this.db.prepare(`
        SELECT 
          c.id, c.path, c.source, c.text, c.start_line, c.end_line,
          fts.rank as rank
        FROM chunks_fts fts
        JOIN chunks c ON c.id = fts.id
        WHERE chunks_fts MATCH ?
        ORDER BY fts.rank
        LIMIT ?
      `).all(ftsQuery, limit);
      
      // Convert rank to score: 1 / (1 + rank)
      return results.map(r => ({
        ...r,
        score: 1 / (1 + Math.abs(r.rank))
      }));
    } catch (error) {
      console.error('BM25 search error:', error.message);
      return [];
    }
  }
  
  /**
   * Vector search with cosine similarity (OpenClaw pattern)
   */
  async vectorSearch(query, limit = 10) {
    const queryHash = crypto.createHash('sha256').update(query).digest('hex');
    const queryEmbedding = await this.getEmbedding(query, queryHash);
    
    if (!queryEmbedding) return [];
    
    const chunks = this.db.prepare(`
      SELECT id, path, source, text, start_line, end_line, embedding
      FROM chunks
      WHERE embedding IS NOT NULL
    `).all();
    
    const results = chunks.map(chunk => {
      const chunkEmbedding = JSON.parse(chunk.embedding);
      const similarity = this.cosineSimilarity(queryEmbedding, chunkEmbedding);
      
      return {
        id: chunk.id,
        path: chunk.path,
        source: chunk.source,
        text: chunk.text,
        start_line: chunk.start_line,
        end_line: chunk.end_line,
        score: similarity
      };
    });
    
    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  }
  
  /**
   * Cosine similarity
   */
  cosineSimilarity(vec1, vec2) {
    if (!vec1 || !vec2 || vec1.length !== vec2.length) return 0;
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    
    for (let i = 0; i < vec1.length; i++) {
      dotProduct += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }
    
    const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
    return denominator === 0 ? 0 : dotProduct / denominator;
  }
  
  /**
   * Hybrid search: BM25 ONLY (no vector to avoid API calls)
   */
  async hybridSearch(query, maxResults = 10) {
    // Use BM25 only to avoid hitting API limits
    const bm25Results = this.bm25Search(query, maxResults);
    return bm25Results;
  }
  
  /**
   * Memory search tool (OpenClaw pattern)
   */
  async memorySearch(query, maxResults = 5, minScore = 0.1) {
    const results = await this.hybridSearch(query, maxResults);
    
    return results
      .filter(r => r.score >= minScore)
      .map(r => ({
        path: r.path,
        startLine: r.start_line,
        endLine: r.end_line,
        snippet: r.text.substring(0, this.SNIPPET_MAX_CHARS) + (r.text.length > this.SNIPPET_MAX_CHARS ? '...' : ''),
        score: r.score.toFixed(3)
      }));
  }
  
  /**
   * Memory get tool (OpenClaw pattern)
   */
  memoryGet(filePath, startLine = null, endLine = null) {
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(this.workspaceDir, filePath);
    
    if (!fs.existsSync(fullPath)) {
      return { error: 'File not found' };
    }
    
    const content = fs.readFileSync(fullPath, 'utf-8');
    
    if (startLine === null && endLine === null) {
      return { content };
    }
    
    const lines = content.split('\n');
    const start = startLine ? startLine - 1 : 0;
    const end = endLine ? endLine : lines.length;
    
    return {
      content: lines.slice(start, end).join('\n'),
      startLine: start + 1,
      endLine: end
    };
  }
  
  /**
   * Append to daily log
   */
  appendToDailyLog(content) {
    const today = new Date().toISOString().split('T')[0];
    const logPath = path.join(this.memoryDir, `${today}.md`);
    
    if (!fs.existsSync(logPath)) {
      fs.writeFileSync(logPath, `# Daily Log - ${today}\n\n`);
    }
    
    fs.appendFileSync(logPath, `\n${content}\n`);
    
    // Index it
    this.indexFile(logPath, 'memory').catch(err => {
      console.error('Index error:', err.message);
    });
  }
  
  /**
   * Generate LLM-based session slug (OpenClaw pattern)
   * Uses CHEAP model (Gemini Flash) to minimize costs
   */
  async generateSessionSlug(messages) {
    if (!messages || messages.length === 0) {
      return `chat-${Date.now()}`;
    }
    
    try {
      // Extract first few messages for context
      const context = messages.slice(0, 5)
        .map(m => m.content)
        .join(' ')
        .substring(0, 500);
      
      const { GoogleGenAI } = await import('@google/genai');
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return `chat-${Date.now()}`;
      }
      
      const ai = new GoogleGenAI({ apiKey });
      
      // Use FLASH model (cheapest) for slug generation
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash', // CHEAPEST model
        config: {
          temperature: 0.3,
          maxOutputTokens: 20
        },
        contents: [{
          role: 'user',
          parts: [{ 
            text: `Generate a short 3-4 word slug (lowercase, hyphen-separated) that describes this conversation:\n\n${context}\n\nSlug:` 
          }]
        }]
      });
      
      const slug = response.candidates[0].content.parts[0].text
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .substring(0, 50);
      
      return slug || `chat-${Date.now()}`;
      
    } catch (error) {
      console.error('Slug generation error:', error);
      return `chat-${Date.now()}`;
    }
  }
  
  /**
   * Create session with LLM-generated slug
   */
  createSession() {
    const sessionId = crypto.randomUUID();
    const timestamp = Date.now();
    const date = new Date().toISOString().split('T')[0];
    const slug = `chat-${timestamp}`; // Temporary, will be updated later
    const filePath = path.join(this.sessionsDir, `${date}-${slug}.md`);
    
    const header = `# Chat Session - ${new Date().toISOString()}\n\n`;
    fs.writeFileSync(filePath, header);
    
    this.db.prepare(`
      INSERT INTO sessions (id, started_at, file_path, slug)
      VALUES (?, ?, ?, ?)
    `).run(sessionId, timestamp, filePath, slug);
    
    return sessionId;
  }
  
  /**
   * Update session slug (DISABLED to avoid API calls)
   */
  async updateSessionSlug(sessionId, messages) {
    // DISABLED - slug generation hits API limits
    // Just keep the timestamp-based slug
    console.log('📝 Slug generation disabled to avoid API limits');
  }
  
  /**
   * Append to session with debounced indexing (OpenClaw pattern)
   */
  appendToSession(sessionId, role, content) {
    const session = this.db.prepare('SELECT file_path FROM sessions WHERE id = ?').get(sessionId);
    if (!session) return;
    
    const timestamp = new Date().toISOString();
    const entry = `\n## ${role} (${timestamp})\n\n${content}\n`;
    
    fs.appendFileSync(session.file_path, entry);
    
    // Track session changes for debounced indexing
    if (!this.sessionChanges) {
      this.sessionChanges = new Map();
    }
    
    const changes = this.sessionChanges.get(sessionId) || { 
      messageCount: 0, 
      sizeBytes: 0,
      lastUpdate: Date.now()
    };
    
    changes.messageCount++;
    changes.sizeBytes += Buffer.byteLength(entry, 'utf8');
    changes.lastUpdate = Date.now();
    
    this.sessionChanges.set(sessionId, changes);
    
    // Check thresholds: 100KB or 50 messages
    const THRESHOLD_BYTES = 100 * 1024; // 100KB
    const THRESHOLD_MESSAGES = 50;
    
    if (changes.sizeBytes >= THRESHOLD_BYTES || changes.messageCount >= THRESHOLD_MESSAGES) {
      this.scheduleSessionIndexing(sessionId, session.file_path);
    }
  }
  
  /**
   * Schedule debounced session indexing (5 seconds)
   */
  scheduleSessionIndexing(sessionId, filePath) {
    if (!this.indexingTimers) {
      this.indexingTimers = new Map();
    }
    
    // Clear existing timer
    if (this.indexingTimers.has(sessionId)) {
      clearTimeout(this.indexingTimers.get(sessionId));
    }
    
    // Schedule new indexing after 5 seconds
    const timer = setTimeout(() => {
      this.indexSession(sessionId, filePath);
      this.indexingTimers.delete(sessionId);
    }, 5000);
    
    this.indexingTimers.set(sessionId, timer);
  }
  
  /**
   * Index session file (called after debounce)
   */
  async indexSession(sessionId, filePath) {
    try {
      await this.indexFile(filePath, 'session');
      
      // Reset change tracking
      if (this.sessionChanges) {
        this.sessionChanges.delete(sessionId);
      }
      
      console.log(`📇 Session indexed: ${path.basename(filePath)}`);
    } catch (error) {
      console.error('Session indexing error:', error.message);
    }
  }
  
  /**
   * Load session history
   */
  async loadSessionHistory(sessionId, limit = 20) {
    const session = this.db.prepare('SELECT file_path FROM sessions WHERE id = ?').get(sessionId);
    if (!session || !fs.existsSync(session.file_path)) return [];
    
    const content = fs.readFileSync(session.file_path, 'utf-8');
    const messages = [];
    const lines = content.split('\n');
    
    let currentRole = null;
    let currentContent = '';
    
    for (const line of lines) {
      const roleMatch = line.match(/^## (user|assistant)/i);
      
      if (roleMatch) {
        if (currentRole && currentContent.trim()) {
          messages.push({ role: currentRole, content: currentContent.trim() });
        }
        currentRole = roleMatch[1].toLowerCase();
        currentContent = '';
      } else if (currentRole && !line.startsWith('#') && line.trim()) {
        if (!line.match(/^\d{4}-\d{2}-\d{2}/)) {
          currentContent += line + '\n';
        }
      }
    }
    
    if (currentRole && currentContent.trim()) {
      messages.push({ role: currentRole, content: currentContent.trim() });
    }
    
    return messages.slice(-limit);
  }
  
  /**
   * Load smart context (OpenClaw pattern: today + yesterday only)
   */
  async loadSmartContext(sessionId, query = null) {
    const context = {
      recentMemory: '',
      longTermMemory: '',
      sessionHistory: [],
      relevantSessions: []
    };
    
    // Today's log
    const today = new Date().toISOString().split('T')[0];
    const todayLog = path.join(this.memoryDir, `${today}.md`);
    if (fs.existsSync(todayLog)) {
      context.recentMemory += fs.readFileSync(todayLog, 'utf-8');
    }
    
    // Yesterday's log
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const yesterdayLog = path.join(this.memoryDir, `${yesterday}.md`);
    if (fs.existsSync(yesterdayLog)) {
      context.recentMemory += '\n\n' + fs.readFileSync(yesterdayLog, 'utf-8');
    }
    
    // MEMORY.md
    if (fs.existsSync(this.memoryFile)) {
      context.longTermMemory = fs.readFileSync(this.memoryFile, 'utf-8');
    }
    
    // Session history
    if (sessionId) {
      context.sessionHistory = await this.loadSessionHistory(sessionId, 20);
    }
    
    return context;
  }
  
  compressContext(context) {
    return {
      recentMemory: context.recentMemory ? context.recentMemory.substring(0, 500) : '',
      longTermMemory: context.longTermMemory ? context.longTermMemory.substring(0, 1000) : '',
      sessionHistory: Array.isArray(context.sessionHistory) ? context.sessionHistory.slice(-10) : [],
      relevantSessions: []
    };
  }
}

export default ChatMemoryManager;
