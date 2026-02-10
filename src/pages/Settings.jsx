import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { Key, Server, Shield, Info } from 'lucide-react';

export default function Settings() {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Settings</h1>
          <p className="text-gray-600 mb-8">System configuration and information</p>

          {/* API Configuration Info */}
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <Key className="w-6 h-6 text-purple-600" />
              <h2 className="text-xl font-bold text-gray-900">API Configuration</h2>
            </div>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-blue-900 font-medium mb-2">
                    Server-Side API Key Management
                  </p>
                  <p className="text-sm text-blue-800">
                    For security and production readiness, all API keys are now managed server-side through environment variables. 
                    This ensures your API keys are never exposed to the frontend or stored in browser storage.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
                <Server className="w-5 h-5 text-gray-600 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 mb-1">Backend Configuration</p>
                  <p className="text-sm text-gray-600">
                    API keys are configured in <code className="bg-gray-200 px-2 py-1 rounded text-xs">backend/.env</code> file
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    Variable: <code className="bg-gray-200 px-2 py-1 rounded">GEMINI_API_KEY</code>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
                <Shield className="w-5 h-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 mb-1">Security Benefits</p>
                  <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                    <li>API keys never exposed to frontend</li>
                    <li>No storage in browser localStorage</li>
                    <li>Centralized key management</li>
                    <li>Production-ready security</li>
                    <li>Easy key rotation</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* System Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">System Information</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Platform Version</p>
                <p className="font-medium text-gray-900">2.0.0</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">AI Model</p>
                <p className="font-medium text-gray-900">Gemini 3 (Flash & Pro)</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Database</p>
                <p className="font-medium text-gray-900">SQLite with FTS5</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Architecture</p>
                <p className="font-medium text-gray-900">OpenClaw-Inspired</p>
              </div>
            </div>
          </div>

          {/* Administrator Note */}
          <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-900">
              <strong>Note for Administrators:</strong> To configure or update the Gemini API key, 
              edit the <code className="bg-yellow-100 px-2 py-1 rounded">backend/.env</code> file and restart the backend server.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
