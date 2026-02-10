import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Plus, Search, Download, Upload, Trash2, Edit, Star, Zap, Settings, ChevronLeft, ChevronRight, Folder, FolderPlus, LayoutGrid, List } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';

export default function BotLibrary() {
  const [bots, setBots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' or 'list'
  const [selectedBots, setSelectedBots] = useState([]); // NEW: Track selected bots
  const [selectMode, setSelectMode] = useState(false); // NEW: Toggle select mode
  const navigate = useNavigate();

  const BOTS_PER_PAGE = 50;

  useEffect(() => {
    fetchBots();
    loadCategories();
  }, []);

  const fetchBots = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/bots`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to fetch bots');

      const data = await response.json();
      setBots(data.bots || []);
    } catch (error) {
      console.error('Error fetching bots:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = () => {
    const saved = localStorage.getItem('bot_categories');
    if (saved) {
      setCategories(JSON.parse(saved));
    } else {
      // Default categories
      const defaultCategories = [
        { id: 'software', name: 'Software', roles: [] },
        { id: 'games', name: 'Games', roles: [] },
        { id: 'content', name: 'Content Creation', roles: [] },
        { id: 'business', name: 'Business', roles: [] }
      ];
      setCategories(defaultCategories);
      localStorage.setItem('bot_categories', JSON.stringify(defaultCategories));
    }
  };

  const saveCategories = (newCategories) => {
    setCategories(newCategories);
    localStorage.setItem('bot_categories', JSON.stringify(newCategories));
  };

  const addCategory = () => {
    if (!newCategoryName.trim()) return;
    
    const newCategory = {
      id: Date.now().toString(),
      name: newCategoryName.trim(),
      roles: []
    };
    
    const updated = [...categories, newCategory];
    saveCategories(updated);
    setNewCategoryName('');
  };

  const deleteCategory = (categoryId) => {
    if (!confirm('Delete this category? Bots will not be deleted.')) return;
    const updated = categories.filter(c => c.id !== categoryId);
    saveCategories(updated);
  };

  const addRoleToCategory = (categoryId, role) => {
    const updated = categories.map(cat => {
      if (cat.id === categoryId) {
        if (!cat.roles.includes(role)) {
          return { ...cat, roles: [...cat.roles, role] };
        }
      }
      return cat;
    });
    saveCategories(updated);
  };

  const removeRoleFromCategory = (categoryId, role) => {
    const updated = categories.map(cat => {
      if (cat.id === categoryId) {
        return { ...cat, roles: cat.roles.filter(r => r !== role) };
      }
      return cat;
    });
    saveCategories(updated);
  };

  // Get unique roles from bots
  const allRoles = [...new Set(bots.map(bot => bot.role))].filter(Boolean);

  // Get bots for selected category
  const getBotsForCategory = (categoryId) => {
    if (categoryId === 'all') return bots;
    if (categoryId === 'uncategorized') {
      const categorizedRoles = categories.flatMap(c => c.roles);
      return bots.filter(bot => !categorizedRoles.includes(bot.role));
    }
    const category = categories.find(c => c.id === categoryId);
    if (!category) return [];
    return bots.filter(bot => category.roles.includes(bot.role));
  };

  // Filter bots by search and category
  const filteredBots = getBotsForCategory(selectedCategory).filter(bot => {
    const matchesSearch = bot.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         bot.role.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  // Pagination
  const totalPages = Math.ceil(filteredBots.length / BOTS_PER_PAGE);
  const startIndex = (currentPage - 1) * BOTS_PER_PAGE;
  const endIndex = startIndex + BOTS_PER_PAGE;
  const paginatedBots = filteredBots.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory]);

  const handleExport = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/bots/export/all`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Export failed');

      const data = await response.json();
      const blob = new Blob([JSON.stringify(data.bots, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bots-${Date.now()}.json`;
      a.click();
    } catch (error) {
      console.error('Error exporting bots:', error);
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const botsData = JSON.parse(text);

      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/bots/import`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ bots: botsData })
      });

      if (!response.ok) throw new Error('Import failed');

      await fetchBots();
      alert('Bots imported successfully!');
    } catch (error) {
      console.error('Error importing bots:', error);
      alert('Failed to import bots');
    }
  };

  const handleDelete = async (botId) => {
    if (!confirm('Are you sure you want to delete this bot?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/bots/${botId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Delete failed');

      await fetchBots();
    } catch (error) {
      console.error('Error deleting bot:', error);
    }
  };

  // NEW: Bulk delete function
  const handleBulkDelete = async () => {
    if (selectedBots.length === 0) {
      alert('No bots selected');
      return;
    }

    if (!confirm(`Are you sure you want to delete ${selectedBots.length} bot(s)?`)) return;

    try {
      const token = localStorage.getItem('token');
      
      // Delete each bot
      const deletePromises = selectedBots.map(botId =>
        fetch(`${API_BASE_URL}/api/bots/${botId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        })
      );

      await Promise.all(deletePromises);
      
      // Clear selection and refresh
      setSelectedBots([]);
      setSelectMode(false);
      await fetchBots();
      
      alert(`Successfully deleted ${selectedBots.length} bot(s)`);
    } catch (error) {
      console.error('Error bulk deleting bots:', error);
      alert('Failed to delete some bots');
    }
  };

  // NEW: Toggle bot selection
  const toggleBotSelection = (botId) => {
    setSelectedBots(prev => {
      if (prev.includes(botId)) {
        return prev.filter(id => id !== botId);
      } else {
        return [...prev, botId];
      }
    });
  };

  // NEW: Select all visible bots
  const selectAllVisible = () => {
    const visibleBotIds = paginatedBots.map(bot => bot.id);
    setSelectedBots(visibleBotIds);
  };

  // NEW: Deselect all
  const deselectAll = () => {
    setSelectedBots([]);
  };

  const BotCard = ({ bot }) => (
    <div className={`bg-white rounded-lg shadow-sm border-2 p-6 hover:shadow-md transition-all ${
      selectedBots.includes(bot.id) ? 'border-purple-500 bg-purple-50' : 'border-gray-200'
    }`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 flex-1">
          {/* Checkbox for select mode */}
          {selectMode && (
            <input
              type="checkbox"
              checked={selectedBots.includes(bot.id)}
              onChange={() => toggleBotSelection(bot.id)}
              className="w-5 h-5 text-purple-600 border-gray-300 rounded focus:ring-purple-500 cursor-pointer"
            />
          )}
          <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
            <Bot className="w-6 h-6 text-purple-600" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 truncate">{bot.name}</h3>
            <p className="text-sm text-gray-600 truncate">{bot.role}</p>
          </div>
        </div>
        {!selectMode && (
          <div className="flex gap-2 flex-shrink-0">
            <button
              onClick={() => navigate(`/bots/${bot.id}/edit`)}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Edit bot"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleDelete(bot.id)}
              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Level</span>
          <span className="font-semibold text-gray-900">{bot.level || 1}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">XP</span>
          <span className="font-semibold text-gray-900">{bot.xp || 100}</span>
        </div>
        {bot.personality && (
          <div className="text-sm">
            <span className="text-gray-600">Personality: </span>
            <span className="text-gray-900">{bot.personality}</span>
          </div>
        )}
      </div>

      {bot.skills && bot.skills.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-600 mb-2">Skills</p>
          <div className="flex flex-wrap gap-2">
            {bot.skills.slice(0, 3).map((skill, idx) => (
              <span key={idx} className="px-2 py-1 bg-purple-50 text-purple-700 text-xs rounded-full">
                {typeof skill === 'string' ? skill : skill.skill_name || skill.name || 'Unknown'}
              </span>
            ))}
            {bot.skills.length > 3 && (
              <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                +{bot.skills.length - 3} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const CategoryManager = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">Manage Categories</h2>
            <button
              onClick={() => setShowCategoryManager(false)}
              className="text-gray-600 hover:text-gray-900"
            >
              ✕
            </button>
          </div>
          <p className="text-gray-600 mt-2">Organize your bots into custom categories</p>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Add New Category */}
          <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <h3 className="font-semibold text-gray-900 mb-3">Add New Category</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Category name (e.g., Software, Games)"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCategory();
                  }
                }}
                autoFocus
              />
              <button
                onClick={addCategory}
                disabled={!newCategoryName.trim()}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <FolderPlus className="w-5 h-5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Categories List */}
          <div className="space-y-4">
            {categories.map(category => (
              <div key={category.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Folder className="w-5 h-5 text-purple-600" />
                    <h3 className="font-semibold text-gray-900">{category.name}</h3>
                    <span className="text-sm text-gray-500">
                      ({getBotsForCategory(category.id).length} bots)
                    </span>
                  </div>
                  <button
                    onClick={() => deleteCategory(category.id)}
                    className="text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Assigned Roles */}
                <div className="mb-3">
                  <p className="text-sm text-gray-600 mb-2">Assigned Roles:</p>
                  <div className="flex flex-wrap gap-2">
                    {category.roles.length > 0 ? (
                      category.roles.map(role => (
                        <span
                          key={role}
                          className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm flex items-center gap-2"
                        >
                          {role}
                          <button
                            onClick={() => removeRoleFromCategory(category.id, role)}
                            className="hover:text-purple-900"
                          >
                            ✕
                          </button>
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-gray-500 italic">No roles assigned</span>
                    )}
                  </div>
                </div>

                {/* Add Role Dropdown */}
                <div>
                  <select
                    onChange={(e) => {
                      if (e.target.value) {
                        addRoleToCategory(category.id, e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">+ Add role to this category</option>
                    {allRoles
                      .filter(role => !category.roles.includes(role))
                      .map(role => (
                        <option key={role} value={role}>
                          {role} ({bots.filter(b => b.role === role).length} bots)
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 border-t border-gray-200">
          <button
            onClick={() => setShowCategoryManager(false)}
            className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Bot Library</h1>
            <p className="text-gray-600">Manage your AI agents</p>
          </div>
          <div className="flex gap-3">
            {/* Bulk Actions */}
            {selectMode ? (
              <>
                <div className="flex items-center gap-2 px-4 py-2 bg-purple-50 border border-purple-200 rounded-lg">
                  <span className="text-sm font-medium text-purple-900">
                    {selectedBots.length} selected
                  </span>
                </div>
                <button
                  onClick={selectAllVisible}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Select All
                </button>
                <button
                  onClick={deselectAll}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Deselect All
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={selectedBots.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Selected
                </button>
                <button
                  onClick={() => {
                    setSelectMode(false);
                    setSelectedBots([]);
                  }}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setSelectMode(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <input type="checkbox" className="w-4 h-4 pointer-events-none" readOnly />
                  Select Multiple
                </button>
                <button
                  onClick={() => setShowCategoryManager(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Settings className="w-4 h-4" />
                  Manage Categories
                </button>
                <button
                  onClick={handleExport}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Export
                </button>
                <label className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Import
                  <input type="file" accept=".json" onChange={handleImport} className="hidden" />
                </label>
                <button
                  onClick={() => navigate('/bots/create')}
                  className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Create Bots
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search bots by name or role..."
                className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            
            {/* View Mode Toggle */}
            <div className="flex border border-gray-300 rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode('cards')}
                className={`px-4 py-3 flex items-center gap-2 transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
                title="Card View"
              >
                <LayoutGrid className="w-5 h-5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-4 py-3 flex items-center gap-2 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
                title="List View"
              >
                <List className="w-5 h-5" />
                <span className="hidden sm:inline">List</span>
              </button>
            </div>
          </div>
        </div>

        {/* Category Filters */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-purple-600 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              All Bots
              <span className="ml-2 text-xs opacity-75">({bots.length})</span>
            </button>
            
            {categories.map(category => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  selectedCategory === category.id
                    ? 'bg-purple-600 text-white'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                }`}
              >
                {category.name}
                <span className="ml-2 text-xs opacity-75">
                  ({getBotsForCategory(category.id).length})
                </span>
              </button>
            ))}

            <button
              onClick={() => setSelectedCategory('uncategorized')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedCategory === 'uncategorized'
                  ? 'bg-purple-600 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              Uncategorized
              <span className="ml-2 text-xs opacity-75">
                ({getBotsForCategory('uncategorized').length})
              </span>
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Bot className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{filteredBots.length}</p>
                <p className="text-sm text-gray-600">
                  {selectedCategory === 'all' ? 'Total Bots' : 'Filtered Bots'}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Star className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {Math.round(bots.reduce((sum, bot) => sum + (bot.level || 1), 0) / (bots.length || 1))}
                </p>
                <p className="text-sm text-gray-600">Avg Level</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-green-100 rounded-lg">
                <Zap className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {bots.reduce((sum, bot) => sum + (bot.xp || 0), 0)}
                </p>
                <p className="text-sm text-gray-600">Total XP</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bot Display */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
          </div>
        ) : paginatedBots.length > 0 ? (
          <>
            {/* Card View */}
            {viewMode === 'cards' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                {paginatedBots.map((bot) => (
                  <BotCard key={bot.id} bot={bot} />
                ))}
              </div>
            )}

            {/* List View */}
            {viewMode === 'list' && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
                <div className="divide-y divide-gray-200">
                  {paginatedBots.map((bot) => (
                    <div
                      key={bot.id}
                      className={`px-6 py-4 transition-colors ${
                        selectedBots.includes(bot.id) ? 'bg-purple-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          {/* Checkbox for select mode */}
                          {selectMode && (
                            <input
                              type="checkbox"
                              checked={selectedBots.includes(bot.id)}
                              onChange={() => toggleBotSelection(bot.id)}
                              className="w-5 h-5 text-purple-600 border-gray-300 rounded focus:ring-purple-500 cursor-pointer"
                            />
                          )}
                          <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                            <Bot className="w-5 h-5 text-purple-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3">
                              <h3 className="font-semibold text-gray-900 truncate">{bot.name}</h3>
                              <span className="text-gray-400">•</span>
                              <p className="text-sm text-gray-600 truncate">{bot.role}</p>
                            </div>
                            <div className="flex items-center gap-4 mt-1">
                              <span className="text-xs text-gray-500">Level {bot.level || 1}</span>
                              <span className="text-xs text-gray-500">XP: {bot.xp || 100}</span>
                              {bot.personality && (
                                <>
                                  <span className="text-gray-400">•</span>
                                  <span className="text-xs text-gray-500 capitalize">{bot.personality}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        {!selectMode && (
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              onClick={() => navigate(`/bots/${bot.id}/edit`)}
                              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                              title="Edit bot"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(bot.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete bot"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="text-sm text-gray-600">
                  Showing {startIndex + 1}-{Math.min(endIndex, filteredBots.length)} of {filteredBots.length} bots
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  
                  <div className="flex gap-1">
                    {[...Array(totalPages)].map((_, i) => {
                      const page = i + 1;
                      // Show first, last, current, and adjacent pages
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
                    className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-16">
            <Bot className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No bots found</h3>
            <p className="text-gray-600 mb-6">
              {searchTerm ? 'Try a different search term' : 'Create your first bot to get started'}
            </p>
            <button
              onClick={() => navigate('/bots/create')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Create Your First Bot
            </button>
          </div>
        )}
      </div>

      {/* Category Manager Modal */}
      {showCategoryManager && <CategoryManager />}
    </div>
  );
}
