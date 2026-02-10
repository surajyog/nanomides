import { useState, useEffect } from 'react';
import { Download, Upload, Loader2, ArrowRight } from 'lucide-react';

const API_URL = '/api';

function BotGeneration({ apiKey, onBotsGenerated }) {
  const [topic, setTopic] = useState('AI Mobile App Development');
  const [botCount, setBotCount] = useState(100);
  const [roles, setRoles] = useState('Software Engineer\nUI/UX Designer\nProduct Manager\nQA Tester\nConsumer');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [generatedBots, setGeneratedBots] = useState([]);

  useEffect(() => {
    const savedData = localStorage.getItem('saved_bots');
    if (savedData) {
      try {
        const data = JSON.parse(savedData);
        if (data.bots && data.bots.length > 0) {
          setGeneratedBots(data.bots);
          onBotsGenerated(data.bots);
          if (data.metadata) {
            setTopic(data.metadata.topic || topic);
            if (data.metadata.roles) {
              setRoles(data.metadata.roles.join('\n'));
            }
          }
          fetch(`${API_URL}/set-bots`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bots: data.bots, metadata: data.metadata })
          }).catch(err => console.error('Error syncing bots:', err));
        }
      } catch (error) {
        console.error('Error loading saved bots:', error);
      }
    }
  }, []);

  const handleExportBots = () => {
    if (generatedBots.length === 0) return;
    const dataStr = JSON.stringify({
      bots: generatedBots,
      metadata: { totalBots: generatedBots.length, topic, roles: roles.split('\n').map(r => r.trim()).filter(r => r), exportedAt: new Date().toISOString() }
    }, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bots-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportBots = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!data.bots || !Array.isArray(data.bots)) {
          alert('Invalid bot file format');
          return;
        }
        setGeneratedBots(data.bots);
        onBotsGenerated(data.bots);
        if (data.metadata) {
          setTopic(data.metadata.topic || topic);
          if (data.metadata.roles) {
            setRoles(data.metadata.roles.join('\n'));
          }
        }
        await fetch(`${API_URL}/set-bots`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bots: data.bots, metadata: data.metadata })
        });
      } catch (error) {
        alert('Error importing bots: ' + error.message);
      }
    };
    reader.readAsText(file);
  };

  const handleGenerate = async () => {
    if (!apiKey) {
      alert('Please enter your Gemini API key');
      return;
    }
    const rolesList = roles.split('\n').map(r => r.trim()).filter(r => r);
    if (!topic || !rolesList.length) {
      alert('Please fill in topic and roles');
      return;
    }
    setLoading(true);
    setProgress(10);
    setStatus('Generating world brain...');
    try {
      const worldResponse = await fetch(`${API_URL}/generate-world`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey
        },
        body: JSON.stringify({ topic, roles: rolesList })
      });
      const { worldBrain } = await worldResponse.json();
      setProgress(20);
      setStatus('Generating bots...');
      const response = await fetch(`${API_URL}/generate-bots`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey
        },
        body: JSON.stringify({
          totalBots: botCount,
          topic,
          roles: rolesList,
          worldBrain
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
          lines.forEach(line => {
            if (line.startsWith('data: ')) {
              const data = JSON.parse(line.slice(6));
              handleEvent(data);
            }
          });
        }
      };
      await readStream();
    } catch (error) {
      alert('Error: ' + error.message);
      setLoading(false);
    }
  };

  const handleEvent = (data) => {
    if (data.type === 'role-start') {
      setStatus(`Generating ${data.role} bots...`);
    } else if (data.type === 'role-complete') {
      setStatus(`✓ ${data.role} complete`);
    } else if (data.type === 'complete') {
      setGeneratedBots(data.bots);
      onBotsGenerated(data.bots);
      setProgress(100);
      setStatus(`Generated ${data.bots.length} bots successfully`);
      setLoading(false);
      localStorage.setItem('saved_bots', JSON.stringify({
        bots: data.bots,
        metadata: data.metadata
      }));
    } else if (data.type === 'error') {
      alert('Error: ' + data.error);
      setLoading(false);
    }
  };

  return (
    <div className="step-card">
      <h2 className="text-2xl font-semibold text-gray-900 mb-2">Generate Bots</h2>
      <p className="text-gray-600 mb-8">Create your virtual audience with custom roles</p>
      <div className="grid grid-cols-2 gap-6 mb-8">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Topic</label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., AI Mobile App Development"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Number of Bots</label>
          <input
            type="number"
            value={botCount}
            onChange={(e) => setBotCount(parseInt(e.target.value))}
            min="10"
            max="1000"
            className="input-field"
          />
        </div>
      </div>
      <div className="mb-8">
        <label className="block text-sm font-medium text-gray-700 mb-2">Roles (one per line)</label>
        <textarea
          value={roles}
          onChange={(e) => setRoles(e.target.value)}
          rows="5"
          className="input-field resize-none font-mono text-sm"
          placeholder="Enter roles, one per line"
        />
      </div>
      {loading && (
        <div className="mb-8">
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden mb-2">
            <div
              className="h-full bg-gray-900 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-gray-600">{status}</p>
        </div>
      )}
      {generatedBots.length > 0 && !loading && (
        <div className="mb-8 p-4 bg-gray-50 rounded-md border border-gray-200">
          <p className="text-sm text-gray-900 font-medium">
            ✓ {generatedBots.length} bots ready
          </p>
        </div>
      )}
      <div className="flex gap-3">
        <button
          onClick={handleGenerate}
          disabled={loading}
          className="btn btn-primary"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              Generate Bots
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
        <button
          onClick={handleExportBots}
          disabled={generatedBots.length === 0}
          className="btn btn-secondary"
        >
          <Download className="w-4 h-4" />
          Export
        </button>
        <label className="btn btn-secondary cursor-pointer">
          <Upload className="w-4 h-4" />
          Import
          <input
            type="file"
            accept=".json"
            onChange={handleImportBots}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}

export default BotGeneration;
