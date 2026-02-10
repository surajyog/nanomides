import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';

const API_URL = '/api';
const DEFAULT_POST = `Introducing Virtual World Bot Reviewer - AI-Powered Content Analysis Platform

We're excited to present Virtual World Bot Reviewer, a revolutionary platform that leverages Gemini 3 Pro to simulate hundreds of AI personas reviewing your content from diverse perspectives.

🎯 Key Features:

• Generate 100-1000 AI Bots with Custom Roles
  Create virtual audiences with any roles you need - engineers, designers, managers, consumers, or domain experts. Each bot has unique personality, knowledge, and perspective.

• Intelligent Batch Processing
  Smart API management with configurable batch sizes (10 bots per batch) and cooldown periods to respect Gemini 3 Pro rate limits. Process 100 bots in ~30 seconds.

• Independent Reviews
  Each bot provides unique, independent feedback based on their role, personality, and expertise. No duplicate reviews - every perspective is authentic.

• Comprehensive AI Summary
  After collecting all reviews, Gemini 3 Pro analyzes the data and provides:
  - Overall verdict and average score
  - Top strengths and weaknesses
  - Actionable improvement suggestions
  - Role-specific insights
  - Next steps recommendations

• Import/Export Bot Audiences
  Save your bot configurations as JSON files and reuse them across multiple content reviews. Build a library of different audiences for consistent testing.

• Professional UI/UX
  Clean, minimalist design with horizontal stepper navigation. White/gray color scheme for professional enterprise feel.

🔧 Technical Architecture:

• Frontend: Vite + React + Tailwind CSS
• Backend: Node.js + Express
• AI Model: Google Gemini 3 Pro Preview
• Icons: Lucide React
• Typography: Inter font family

• Hierarchical Agent System:
  - World Brain (1 API call) - Creates global rules
  - Role Clusters (5-10 calls) - Generates bot groups
  - Bot Instances (JSON) - Stored locally, no API overhead

• Token Management:
  - World Brain: 8,192 tokens
  - Role Clusters: 4,096 tokens each
  - Review Batches: 4,096 tokens each
  - Total for 100 bots: ~40k tokens (well within limits)

💡 Use Cases:

• Product Announcements - Get feedback from diverse stakeholders
• Marketing Content - Test messaging across different audiences
• Technical Documentation - Review from various expertise levels
• Feature Proposals - Gather perspectives from all roles
• Content Strategy - A/B test different approaches

🚀 Why It's Unique:

Unlike traditional chatbots or single-perspective AI tools, Virtual World Bot Reviewer simulates entire populations. You're not getting one AI opinion - you're getting 100+ independent perspectives from different roles, personalities, and expertise levels.

The hierarchical architecture ensures scalability without exploding API costs. The batch processing with cooldowns respects rate limits while maintaining speed.

🎯 Perfect For:

• Product Managers testing feature announcements
• Marketing teams validating campaign messaging
• Content creators seeking diverse feedback
• Developers reviewing technical documentation
• Startups testing product-market fit messaging

Built with Gemini 3 Pro's advanced reasoning capabilities, this platform brings enterprise-grade content analysis to everyone.

Available now at localhost:5173 - Start generating your virtual audience today!`;

function PostReview({ apiKey, bots, onReviewComplete }) {
  const [postContent, setPostContent] = useState(DEFAULT_POST);
  const [batchSize, setBatchSize] = useState(10);
  const [cooldown, setCooldown] = useState(3000);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  const handleReview = async () => {
    if (!apiKey) { alert('Please enter your Gemini API key'); return; }
    if (bots.length === 0) { alert('Please generate bots first'); return; }
    if (!postContent) { alert('Please enter post content'); return; }
    setLoading(true); setProgress(0); setStatus('Starting review...');
    try {
      const response = await fetch(`${API_URL}/review-post`, { 
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/json', 
          'X-API-Key': apiKey 
        }, 
        body: JSON.stringify({ 
          postContent, 
          batchSize, 
          cooldownMs: cooldown,
          temperature  // Send temperature to backend
        }) 
      });
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const readStream = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');
          lines.forEach(line => { if (line.startsWith('data: ')) { const data = JSON.parse(line.slice(6)); handleEvent(data); } });
        }
      };
      await readStream();
    } catch (error) { alert('Error: ' + error.message); setLoading(false); }
  };

  const handleEvent = (data) => {
    console.log('Review event:', data);
    if (data.type === 'start') { setStatus(`Starting review with ${data.totalBots} bots in ${data.totalBatches} batches...`); }
    else if (data.type === 'batch-start') { setStatus(`Processing Batch ${data.batchNum}/${data.totalBatches} (${data.botsInBatch} bots)...`); setProgress(((data.batchNum - 1) / data.totalBatches) * 100); }
    else if (data.type === 'batch-complete') { setStatus(`✓ Batch ${data.batchNum} complete (${data.reviews} reviews)`); }
    else if (data.type === 'cooldown') { setStatus(`Cooling down for ${data.ms}ms...`); }
    else if (data.type === 'generating-summary') { setStatus(`Generating final summary from ${data.totalReviews} reviews...`); setProgress(95); }
    else if (data.type === 'complete') { setProgress(100); setStatus(`Review complete! ${data.reviews.length} reviews collected.`); console.log('Calling onReviewComplete with:', data.reviews.length, 'reviews'); onReviewComplete(data.reviews, data.summary); setLoading(false); }
    else if (data.type === 'error') { console.error('Review error:', data.error); alert('Error: ' + data.error); setLoading(false); }
  };

  return (
    <div className="step-card">
      <h2 className="text-2xl font-semibold text-gray-900 mb-2">Submit Post for Review</h2>
      <p className="text-gray-600 mb-8">Let your bots review your content</p>
      <div className="mb-8"><label className="block text-sm font-medium text-gray-700 mb-2">Post Content</label><textarea value={postContent} onChange={(e) => setPostContent(e.target.value)} rows="12" className="input-field resize-none" placeholder="Paste your post content here..." /></div>
      <div className="grid grid-cols-2 gap-6 mb-8">
        <div><label className="block text-sm font-medium text-gray-700 mb-2">Batch Size (bots per batch)</label><input type="number" value={batchSize} onChange={(e) => setBatchSize(parseInt(e.target.value))} min="5" max="15" className="input-field" /><small className="text-xs text-gray-500 mt-1 block">Recommended: 10 bots per batch for Gemini 3 Pro</small></div>
        <div><label className="block text-sm font-medium text-gray-700 mb-2">Cooldown (milliseconds)</label><input type="number" value={cooldown} onChange={(e) => setCooldown(parseInt(e.target.value))} min="1000" max="10000" step="1000" className="input-field" /></div>
      </div>
      {loading && (<div className="mb-8"><div className="h-2 bg-gray-200 rounded-full overflow-hidden mb-2"><div className="h-full bg-gray-900 transition-all duration-300" style={{ width: `${progress}%` }} /></div><p className="text-sm text-gray-600">{status}</p></div>)}
      <button onClick={handleReview} disabled={loading || bots.length === 0} className="btn btn-primary">{loading ? (<><Loader2 className="w-4 h-4 animate-spin" />Reviewing...</>) : (<><Play className="w-4 h-4" />Start Review</>)}</button>
    </div>
  );
}

export default PostReview;
