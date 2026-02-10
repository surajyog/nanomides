import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';
import { GraduationCap, Brain, Users, Play, Pause, TrendingUp, Clock, Award, CheckCircle, RotateCcw } from 'lucide-react';

export default function TrainingLab() {
  const navigate = useNavigate();
  const [bots, setBots] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Training form state
  const [selectedBots, setSelectedBots] = useState([]);
  const [skillName, setSkillName] = useState('');
  const [duration, setDuration] = useState(24);
  const [targetLevel, setTargetLevel] = useState(10);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000); // Refresh every 5s
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Load bots
      const botsRes = await fetch(`${API_BASE_URL}/api/bots`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const botsData = await botsRes.json();
      setBots(botsData.bots || []);
      
      // Load sessions
      const sessionsRes = await fetch(`${API_BASE_URL}/api/training/sessions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const sessionsData = await sessionsRes.json();
      setSessions(sessionsData.sessions || []);
      
      // Load stats
      const statsRes = await fetch(`${API_BASE_URL}/api/training/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const statsData = await statsRes.json();
      setStats(statsData.stats);
      
      setLoading(false);
    } catch (error) {
      console.error('Load data error:', error);
      setLoading(false);
    }
  };

  const startTraining = async () => {
    if (selectedBots.length === 0) {
      alert('Please select at least one student bot');
      return;
    }
    if (!skillName.trim()) {
      alert('Please enter a skill name');
      return;
    }

    setStarting(true);

    try {
      const token = localStorage.getItem('token');
      
      // Start training for each selected bot
      for (const botId of selectedBots) {
        await fetch(`${API_BASE_URL}/api/training/start`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            studentBotId: botId,
            skillName: skillName.trim(),
            duration,
            targetLevel
          })
        });
      }

      alert(`Training started for ${selectedBots.length} bot(s)!`);
      
      // Reset form
      setSelectedBots([]);
      setSkillName('');
      
      // Reload data
      loadData();
    } catch (error) {
      console.error('Start training error:', error);
      alert('Failed to start training: ' + error.message);
    } finally {
      setStarting(false);
    }
  };

  const pauseSession = async (sessionId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/training/sessions/${sessionId}/pause`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        alert('Training session paused successfully');
        loadData();
      } else {
        const data = await response.json();
        alert('Failed to pause: ' + data.error);
      }
    } catch (error) {
      console.error('Pause session error:', error);
      alert('Failed to pause session');
    }
  };

  const resumeSession = async (sessionId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/training/sessions/${sessionId}/resume`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        alert('Training session resumed successfully');
        loadData();
      } else {
        const data = await response.json();
        alert('Failed to resume: ' + data.error);
      }
    } catch (error) {
      console.error('Resume session error:', error);
      alert('Failed to resume session');
    }
  };

  const toggleBotSelection = (botId) => {
    setSelectedBots(prev => 
      prev.includes(botId) 
        ? prev.filter(id => id !== botId)
        : [...prev, botId]
    );
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-gray-50">
        <Sidebar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading Training Lab...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <GraduationCap className="w-8 h-8 text-purple-600" />
              <h1 className="text-3xl font-bold text-gray-900">AGI Training Lab</h1>
            </div>
            <p className="text-gray-600">
              Train your bots to master skills through verified, pattern-based learning
            </p>
          </div>

          {/* Stats */}
          {stats && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-3">
                  <Brain className="w-8 h-8 text-blue-600" />
                  <div>
                    <p className="text-sm text-gray-600">Active Sessions</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.sessions?.in_progress || 0}</p>
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                  <div>
                    <p className="text-sm text-gray-600">Completed</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.sessions?.completed || 0}</p>
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-3">
                  <Pause className="w-8 h-8 text-orange-600" />
                  <div>
                    <p className="text-sm text-gray-600">Paused</p>
                    <p className="text-2xl font-bold text-gray-900">{sessions.filter(s => s.status === 'paused').length}</p>
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-3">
                  <Award className="w-8 h-8 text-yellow-600" />
                  <div>
                    <p className="text-sm text-gray-600">Skills Mastered</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.skillsMastered || 0}</p>
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-3">
                  <Clock className="w-8 h-8 text-purple-600" />
                  <div>
                    <p className="text-sm text-gray-600">Training Hours</p>
                    <p className="text-2xl font-bold text-gray-900">{Math.round(stats.totalTrainingHours || 0)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Start Training */}
            <div className="bg-white rounded-lg shadow">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Play className="w-5 h-5" />
                  Start Training Session
                </h2>
              </div>
              
              <div className="p-6 space-y-6">
                {/* Select Student Bots */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Student Bots (1-10)
                  </label>
                  <div className="max-h-48 overflow-y-auto border border-gray-300 rounded-lg p-3 space-y-2">
                    {bots.length === 0 ? (
                      <p className="text-sm text-gray-500">No bots available. Create bots first.</p>
                    ) : (
                      bots.map(bot => (
                        <label key={bot.id} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedBots.includes(bot.id)}
                            onChange={() => toggleBotSelection(bot.id)}
                            disabled={!selectedBots.includes(bot.id) && selectedBots.length >= 10}
                            className="rounded text-purple-600"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-900">{bot.name}</p>
                            <p className="text-xs text-gray-500">{bot.role}</p>
                          </div>
                        </label>
                      ))
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Selected: {selectedBots.length}/10
                  </p>
                </div>

                {/* Skill Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Skill to Master
                  </label>
                  <input
                    type="text"
                    value={skillName}
                    onChange={(e) => setSkillName(e.target.value)}
                    placeholder="e.g., Content Writing, Data Analysis, Web Development"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>

                {/* Duration */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Training Duration (hours)
                  </label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value))}
                    min="1"
                    max="720"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>

                {/* Target Level */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Target Mastery Level
                  </label>
                  <input
                    type="number"
                    value={targetLevel}
                    onChange={(e) => setTargetLevel(parseInt(e.target.value))}
                    min="1"
                    max="10"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    10 = Complete mastery (recommended)
                  </p>
                </div>

                {/* Start Button */}
                <button
                  onClick={startTraining}
                  disabled={starting || selectedBots.length === 0 || !skillName.trim()}
                  className="w-full bg-purple-600 text-white py-3 rounded-lg hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {starting ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      Starting Training...
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5" />
                      Start Training
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Active Sessions */}
            <div className="bg-white rounded-lg shadow">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Active Training Sessions
                </h2>
              </div>
              
              <div className="p-6">
                {sessions.filter(s => s.status === 'in_progress').length === 0 ? (
                  <div className="text-center py-12">
                    <Brain className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No active training sessions</p>
                    <p className="text-sm text-gray-400 mt-2">Start a session to begin training</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-96 overflow-y-auto">
                    {sessions.filter(s => s.status === 'in_progress').map(session => {
                      const bot = bots.find(b => b.id === session.student_bot_id);
                      const progress = (session.current_level / session.target_level) * 100;
                      
                      return (
                        <div key={session.id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <p className="font-medium text-gray-900">{bot?.name || 'Unknown Bot'}</p>
                              <p className="text-sm text-gray-600">{session.skill_name}</p>
                            </div>
                            <button
                              onClick={() => pauseSession(session.id)}
                              className="text-orange-600 hover:text-orange-700 p-1 hover:bg-orange-50 rounded"
                              title="Pause training"
                            >
                              <Pause className="w-5 h-5" />
                            </button>
                          </div>
                          
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">Progress</span>
                              <span className="font-medium text-gray-900">
                                Level {session.current_level}/{session.target_level}
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-purple-600 h-2 rounded-full transition-all"
                                style={{ width: `${progress}%` }}
                              ></div>
                            </div>
                            
                            <div className="flex justify-between text-xs text-gray-500 mt-2">
                              <span>Iterations: {session.iterations_completed}</span>
                              <span>Confidence: {session.confidence_score?.toFixed(1)}/10</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Paused Sessions */}
          {sessions.filter(s => s.status === 'paused').length > 0 && (
            <div className="mt-8 bg-white rounded-lg shadow">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Pause className="w-5 h-5" />
                  Paused Training Sessions
                </h2>
              </div>
              
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sessions.filter(s => s.status === 'paused').map(session => {
                    const bot = bots.find(b => b.id === session.student_bot_id);
                    const progress = (session.current_level / session.target_level) * 100;
                    
                    return (
                      <div key={session.id} className="border border-orange-200 bg-orange-50 rounded-lg p-4">
                        <div className="mb-3">
                          <p className="font-medium text-gray-900">{bot?.name || 'Unknown Bot'}</p>
                          <p className="text-sm text-gray-600">{session.skill_name}</p>
                        </div>
                        
                        <div className="space-y-2 mb-4">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Progress</span>
                            <span className="font-medium text-gray-900">
                              Level {session.current_level}/{session.target_level}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-orange-500 h-2 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            ></div>
                          </div>
                          
                          <div className="flex justify-between text-xs text-gray-500 mt-2">
                            <span>Iterations: {session.iterations_completed}</span>
                            <span>Confidence: {session.confidence_score?.toFixed(1)}/10</span>
                          </div>
                        </div>
                        
                        <button
                          onClick={() => resumeSession(session.id)}
                          className="w-full bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 flex items-center justify-center gap-2 text-sm"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Resume Training
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Recent Completed Sessions */}
          <div className="mt-8 bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Recent Completed Sessions
              </h2>
            </div>
            
            <div className="p-6">
              {sessions.filter(s => s.status === 'completed').length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">No completed sessions yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Bot</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Skill</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Level</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Iterations</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Completed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.filter(s => s.status === 'completed').slice(0, 10).map(session => {
                        const bot = bots.find(b => b.id === session.student_bot_id);
                        const completedDate = new Date(session.completed_at).toLocaleDateString();
                        
                        return (
                          <tr key={session.id} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4 text-sm text-gray-900">{bot?.name || 'Unknown'}</td>
                            <td className="py-3 px-4 text-sm text-gray-900">{session.skill_name}</td>
                            <td className="py-3 px-4">
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Level {session.current_level}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">{session.iterations_completed}</td>
                            <td className="py-3 px-4 text-sm text-gray-600">{completedDate}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
