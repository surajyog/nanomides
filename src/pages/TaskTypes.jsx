import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';
import { TASK_TYPES } from '../components/TaskTypeModal';
import { 
  Search, LayoutGrid, List, ChevronDown, ChevronRight, FileType, Plus, Settings, Edit2, Trash2,
  FileText, PenTool, Code, Briefcase, Lightbulb, MessageSquare, Megaphone, 
  TrendingUp, BarChart, Shield, Folder
} from 'lucide-react';
import TaskTypeSettings from '../components/TaskTypeSettings';

// Icon mapping helper
const getIconComponent = (iconName) => {
  const icons = {
    FileText, PenTool, Code, Briefcase, Lightbulb, MessageSquare, 
    Megaphone, TrendingUp, BarChart, Shield, Folder, FileType
  };
  return icons[iconName] || FileText;
};

export default function TaskTypes() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTaskType, setSelectedTaskType] = useState(null);
  const [expandedCategories, setExpandedCategories] = useState({ 0: true });
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('cards');
  const [showSettings, setShowSettings] = useState(false);
  const [taskTypes, setTaskTypes] = useState(TASK_TYPES);
  const [editingTask, setEditingTask] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const navigate = useNavigate();

  const TASKS_PER_PAGE = 50;

  useEffect(() => {
    loadCustomTaskTypes();
  }, []);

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

  const toggleCategory = (index) => {
    setExpandedCategories(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const selectCategory = (categoryId, taskId = null) => {
    setSelectedCategory(categoryId);
    setSelectedTaskType(taskId);
    setCurrentPage(1); // Reset to page 1 when changing category
  };

  const handleCreateTask = (taskId) => {
    navigate('/tasks/create', { state: { taskType: taskId } });
  };

  const handleEditTask = async (task) => {
    setEditingTask(task);
  };

  const handleSaveEdit = async (taskId, updates) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types/types/${taskId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updates)
      });

      if (!response.ok) throw new Error('Failed to update task type');

      await loadCustomTaskTypes();
      setEditingTask(null);
    } catch (error) {
      console.error('Error updating task:', error);
      alert('Failed to update task type');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!confirm('Are you sure you want to delete this task type?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types/types/${taskId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to delete task type');

      await loadCustomTaskTypes();
    } catch (error) {
      console.error('Error deleting task:', error);
      alert('Failed to delete task type');
    }
  };

  const getFilteredTasks = () => {
    let tasks = [];
    
    if (selectedCategory === 'all') {
      tasks = taskTypes.flatMap(cat => cat.tasks.map(t => ({ ...t, category: cat.category, color: cat.color })));
    } else if (selectedTaskType) {
      const category = taskTypes.find(c => c.tasks.some(t => t.id === selectedTaskType));
      tasks = category ? [{ ...category.tasks.find(t => t.id === selectedTaskType), category: category.category, color: category.color }] : [];
    } else {
      const category = taskTypes[selectedCategory];
      tasks = category ? category.tasks.map(t => ({ ...t, category: category.category, color: category.color })) : [];
    }

    if (searchTerm) {
      tasks = tasks.filter(task =>
        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return tasks;
  };

  const filteredTasks = getFilteredTasks();

  // Pagination
  const totalPages = Math.ceil(filteredTasks.length / TASKS_PER_PAGE);
  const startIndex = (currentPage - 1) * TASKS_PER_PAGE;
  const endIndex = startIndex + TASKS_PER_PAGE;
  const paginatedTasks = filteredTasks.slice(startIndex, endIndex);

  const getPageTitle = () => {
    if (selectedTaskType) {
      const task = taskTypes.flatMap(c => c.tasks).find(t => t.id === selectedTaskType);
      return task?.name || 'Task Type';
    }
    if (selectedCategory === 'all') return 'All Task Types';
    return taskTypes[selectedCategory]?.category || 'Task Types';
  };

  const colorClasses = {
    blue: { bg: 'bg-blue-50', icon: 'text-blue-600', border: 'border-blue-200' },
    purple: { bg: 'bg-purple-50', icon: 'text-purple-600', border: 'border-purple-200' },
    green: { bg: 'bg-green-50', icon: 'text-green-600', border: 'border-green-200' },
    orange: { bg: 'bg-orange-50', icon: 'text-orange-600', border: 'border-orange-200' }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar collapsed={true} />
      
      {/* Two-Panel Layout */}
      <div className="flex flex-1 h-screen overflow-hidden">
        {/* Left Panel - Categories */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full">
          <div className="p-4 border-b border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">Categories</h3>
            <p className="text-xs text-gray-500">{taskTypes.reduce((sum, cat) => sum + cat.tasks.length, 0)} task types</p>
          </div>

          <div className="flex-1 overflow-y-auto">
            {/* All Task Types */}
            <button
              onClick={() => selectCategory('all')}
              className={`w-full px-4 py-3 flex items-center justify-between transition-colors border-l-4 ${
                selectedCategory === 'all' && !selectedTaskType
                  ? 'bg-purple-50 border-purple-600 text-purple-700'
                  : 'border-transparent hover:bg-gray-50 text-gray-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <FileType className="w-5 h-5 flex-shrink-0" />
                <div className="text-left">
                  <div className="font-medium">All Task Types</div>
                  <div className="text-xs text-gray-500">{taskTypes.reduce((sum, cat) => sum + cat.tasks.length, 0)} types</div>
                </div>
              </div>
            </button>

            {/* Categories */}
            {taskTypes.map((category, index) => {
              const CategoryIcon = getIconComponent(category.icon);
              
              return (
                <div key={index}>
                  <div className="flex items-center">
                    <button
                      onClick={() => toggleCategory(index)}
                      className="p-3 hover:bg-gray-50 transition-colors"
                    >
                      {expandedCategories[index] ? (
                        <ChevronDown className="w-4 h-4 text-gray-600" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-600" />
                      )}
                    </button>
                    <button
                      onClick={() => selectCategory(index)}
                      className={`flex-1 px-2 py-3 flex items-center justify-between transition-colors border-l-4 ${
                        selectedCategory === index && !selectedTaskType
                          ? 'bg-purple-50 border-purple-600 text-purple-700'
                          : 'border-transparent hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <CategoryIcon className="w-5 h-5 flex-shrink-0" />
                        <div className="text-left">
                          <div className="font-medium">{category.category}</div>
                          <div className="text-xs text-gray-500">{category.tasks.length} types</div>
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Task Types */}
                  {expandedCategories[index] && (
                    <div className="bg-gray-50">
                      {category.tasks.map(task => (
                        <button
                          key={task.id}
                          onClick={() => selectCategory(index, task.id)}
                          className={`w-full px-4 py-2 pl-14 flex items-center justify-between transition-colors border-l-4 ${
                            selectedTaskType === task.id
                              ? 'bg-purple-100 border-purple-600 text-purple-700'
                              : 'border-transparent hover:bg-gray-100 text-gray-600'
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
          </div>
        </div>

        {/* Right Panel - Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">{getPageTitle()}</h1>
                  <p className="text-sm text-gray-600 mt-1">{filteredTasks.length} task types</p>
                </div>
                
                {/* View Mode Toggle */}
                <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                  <button
                    onClick={() => setViewMode('cards')}
                    className={`px-4 py-2 flex items-center gap-2 transition-colors ${
                      viewMode === 'cards'
                        ? 'bg-purple-600 text-white'
                        : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                    <span className="text-sm">Cards</span>
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`px-4 py-2 flex items-center gap-2 transition-colors ${
                      viewMode === 'list'
                        ? 'bg-purple-600 text-white'
                        : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <List className="w-4 h-4" />
                    <span className="text-sm">List</span>
                  </button>
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search task types..."
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Pagination - Top */}
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between bg-gray-50 rounded-lg border border-gray-200 p-3">
                  <div className="text-sm text-gray-600">
                    Showing {startIndex + 1}-{Math.min(endIndex, filteredTasks.length)} of {filteredTasks.length} task types
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-2 rounded-lg border border-gray-300 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-5 h-5 rotate-180" />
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
                              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                                currentPage === page
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          );
                        } else if (page === currentPage - 2 || page === currentPage + 2) {
                          return <span key={page} className="px-2 text-gray-400">...</span>;
                        }
                        return null;
                      })}
                    </div>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-2 rounded-lg border border-gray-300 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Custom Task Type Section - Compact Version */}
              {!searchTerm && selectedCategory === 'all' && (
                <div className="mt-4 p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg border border-purple-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                        <Plus className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-gray-900">Create Custom Task Type</h2>
                        <p className="text-xs text-gray-600">Define your own task types with custom parameters</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowSettings(true)}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2 text-sm font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      Add Custom Type
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Task Types Display */}
            <div className="p-6">
            {filteredTasks.length > 0 ? (
              <>
                {/* Card View */}
                {viewMode === 'cards' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {paginatedTasks.map((task) => {
                      const TaskIcon = getIconComponent(task.icon);
                      const colors = colorClasses[task.color];
                      const isEditing = editingTask?.id === task.id;
                      
                      return (
                        <div
                          key={task.id}
                          className={`bg-white rounded-lg shadow-sm border-2 ${colors.border} p-6 hover:shadow-md transition-shadow relative group`}
                        >
                          {/* Edit & Delete Buttons - Top Right */}
                          {!isEditing && (
                            <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEditTask(task);
                                }}
                                className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit Task Type"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteTask(task.id);
                                }}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete Task Type"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {isEditing ? (
                            // Edit Mode
                            <div className="space-y-3">
                              <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Task Name</label>
                                <input
                                  type="text"
                                  defaultValue={task.name}
                                  id={`edit-name-${task.id}`}
                                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
                                <textarea
                                  defaultValue={task.description}
                                  id={`edit-desc-${task.id}`}
                                  rows={3}
                                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  defaultChecked={task.isWriter}
                                  id={`edit-writer-${task.id}`}
                                  className="w-4 h-4 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
                                />
                                <label htmlFor={`edit-writer-${task.id}`} className="text-sm text-gray-700">Writer Task</label>
                              </div>
                              <div className="flex gap-2 pt-2">
                                <button
                                  onClick={() => {
                                    const name = document.getElementById(`edit-name-${task.id}`).value;
                                    const description = document.getElementById(`edit-desc-${task.id}`).value;
                                    const isWriter = document.getElementById(`edit-writer-${task.id}`).checked;
                                    handleSaveEdit(task.id, { name, description, isWriter });
                                  }}
                                  className="flex-1 px-3 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingTask(null)}
                                  className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            // View Mode
                            <>
                              <div className="flex items-start gap-4 mb-4">
                                <div className={`w-12 h-12 ${colors.bg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                                  <TaskIcon className={`w-6 h-6 ${colors.icon}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h3 className="font-semibold text-gray-900 mb-1">{task.name}</h3>
                                  <p className="text-xs text-gray-500 mb-2">{task.category}</p>
                                  {task.isWriter && (
                                    <span className="inline-block px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded mb-2">
                                      Writer
                                    </span>
                                  )}
                                  <p className="text-sm text-gray-600 line-clamp-2">{task.description}</p>
                                </div>
                              </div>
                              <button
                                onClick={() => handleCreateTask(task.id)}
                                className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center gap-2"
                              >
                                <Plus className="w-4 h-4" />
                                Create Task
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* List View */}
                {viewMode === 'list' && (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                    <div className="divide-y divide-gray-200">
                      {paginatedTasks.map((task) => {
                        const TaskIcon = getIconComponent(task.icon);
                        const colors = colorClasses[task.color];
                        const isEditing = editingTask?.id === task.id;
                        
                        return (
                          <div
                            key={task.id}
                            className="px-6 py-4 hover:bg-gray-50 transition-colors group"
                          >
                            {isEditing ? (
                              // Edit Mode
                              <div className="space-y-3">
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">Task Name</label>
                                    <input
                                      type="text"
                                      defaultValue={task.name}
                                      id={`edit-name-list-${task.id}`}
                                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
                                    <input
                                      type="text"
                                      defaultValue={task.description}
                                      id={`edit-desc-list-${task.id}`}
                                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                  </div>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      defaultChecked={task.isWriter}
                                      id={`edit-writer-list-${task.id}`}
                                      className="w-4 h-4 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
                                    />
                                    <label htmlFor={`edit-writer-list-${task.id}`} className="text-sm text-gray-700">Writer Task</label>
                                  </div>
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => {
                                        const name = document.getElementById(`edit-name-list-${task.id}`).value;
                                        const description = document.getElementById(`edit-desc-list-${task.id}`).value;
                                        const isWriter = document.getElementById(`edit-writer-list-${task.id}`).checked;
                                        handleSaveEdit(task.id, { name, description, isWriter });
                                      }}
                                      className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                                    >
                                      Save
                                    </button>
                                    <button
                                      onClick={() => setEditingTask(null)}
                                      className="px-4 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50 transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              // View Mode
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                  <div className={`w-10 h-10 ${colors.bg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                                    <TaskIcon className={`w-5 h-5 ${colors.icon}`} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-3">
                                      <h3 className="font-semibold text-gray-900">{task.name}</h3>
                                      <span className="text-gray-400">•</span>
                                      <p className="text-sm text-gray-500">{task.category}</p>
                                      {task.isWriter && (
                                        <>
                                          <span className="text-gray-400">•</span>
                                          <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded">
                                            Writer
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    <p className="text-sm text-gray-600 mt-1">{task.description}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditTask(task);
                                    }}
                                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                    title="Edit Task Type"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteTask(task.id);
                                    }}
                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                    title="Delete Task Type"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleCreateTask(task.id)}
                                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                                  >
                                    <Plus className="w-4 h-4" />
                                    Create
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <FileType className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No task types found</h3>
                  <p className="text-gray-600">
                    {searchTerm ? 'Try a different search term' : 'No task types available'}
                  </p>
                </div>
              </div>
            )}
          </div>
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
