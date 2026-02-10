import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import BotLibrary from './pages/BotLibrary';
import BotCategories from './pages/BotCategories';
import CreateBots from './pages/CreateBots';
import EditBot from './pages/EditBot';
import Tasks from './pages/Tasks';
import TaskTypes from './pages/TaskTypes';
import CreateTask from './pages/CreateTask';
import TaskDetail from './pages/TaskDetail';
import Analytics from './pages/Analytics';
import History from './pages/History';
import Settings from './pages/Settings';
import Chatbot from './pages/Chatbot';
import WhatsAppConnect from './pages/WhatsAppConnect';
import TrainingLab from './pages/TrainingLab';

// Protected Route Component
function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" />;
}

function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        
        {/* Protected Routes */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } />
        <Route path="/chatbot" element={
          <ProtectedRoute>
            <Chatbot />
          </ProtectedRoute>
        } />
        <Route path="/whatsapp" element={
          <ProtectedRoute>
            <WhatsAppConnect />
          </ProtectedRoute>
        } />
        <Route path="/training-lab" element={
          <ProtectedRoute>
            <TrainingLab />
          </ProtectedRoute>
        } />
        <Route path="/bots" element={
          <ProtectedRoute>
            <BotLibrary />
          </ProtectedRoute>
        } />
        <Route path="/bots/create" element={
          <ProtectedRoute>
            <CreateBots />
          </ProtectedRoute>
        } />
        <Route path="/bots/:id/edit" element={
          <ProtectedRoute>
            <EditBot />
          </ProtectedRoute>
        } />
        <Route path="/tasks" element={
          <ProtectedRoute>
            <Tasks />
          </ProtectedRoute>
        } />
        <Route path="/task-types" element={
          <ProtectedRoute>
            <TaskTypes />
          </ProtectedRoute>
        } />
        <Route path="/tasks/create" element={
          <ProtectedRoute>
            <CreateTask />
          </ProtectedRoute>
        } />
        <Route path="/tasks/:id" element={
          <ProtectedRoute>
            <TaskDetail />
          </ProtectedRoute>
        } />
        <Route path="/history" element={
          <ProtectedRoute>
            <History />
          </ProtectedRoute>
        } />
        <Route path="/analytics" element={
          <ProtectedRoute>
            <Analytics />
          </ProtectedRoute>
        } />
        <Route path="/settings" element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        } />
        <Route path="/categories/:categoryId/:role" element={
          <ProtectedRoute>
            <BotCategories />
          </ProtectedRoute>
        } />
        <Route path="/categories/:categoryId" element={
          <ProtectedRoute>
            <BotCategories />
          </ProtectedRoute>
        } />
        <Route path="/categories" element={
          <ProtectedRoute>
            <BotCategories />
          </ProtectedRoute>
        } />
        
        {/* Default Route */}
        <Route path="/" element={<Navigate to="/dashboard" />} />
      </Routes>
    </Router>
  );
}

export default App;
