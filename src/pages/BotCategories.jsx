import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Search, Edit, Trash2, ChevronLeft, ChevronRight, LayoutGrid, List, Folder, FolderOpen, FolderPlus, Settings as SettingsIcon, ChevronDown, ChevronRight as ChevronRightIcon } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';

export default function BotCategories() {
  const [bots, setBots] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState('cards');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRole, setSelectedRole] = useState(null);
  const [expandedCategories, setExpandedCategories] = useState({});
  const navigate = useNavigate();

  const BOTS_PER_PAGE = 50;

  useEffect(() => {
    fetchBots();
    loadCategories();
  }, []);

  useEffect(() => {
    setCurrentPage(1); // Reset to page 1 when selection changes
  }, [selectedCategory, selectedRole]);

  const fetchBots = async () => {
    try {
      const token = localStorage.getItem('token');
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
      const cats = JSON.parse(saved);
      setCategories(cats);
      // Auto-expand first category
      if (cats.length > 0) {
        setExpandedCategories({ [cats[0].id]: true });
      }
    }
  };

  const toggleCategory = (categoryId) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryId]: !prev[categoryId]
    }));
  };

  const selectCategory = (categoryId, role = null) => {
    setSelectedCategory(categoryId);
    setSelectedRole(role);
    setCurrentPage(1);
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

  // Get bots for current view
  const getFilteredBots = () => {
    let filtered = bots;

    if (selectedCategory === 'all') {
      // Show all bots
      filtered = bots;
    } else if (selectedCategory === 'uncategorized') {
      // Show uncategorized bots
      const categorizedRoles = categories.flatMap(c => c.roles);
      filtered = bots.filter(bot => !categorizedRoles.includes(bot.role));
    } else if (selectedRole) {
      // Show bots of specific role
      filtered = bots.filter(bot => bot.role === selectedRole);
    } else if (selectedCategory) {
      // Show bots in category
      const category = categories.find(c => c.id === selectedCategory);
      if (category) {
        filtered = bots.filter(bot => category.roles.includes(bot.role));
      }
    }

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(bot =>
        bot.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bot.role.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return filtered;
  };

  const filteredBots = getFilteredBots();

  // Pagination
  const totalPages = Math.ceil(filteredBots.length / BOTS_PER_PAGE);
  const startIndex = (currentPage - 1) * BOTS_PER_PAGE;
  const endIndex = startIndex + BOTS_PER_PAGE;
  const paginatedBots = filteredBots.slice(startIndex, endIndex);

  // Get page title
  const getPageTitle = () => {
    if (selectedRole) return selectedRole;
    if (selectedCategory === 'all') return 'All Bots';
    if (selectedCategory === 'uncategorized') return 'Uncategorized Bots';
    const category = categories.find(c => c.id === selectedCategory);
    return category ? category.name : 'Bots';
  };

  // Get bot count for category/role
  const getBotCount = (categoryId, role = null) => {
    if (categoryId === 'all') return bots.length;
    if (categoryId === 'uncategorized') {
      const categorizedRoles = categories.flatMap(c => c.roles);
      return bots.filter(bot => !categorizedRoles.includes(bot.role)).length;
    }
    if (role) {
      return bots.filter(bot => bot.role === role).length;
    }
    const category = categories.find(c => c.id === categoryId);
    if (!category) return 0;
    return bots.filter(bot => category.roles.includes(bot.role)).length;
  };

  const BotCard = ({ bot }) => (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
            <Bot className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{bot.name}</h3>
            <p className="text-sm text-gray-600">{bot.role}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate(`/bots/${bot.id}/edit`)}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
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
            <span className="text-gray-900 capitalize">{bot.personality}</span>
          </div>
        )}
      </div>
    </div>
  );

  // Left Panel - Category Navigation
  const CategoryPanel = () => (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">Categories</h2>
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/bots')}
              className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
              title="Manage Categories"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/bots')}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
        <p className="text-sm text-gray-600">{bots.length} total bots</p>
      </div>

      {/* Category List */}
      <div className="flex-1 overflow-y-auto">
        {/* All Bots */}
        <button
          onClick={() => selectCategory('all')}
          className={`w-full px-4 py-3 flex items-center gap-3 transition-colors border-l-4 ${
            selectedCategory === 'all' && !selectedRole
              ? 'bg-purple-50 border-purple-600 text-purple-700'
              : 'border-transparent hover:bg-gray-50 text-gray-700'
          }`}
        >
          <FolderOpen className="w-5 h-5 flex-shrink-0" />
          <div className="flex-1 text-left">
            <div className="font-medium">All Bots</div>
            <div className="text-xs text-gray-500">{getBotCount('all')} bots</div>
          </div>
        </button>

        {/* Custom Categories */}
        {categories.map(category => (
          <div key={category.id}>
            {/* Category Header */}
            <div className="flex items-center">
              <button
                onClick={() => toggleCategory(category.id)}
                className="p-3 hover:bg-gray-50 transition-colors"
              >
                {expandedCategories[category.id] ? (
                  <ChevronDown className="w-4 h-4 text-gray-600" />
                ) : (
                  <ChevronRightIcon className="w-4 h-4 text-gray-600" />
                )}
              </button>
              <button
                onClick={() => selectCategory(category.id)}
                className={`flex-1 px-2 py-3 flex items-center gap-3 transition-colors border-l-4 ${
                  selectedCategory === category.id && !selectedRole
                    ? 'bg-purple-50 border-purple-600 text-purple-700'
                    : 'border-transparent hover:bg-gray-50 text-gray-700'
                }`}
              >
                <Folder className="w-5 h-5 flex-shrink-0" />
                <div className="flex-1 text-left">
                  <div className="font-medium">{category.name}</div>
                  <div className="text-xs text-gray-500">{getBotCount(category.id)} bots</div>
                </div>
              </button>
            </div>

            {/* Subcategories (Roles) */}
            {expandedCategories[category.id] && category.roles.length > 0 && (
              <div className="bg-gray-50">
                {category.roles.map(role => (
                  <button
                    key={role}
                    onClick={() => selectCategory(category.id, role)}
                    className={`w-full px-4 py-2 pl-14 flex items-center justify-between transition-colors border-l-4 ${
                      selectedCategory === category.id && selectedRole === role
                        ? 'bg-purple-100 border-purple-600 text-purple-700'
                        : 'border-transparent hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    <span className="text-sm font-medium">{role}</span>
                    <span className="text-xs text-gray-500">{getBotCount(category.id, role)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* Uncategorized */}
        <button
          onClick={() => selectCategory('uncategorized')}
          className={`w-full px-4 py-3 flex items-center gap-3 transition-colors border-l-4 ${
            selectedCategory === 'uncategorized'
              ? 'bg-purple-50 border-purple-600 text-purple-700'
              : 'border-transparent hover:bg-gray-50 text-gray-700'
          }`}
        >
          <Folder className="w-5 h-5 flex-shrink-0" />
          <div className="flex-1 text-left">
            <div className="font-medium">Uncategorized</div>
            <div className="text-xs text-gray-500">{getBotCount('uncategorized')} bots</div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar collapsed={true} />
      
      {/* Two-Panel Layout */}
      <div className="flex flex-1 h-screen overflow-hidden">
        {/* Left Panel - Categories */}
        <CategoryPanel />
        
        {/* Right Panel - Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-white border-b border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{getPageTitle()}</h1>
                <p className="text-sm text-gray-600 mt-1">{filteredBots.length} bots</p>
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
                placeholder="Search bots by name or role..."
                className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Bot Display */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="flex items-center justify-center h-full">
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
                          className="px-6 py-4 hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 flex-1 min-w-0">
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
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <button
                                onClick={() => navigate(`/bots/${bot.id}/edit`)}
                                className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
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
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Folder className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No bots found</h3>
                  <p className="text-gray-600">
                    {searchTerm ? 'Try a different search term' : 'No bots in this category yet'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
