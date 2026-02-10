import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Clock, CheckCircle, XCircle, Play, Bot, FileJson, FileText, Download } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';

// Helper to render content without markdown symbols
const renderContent = (text) => {
  if (!text) return '';
  
  // Remove markdown symbols but keep structure
  return text
    .replace(/^#{1,6}\s+/gm, '') // Remove heading markers
    .replace(/\*\*(.+?)\*\*/g, '$1') // Remove bold markers
    .replace(/\*(.+?)\*/g, '$1') // Remove italic markers
    .replace(/`(.+?)`/g, '$1') // Remove code markers
    .replace(/^\s*[-*+]\s+/gm, '• ') // Convert list markers to bullets
    .replace(/^\s*\d+\.\s+/gm, '• '); // Convert numbered lists to bullets
};

export default function TaskDetail() {
  const { id } = useParams();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // Tab state
  const [showOriginalContent, setShowOriginalContent] = useState(false); // Toggle for original content
  const navigate = useNavigate();

  useEffect(() => {
    fetchTask();
  }, [id]);

  // Separate effect for polling
  useEffect(() => {
    if (!task) return;
    
    // Poll for updates every 2 seconds if task is running
    if (task.status === 'running') {
      const interval = setInterval(() => {
        fetchTask();
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [task?.status]);

  const fetchTask = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/tasks/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to fetch task');

      const data = await response.json();
      setTask(data.task);
    } catch (error) {
      console.error('Error fetching task:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/tasks/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Delete failed');

      alert('Task deleted successfully');
      navigate('/tasks');
    } catch (error) {
      console.error('Error deleting task:', error);
      alert('Failed to delete task');
    }
  };

  const exportToJSON = (data, filename) => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToCSV = (data, filename) => {
    if (!data || data.length === 0) return;

    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header] || '';
          const escaped = String(value).replace(/"/g, '""');
          return escaped.includes(',') ? `"${escaped}"` : escaped;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToHTML = () => {
    if (!task) return;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Task Result - ${task.title || task.task_type}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      max-width: 900px;
      margin: 40px auto;
      padding: 20px;
      line-height: 1.6;
      color: #1f2937;
    }
    h1 { color: #7c3aed; margin-bottom: 10px; }
    h2 { color: #4b5563; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-top: 30px; }
    h3 { color: #6b7280; margin-top: 20px; }
    .status { display: inline-block; padding: 5px 15px; border-radius: 20px; font-weight: 600; }
    .status.completed { background: #d1fae5; color: #065f46; }
    .status.running { background: #dbeafe; color: #1e40af; }
    .status.failed { background: #fee2e2; color: #991b1b; }
    .bot-review {
      border: 2px solid #e5e7eb;
      border-radius: 8px;
      padding: 20px;
      margin: 15px 0;
      background: #f9fafb;
    }
    .bot-review.positive { border-color: #86efac; background: #f0fdf4; }
    .bot-review.negative { border-color: #fca5a5; background: #fef2f2; }
    .bot-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 15px;
    }
    .bot-name { font-weight: 700; font-size: 18px; }
    .bot-role { color: #6b7280; font-size: 14px; }
    .score {
      font-size: 32px;
      font-weight: 700;
      color: #7c3aed;
    }
    .sentiment-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      margin-left: 10px;
    }
    .sentiment-badge.positive { background: #86efac; color: #065f46; }
    .sentiment-badge.negative { background: #fca5a5; color: #991b1b; }
    .sentiment-badge.neutral { background: #d1d5db; color: #374151; }
    .key-points {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 10px 0;
    }
    .key-point {
      background: white;
      border: 1px solid #d1d5db;
      padding: 4px 12px;
      border-radius: 16px;
      font-size: 13px;
    }
    .suggestion {
      margin-top: 15px;
      padding-top: 15px;
      border-top: 1px solid #d1d5db;
      font-style: italic;
      color: #4b5563;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin: 20px 0;
    }
    .stat-card {
      background: #f3f4f6;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .stat-label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
    .stat-value { font-size: 28px; font-weight: 700; color: #1f2937; margin-top: 5px; }
    .content-box {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 20px;
      margin: 20px 0;
      white-space: pre-wrap;
    }
    @media print {
      body { margin: 0; padding: 20px; }
      .bot-review { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <h1>${task.title || task.task_type}</h1>
  <p><span class="status ${task.status}">${task.status}</span></p>
  <p><strong>Created:</strong> ${new Date(task.created_at).toLocaleString()}</p>
  ${task.completed_at ? `<p><strong>Completed:</strong> ${new Date(task.completed_at).toLocaleString()}</p>` : ''}
  
  <h2>Task Details</h2>
  ${task.config?.description ? `<p><strong>Description:</strong> ${task.config.description}</p>` : ''}
  <div class="stats">
    ${task.config?.botCount ? `<div class="stat-card"><div class="stat-label">Bots</div><div class="stat-value">${task.config.botCount}</div></div>` : ''}
    ${task.config?.batchSize ? `<div class="stat-card"><div class="stat-label">Batch Size</div><div class="stat-value">${task.config.batchSize}</div></div>` : ''}
    ${task.config?.cooldownMs ? `<div class="stat-card"><div class="stat-label">Cooldown</div><div class="stat-value">${task.config.cooldownMs}ms</div></div>` : ''}
  </div>

  ${task.result?.summary ? `
    <h2>Final Verdict</h2>
    <div class="stats">
      <div class="stat-card">
        <div class="stat-label">Verdict</div>
        <div class="stat-value" style="font-size: 18px;">${task.result.summary.overallVerdict}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Avg Score</div>
        <div class="stat-value">${task.result.summary.averageScore}/10</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Reviews</div>
        <div class="stat-value">${task.result.reviews?.length || 0}</div>
      </div>
    </div>
    ${task.result.summary.strengths?.length ? `
      <h3>Strengths</h3>
      <ul>${task.result.summary.strengths.map(s => `<li>${renderContent(s)}</li>`).join('')}</ul>
    ` : ''}
    ${task.result.summary.weaknesses?.length ? `
      <h3>Weaknesses</h3>
      <ul>${task.result.summary.weaknesses.map(w => `<li>${renderContent(w)}</li>`).join('')}</ul>
    ` : ''}
    ${task.result.summary.suggestions?.length ? `
      <h3>Suggestions</h3>
      <ul>${task.result.summary.suggestions.map(s => `<li>${renderContent(s)}</li>`).join('')}</ul>
    ` : ''}
  ` : ''}

  ${task.result?.final_content ? `
    <h2>Final Content</h2>
    ${task.result.phases?.final?.quality_score ? `<p><strong>Quality Score:</strong> ${task.result.phases.final.quality_score}/100</p>` : ''}
    <div class="content-box">${renderContent(task.result.final_content)}</div>
  ` : ''}

  ${task.result?.reviews ? `
    <h2>Bot Reviews</h2>
    ${task.result.reviews.map(review => `
      <div class="bot-review ${review.sentiment}">
        <div class="bot-header">
          <div>
            <div class="bot-name">${review.botName}</div>
            <div class="bot-role">${review.role}</div>
          </div>
          <div>
            <span class="score">${review.score}/10</span>
            <span class="sentiment-badge ${review.sentiment}">${review.sentiment}</span>
          </div>
        </div>
        <p>${renderContent(review.review)}</p>
        ${review.keyPoints?.length ? `
          <div class="key-points">
            ${review.keyPoints.map(point => `<span class="key-point">${renderContent(point)}</span>`).join('')}
          </div>
        ` : ''}
        ${review.suggestions ? `<div class="suggestion"><strong>Suggestion:</strong> ${renderContent(review.suggestions)}</div>` : ''}
      </div>
    `).join('')}
  ` : ''}

  ${task.result?.bot_responses ? `
    <h2>Bot Responses</h2>
    ${task.result.bot_responses.map(response => `
      <div class="bot-review">
        <div class="bot-name">${response.bot_name}</div>
        <div class="bot-role">${response.bot_role}</div>
        <p>${renderContent(response.response)}</p>
      </div>
    `).join('')}
  ` : ''}

  <hr style="margin: 40px 0; border: none; border-top: 2px solid #e5e7eb;">
  <p style="text-align: center; color: #9ca3af; font-size: 14px;">
    Generated by Bot Civilization • ${new Date().toLocaleString()}
  </p>
</body>
</html>
    `;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `task-${task.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    if (!task) return;

    // Create a temporary window with the HTML content
    const printWindow = window.open('', '_blank');
    
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Task Result - ${task.title || task.task_type}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      max-width: 900px;
      margin: 40px auto;
      padding: 20px;
      line-height: 1.6;
      color: #1f2937;
    }
    h1 { color: #7c3aed; margin-bottom: 10px; }
    h2 { color: #4b5563; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-top: 30px; }
    .bot-review {
      border: 2px solid #e5e7eb;
      border-radius: 8px;
      padding: 20px;
      margin: 15px 0;
      page-break-inside: avoid;
    }
    @media print {
      body { margin: 0; padding: 20px; }
    }
  </style>
</head>
<body>
  <h1>${task.title || task.task_type}</h1>
  <p><strong>Status:</strong> ${task.status}</p>
  <p><strong>Created:</strong> ${new Date(task.created_at).toLocaleString()}</p>
  
  ${task.result?.summary ? `
    <h2>Final Verdict</h2>
    <p><strong>Overall Verdict:</strong> ${task.result.summary.overallVerdict}</p>
    <p><strong>Average Score:</strong> ${task.result.summary.averageScore}/10</p>
  ` : ''}

  ${task.result?.final_content ? `
    <h2>Final Content</h2>
    <div style="white-space: pre-wrap;">${renderContent(task.result.final_content)}</div>
  ` : ''}

  ${task.result?.reviews ? `
    <h2>Bot Reviews</h2>
    ${task.result.reviews.map(review => `
      <div class="bot-review">
        <h3>${review.botName} (${review.role}) - ${review.score}/10</h3>
        <p>${renderContent(review.review)}</p>
      </div>
    `).join('')}
  ` : ''}
</body>
</html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    
    // Wait for content to load, then print
    printWindow.onload = () => {
      printWindow.print();
    };
  };



  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-6 h-6 text-green-600" />;
      case 'running':
        return <Play className="w-6 h-6 text-blue-600 animate-pulse" />;
      case 'failed':
        return <XCircle className="w-6 h-6 text-red-600" />;
      default:
        return <Clock className="w-6 h-6 text-gray-600" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'running':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />
        <div className="flex-1 p-8">
          <div className="text-center py-16">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Task not found</h2>
            <button
              onClick={() => navigate('/tasks')}
              className="text-purple-600 hover:text-purple-700"
            >
              Back to Tasks
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Check if this is a content creation task
  const isContentTask = ['blog-post', 'default-blog-post', 'article', 'social-media-post', 'social-media-campaign', 'copywriting', 'content-writing'].includes(task.task_type);
  const hasContentResult = task.result && (task.result.content || task.result.final_content);
  const finalContent = task.result?.final_content || task.result?.content;

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 p-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/tasks')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tasks
          </button>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {getStatusIcon(task.status)}
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{task.title || task.task_type}</h1>
                <p className="text-gray-600">Created {new Date(task.created_at).toLocaleString()}</p>
              </div>
            </div>
            <button
              onClick={handleDelete}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete Task
            </button>
          </div>
        </div>

        {/* Status */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h2 className="text-xl font-semibold text-gray-900">Status</h2>
              <span className={`px-4 py-2 rounded-full text-sm font-semibold ${getStatusColor(task.status)}`}>
                {task.status}
              </span>
            </div>
            {task.status === 'running' && (
              <div className="flex items-center gap-2 text-blue-600">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                <span className="text-sm">Task is running...</span>
              </div>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'overview'
                    ? 'border-purple-600 text-purple-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                }`}
              >
                Overview
              </button>
              
              {/* Final Verdict Tab - FIRST TAB after Overview for ALL completed tasks */}
              {task.status === 'completed' && (task.result?.reviews || task.result?.final_content || task.result?.bot_responses) && (
                <button
                  onClick={() => setActiveTab('verdict')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'verdict'
                      ? 'border-purple-600 text-purple-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  Final Verdict
                </button>
              )}
              
              {/* Bot Collaboration Tab (Writer Tasks) */}
              {isContentTask && task.result?.phases && task.status === 'completed' && (
                <button
                  onClick={() => setActiveTab('collaboration')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'collaboration'
                      ? 'border-purple-600 text-purple-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  Bot Collaboration
                </button>
              )}
              
              {/* Bot Reviews Tab (Review Tasks) */}
              {!isContentTask && task.result?.reviews && task.status === 'completed' && (
                <button
                  onClick={() => setActiveTab('reviews')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'reviews'
                      ? 'border-purple-600 text-purple-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  Bot Reviews
                </button>
              )}
              
              {/* Bot Responses Tab (Generic Tasks) */}
              {!isContentTask && task.result?.bot_responses && !task.result?.reviews && task.status === 'completed' && (
                <button
                  onClick={() => setActiveTab('responses')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'responses'
                      ? 'border-purple-600 text-purple-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  Bot Responses
                </button>
              )}
              
              {/* Export Tab */}
              {task.status === 'completed' && (
                <button
                  onClick={() => setActiveTab('export')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'export'
                      ? 'border-purple-600 text-purple-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  Export
                </button>
              )}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Task Metadata</h3>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {task.config?.botCount && (
                        <div className="bg-purple-50 rounded-lg p-3">
                          <p className="text-xs font-medium text-purple-700">Bots Assigned</p>
                          <p className="text-2xl font-bold text-purple-900 mt-1">{task.config.botCount}</p>
                        </div>
                      )}
                      {task.task_type && (
                        <div className="bg-blue-50 rounded-lg p-3">
                          <p className="text-xs font-medium text-blue-700">Task Type</p>
                          <p className="text-sm font-semibold text-blue-900 mt-1">{task.task_type}</p>
                        </div>
                      )}
                      {task.config?.batchSize && (
                        <div className="bg-green-50 rounded-lg p-3">
                          <p className="text-xs font-medium text-green-700">Batch Size</p>
                          <p className="text-2xl font-bold text-green-900 mt-1">{task.config.batchSize}</p>
                        </div>
                      )}
                      {task.config?.cooldownMs && (
                        <div className="bg-orange-50 rounded-lg p-3">
                          <p className="text-xs font-medium text-orange-700">Cooldown</p>
                          <p className="text-sm font-semibold text-orange-900 mt-1">{task.config.cooldownMs}ms</p>
                        </div>
                      )}
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mt-4">
                      <h4 className="text-sm font-semibold text-gray-900 mb-3">Task Information</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Created:</span>
                          <span className="ml-2 font-medium text-gray-900">{new Date(task.created_at).toLocaleString()}</span>
                        </div>
                        {task.completed_at && (
                          <div>
                            <span className="text-gray-600">Completed:</span>
                            <span className="ml-2 font-medium text-gray-900">{new Date(task.completed_at).toLocaleString()}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-gray-600">Status:</span>
                          <span className={`ml-2 font-semibold ${
                            task.status === 'completed' ? 'text-green-600' :
                            task.status === 'running' ? 'text-blue-600' :
                            task.status === 'failed' ? 'text-red-600' :
                            'text-gray-600'
                          }`}>{task.status}</span>
                        </div>
                        {task.tokens_used && (
                          <div>
                            <span className="text-gray-600">Tokens Used:</span>
                            <span className="ml-2 font-medium text-gray-900">{task.tokens_used.toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {task.status === 'pending' && (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <Clock className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                    <p className="text-gray-600 text-lg">Task is pending</p>
                    <p className="text-gray-500 text-sm mt-2">Results will appear once bots start working</p>
                  </div>
                )}

                {task.status === 'running' && (
                  <div className="text-center py-12 bg-blue-50 rounded-lg">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-blue-900 text-lg font-medium">Task is running</p>
                    <p className="text-blue-700 text-sm mt-2">Bots are working on your task...</p>
                  </div>
                )}
                
                {task.status === 'completed' && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-green-900 font-medium">✅ Task completed successfully!</p>
                    <p className="text-green-700 text-sm mt-1">Click "Final Verdict" tab to see results</p>
                  </div>
                )}
              </div>
            )}

            {/* FINAL VERDICT TAB (ALL TASKS - FIRST TAB) */}
            {activeTab === 'verdict' && task.status === 'completed' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Final Verdict</h3>
                  <button
                    onClick={() => setShowOriginalContent(!showOriginalContent)}
                    className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors"
                  >
                    {showOriginalContent ? 'Hide Original Task' : 'Show Original Task'}
                  </button>
                </div>

                {!showOriginalContent && (
                  <div className="space-y-6">
                    {/* REVIEW TASKS - Show Summary */}
                    {task.result?.summary && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="bg-purple-50 rounded-lg p-4">
                            <p className="text-sm font-medium text-purple-700">Overall Verdict</p>
                            <p className="text-2xl font-bold text-purple-900 mt-1">{task.result.summary.overallVerdict}</p>
                          </div>
                          <div className="bg-blue-50 rounded-lg p-4">
                            <p className="text-sm font-medium text-blue-700">Average Score</p>
                            <p className="text-2xl font-bold text-blue-900 mt-1">{task.result.summary.averageScore}/10</p>
                          </div>
                          <div className="bg-green-50 rounded-lg p-4">
                            <p className="text-sm font-medium text-green-700">Total Reviews</p>
                            <p className="text-2xl font-bold text-green-900 mt-1">{task.result.reviews?.length || 0}</p>
                          </div>
                        </div>

                        {task.result.summary.strengths && task.result.summary.strengths.length > 0 && (
                          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                            <h4 className="font-semibold text-green-900 mb-3 flex items-center gap-2">
                              <CheckCircle className="w-5 h-5" />
                              Strengths
                            </h4>
                            <ul className="space-y-2">
                              {task.result.summary.strengths.map((strength, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-gray-800">
                                  <span className="text-green-600 mt-1">•</span>
                                  <span>{renderContent(strength)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {task.result.summary.weaknesses && task.result.summary.weaknesses.length > 0 && (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <h4 className="font-semibold text-red-900 mb-3 flex items-center gap-2">
                              <XCircle className="w-5 h-5" />
                              Weaknesses
                            </h4>
                            <ul className="space-y-2">
                              {task.result.summary.weaknesses.map((weakness, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-gray-800">
                                  <span className="text-red-600 mt-1">•</span>
                                  <span>{renderContent(weakness)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {task.result.summary.suggestions && task.result.summary.suggestions.length > 0 && (
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h4 className="font-semibold text-blue-900 mb-3">💡 Suggestions</h4>
                            <ul className="space-y-2">
                              {task.result.summary.suggestions.map((suggestion, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-gray-800">
                                  <span className="text-blue-600 mt-1">•</span>
                                  <span>{renderContent(suggestion)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}

                    {/* WRITER TASKS - Show Final Content */}
                    {isContentTask && finalContent && !task.result?.summary && (
                      <>
                        {task.result.phases?.final?.quality_score && (
                          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="text-sm font-semibold text-green-900">Quality Score</h4>
                                <p className="text-xs text-green-700 mt-1">Collaborative review rating</p>
                              </div>
                              <div className="text-4xl font-bold text-green-900">
                                {task.result.phases.final.quality_score}/100
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                          <h4 className="font-semibold text-gray-900 mb-4">Final Content</h4>
                          <div className="prose max-w-none">
                            <div className="text-gray-900 leading-relaxed whitespace-pre-wrap">
                              {renderContent(finalContent)}
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* GENERIC TASKS - Show Summary AND Bot Responses */}
                    {!isContentTask && !task.result?.reviews && task.result?.bot_responses && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                          <div className="bg-purple-50 rounded-lg p-4">
                            <p className="text-sm font-medium text-purple-700">Overall Verdict</p>
                            <p className="text-2xl font-bold text-purple-900 mt-1">
                              {task.result.summary?.overallVerdict || 'Task completed successfully'}
                            </p>
                          </div>
                          <div className="bg-blue-50 rounded-lg p-4">
                            <p className="text-sm font-medium text-blue-700">Total Bots</p>
                            <p className="text-2xl font-bold text-blue-900 mt-1">
                              {task.result.bot_responses.length}
                            </p>
                          </div>
                          <div className="bg-green-50 rounded-lg p-4">
                            <p className="text-sm font-medium text-green-700">Task Type</p>
                            <p className="text-2xl font-bold text-green-900 mt-1">
                              {task.task_type}
                            </p>
                          </div>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                          <h4 className="font-semibold text-blue-900 mb-3">Task Summary</h4>
                          <p className="text-gray-700">
                            {typeof task.result.summary === 'string' 
                              ? task.result.summary 
                              : `Task completed successfully by ${task.result.bot_responses.length} bots`}
                          </p>
                          {task.result.summary?.description && (
                            <p className="text-gray-600 mt-2 text-sm">
                              {task.result.summary.description}
                            </p>
                          )}
                        </div>

                        {/* Display Bot Responses */}
                        <div className="space-y-4">
                          <h4 className="font-semibold text-gray-900 text-lg">Bot Responses</h4>
                          {task.result.bot_responses.map((response, idx) => (
                            <div key={idx} className="border-2 border-purple-200 rounded-lg p-4 bg-white">
                              <div className="flex items-center gap-3 mb-3">
                                <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                                  <Bot className="w-5 h-5 text-purple-600" />
                                </div>
                                <div>
                                  <h5 className="font-bold text-gray-900">{response.bot_name}</h5>
                                  <p className="text-sm text-gray-600">{response.bot_role}</p>
                                </div>
                              </div>
                              <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                                {renderContent(response.response)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {showOriginalContent && (
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                    <h4 className="font-semibold text-gray-900 mb-4">Original Task Content</h4>
                    <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                      {task.config?.description || task.metadata?.postContent || task.description || 'No original content available'}
                    </div>
                  </div>
                )}
              </div>
            )}
            {/* COLLABORATION TAB (Writer Tasks - 4 Phases) */}
            {activeTab === 'collaboration' && task.result?.phases && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Bot Collaboration Process</h3>
                <p className="text-gray-600 mb-6">See how {task.result.total_bots || 'multiple'} bots worked together through 4 phases</p>

                {/* Phase 1: Individual Thinking */}
                {task.result.phases.thoughts && task.result.phases.thoughts.length > 0 && (
                  <details className="bg-purple-50 border border-purple-200 rounded-lg" open>
                    <summary className="cursor-pointer p-4 font-semibold text-purple-900 hover:bg-purple-100 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold">1</div>
                        <div>
                          <span className="text-lg">Individual Thinking</span>
                          <p className="text-sm font-normal text-purple-700">Each bot generated their own thoughts</p>
                        </div>
                      </div>
                    </summary>
                    <div className="p-4 pt-0 space-y-3">
                      {task.result.phases.thoughts.map((thought, idx) => (
                        <div key={idx} className="bg-white border border-purple-200 rounded-lg p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Bot className="w-5 h-5 text-purple-600" />
                            <span className="font-semibold text-gray-900">{thought.bot_name}</span>
                            <span className="text-sm text-purple-600">({thought.bot_role})</span>
                          </div>
                          <p className="text-gray-800 whitespace-pre-wrap">{renderContent(thought.thoughts)}</p>
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                {/* Phase 2: Collaborative Planning */}
                {task.result.phases.plan && (
                  <details className="bg-blue-50 border border-blue-200 rounded-lg">
                    <summary className="cursor-pointer p-4 font-semibold text-blue-900 hover:bg-blue-100 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">2</div>
                        <div>
                          <span className="text-lg">Collaborative Planning</span>
                          <p className="text-sm font-normal text-blue-700">Bots combined thoughts into unified plan</p>
                        </div>
                      </div>
                    </summary>
                    <div className="p-4 pt-0">
                      <div className="bg-white border border-blue-200 rounded-lg p-4 space-y-3">
                        {task.result.phases.plan.unified_plan && (
                          <div>
                            <h4 className="font-semibold text-blue-900 mb-2">Unified Plan:</h4>
                            <p className="text-gray-800 whitespace-pre-wrap">{renderContent(task.result.phases.plan.unified_plan)}</p>
                          </div>
                        )}
                        {task.result.phases.plan.key_points && task.result.phases.plan.key_points.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-blue-900 mb-2">Key Points:</h4>
                            <ul className="list-disc list-inside space-y-1 text-gray-800">
                              {task.result.phases.plan.key_points.map((point, idx) => (
                                <li key={idx}>{renderContent(point)}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </details>
                )}

                {/* Phase 3: Writing */}
                {task.result.phases.drafts && task.result.phases.drafts.length > 0 && (
                  <details className="bg-green-50 border border-green-200 rounded-lg">
                    <summary className="cursor-pointer p-4 font-semibold text-green-900 hover:bg-green-100 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center text-white font-bold">3</div>
                        <div>
                          <span className="text-lg">Writing</span>
                          <p className="text-sm font-normal text-green-700">Each bot wrote their version following the plan</p>
                        </div>
                      </div>
                    </summary>
                    <div className="p-4 pt-0 space-y-2">
                      {task.result.phases.drafts.map((draft, idx) => (
                        <details key={idx} className="bg-white border border-green-200 rounded-lg">
                          <summary className="cursor-pointer p-3 font-medium text-green-900 hover:bg-green-50 transition-colors">
                            <div className="flex items-center gap-2">
                              <Bot className="w-4 h-4 text-green-600" />
                              <span>{draft.bot_name}</span>
                              <span className="text-sm text-green-600">({draft.bot_role})</span>
                            </div>
                          </summary>
                          <div className="p-3 pt-0">
                            <div className="mt-2 p-3 bg-gray-50 rounded border border-green-200">
                              <p className="whitespace-pre-wrap text-gray-800 text-sm">{renderContent(draft.draft)}</p>
                            </div>
                          </div>
                        </details>
                      ))}
                    </div>
                  </details>
                )}

                {/* Phase 4: Review & Finalize */}
                {task.result.phases.final && (
                  <details className="bg-orange-50 border border-orange-200 rounded-lg">
                    <summary className="cursor-pointer p-4 font-semibold text-orange-900 hover:bg-orange-100 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-orange-600 rounded-full flex items-center justify-center text-white font-bold">4</div>
                        <div>
                          <span className="text-lg">Review & Finalize</span>
                          <p className="text-sm font-normal text-orange-700">Bots reviewed all drafts and produced final output</p>
                        </div>
                      </div>
                    </summary>
                    <div className="p-4 pt-0">
                      <div className="bg-white border border-orange-200 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-semibold text-orange-900">Final Review Summary</h4>
                          {task.result.phases.final.quality_score && (
                            <span className="px-3 py-1 bg-orange-200 text-orange-900 rounded-full font-bold text-sm">
                              Quality: {task.result.phases.final.quality_score}/100
                            </span>
                          )}
                        </div>
                        {task.result.phases.final.improvements_made && task.result.phases.final.improvements_made.length > 0 && (
                          <div>
                            <h5 className="font-medium text-orange-800 mb-2 text-sm">Improvements Made:</h5>
                            <ul className="list-disc list-inside space-y-1 text-gray-800 text-sm">
                              {task.result.phases.final.improvements_made.map((improvement, idx) => (
                                <li key={idx}>{renderContent(improvement)}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </details>
                )}
              </div>
            )}

            {/* REVIEWS TAB (Review Tasks) */}
            {activeTab === 'reviews' && task.result?.reviews && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Bot Reviews ({task.result.reviews.length})</h3>
                
                {task.result.summary && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="bg-purple-50 rounded-lg p-4">
                      <p className="text-sm font-medium text-purple-700">Overall Verdict</p>
                      <p className="text-xl font-bold text-purple-900 mt-1">{task.result.summary.overallVerdict}</p>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-4">
                      <p className="text-sm font-medium text-blue-700">Average Score</p>
                      <p className="text-xl font-bold text-blue-900 mt-1">{task.result.summary.averageScore}/10</p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-4">
                      <p className="text-sm font-medium text-green-700">Total Reviews</p>
                      <p className="text-xl font-bold text-green-900 mt-1">{task.result.reviews.length}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {task.result.reviews.map((review, idx) => {
                    const sentimentColors = {
                      positive: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', badge: 'bg-green-100' },
                      negative: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', badge: 'bg-red-100' },
                      neutral: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700', badge: 'bg-gray-100' }
                    };
                    const colors = sentimentColors[review.sentiment] || sentimentColors.neutral;

                    return (
                      <div key={idx} className={`border-2 ${colors.border} rounded-lg p-4 ${colors.bg}`}>
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                              <Bot className="w-5 h-5 text-purple-600" />
                            </div>
                            <div>
                              <h4 className="font-bold text-gray-900">{review.botName}</h4>
                              <p className="text-sm text-gray-600">{review.role}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`px-3 py-1 ${colors.badge} ${colors.text} rounded-full text-xs font-semibold uppercase`}>
                              {review.sentiment}
                            </span>
                            <div className="text-right">
                              <div className="text-2xl font-bold text-gray-900">{review.score}</div>
                              <div className="text-xs text-gray-500">/10</div>
                            </div>
                          </div>
                        </div>
                        <p className="text-gray-800 leading-relaxed mb-3">{renderContent(review.review)}</p>
                        {review.keyPoints && review.keyPoints.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-3">
                            {review.keyPoints.map((point, pidx) => (
                              <span key={pidx} className="px-2 py-1 bg-white border border-gray-300 rounded text-xs text-gray-700">
                                {renderContent(point)}
                              </span>
                            ))}
                          </div>
                        )}
                        {review.suggestions && (
                          <div className="mt-3 pt-3 border-t border-gray-300">
                            <p className="text-xs font-semibold text-gray-700 mb-1">Suggestion:</p>
                            <p className="text-sm text-gray-700">{renderContent(review.suggestions)}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* RESPONSES TAB (Generic Tasks) */}
            {activeTab === 'responses' && task.result?.bot_responses && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Bot Responses ({task.result.bot_responses.length})</h3>
                {task.result.bot_responses.map((response, idx) => (
                  <div key={idx} className="border-2 border-purple-200 rounded-lg p-4 bg-purple-50">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                        <Bot className="w-5 h-5 text-purple-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">{response.bot_name}</h4>
                        <p className="text-sm text-gray-600">{response.bot_role}</p>
                      </div>
                    </div>
                    <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{renderContent(response.response)}</p>
                  </div>
                ))}
              </div>
            )}

            {/* EXPORT TAB */}
            {activeTab === 'export' && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Export Options</h3>
                <p className="text-gray-600 mb-6">Download task results in different formats</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* JSON Export */}
                  <button
                    onClick={() => exportToJSON(task, `task-${task.id}-complete.json`)}
                    className="flex items-start gap-4 p-6 border-2 border-blue-200 rounded-lg hover:bg-blue-50 transition-colors text-left"
                  >
                    <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FileJson className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Export as JSON</p>
                      <p className="text-sm text-gray-600">Complete task data including all bot responses, metadata, and configuration</p>
                    </div>
                  </button>
                  
                  {/* CSV Export */}
                  {(task.result?.reviews || task.result?.bot_responses) && (
                    <button
                      onClick={() => {
                        const data = task.result.reviews || task.result.bot_responses;
                        const csvData = data.map(item => ({
                          bot_name: item.botName || item.bot_name,
                          bot_role: item.role || item.bot_role,
                          score: item.score || 'N/A',
                          sentiment: item.sentiment || 'N/A',
                          content: (item.review || item.response || '').substring(0, 500)
                        }));
                        exportToCSV(csvData, `task-${task.id}-results.csv`);
                      }}
                      className="flex items-start gap-4 p-6 border-2 border-green-200 rounded-lg hover:bg-green-50 transition-colors text-left"
                    >
                      <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText className="w-6 h-6 text-green-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 mb-1">Export as CSV</p>
                        <p className="text-sm text-gray-600">Spreadsheet format for data analysis and reporting</p>
                      </div>
                    </button>
                  )}
                  
                  {/* HTML Export */}
                  <button
                    onClick={exportToHTML}
                    className="flex items-start gap-4 p-6 border-2 border-purple-200 rounded-lg hover:bg-purple-50 transition-colors text-left"
                  >
                    <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FileText className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Export as HTML</p>
                      <p className="text-sm text-gray-600">Formatted web page with styling, ready to view in browser</p>
                    </div>
                  </button>
                  
                  {/* PDF Export */}
                  <button
                    onClick={exportToPDF}
                    className="flex items-start gap-4 p-6 border-2 border-orange-200 rounded-lg hover:bg-orange-50 transition-colors text-left"
                  >
                    <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Download className="w-6 h-6 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Export as PDF</p>
                      <p className="text-sm text-gray-600">Print-ready document with professional formatting</p>
                    </div>
                  </button>
                  
                  {/* Markdown Export (for content tasks) */}
                  {finalContent && (
                    <button
                      onClick={() => {
                        const blob = new Blob([finalContent], { type: 'text/markdown' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `task-${task.id}-content.md`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-start gap-4 p-6 border-2 border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors text-left"
                    >
                      <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText className="w-6 h-6 text-indigo-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 mb-1">Export as Markdown</p>
                        <p className="text-sm text-gray-600">Final content in markdown format for easy editing</p>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Task Details</h2>
