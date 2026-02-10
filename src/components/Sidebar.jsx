import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bot, LayoutDashboard, Users, Zap, BarChart3, Settings, LogOut, History, Folder, FileType, MessageSquare, GraduationCap } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';

export default function Sidebar({ collapsed = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const NavItem = ({ to, icon: Icon, label, onClick }) => {
    const isActive = location.pathname === to || location.pathname.startsWith(to + '/');
    
    if (onClick) {
      return (
        <button
          onClick={onClick}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
            isActive
              ? 'bg-purple-600 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
          title={collapsed ? label : ''}
        >
          <Icon className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span className="font-medium">{label}</span>}
        </button>
      );
    }
    
    return (
      <Link
        to={to}
        className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
          isActive
            ? 'bg-purple-600 text-white'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
        title={collapsed ? label : ''}
      >
        <Icon className="w-5 h-5 flex-shrink-0" />
        {!collapsed && <span className="font-medium">{label}</span>}
      </Link>
    );
  };

  return (
    <div className={`${collapsed ? 'w-20' : 'w-64'} bg-white border-r border-gray-200 flex flex-col min-h-screen transition-all duration-300`}>
      {/* Logo */}
      <div className="p-6 border-b border-gray-200 flex-shrink-0">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Bot className="w-6 h-6 text-white" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="font-bold text-gray-900">Bot Civilization</h1>
              <p className="text-xs text-gray-500">AI Platform</p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <NavItem to="/dashboard" icon={LayoutDashboard} label="Dashboard" />
        <NavItem to="/chatbot" icon={MessageSquare} label="Chatbot" />
        <NavItem to="/whatsapp" icon={FaWhatsapp} label="WhatsApp" />
        <NavItem to="/training-lab" icon={GraduationCap} label="Training Lab" />
        <NavItem to="/bots" icon={Users} label="Bot Library" />
        <NavItem 
          to="/categories" 
          icon={Folder} 
          label="Bot Categories"
        />
        <NavItem to="/tasks" icon={Zap} label="Tasks" />
        <NavItem 
          to="/task-types" 
          icon={FileType} 
          label="Task Types"
        />
        <NavItem to="/history" icon={History} label="History" />
        <NavItem to="/analytics" icon={BarChart3} label="Analytics" />
        <NavItem to="/settings" icon={Settings} label="Settings" />
      </nav>

      {/* User Info */}
      <div className="p-4 border-t border-gray-200 flex-shrink-0">
        {!collapsed && (
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <span className="text-purple-600 font-semibold">
                {user.username?.[0]?.toUpperCase() || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">{user.username || 'User'}</p>
              <p className="text-xs text-gray-500 truncate">{user.email || ''}</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="flex justify-center mb-3">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <span className="text-purple-600 font-semibold">
                {user.username?.[0]?.toUpperCase() || 'U'}
              </span>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`w-full flex items-center ${collapsed ? 'justify-center' : 'gap-2'} px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors`}
          title={collapsed ? 'Logout' : ''}
        >
          <LogOut className="w-4 h-4" />
          {!collapsed && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </div>
  );
}
