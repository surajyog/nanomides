import { useState, useEffect } from 'react';
import { X, FileText, Lightbulb, Code, TrendingUp, MessageSquare, Megaphone, PenTool, BarChart, Shield, Briefcase, ChevronDown, ChevronRight, Search, Settings, LayoutGrid, List } from 'lucide-react';
import TaskTypeSettings from './TaskTypeSettings';
import { API_BASE_URL } from '../config';

// Icon mapping helper
const getIconComponent = (iconName) => {
  const icons = {
    FileText, Lightbulb, Code, TrendingUp, MessageSquare, Megaphone, 
    PenTool, BarChart, Shield, Briefcase
  };
  return icons[iconName] || FileText;
};

      const TASK_TYPES = [
  {
    category: 'General Tasks',
    icon: 'FileText',
    color: 'blue',
    tasks: [
      { id: 'review', name: 'Review Content', description: 'Analyze and provide feedback on content', icon: 'FileText' },
      { id: 'analysis', name: 'Analysis', description: 'Deep dive analysis of topics or data', icon: 'BarChart' },
      { id: 'research', name: 'Research', description: 'Comprehensive research with sources', icon: 'Lightbulb' },
      { id: 'discussion', name: 'Discussion', description: 'Collaborative discussion on topics', icon: 'MessageSquare' },
      { id: 'debate', name: 'Debate', description: 'Structured debate with arguments', icon: 'MessageSquare' },
      { id: 'brainstorm', name: 'Brainstorming', description: 'Generate creative ideas and solutions', icon: 'Lightbulb' },
      { id: 'problem-solving', name: 'Problem Solving', description: 'Find solutions to complex problems', icon: 'Lightbulb' },
    ]
  },
  {
    category: 'Content Creation',
    icon: 'PenTool',
    color: 'purple',
    tasks: [
      { id: 'blog-post', name: 'Blog Post', description: 'SEO-optimized blog posts with research', icon: 'PenTool' },
      { id: 'article', name: 'Article Writing', description: 'Professional articles and essays', icon: 'FileText' },
      { id: 'social-media-post', name: 'Social Media Post', description: 'Platform-specific social content', icon: 'Megaphone' },
      { id: 'social-media-campaign', name: 'Social Campaign', description: 'Multi-platform marketing campaign', icon: 'TrendingUp' },
      { id: 'copywriting', name: 'Copywriting', description: 'Persuasive marketing copy', icon: 'PenTool' },
      { id: 'content-writing', name: 'Content Writing', description: 'General content creation', icon: 'FileText' },
    ]
  },
  {
    category: 'Technical',
    icon: 'Code',
    color: 'green',
    tasks: [
      { id: 'code-review', name: 'Code Review', description: 'Review code quality and best practices', icon: 'Code' },
      { id: 'design-critique', name: 'Design Critique', description: 'Evaluate UI/UX designs', icon: 'Code' },
      { id: 'scientific-research', name: 'Scientific Research', description: 'Academic and scientific analysis', icon: 'Lightbulb' },
    ]
  },
  {
    category: 'Business',
    icon: 'Briefcase',
    color: 'orange',
    tasks: [
      { id: 'market-analysis', name: 'Market Analysis', description: 'Analyze market trends and competitors', icon: 'TrendingUp' },
      { id: 'risk-assessment', name: 'Risk Assessment', description: 'Identify and evaluate risks', icon: 'Shield' },
      { id: 'strategy-planning', name: 'Strategy Planning', description: 'Develop business strategies', icon: 'Briefcase' },
    ]
  }
];

export default function TaskTypeModal({ isOpen, onClose, onSelectTaskType, currentTaskType }) {
  const [expandedCategories, setExpandedCategories] = useState({ 0: true });
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('list'); // Default to list view
  const [showSettings, setShowSettings] = useState(false);
  const [taskTypes, setTaskTypes] = useState(TASK_TYPES);
  const [currentPage, setCurrentPage] = useState(1);

  const TASKS_PER_PAGE = 50;

  useEffect(() => {
    if (isOpen) {
      loadCustomTaskTypes();
    }
  }, [isOpen]);

  const loadCustomTaskTypes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to load task types');

      const data = await response.json();
      setTaskTypes(data.taskTypes || TASK_TYPES);
    } catch (error) {
      console.error('Error loading task types:', error);
      // Fallback to defaults
      setTaskTypes(TASK_TYPES);
    }
  };

  const handleSettingsSave = (types) => {
    setTaskTypes(types);
  };

  if (!isOpen) return null;

  const toggleCategory = (index) => {
    setExpandedCategories(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const selectCategory = (index) => {
    setSelectedCategory(index);
    setCurrentPage(1); // Reset to page 1 when changing category
  };

  const handleSelectTask = (taskId) => {
    onSelectTaskType(taskId);
  };

  // Get available tasks based on selection and search
  const getAvailableTasks = () => {
    let tasks = [];
    
    if (selectedCategory !== null) {
      const category = taskTypes[selectedCategory];
      tasks = category ? category.tasks.map(t => ({ ...t, categoryColor: category.color })) : [];
    } else {
      tasks = taskTypes.flatMap(cat => 
        cat.tasks.map(t => ({ ...t, categoryColor: cat.color, categoryName: cat.category }))
      );
    }

    if (searchTerm) {
      tasks = tasks.filter(task =>
        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return tasks;
  };

  const availableTasks = getAvailableTasks();

  // Pagination
  const totalPages = Math.ceil(availableTasks.length / TASKS_PER_PAGE);
  const startIndex = (currentPage - 1) * TASKS_PER_PAGE;
  const endIndex = startIndex + TASKS_PER_PAGE;
  const paginatedTasks = availableTasks.slice(startIndex, endIndex);

  // Get selected task details
  const getSelectedTaskDetails = () => {
    if (!currentTaskType) return null;
    return taskTypes.flatMap(c => c.tasks).find(t => t.id === currentTaskType);
  };

  const selectedTask = getSelectedTaskDetails();

  const colorClasses = {
    blue: { bg: 'bg-blue-50', icon: 'text-blue-600', border: 'border-blue-200' },
    purple: { bg: 'bg-purple-50', icon: 'text-purple-600', border: 'border-purple-200' },
    green: { bg: 'bg-green-50', icon: 'text-green-600', border: 'border-green-200' },
    orange: { bg: 'bg-orange-50', icon: 'text-orange-600', border: 'border-orange-200' }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Select Task Type</h2>
              <p className="text-gray-600 mt-1">Choose the type of task you want to create</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Three-Panel Layout */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Panel - Categories */}
          <div className="w-64 border-r border-gray-200 flex flex-col bg-gray-50">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900">Categories</h3>
              <p className="text-xs text-gray-500 mt-1">
                {taskTypes.reduce((sum, cat) => sum + cat.tasks.length, 0)} task types
              </p>
            </div>

            <div className="flex-1 overflow-y-auto">
              {/* All Task Types */}
              <button
                onClick={() => setSelectedCategory(null)}
                className={`w-full px-4 py-3 flex items-center gap-3 transition-colors border-l-4 ${
                  selectedCategory === null
                    ? 'bg-purple-50 border-purple-600 text-purple-700'
                    : 'border-transparent hover:bg-gray-100 text-gray-700'
                }`}
              >
                <FileText className="w-5 h-5 flex-shrink-0" />
                <div className="text-left flex-1">
                  <div className="font-medium">All Types</div>
                  <div className="text-xs text-gray-500">
                    {taskTypes.reduce((sum, cat) => sum + cat.tasks.length, 0)} types
                  </div>
                </div>
              </button>

              {/* Categories */}
              {taskTypes.map((category, index) => {
                const CategoryIcon = getIconComponent(category.icon);
                const colors = colorClasses[category.color];
                
                return (
                  <div key={index}>
                    <div className="flex items-center">
                      <button
                        onClick={() => toggleCategory(index)}
                        className="p-3 hover:bg-gray-100 transition-colors"
                      >
                        {expandedCategories[index] ? (
                          <ChevronDown className="w-4 h-4 text-gray-600" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-600" />
                        )}
                      </button>
                      <button
                        onClick={() => selectCategory(index)}
                        className={`flex-1 px-2 py-3 flex items-center gap-3 transition-colors border-l-4 ${
                          selectedCategory === index
                            ? 'bg-purple-50 border-purple-600 text-purple-700'
                            : 'border-transparent hover:bg-gray-100 text-gray-700'
                        }`}
                      >
                        <CategoryIcon className="w-5 h-5 flex-shrink-0" />
                        <div className="text-left flex-1">
                          <div className="font-medium">{category.category}</div>
                          <div className="text-xs text-gray-500">{category.tasks.length} types</div>
                        </div>
                      </button>
                    </div>

                    {/* Task Types */}
                    {expandedCategories[index] && (
                      <div className="bg-white">
                        {category.tasks.map(task => (
                          <button
                            key={task.id}
                            onClick={() => handleSelectTask(task.id)}
                            className={`w-full px-4 py-2 pl-14 text-left transition-colors border-l-4 ${
                              currentTaskType === task.id
                                ? 'bg-purple-100 border-purple-600 text-purple-700'
                                : 'border-transparent hover:bg-gray-50 text-gray-600'
                            }`}
                          >
                            <span className="text-sm font-medium">{task.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Custom */}
              {/* Removed - Custom task types are managed through Customize button */}
            </div>
          </div>

          {/* Middle Panel - Available Task Types */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-900">
                  Available Task Types ({availableTasks.length})
                </h3>
                
                {/* View Mode Toggle */}
                <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                  <button
                    onClick={() => setViewMode('cards')}
                    className={`px-3 py-1.5 flex items-center gap-1.5 transition-colors ${
                      viewMode === 'cards'
                        ? 'bg-purple-600 text-white'
                        : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span className="text-xs">Cards</span>
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-1.5 flex items-center gap-1.5 transition-colors ${
                      viewMode === 'list'
                        ? 'bg-purple-600 text-white'
                        : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span className="text-xs">List</span>
                  </button>
                </div>
              </div>
              
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search task types..."
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Pagination - Top */}
              {totalPages > 1 && (
                <div className="mt-3 pt-3 border-t border-gray-200 flex items-center justify-between">
                  <div className="text-xs text-gray-600">
                    Showing {startIndex + 1}-{Math.min(endIndex, availableTasks.length)} of {availableTasks.length}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-1.5 rounded border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-4 h-4 rotate-180" />
                    </button>
                    
                    <div className="flex gap-1">
                      {[...Array(totalPages)].map((_, i) => {
                        const page = i + 1;
                        if (
                          page === 1 ||
                          page === totalPages ||
                          (page >= currentPage - 1 && page <= currentPage + 1)
                        ) {
                          return (
                            <button
                              key={page}
                              onClick={() => setCurrentPage(page)}
                              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                                currentPage === page
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          );
                        } else if (page === currentPage - 2 || page === currentPage + 2) {
                          return <span key={page} className="px-1 text-gray-400 text-xs">...</span>;
                        }
                        return null;
                      })}
                    </div>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-1.5 rounded border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {availableTasks.length > 0 ? (
                <>
                  {/* Card View */}
                  {viewMode === 'cards' && (
                    <div className="grid grid-cols-1 gap-3">
                      {paginatedTasks.map((task) => {
                        const TaskIcon = getIconComponent(task.icon);
                        const colors = colorClasses[task.categoryColor];
                        const isSelected = currentTaskType === task.id;
                        
                        return (
                          <button
                            key={task.id}
                            onClick={() => handleSelectTask(task.id)}
                            className={`w-full p-4 border-2 rounded-lg text-left transition-all ${
                              isSelected
                                ? `${colors.border} ${colors.bg} ring-2 ring-purple-500`
                                : 'border-gray-200 hover:border-purple-300 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-10 h-10 ${colors.bg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                                <TaskIcon className={`w-5 h-5 ${colors.icon}`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-semibold text-gray-900">{task.name}</h4>
                                  {isSelected && (
                                    <svg className="w-4 h-4 text-purple-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  )}
                                  {task.isWriter && (
                                    <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded">
                                      Writer
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm text-gray-600">{task.description}</p>
                                {task.categoryName && (
                                  <p className="text-xs text-gray-500 mt-1">{task.categoryName}</p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* List View */}
                  {viewMode === 'list' && (
                    <div className="space-y-1">
                      {paginatedTasks.map((task) => {
                        const TaskIcon = getIconComponent(task.icon);
                        const colors = colorClasses[task.categoryColor];
                        const isSelected = currentTaskType === task.id;
                        
                        return (
                          <button
                            key={task.id}
                            onClick={() => handleSelectTask(task.id)}
                            className={`w-full px-4 py-3 border-l-4 rounded-r-lg text-left transition-all ${
                              isSelected
                                ? 'bg-purple-50 border-purple-600 shadow-sm'
                                : 'border-transparent hover:bg-gray-50 hover:border-gray-300'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 ${colors.bg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                                <TaskIcon className={`w-4 h-4 ${colors.icon}`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-medium text-gray-900 text-sm">{task.name}</h4>
                                  {isSelected && (
                                    <svg className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  )}
                                  {task.isWriter && (
                                    <span className="px-1.5 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded">
                                      Writer
                                    </span>
                                  )}
                                  {task.categoryName && (
                                    <>
                                      <span className="text-gray-400 text-xs">•</span>
                                      <span className="text-xs text-gray-500">{task.categoryName}</span>
                                    </>
                                  )}
                                </div>
                                <p className="text-xs text-gray-600 mt-0.5">{task.description}</p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600">No task types found</p>
                    <p className="text-sm text-gray-500 mt-1">Try a different search term</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Selected Task Type */}
          <div className="w-80 border-l border-gray-200 flex flex-col bg-gray-50">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900">Selected</h3>
              <p className="text-xs text-gray-500 mt-1">
                {currentTaskType ? '1 task type selected' : 'No selection'}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {selectedTask ? (
                <div className="space-y-4">
                  <div className="bg-white rounded-lg border-2 border-purple-200 p-4">
                    <div className="flex items-start gap-3 mb-3">
                      {selectedTask.icon && (
                        <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                          {(() => {
                            const SelectedIcon = getIconComponent(selectedTask.icon);
                            return <SelectedIcon className="w-6 h-6 text-purple-600" />;
                          })()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-900 mb-1">{selectedTask.name}</h4>
                        <p className="text-sm text-gray-600">{selectedTask.description}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 text-sm font-medium text-purple-600">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Selected
                    </div>
                  </div>

                  <button
                    onClick={() => onSelectTaskType(null)}
                    className="w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    Clear Selection
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600 text-sm">No task type selected</p>
                    <p className="text-xs text-gray-500 mt-1">Click a task type to select</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between flex-shrink-0">
          <p className="text-sm text-gray-600">
            {currentTaskType ? (
              <>Selected: <span className="font-medium text-gray-900">{selectedTask?.name}</span></>
            ) : (
              'No task type selected'
            )}
          </p>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onClose}
              disabled={!currentTaskType}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      {/* Task Type Settings Modal */}
      <TaskTypeSettings
        isOpen={showSettings}
        onClose={() => {
          setShowSettings(false);
          loadCustomTaskTypes();
        }}
        onSave={handleSettingsSave}
      />
    </div>
  );
}

export { TASK_TYPES };
