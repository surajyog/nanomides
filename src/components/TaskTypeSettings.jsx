import { useState, useEffect } from 'react';
import { X, Plus, Edit2, Trash2, Save, RotateCcw, ChevronDown, ChevronRight, FileText, PenTool, Code, Briefcase, Folder } from 'lucide-react';
import { API_BASE_URL } from '../config';

// Default task types (can be reset to these)
const DEFAULT_TASK_TYPES = [
  {
    id: 'general',
    category: 'General Tasks',
    icon: 'FileText',
    color: 'blue',
    tasks: [
      { id: 'review', name: 'Review Content', description: 'Analyze and provide feedback on content', icon: 'FileText', isWriter: false },
      { id: 'analysis', name: 'Analysis', description: 'Deep dive analysis of topics or data', icon: 'BarChart', isWriter: false },
      { id: 'research', name: 'Research', description: 'Comprehensive research with sources', icon: 'Lightbulb', isWriter: false },
      { id: 'discussion', name: 'Discussion', description: 'Collaborative discussion on topics', icon: 'MessageSquare', isWriter: false },
      { id: 'debate', name: 'Debate', description: 'Structured debate with arguments', icon: 'MessageSquare', isWriter: false },
      { id: 'brainstorm', name: 'Brainstorming', description: 'Generate creative ideas and solutions', icon: 'Lightbulb', isWriter: false },
      { id: 'problem-solving', name: 'Problem Solving', description: 'Find solutions to complex problems', icon: 'Lightbulb', isWriter: false },
    ]
  },
  {
    id: 'content',
    category: 'Content Creation',
    icon: 'PenTool',
    color: 'purple',
    tasks: [
      { id: 'blog-post', name: 'Blog Post', description: 'SEO-optimized blog posts with research', icon: 'PenTool', isWriter: true },
      { id: 'article', name: 'Article Writing', description: 'Professional articles and essays', icon: 'FileText', isWriter: true },
      { id: 'social-media-post', name: 'Social Media Post', description: 'Platform-specific social content', icon: 'Megaphone', isWriter: true },
      { id: 'social-media-campaign', name: 'Social Campaign', description: 'Multi-platform marketing campaign', icon: 'TrendingUp', isWriter: true },
      { id: 'copywriting', name: 'Copywriting', description: 'Persuasive marketing copy', icon: 'PenTool', isWriter: true },
      { id: 'content-writing', name: 'Content Writing', description: 'General content creation', icon: 'FileText', isWriter: true },
    ]
  },
  {
    id: 'technical',
    category: 'Technical',
    icon: 'Code',
    color: 'green',
    tasks: [
      { id: 'code-review', name: 'Code Review', description: 'Review code quality and best practices', icon: 'Code', isWriter: false },
      { id: 'design-critique', name: 'Design Critique', description: 'Evaluate UI/UX designs', icon: 'Code', isWriter: false },
      { id: 'scientific-research', name: 'Scientific Research', description: 'Academic and scientific analysis', icon: 'Lightbulb', isWriter: false },
    ]
  },
  {
    id: 'business',
    category: 'Business',
    icon: 'Briefcase',
    color: 'orange',
    tasks: [
      { id: 'market-analysis', name: 'Market Analysis', description: 'Analyze market trends and competitors', icon: 'TrendingUp', isWriter: false },
      { id: 'risk-assessment', name: 'Risk Assessment', description: 'Identify and evaluate risks', icon: 'Shield', isWriter: false },
      { id: 'strategy-planning', name: 'Strategy Planning', description: 'Develop business strategies', icon: 'Briefcase', isWriter: false },
    ]
  }
];

const AVAILABLE_ICONS = ['FileText', 'PenTool', 'Code', 'Briefcase', 'Lightbulb', 'MessageSquare', 'Megaphone', 'TrendingUp', 'BarChart', 'Shield', 'Folder'];
const AVAILABLE_COLORS = ['blue', 'purple', 'green', 'orange', 'red', 'yellow', 'indigo', 'pink'];

export default function TaskTypeSettings({ isOpen, onClose, onSave }) {
  const [taskTypes, setTaskTypes] = useState([]);
  const [expandedCategories, setExpandedCategories] = useState({});
  const [editingCategory, setEditingCategory] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [showAddTask, setShowAddTask] = useState(null);

  useEffect(() => {
    if (isOpen) {
      loadTaskTypes();
    }
  }, [isOpen]);

  const loadTaskTypes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to load task types');

      const data = await response.json();
      setTaskTypes(data.taskTypes || []);
    } catch (error) {
      console.error('Error loading task types:', error);
      // Fallback to defaults if API fails
      setTaskTypes(DEFAULT_TASK_TYPES);
    }
  };

  const saveTaskTypes = async (types) => {
    setTaskTypes(types);
    if (onSave) onSave(types);
  };

  const handleResetToDefaults = async () => {
    if (confirm('Are you sure you want to reset all task types to defaults? This will delete all custom categories and tasks.')) {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_BASE_URL}/api/task-types/reset`, {
          method: 'POST',
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) throw new Error('Failed to reset');

        await loadTaskTypes();
        if (onSave) onSave(taskTypes);
      } catch (error) {
        console.error('Error resetting task types:', error);
        alert('Failed to reset task types');
      }
    }
  };

  const toggleCategory = (index) => {
    setExpandedCategories(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  // Category Management
  const handleAddCategory = async (newCategory) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types/categories`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: newCategory.name,
          icon: newCategory.icon,
          color: newCategory.color
        })
      });

      if (!response.ok) throw new Error('Failed to create category');

      await loadTaskTypes();
      setShowAddCategory(false);
    } catch (error) {
      console.error('Error adding category:', error);
      alert('Failed to add category');
    }
  };

  const handleEditCategory = async (index, updates) => {
    const category = taskTypes[index];
    if (category.isDefault) {
      alert('Cannot edit default categories');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types/categories/${category.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: updates.category,
          color: updates.color
        })
      });

      if (!response.ok) throw new Error('Failed to update category');

      await loadTaskTypes();
      setEditingCategory(null);
    } catch (error) {
      console.error('Error editing category:', error);
      alert('Failed to edit category');
    }
  };

  const handleDeleteCategory = async (index) => {
    const category = taskTypes[index];
    if (category.isDefault) {
      alert('Cannot delete default categories');
      return;
    }

    if (confirm('Are you sure you want to delete this category and all its tasks?')) {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_BASE_URL}/api/task-types/categories/${category.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Failed to delete category');

        await loadTaskTypes();
      } catch (error) {
        console.error('Error deleting category:', error);
        alert('Failed to delete category');
      }
    }
  };

  // Task Management
  const handleAddTask = async (categoryIndex, newTask) => {
    const category = taskTypes[categoryIndex];
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types/types`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          categoryId: category.id,
          name: newTask.name,
          description: newTask.description,
          icon: newTask.icon,
          isWriter: newTask.isWriter
        })
      });

      if (!response.ok) throw new Error('Failed to create task type');

      await loadTaskTypes();
      setShowAddTask(null);
    } catch (error) {
      console.error('Error adding task:', error);
      alert('Failed to add task type');
    }
  };

  const handleEditTask = async (categoryIndex, taskIndex, updates) => {
    const category = taskTypes[categoryIndex];
    const task = category.tasks[taskIndex];
    
    if (task.isDefault) {
      alert('Cannot edit default task types');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/task-types/types/${task.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updates)
      });

      if (!response.ok) throw new Error('Failed to update task type');

      await loadTaskTypes();
      setEditingTask(null);
    } catch (error) {
      console.error('Error editing task:', error);
      alert('Failed to edit task type');
    }
  };

  const handleDeleteTask = async (categoryIndex, taskIndex) => {
    const category = taskTypes[categoryIndex];
    const task = category.tasks[taskIndex];
    
    if (task.isDefault) {
      alert('Cannot delete default task types');
      return;
    }

    if (confirm('Are you sure you want to delete this task type?')) {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_BASE_URL}/api/task-types/types/${task.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Failed to delete task type');

        await loadTaskTypes();
      } catch (error) {
        console.error('Error deleting task:', error);
        alert('Failed to delete task type');
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl h-[95vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Task Type Settings</h2>
              <p className="text-gray-600 mt-1">Customize categories and task types</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleResetToDefaults}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Reset to Defaults
              </button>
              <button
                onClick={onClose}
                className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Add Category Button */}
          <div className="mb-6">
            <button
              onClick={() => setShowAddCategory(true)}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Major Category
            </button>
          </div>

          {/* Add Category Form */}
          {showAddCategory && (
            <AddCategoryForm
              onSave={handleAddCategory}
              onCancel={() => setShowAddCategory(false)}
            />
          )}

          {/* Categories List */}
          <div className="space-y-4">
            {taskTypes.map((category, catIndex) => (
              <div key={catIndex} className="bg-white border-2 border-gray-200 rounded-lg overflow-hidden">
                {/* Category Header */}
                <div className="bg-gray-50 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <button
                        onClick={() => toggleCategory(catIndex)}
                        className="p-1 hover:bg-gray-200 rounded transition-colors"
                      >
                        {expandedCategories[catIndex] ? (
                          <ChevronDown className="w-5 h-5 text-gray-600" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-gray-600" />
                        )}
                      </button>
                      
                      {editingCategory === catIndex ? (
                        <EditCategoryForm
                          category={category}
                          onSave={(updates) => handleEditCategory(catIndex, updates)}
                          onCancel={() => setEditingCategory(null)}
                        />
                      ) : (
                        <>
                          <div className={`w-10 h-10 bg-${category.color}-100 rounded-lg flex items-center justify-center`}>
                            <Folder className={`w-5 h-5 text-${category.color}-600`} />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-bold text-gray-900">{category.category}</h3>
                            <p className="text-sm text-gray-600">{category.tasks.length} task types</p>
                          </div>
                        </>
                      )}
                    </div>

                    {editingCategory !== catIndex && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setEditingCategory(catIndex)}
                          className="p-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(catIndex)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tasks List */}
                {expandedCategories[catIndex] && (
                  <div className="p-4 space-y-3">
                    {/* Add Task Button */}
                    <button
                      onClick={() => setShowAddTask(catIndex)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 text-gray-600 rounded-lg hover:border-purple-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add Task Type
                    </button>

                    {/* Add Task Form */}
                    {showAddTask === catIndex && (
                      <AddTaskForm
                        onSave={(task) => handleAddTask(catIndex, task)}
                        onCancel={() => setShowAddTask(null)}
                      />
                    )}

                    {/* Tasks */}
                    {category.tasks.map((task, taskIndex) => (
                      <div key={taskIndex} className="border border-gray-200 rounded-lg p-4">
                        {editingTask === `${catIndex}-${taskIndex}` ? (
                          <EditTaskForm
                            task={task}
                            onSave={(updates) => handleEditTask(catIndex, taskIndex, updates)}
                            onCancel={() => setEditingTask(null)}
                          />
                        ) : (
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3 flex-1">
                              <div className={`w-10 h-10 bg-${category.color}-50 rounded-lg flex items-center justify-center flex-shrink-0`}>
                                <FileText className={`w-5 h-5 text-${category.color}-600`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-semibold text-gray-900">{task.name}</h4>
                                  {task.isWriter && (
                                    <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded">
                                      Writer
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm text-gray-600">{task.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                              <button
                                onClick={() => setEditingTask(`${catIndex}-${taskIndex}`)}
                                className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteTask(catIndex, taskIndex)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between flex-shrink-0">
          <p className="text-sm text-gray-600">
            {taskTypes.length} categories • {taskTypes.reduce((sum, cat) => sum + cat.tasks.length, 0)} task types
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// Add Category Form Component
function AddCategoryForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Folder');
  const [color, setColor] = useState('blue');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim()) {
      onSave({ name: name.trim(), icon, color });
      setName('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-purple-50 border-2 border-purple-200 rounded-lg p-4 mb-4">
      <h4 className="font-semibold text-gray-900 mb-3">Add New Category</h4>
      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Marketing Tasks"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Icon</label>
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {AVAILABLE_ICONS.map(i => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {AVAILABLE_COLORS.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Add Category
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}

// Edit Category Form Component
function EditCategoryForm({ category, onSave, onCancel }) {
  const [name, setName] = useState(category.category);
  const [color, setColor] = useState(category.color);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim()) {
      onSave({ category: name.trim(), color });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 flex-1">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
        required
      />
      <select
        value={color}
        onChange={(e) => setColor(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
      >
        {AVAILABLE_COLORS.map(c => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <button
        type="submit"
        className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
      >
        <Save className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="p-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </form>
  );
}

// Add Task Form Component
function AddTaskForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('FileText');
  const [isWriter, setIsWriter] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim() && description.trim()) {
      onSave({ name: name.trim(), description: description.trim(), icon, isWriter });
      setName('');
      setDescription('');
      setIsWriter(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
      <h5 className="font-semibold text-gray-900 mb-3">Add New Task Type</h5>
      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Task Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Email Campaign"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what this task type does..."
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Icon</label>
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {AVAILABLE_ICONS.map(i => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <label className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={isWriter}
                onChange={(e) => setIsWriter(e.target.checked)}
                className="w-4 h-4 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
              />
              <span className="text-sm text-gray-700">Writer Task</span>
            </label>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Add Task
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}

// Edit Task Form Component
function EditTaskForm({ task, onSave, onCancel }) {
  const [name, setName] = useState(task.name);
  const [description, setDescription] = useState(task.description);
  const [isWriter, setIsWriter] = useState(task.isWriter || false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim() && description.trim()) {
      onSave({ name: name.trim(), description: description.trim(), isWriter });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          required
        />
      </div>
      <div>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          required
        />
      </div>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isWriter}
            onChange={(e) => setIsWriter(e.target.checked)}
            className="w-4 h-4 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
          />
          <span className="text-sm text-gray-700">Writer Task</span>
        </label>
        <div className="flex-1"></div>
        <button
          type="submit"
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export { DEFAULT_TASK_TYPES };
