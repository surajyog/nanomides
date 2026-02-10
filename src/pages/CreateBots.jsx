import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowLeft } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';

export default function CreateBots() {
  const [count, setCount] = useState(10);
  const [worldContext, setWorldContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalGenerated, setTotalGenerated] = useState(0);
  const [currentRole, setCurrentRole] = useState('');
  const navigate = useNavigate();
  
  // Use refs to track values that need to be accessed in closures
  const progressRef = useRef(0);
  const totalGeneratedRef = useRef(0);

  const handleSSEEvent = useCallback((data) => {
    console.log('SSE event received:', data);
    
    if (data.type === 'start') {
      console.log('START event - totalBots:', data.totalBots);
      progressRef.current = 20;
      setProgress(20);
      setCurrentRole(`Starting generation of ${data.totalBots} bots...`);
    } else if (data.type === 'role-start') {
      console.log('ROLE-START event:', data.role, 'totalGenerated:', data.totalGenerated);
      setCurrentRole(`Generating ${data.role} bots (${data.totalGenerated}/${data.totalBots})...`);
    } else if (data.type === 'role-complete') {
      console.log('ROLE-COMPLETE event:', data.role, 'totalGenerated:', data.totalGenerated, 'totalBots:', data.totalBots);
      const newTotal = data.totalGenerated || 0;
      const newProgress = 20 + Math.floor((newTotal / data.totalBots) * 75);
      console.log('Setting totalGenerated to:', newTotal, 'progress to:', newProgress);
      
      // Update both ref and state
      totalGeneratedRef.current = newTotal;
      progressRef.current = Math.min(newProgress, 95);
      
      setTotalGenerated(newTotal);
      setProgress(Math.min(newProgress, 95));
      setCurrentRole(`✓ ${data.role} complete (${newTotal}/${data.totalBots} bots)`);
    } else if (data.type === 'complete') {
      console.log('COMPLETE event - bots:', data.bots.length);
      const finalCount = data.bots.length;
      console.log('Setting final totalGenerated to:', finalCount);
      
      // Update both ref and state
      totalGeneratedRef.current = finalCount;
      progressRef.current = 100;
      
      setTotalGenerated(finalCount);
      setProgress(100);
      setGenerating(false);
      setCurrentRole(`Complete! Generated ${finalCount} bots`);
      
      alert(`Successfully generated ${finalCount} bots!`);
      setTimeout(() => navigate('/bots'), 1500);
    } else if (data.type === 'error') {
      console.error('ERROR event:', data.error);
      setGenerating(false);
      setCurrentRole('Error occurred');
      alert('Error: ' + data.error);
    }
  }, [navigate]);

  const handleGenerate = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please login first');
      navigate('/login');
      return;
    }

    setGenerating(true);
    setProgress(0);
    setTotalGenerated(0);
    setCurrentRole('Starting...');
    
    // Reset refs
    progressRef.current = 0;
    totalGeneratedRef.current = 0;

    try {
      // Step 1: Generate world brain
      setProgress(5);
      setCurrentRole('Generating world brain...');
      
      // Parse roles - if user enters comma-separated, split them
      // If user enters single text, treat it as topic and use default roles
      let roles = [];
      if (worldContext.includes(',')) {
        // User provided comma-separated roles
        roles = worldContext.split(',').map(r => r.trim()).filter(r => r);
      } else if (worldContext.trim()) {
        // User provided single topic - use it as the role
        roles = [worldContext.trim()];
      } else {
        // No input - use defaults
        roles = ['Expert', 'Analyst', 'Critic', 'Supporter', 'Skeptic'];
      }
      
      console.log('Generating world brain for roles:', roles);
      
      const worldResponse = await fetch(`${API_BASE_URL}/api/generate-world`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          topic: worldContext || 'General Knowledge',
          roles: roles
        })
      });

      if (!worldResponse.ok) {
        const errorText = await worldResponse.text();
        console.error('World brain error:', errorText);
        throw new Error(`Failed to generate world brain: ${errorText}`);
      }

      const { worldBrain } = await worldResponse.json();
      console.log('World brain generated:', worldBrain);
      setProgress(15);
      setCurrentRole('World brain created! Starting bot generation...');

      // Step 2: Generate bots with world brain
      console.log('Starting bot generation with', count, 'bots');
      
      const response = await fetch(`${API_BASE_URL}/api/generate-bots`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          totalBots: count,
          topic: worldContext || 'General Knowledge',
          roles: roles,
          worldBrain: worldBrain
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Bot generation error:', errorText);
        throw new Error(`Failed to start bot generation: ${errorText}`);
      }

      console.log('SSE stream started, reading events...');

      // Read SSE stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              handleSSEEvent(data);
            } catch (e) {
              console.error('Parse error:', e, 'Line:', line);
            }
          }
        }
      }

    } catch (error) {
      console.error('Error generating bots:', error);
      setGenerating(false);
      alert('Error generating bots: ' + error.message);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 p-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/bots')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Library
          </button>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Bots</h1>
          <p className="text-gray-600">Generate AI agents for your civilization</p>
        </div>

        <div className="max-w-2xl">
          {/* Form */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="space-y-6">
              {/* Bot Count */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Number of Bots
                </label>
                <input
                  type="number"
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(1000, parseInt(e.target.value) || 1)))}
                  min="1"
                  max="1000"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  disabled={generating}
                />
                <p className="text-sm text-gray-500 mt-1">Generate 1-1000 bots at once</p>
              </div>

              {/* World Context */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  World Context (Optional)
                </label>
                <textarea
                  value={worldContext}
                  onChange={(e) => setWorldContext(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Describe the world or context for your bots..."
                  disabled={generating}
                />
                <p className="text-sm text-gray-500 mt-1">
                  E.g., "Tech startup ecosystem", "Scientific research community", etc.
                </p>
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {generating ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Generating... {progress}%
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Generate Bots
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Progress */}
          {generating && (
            <div key={`progress-${totalGenerated}`} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Progress</span>
                  <span className="text-sm font-medium text-purple-600">{progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>
              <p className="text-sm text-gray-600">{currentRole}</p>
              {totalGenerated > 0 && (
                <p className="text-sm text-gray-600 mt-2">
                  Generated {totalGenerated} of {count} bots
                </p>
              )}
            </div>
          )}

          {/* Generated Bots Info */}
          {totalGenerated > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Generation Progress
              </h3>
              <p className="text-gray-600">
                Successfully generated {totalGenerated} of {count} bots
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Bots are being saved to your library...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
