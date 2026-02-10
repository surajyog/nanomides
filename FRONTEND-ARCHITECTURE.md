# Frontend Architecture Documentation
## Bot Civilization Platform - Complete UI/UX Reference

> **Version:** 2.0  
> **Last Updated:** February 10, 2026  
> **Framework:** React 18 + Vite + TailwindCSS

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Pages Documentation](#pages-documentation)
5. [Components Documentation](#components-documentation)
6. [State Management](#state-management)
7. [Routing & Navigation](#routing--navigation)
8. [API Integration](#api-integration)
9. [Styling & Theming](#styling--theming)
10. [Build & Deployment](#build--deployment)

---

## System Overview

### What is the Frontend?

A modern, responsive React application that provides:
- **User Authentication** - Login/Register with JWT
- **Bot Management** - Create, edit, delete, and organize bots
- **Task Management** - Create and execute tasks with real-time progress
- **Intelligent Chatbot** - Chat interface with bot creation capabilities
- **WhatsApp Integration** - Connect and manage WhatsApp channel
- **Analytics Dashboard** - Visualize bot and task statistics
- **Settings Management** - Configure API keys and preferences

### Key Features

1. **Modern UI/UX**
   - Responsive design (mobile, tablet, desktop)
   - Dark mode support
   - Smooth animations and transitions
   - Intuitive navigation

2. **Real-Time Updates**
   - Server-Sent Events (SSE) for task progress
   - Live bot generation updates
   - Real-time chat responses

3. **Advanced Features**
   - Bulk bot operations
   - Custom task types
   - Bot categories and filtering
   - Export/Import functionality
   - AI-powered summaries

---

## Technology Stack

### Core Technologies

- **React 18.2.0** - UI library
- **Vite 5.0.0** - Build tool and dev server
- **React Router DOM 7.13.0** - Client-side routing
- **TailwindCSS 3.4.0** - Utility-first CSS framework

### UI Libraries

- **Lucide React 0.263.1** - Icon library
- **React Icons 5.5.0** - Additional icons
- **QRCode.react 4.2.0** - QR code generation

### Development Tools

- **Autoprefixer** - CSS vendor prefixing
- **PostCSS** - CSS processing
- **Concurrently** - Run multiple commands

### Build Configuration

```javascript
// vite.config.js
export default {
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001'
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
}
```

---

## Project Structure

```
src/
├── App.jsx                 # Main app component with routing
├── main.jsx               # React entry point
├── index.css              # Global styles and Tailwind imports
├── components/            # Reusable components
│   ├── ApiKeySection.jsx
│   ├── BotGeneration.jsx
│   ├── BotSelectionModal.jsx
│   ├── PostReview.jsx
│   ├── Results.jsx
│   ├── Sidebar.jsx
│   ├── TaskTypeModal.jsx
│   └── TaskTypeSettings.jsx
└── pages/                 # Page components
    ├── Analytics.jsx
    ├── BotCategories.jsx
    ├── BotLibrary.jsx
    ├── Chatbot.jsx
    ├── CreateBots.jsx
    ├── CreateTask.jsx
    ├── Dashboard.jsx
    ├── EditBot.jsx
    ├── History.jsx
    ├── Login.jsx
    ├── Register.jsx
    ├── Settings.jsx
    ├── TaskDetail.jsx
    ├── Tasks.jsx
    ├── TaskTypes.jsx
    └── WhatsAppConnect.jsx
```

---

## Pages Documentation

### 1. Authentication Pages

#### Login.jsx
**Purpose:** User login page

**Features:**
- Email/password authentication
- JWT token storage
- Remember me functionality
- Error handling
- Redirect to dashboard on success

**State:**
```javascript
const [email, setEmail] = useState('');
const [password, setPassword] = useState('');
const [error, setError] = useState('');
const [loading, setLoading] = useState(false);
```

**API Calls:**
- `POST /api/auth/login`

---

#### Register.jsx
**Purpose:** User registration page

**Features:**
- Username, email, password fields
- Password confirmation
- Input validation
- Auto-login after registration

**State:**
```javascript
const [username, setUsername] = useState('');
const [email, setEmail] = useState('');
const [password, setPassword] = useState('');
const [confirmPassword, setConfirmPassword] = useState('');
```

**API Calls:**
- `POST /api/auth/register`

---

### 2. Dashboard Pages

#### Dashboard.jsx
**Purpose:** Main dashboard with overview statistics

**Features:**
- Total bots count
- Active tasks count
- Completed tasks count
- Success rate visualization
- Recent activity feed
- Quick action buttons

**State:**
```javascript
const [stats, setStats] = useState({
  totalBots: 0,
  activeTasks: 0,
  completedTasks: 0,
  successRate: 0
});
const [recentActivity, setRecentActivity] = useState([]);
```

**API Calls:**
- `GET /api/bots` (count)
- `GET /api/tasks` (statistics)
- `GET /api/tasks/stats/summary`

---

### 3. Bot Management Pages

#### BotLibrary.jsx
**Purpose:** View and manage all bots

**Features:**
- Grid/List view toggle
- Search and filter
- Sort by name, role, level, etc.
- Bulk selection and deletion
- Export/Import bots
- Quick actions (edit, delete, view)

**State:**
```javascript
const [bots, setBots] = useState([]);
const [viewMode, setViewMode] = useState('grid');
const [searchQuery, setSearchQuery] = useState('');
const [selectedBots, setSelectedBots] = useState([]);
const [sortBy, setSortBy] = useState('created_at');
```

**API Calls:**
- `GET /api/bots`
- `DELETE /api/bots/:id`
- `GET /api/bots/export/all`
- `POST /api/bots/import`

---

#### CreateBots.jsx
**Purpose:** Create bots manually or with AI

**Features:**
- Manual bot creation form
- AI-powered bulk generation
- Role selection
- Personality customization
- Skills and knowledge input
- Real-time generation progress (SSE)

**State:**
```javascript
const [mode, setMode] = useState('manual'); // 'manual' or 'ai'
const [botData, setBotData] = useState({
  name: '',
  role: '',
  personality: 'analytical',
  skills: [],
  knowledge: []
});
const [aiConfig, setAiConfig] = useState({
  totalBots: 10,
  topic: '',
  roles: []
});
```

**API Calls:**
- `POST /api/bots` (manual)
- `POST /api/generate/generate-bots` (AI, SSE)

---

#### EditBot.jsx
**Purpose:** Edit existing bot

**Features:**
- Update bot properties
- Manage skills
- View statistics
- Delete bot

**State:**
```javascript
const [bot, setBot] = useState(null);
const [formData, setFormData] = useState({});
const [loading, setLoading] = useState(true);
```

**API Calls:**
- `GET /api/bots/:id`
- `PUT /api/bots/:id`
- `DELETE /api/bots/:id`

---

#### BotCategories.jsx
**Purpose:** Browse bots by category

**Features:**
- Category navigation
- Role filtering
- Bot cards with stats
- Quick actions

**State:**
```javascript
const [category, setCategory] = useState(null);
const [bots, setBots] = useState([]);
const [selectedRole, setSelectedRole] = useState(null);
```

**API Calls:**
- `GET /api/bots?role={role}`

---

### 4. Task Management Pages

#### Tasks.jsx
**Purpose:** View and manage all tasks

**Features:**
- Task list with status badges
- Filter by status, type
- Search functionality
- Sort options
- Quick actions (view, cancel, delete)
- Real-time status updates

**State:**
```javascript
const [tasks, setTasks] = useState([]);
const [filter, setFilter] = useState('all');
const [searchQuery, setSearchQuery] = useState('');
```

**API Calls:**
- `GET /api/tasks`
- `POST /api/tasks/:id/cancel`
- `DELETE /api/tasks/:id`

---

#### CreateTask.jsx
**Purpose:** Create new task

**Features:**
- Task type selection
- Bot selection modal
- Title and description
- Priority setting
- Batch configuration
- API key input
- Immediate execution option

**State:**
```javascript
const [taskData, setTaskData] = useState({
  title: '',
  description: '',
  taskType: 'blog-post',
  priority: 'normal',
  botIds: [],
  batchSize: 3,
  cooldownMs: 5000
});
const [selectedBots, setSelectedBots] = useState([]);
```

**API Calls:**
- `GET /api/bots` (for selection)
- `POST /api/tasks`

---

#### TaskDetail.jsx
**Purpose:** View task details and results

**Features:**
- Task information display
- Bot responses (tabbed view)
- Phase-by-phase results
- AI summary generation
- Export results
- Real-time progress (if running)

**State:**
```javascript
const [task, setTask] = useState(null);
const [activeTab, setActiveTab] = useState('overview');
const [selectedBot, setSelectedBot] = useState(null);
const [summary, setSummary] = useState(null);
```

**API Calls:**
- `GET /api/tasks/:id`
- `POST /api/tasks/:id/generate-summary`
- `GET /api/tasks/:id/results`

---

#### TaskTypes.jsx
**Purpose:** Manage task types and categories

**Features:**
- View default task types
- Create custom categories
- Create custom task types
- Edit/Delete custom types
- Reset to defaults

**State:**
```javascript
const [taskTypes, setTaskTypes] = useState([]);
const [showModal, setShowModal] = useState(false);
const [editingType, setEditingType] = useState(null);
```

**API Calls:**
- `GET /api/task-types`
- `POST /api/task-types/categories`
- `POST /api/task-types/types`
- `PUT /api/task-types/types/:id`
- `DELETE /api/task-types/types/:id`

---

### 5. Chatbot & Integration Pages

#### Chatbot.jsx
**Purpose:** Intelligent chat interface

**Features:**
- Real-time chat with AI
- Bot creation via chat
- Task creation via chat
- Message history
- Session management
- Typing indicators
- Error handling

**State:**
```javascript
const [messages, setMessages] = useState([]);
const [input, setInput] = useState('');
const [loading, setLoading] = useState(false);
const [sessionId, setSessionId] = useState(null);
```

**API Calls:**
- `POST /api/chatbot/chat`

---

#### WhatsAppConnect.jsx
**Purpose:** WhatsApp integration management

**Features:**
- QR code display
- Connection status
- Phone number display
- Logout functionality
- Auto-refresh QR code

**State:**
```javascript
const [status, setStatus] = useState({
  connected: false,
  phoneNumber: null,
  qrCode: null
});
const [loading, setLoading] = useState(true);
```

**API Calls:**
- `GET /api/channels/whatsapp/status`
- `GET /api/channels/whatsapp/qr`
- `POST /api/channels/whatsapp/logout`

---

### 7. AGI Training Lab Page

#### TrainingLab.jsx
**Purpose:** Train bots to master skills through verified, pattern-based learning

**Features:**
- Student bot selection (1-10 bots)
- Skill name input
- Training duration configuration
- Target mastery level setting
- API key input
- Active sessions monitoring with real-time progress
- Completed sessions history
- Training statistics dashboard
- Session pause functionality

**State:**
```javascript
const [bots, setBots] = useState([]);
const [sessions, setSessions] = useState([]);
const [stats, setStats] = useState(null);
const [selectedBots, setSelectedBots] = useState([]);
const [skillName, setSkillName] = useState('');
const [duration, setDuration] = useState(24);
const [targetLevel, setTargetLevel] = useState(10);
const [apiKey, setApiKey] = useState('');
const [starting, setStarting] = useState(false);
```

**Key Components:**

1. **Statistics Dashboard**
   - Active sessions count
   - Completed sessions count
   - Skills mastered count
   - Total training hours

2. **Start Training Form**
   - Multi-select bot list (max 10)
   - Skill name input
   - Duration slider (1-720 hours)
   - Target level (1-10, default 10)
   - API key input (secure)
   - Start button with loading state

3. **Active Sessions Monitor**
   - Real-time progress bars
   - Current level / target level
   - Iterations completed
   - Confidence score
   - Pause button

4. **Completed Sessions Table**
   - Bot name
   - Skill mastered
   - Final level achieved
   - Total iterations
   - Completion date

**API Calls:**
- `GET /api/bots` - Load available bots
- `GET /api/training/sessions` - Load all sessions
- `GET /api/training/stats` - Load statistics
- `POST /api/training/start` - Start training session
- `POST /api/training/sessions/:id/pause` - Pause session

**Training Process:**

1. **User Selects Students** - Choose 1-10 bots to train
2. **Define Skill** - Enter skill name (e.g., "Content Writing")
3. **Configure Training** - Set duration and target level
4. **Start Training** - System automatically:
   - Selects expert teachers (bots + LLM)
   - Executes 5-phase iterations:
     * Phase 1: TEACH - Teachers present patterns
     * Phase 2: ANALYZE - Student analyzes
     * Phase 3: DEBATE - Teachers refine
     * Phase 4: VERIFY - Web search validates facts
     * Phase 5: ASSESS - LLM scores mastery (0-10)
   - Repeats until 10/10 mastery achieved
   - Unlocks skill for bot

**Rate Limit Protection:**
- Batch size: 1 (one iteration at a time)
- Cooldown: 30 seconds between iterations
- Slow, deliberate training prevents API spam
- User sends bots to "school" daily

**Key Principles:**
- Pattern-based learning (not text memorization)
- Real verification (web search validates all facts)
- Collaborative teaching (multiple teachers + LLM)
- Iterative refinement (repeat until 10/10)
- Progressive unlocking (skills unlock at mastery)
- AGI-like learning (understanding systems, not memorizing)

**Example Usage:**
```javascript
// Start training session
await fetch('/api/training/start', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    studentBotId: 'bot-123',
    skillName: 'Data Analysis',
    apiKey: 'your-api-key',
    duration: 24,
    targetLevel: 10
  })
});
```

---

### 8. Analytics & History Pages

#### Analytics.jsx
**Purpose:** Visualize statistics and metrics

**Features:**
- Bot statistics charts
- Task completion rates
- Token usage graphs
- Cost analysis
- Time-based trends
- Export reports

**State:**
```javascript
const [stats, setStats] = useState({
  bots: {},
  tasks: {},
  usage: {}
});
const [timeRange, setTimeRange] = useState('7d');
```

**API Calls:**
- `GET /api/tasks/stats/summary`
- `GET /api/bots` (with stats)

---

#### History.jsx
**Purpose:** View activity history

**Features:**
- Chronological activity feed
- Filter by type (bot, task, etc.)
- Search functionality
- Pagination

**State:**
```javascript
const [history, setHistory] = useState([]);
const [filter, setFilter] = useState('all');
const [page, setPage] = useState(1);
```

---

### 7. Settings Page

#### Settings.jsx
**Purpose:** User settings and configuration

**Features:**
- API key management
- Profile settings
- Theme preferences
- Notification settings
- Export/Import data
- Account management

**State:**
```javascript
const [user, setUser] = useState(null);
const [apiKey, setApiKey] = useState('');
const [settings, setSettings] = useState({});
```

**API Calls:**
- `GET /api/auth/me`
- `POST /api/auth/regenerate-api-key`
- `PUT /api/users/:id`

---

## Components Documentation

### 1. Sidebar.jsx
**Purpose:** Main navigation sidebar

**Features:**
- Navigation links
- Active route highlighting
- User profile display
- Logout button
- Collapsible on mobile

**Props:**
```javascript
// No props - uses React Router for navigation
```

---

### 2. BotSelectionModal.jsx
**Purpose:** Modal for selecting bots

**Features:**
- Search bots
- Filter by role
- Multi-select
- Selected count display
- Confirm/Cancel actions

**Props:**
```javascript
{
  isOpen: boolean,
  onClose: () => void,
  onSelect: (bots) => void,
  selectedBots: array,
  maxSelection: number
}
```

---

### 3. TaskTypeModal.jsx
**Purpose:** Modal for creating/editing task types

**Features:**
- Form for task type details
- Icon selection
- Category selection
- Writer/Non-writer toggle
- Validation

**Props:**
```javascript
{
  isOpen: boolean,
  onClose: () => void,
  onSave: (taskType) => void,
  editingType: object | null,
  categories: array
}
```

---

### 4. BotGeneration.jsx
**Purpose:** AI bot generation interface

**Features:**
- Configuration form
- Real-time progress
- SSE connection
- Error handling
- Success feedback

**Props:**
```javascript
{
  onComplete: (bots) => void,
  apiKey: string
}
```

---

### 5. Results.jsx
**Purpose:** Display task results

**Features:**
- Tabbed interface
- Bot response cards
- Phase breakdown
- Export functionality

**Props:**
```javascript
{
  task: object,
  botResponses: array
}
```

---

### 6. ApiKeySection.jsx
**Purpose:** API key input and management

**Features:**
- Secure input field
- Show/Hide toggle
- Validation
- Save to localStorage

**Props:**
```javascript
{
  value: string,
  onChange: (value) => void,
  label: string
}
```

---

### 7. TaskTypeSettings.jsx
**Purpose:** Task type configuration

**Features:**
- Category management
- Type management
- Drag-and-drop reordering
- Reset to defaults

**Props:**
```javascript
{
  taskTypes: array,
  onUpdate: () => void
}
```

---

### 8. PostReview.jsx
**Purpose:** Review generated content

**Features:**
- Content preview
- Edit functionality
- Approve/Reject
- Comments

**Props:**
```javascript
{
  content: string,
  onApprove: () => void,
  onReject: (reason) => void
}
```

---

## State Management

### Local State Pattern

The application uses React's built-in state management:

```javascript
// Component-level state
const [data, setData] = useState(initialValue);

// Effect for data fetching
useEffect(() => {
  fetchData();
}, [dependencies]);

// Event handlers
const handleAction = () => {
  // Update state
  setData(newValue);
};
```

### Global State (localStorage)

```javascript
// Authentication
localStorage.setItem('token', token);
localStorage.getItem('token');
localStorage.removeItem('token');

// User preferences
localStorage.setItem('theme', 'dark');
localStorage.setItem('apiKey', apiKey);
```

### Session State

```javascript
// Chat sessions
sessionStorage.setItem('chatSessionId', sessionId);
sessionStorage.getItem('chatSessionId');
```

---

## Routing & Navigation

### Route Configuration

```javascript
<Routes>
  {/* Public Routes */}
  <Route path="/login" element={<Login />} />
  <Route path="/register" element={<Register />} />
  
  {/* Protected Routes */}
  <Route path="/dashboard" element={
    <ProtectedRoute><Dashboard /></ProtectedRoute>
  } />
  
  {/* ... more routes */}
</Routes>
```

### Protected Route Component

```javascript
function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" />;
}
```

### Navigation Methods

```javascript
import { useNavigate } from 'react-router-dom';

const navigate = useNavigate();

// Navigate to route
navigate('/dashboard');

// Navigate with state
navigate('/tasks/123', { state: { from: 'dashboard' } });

// Go back
navigate(-1);
```

---

## API Integration

### Base Configuration

```javascript
const API_BASE_URL = 'http://localhost:3001/api';

const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`
});
```

### API Call Patterns

**GET Request:**
```javascript
const fetchData = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/endpoint`, {
      headers: getAuthHeaders()
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error:', error);
    throw error;
  }
};
```

**POST Request:**
```javascript
const createData = async (payload) => {
  try {
    const response = await fetch(`${API_BASE_URL}/endpoint`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error:', error);
    throw error;
  }
};
```

**Server-Sent Events (SSE):**
```javascript
const connectSSE = (url, onMessage, onError) => {
  const eventSource = new EventSource(url);
  
  eventSource.onmessage = (event) => {
    const data = JSON.parse(event.data);
    onMessage(data);
  };
  
  eventSource.onerror = (error) => {
    onError(error);
    eventSource.close();
  };
  
  return eventSource;
};
```

---

## Styling & Theming

### TailwindCSS Configuration

```javascript
// tailwind.config.js
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#3b82f6',
        secondary: '#8b5cf6',
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#ef4444'
      }
    }
  },
  plugins: []
}
```

### Global Styles

```css
/* index.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    @apply bg-gray-50 text-gray-900;
  }
}

@layer components {
  .btn-primary {
    @apply bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700;
  }
}
```

### Common Utility Classes

```javascript
// Button styles
"bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"

// Card styles
"bg-white rounded-lg shadow-md p-6"

// Input styles
"w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"

// Grid layouts
"grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
```

---

## Build & Deployment

### Development

```bash
# Start development server
npm run dev

# Frontend: http://localhost:5173
# Backend: http://localhost:3001
```

### Production Build

```bash
# Build for production
npm run build

# Output: dist/
# - index.html
# - assets/
#   - index-[hash].js
#   - index-[hash].css
```

### Environment Variables

```env
# .env
VITE_API_URL=http://localhost:3001/api
VITE_APP_NAME=Bot Civilization
```

### Deployment Options

**1. Static Hosting (Vercel, Netlify)**
```bash
# Build
npm run build

# Deploy dist/ folder
```

**2. Docker**
```dockerfile
FROM node:18-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**3. Traditional Server**
```bash
# Build
npm run build

# Serve with nginx/apache
# Point to dist/ folder
```

---

## Performance Optimization

### Code Splitting

```javascript
// Lazy load pages
const Dashboard = lazy(() => import('./pages/Dashboard'));

<Suspense fallback={<Loading />}>
  <Dashboard />
</Suspense>
```

### Memoization

```javascript
// Memo for expensive components
const MemoizedComponent = memo(Component);

// useMemo for expensive calculations
const expensiveValue = useMemo(() => {
  return computeExpensiveValue(data);
}, [data]);

// useCallback for functions
const handleClick = useCallback(() => {
  doSomething(value);
}, [value]);
```

### Image Optimization

```javascript
// Lazy load images
<img loading="lazy" src={url} alt={alt} />

// Use appropriate formats
// WebP for modern browsers
// JPEG/PNG fallback
```

---

## Security Best Practices

### XSS Prevention

```javascript
// Always sanitize user input
const sanitize = (input) => {
  return input.replace(/[<>]/g, '');
};

// Use React's built-in escaping
<div>{userInput}</div> // Automatically escaped
```

### CSRF Protection

```javascript
// Include CSRF token in requests
headers: {
  'X-CSRF-Token': getCsrfToken()
}
```

### Secure Storage

```javascript
// Never store sensitive data in localStorage
// Use httpOnly cookies for tokens (backend)

// If must use localStorage, encrypt
const encryptedData = encrypt(sensitiveData);
localStorage.setItem('data', encryptedData);
```

---

## Testing

### Unit Tests

```javascript
// Component test example
import { render, screen } from '@testing-library/react';
import Button from './Button';

test('renders button with text', () => {
  render(<Button>Click me</Button>);
  expect(screen.getByText('Click me')).toBeInTheDocument();
});
```

### Integration Tests

```javascript
// API integration test
test('fetches and displays bots', async () => {
  render(<BotLibrary />);
  
  await waitFor(() => {
    expect(screen.getByText('Bot 1')).toBeInTheDocument();
  });
});
```

---

## Troubleshooting

### Common Issues

**1. "Cannot connect to backend"**
- Check backend is running on port 3001
- Verify CORS configuration
- Check API_BASE_URL

**2. "Token expired"**
- Clear localStorage
- Login again
- Check JWT expiration time

**3. "SSE connection failed"**
- Check browser support
- Verify endpoint URL
- Check network tab for errors

**4. "Build fails"**
- Clear node_modules
- Run `npm install`
- Check for syntax errors

---

## Future Enhancements

### Planned Features

1. **Progressive Web App (PWA)**
   - Offline support
   - Install prompt
   - Push notifications

2. **Advanced UI**
   - Drag-and-drop task builder
   - Visual bot designer
   - Interactive charts

3. **Collaboration**
   - Real-time collaboration
   - Shared workspaces
   - Comments and annotations

4. **Accessibility**
   - WCAG 2.1 AA compliance
   - Keyboard navigation
   - Screen reader support

---

## Contributing

### Code Style

- Use functional components
- Follow React hooks best practices
- Use TailwindCSS for styling
- Add PropTypes or TypeScript

### Component Template

```javascript
import { useState, useEffect } from 'react';

function ComponentName({ prop1, prop2 }) {
  const [state, setState] = useState(initialValue);
  
  useEffect(() => {
    // Side effects
  }, [dependencies]);
  
  const handleAction = () => {
    // Event handler
  };
  
  return (
    <div className="container">
      {/* JSX */}
    </div>
  );
}

export default ComponentName;
```

---

## License

MIT License - See LICENSE file for details

---

## Support

- **Documentation:** This file + Backend docs
- **Issues:** GitHub Issues
- **Email:** support@botcivilization.com

---

**End of Frontend Documentation**

*Last Updated: February 10, 2026*  
*Framework: React 18 + Vite*  
*Total Pages: 17*  
*Total Components: 8*  
*Total Routes: 20+*
