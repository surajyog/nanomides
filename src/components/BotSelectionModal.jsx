import { useState, useEffect } from 'react';
import { X, Search, Bot, ChevronDown, ChevronRight, ArrowRight, Trash2 } from 'lucide-react';

export default function BotSelectionModal({ isOpen, onClose, bots, selectedBots, onSelectionChange }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRole, setSelectedRole] = useState(null);
  const [expandedCategories, setExpandedCategories] = useState({});
  const [tempSelected, setTempSelected] = useState([]);

  useEffect(() => {
    if (isOpen) {
      setTempSelected(selectedBots);
      loadCategories();
    }
  }, [isOpen, selectedBots]);

  const loadCategories = () => {
    const saved = localStorage.getItem('bot_categories');
    if (saved) {
      const cats = JSON.parse(saved);
      setCategories(cats);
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
  };

  const getFilteredBots = () => {
    let filtered = bots;

    // Filter by category/role
    if (selectedCategory === 'all') {
      filtered = bots;
    } else if (selectedCategory === 'uncategorized') {
      const categorizedRoles = categories.flatMap(c => c.roles);
      filtered = bots.filter(bot => !categorizedRoles.includes(bot.role));
    } else if (selectedRole) {
      filtered = bots.filter(bot => bot.role === selectedRole);
    } else if (selectedCategory) {
      const category = categories.find(c => c.id === selectedCategory);
      if (category) {
        filtered = bots.filter(bot => category.roles.includes(bot.role));
      }
    }

    // Filter by search
    if (searchTerm) {
      filtered = filtered.filter(bot =>
        bot.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bot.role.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return filtered;
  };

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

  const toggleBot = (botId) => {
    setTempSelected(prev =>
      prev.includes(botId)
        ? prev.filter(id => id !== botId)
        : [...prev, botId]
    );
  };

  const addAllFiltered = () => {
    const filtered = getFilteredBots();
    const newIds = filtered.map(b => b.id).filter(id => !tempSelected.includes(id));
    setTempSelected([...tempSelected, ...newIds]);
  };

  const removeBot = (botId) => {
    setTempSelected(prev => prev.filter(id => id !== botId));
  };

  const clearAll = () => {
    setTempSelected([]);
  };

  const handleSave = () => {
    onSelectionChange(tempSelected);
    onClose();
  };

  const availableBots = getFilteredBots().filter(bot => !tempSelected.includes(bot.id));
  const selectedBotObjects = bots.filter(bot => tempSelected.includes(bot.id));

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl h-[85vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Select Bots</h2>
            <p className="text-sm text-gray-600 mt-1">
              {tempSelected.length} bot{tempSelected.length !== 1 ? 's' : ''} selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content - Three Panel Layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Categories */}
          <div className="w-64 border-r border-gray-200 flex flex-col">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900">Categories</h3>
            </div>
            <div className="flex-1 overflow-y-auto">
              {/* All Bots */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectCategory('all');
                }}
                className={`w-full px-4 py-3 flex items-center justify-between transition-colors border-l-4 ${
                  selectedCategory === 'all' && !selectedRole
                    ? 'bg-purple-50 border-purple-600 text-purple-700'
                    : 'border-transparent hover:bg-gray-50 text-gray-700'
                }`}
              >
                <span className="font-medium">All Bots</span>
                <span className="text-xs text-gray-500">{getBotCount('all')}</span>
              </button>

              {/* Custom Categories */}
              {categories.map(category => (
                <div key={category.id}>
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCategory(category.id);
                      }}
                      className="p-3 hover:bg-gray-50 transition-colors"
                    >
                      {expandedCategories[category.id] ? (
                        <ChevronDown className="w-4 h-4 text-gray-600" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-600" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectCategory(category.id);
                      }}
                      className={`flex-1 px-2 py-3 flex items-center justify-between transition-colors border-l-4 ${
                        selectedCategory === category.id && !selectedRole
                          ? 'bg-purple-50 border-purple-600 text-purple-700'
                          : 'border-transparent hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <span className="font-medium">{category.name}</span>
                      <span className="text-xs text-gray-500">{getBotCount(category.id)}</span>
                    </button>
                  </div>

                  {/* Roles */}
                  {expandedCategories[category.id] && category.roles.length > 0 && (
                    <div className="bg-gray-50">
                      {category.roles.map(role => (
                        <button
                          type="button"
                          key={role}
                          onClick={(e) => {
                            e.stopPropagation();
                            selectCategory(category.id, role);
                          }}
                          className={`w-full px-4 py-2 pl-14 flex items-center justify-between transition-colors border-l-4 ${
                            selectedCategory === category.id && selectedRole === role
                              ? 'bg-purple-100 border-purple-600 text-purple-700'
                              : 'border-transparent hover:bg-gray-100 text-gray-600'
                          }`}
                        >
                          <span className="text-sm">{role}</span>
                          <span className="text-xs text-gray-500">{getBotCount(category.id, role)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Uncategorized */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectCategory('uncategorized');
                }}
                className={`w-full px-4 py-3 flex items-center justify-between transition-colors border-l-4 ${
                  selectedCategory === 'uncategorized'
                    ? 'bg-purple-50 border-purple-600 text-purple-700'
                    : 'border-transparent hover:bg-gray-50 text-gray-700'
                }`}
              >
                <span className="font-medium">Uncategorized</span>
                <span className="text-xs text-gray-500">{getBotCount('uncategorized')}</span>
              </button>
            </div>
          </div>

          {/* Middle Panel - Available Bots */}
          <div className="flex-1 flex flex-col">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-900">
                  Available Bots ({availableBots.length})
                </h3>
                <button
                  type="button"
                  onClick={addAllFiltered}
                  disabled={availableBots.length === 0}
                  className="px-3 py-1 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  Add All
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search bots..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {availableBots.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Bot className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p>No available bots</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {availableBots.map(bot => (
                    <button
                      type="button"
                      key={bot.id}
                      onClick={() => toggleBot(bot.id)}
                      className="w-full p-3 border border-gray-200 rounded-lg hover:border-purple-300 hover:bg-purple-50 transition-all text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <Bot className="w-5 h-5 text-gray-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{bot.name}</p>
                          <p className="text-sm text-gray-600 truncate">{bot.role}</p>
                        </div>
                        <ArrowRight className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Selected Bots */}
          <div className="w-96 border-l border-gray-200 flex flex-col bg-gray-50">
            <div className="p-4 border-b border-gray-200 bg-white">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">
                  Selected ({tempSelected.length})
                </h3>
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={tempSelected.length === 0}
                  className="px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Clear All
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {selectedBotObjects.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p className="text-sm">No bots selected</p>
                  <p className="text-xs mt-1">Click bots to add them</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedBotObjects.map(bot => (
                    <div
                      key={bot.id}
                      className="p-3 bg-white border border-gray-200 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <Bot className="w-5 h-5 text-purple-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{bot.name}</p>
                          <p className="text-sm text-gray-600 truncate">{bot.role}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeBot(bot.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex items-center justify-between bg-gray-50">
          <p className="text-sm text-gray-600">
            {tempSelected.length} bot{tempSelected.length !== 1 ? 's' : ''} selected
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              Save Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
