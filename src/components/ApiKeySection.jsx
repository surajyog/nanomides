import { useState } from 'react';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';

function ApiKeySection({ apiKey, onApiKeyChange }) {
  const [showKey, setShowKey] = useState(false);
  const [localKey, setLocalKey] = useState(apiKey);

  const handleSubmit = () => {
    onApiKeyChange(localKey);
  };

  return (
    <div className="step-card">
      <div className="max-w-2xl">
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Enter your API Key</h2>
        <p className="text-gray-600 mb-8">
          Get your Gemini API key from{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-gray-900 underline">
            Google AI Studio
          </a>
        </p>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Gemini API Key
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={localKey}
                onChange={(e) => setLocalKey(e.target.value)}
                placeholder="AIzaSy..."
                className="input-field pr-12"
              />
              <button
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 hover:bg-gray-100 rounded transition-colors"
              >
                {showKey ? (
                  <EyeOff className="w-5 h-5 text-gray-400" />
                ) : (
                  <Eye className="w-5 h-5 text-gray-400" />
                )}
              </button>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-md border border-gray-200">
            <p className="text-sm text-gray-600">
              🔒 Your API key is stored locally in your browser and never sent to our servers
            </p>
          </div>

          <button
            onClick={handleSubmit}
            disabled={!localKey}
            className="btn btn-primary"
          >
            Continue
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default ApiKeySection;
