import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Play, Bot, Users } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { API_BASE_URL } from '../config';
import BotSelectionModal from '../components/BotSelectionModal';
import TaskTypeModal from '../components/TaskTypeModal';

export default function CreateTask() {
  const location = useLocation();
  const [bots, setBots] = useState([]);
  const [selectedBots, setSelectedBots] = useState([]);
  const [taskDescription, setTaskDescription] = useState('');
  const [taskType, setTaskType] = useState(location.state?.taskType || 'review');
  const [customTaskType, setCustomTaskType] = useState('');
  const [batchSize, setBatchSize] = useState(10);
  const [cooldownMs, setCooldownMs] = useState(4000);
  const [loading, setLoading] = useState(false);
  const [showBotModal, setShowBotModal] = useState(false);
  const [showTaskTypeModal, setShowTaskTypeModal] = useState(false);
  const [images, setImages] = useState([]);
  const [currentStep, setCurrentStep] = useState(1);
  
  const navigate = useNavigate();

  const TOTAL_STEPS = 4;

  useEffect(() => {
    fetchBots();
  }, []);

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
    }
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    if (images.length + files.length > 4) {
      alert('Maximum 4 images allowed');
      return;
    }

    // Convert images to base64
    files.forEach(file => {
      if (!file.type.startsWith('image/')) {
        alert('Only image files are allowed');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setImages(prev => [...prev, {
          data: reader.result,
          name: file.name,
          type: file.type
        }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const nextStep = () => {
    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const canProceedToNextStep = () => {
    switch (currentStep) {
      case 1: // Task Type & Description
        return taskDescription.trim() && (taskType !== 'custom' || customTaskType.trim());
      case 2: // Bot Selection
        return selectedBots.length > 0;
      case 3: // Settings (optional, always can proceed)
        return true;
      case 4: // Review
        return true;
      default:
        return false;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (selectedBots.length === 0) {
      alert('Please select at least one bot');
      return;
    }

    if (!taskDescription.trim()) {
      alert('Please enter a task description');
      return;
    }

    if (taskType === 'custom' && !customTaskType.trim()) {
      alert('Please enter a custom task type name');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');

      const finalTaskType = taskType === 'custom' ? customTaskType : taskType;

      // Build config based on task type
      const taskConfig = {
        botCount: selectedBots.length,
        description: taskDescription,
        taskType: finalTaskType,
        batchSize: batchSize,
        cooldownMs: cooldownMs,
        botIds: selectedBots
      };

      // For review tasks, add postContent to metadata
      const metadata = {};
      if (finalTaskType === 'review' || finalTaskType === 'code-review' || finalTaskType === 'design-critique') {
        metadata.postContent = taskDescription; // Content to be reviewed
        metadata.batchSize = batchSize;
        metadata.cooldownMs = cooldownMs;
      }

      const response = await fetch(`${API_BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: `${finalTaskType} Task`,
          description: taskDescription,
          taskType: finalTaskType,
          botIds: selectedBots,
          batchSize: batchSize,
          cooldownMs: cooldownMs,
          config: taskConfig,
          metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
          images: images.length > 0 ? images : undefined
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create task');
      }

      await response.json();
      alert('Task created successfully!');
      navigate('/tasks');
    } catch (error) {
      console.error('Error creating task:', error);
      alert('Failed to create task: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 p-8">
        <div className="mb-8">
          <button
            onClick={() => navigate('/tasks')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tasks
          </button>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Task</h1>
          <p className="text-gray-600">Follow the steps to create your task</p>
        </div>

        {/* Step Indicator */}
        <div className="max-w-4xl mb-8">
          <div className="flex items-center justify-between">
            {[1, 2, 3, 4].map((step) => (
              <div key={step} className="flex items-center flex-1">
                <div className="flex flex-col items-center flex-1">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                    currentStep === step
                      ? 'bg-purple-600 text-white ring-4 ring-purple-100'
                      : currentStep > step
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {currentStep > step ? (
                      <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      step
                    )}
                  </div>
                  <span className={`text-sm mt-2 font-medium ${
                    currentStep === step ? 'text-purple-600' : 'text-gray-600'
                  }`}>
                    {step === 1 && 'Task Details'}
                    {step === 2 && 'Select Bots'}
                    {step === 3 && 'Settings'}
                    {step === 4 && 'Review'}
                  </span>
                </div>
                {step < 4 && (
                  <div className={`h-1 flex-1 mx-4 rounded transition-all ${
                    currentStep > step ? 'bg-green-600' : 'bg-gray-200'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="max-w-4xl">
          {/* Step 1: Task Details */}
          {currentStep === 1 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Task Details</h2>
              
              {/* Task Type */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Task Type
                </label>
                <button
                  type="button"
                  onClick={() => setShowTaskTypeModal(true)}
                  className="w-full px-4 py-4 border-2 border-gray-300 rounded-lg hover:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-colors text-left flex items-center justify-between"
                >
                  <div>
                    <p className="font-medium text-gray-900">
                      {taskType === 'custom' ? (customTaskType || 'Custom Task Type') : taskType.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                    </p>
                    <p className="text-sm text-gray-500 mt-1">Click to change task type</p>
                  </div>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>

                {taskType === 'custom' && (
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Custom Task Type Name
                    </label>
                    <input
                      type="text"
                      value={customTaskType}
                      onChange={(e) => setCustomTaskType(e.target.value)}
                      placeholder="e.g., Product Launch Planning"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      required={taskType === 'custom'}
                    />
                  </div>
                )}
              </div>

              {/* Task Description */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Task Description
                </label>
                <textarea
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  rows={8}
                  placeholder="Describe what you want the bots to do..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              {/* Images */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Images (Optional)
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      Upload up to 4 images for visual context
                    </p>
                  </div>
                  <label className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors cursor-pointer flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={images.length >= 4}
                    />
                  </label>
                </div>

                {images.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {images.map((image, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={image.data}
                          alt={image.name}
                          className="w-full h-32 object-cover rounded-lg border-2 border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                        <p className="text-xs text-gray-600 mt-1 truncate">{image.name}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <p className="text-sm text-gray-600">No images uploaded</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Select Bots */}
          {currentStep === 2 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Select Bot Team</h2>
              
              <div className="flex items-center justify-between mb-6">
                <p className="text-gray-600">
                  Choose the bots that will work on this task
                </p>
                <button
                  type="button"
                  onClick={() => setShowBotModal(true)}
                  className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                >
                  <Users className="w-5 h-5" />
                  Select Bots
                </button>
              </div>

              {selectedBots.length === 0 ? (
                <div className="text-center py-16 border-2 border-dashed border-gray-300 rounded-lg">
                  <Bot className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-600 mb-2 text-lg font-medium">No bots selected</p>
                  <p className="text-sm text-gray-500">Click "Select Bots" to choose your team</p>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-gray-700">
                      {selectedBots.length} bot{selectedBots.length !== 1 ? 's' : ''} selected
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedBots([])}
                      className="text-sm text-red-600 hover:text-red-700"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto border border-gray-200 rounded-lg p-4">
                    {bots.filter(bot => selectedBots.includes(bot.id)).map(bot => (
                      <div
                        key={bot.id}
                        className="p-4 border border-purple-200 bg-purple-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                            <Bot className="w-6 h-6 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-900 truncate">{bot.name}</p>
                            <p className="text-sm text-gray-600 truncate">{bot.role}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Settings */}
          {currentStep === 3 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">API Rate Limit Settings</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Batch Size (bots per API call)
                  </label>
                  <input
                    type="number"
                    value={batchSize}
                    onChange={(e) => setBatchSize(Math.max(1, Math.min(50, parseInt(e.target.value) || 10)))}
                    min="1"
                    max="50"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    Process {batchSize} bots per API call
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cooldown (milliseconds)
                  </label>
                  <input
                    type="number"
                    value={cooldownMs}
                    onChange={(e) => setCooldownMs(Math.max(0, parseInt(e.target.value) || 4000))}
                    min="0"
                    step="1000"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    Wait {cooldownMs}ms between batches
                  </p>
                </div>
              </div>

              {selectedBots.length > 0 && (
                <div className="p-6 bg-blue-50 border border-blue-200 rounded-lg">
                  <h3 className="font-semibold text-blue-900 mb-3">Estimated Execution</h3>
                  <div className="space-y-2 text-sm text-blue-800">
                    <p>
                      <strong>Total bots:</strong> {selectedBots.length}
                    </p>
                    <p>
                      <strong>Batches:</strong> {Math.ceil(selectedBots.length / batchSize)}
                    </p>
                    <p>
                      <strong>API calls:</strong> {Math.ceil(selectedBots.length / batchSize)} (not {selectedBots.length}!)
                    </p>
                    <p>
                      <strong>Estimated time:</strong> ~{Math.ceil((selectedBots.length / batchSize) * (cooldownMs / 1000))} seconds
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Review */}
          {currentStep === 4 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Review & Create</h2>
              
              <div className="space-y-6">
                {/* Task Type */}
                <div className="pb-6 border-b border-gray-200">
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Task Type</h3>
                  <p className="text-lg font-semibold text-gray-900">
                    {taskType === 'custom' ? customTaskType : taskType.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                  </p>
                </div>

                {/* Description */}
                <div className="pb-6 border-b border-gray-200">
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Description</h3>
                  <p className="text-gray-900 whitespace-pre-wrap">{taskDescription}</p>
                </div>

                {/* Images */}
                {images.length > 0 && (
                  <div className="pb-6 border-b border-gray-200">
                    <h3 className="text-sm font-medium text-gray-500 mb-3">Images ({images.length})</h3>
                    <div className="grid grid-cols-4 gap-3">
                      {images.map((image, index) => (
                        <img
                          key={index}
                          src={image.data}
                          alt={image.name}
                          className="w-full h-20 object-cover rounded-lg border border-gray-200"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Bot Team */}
                <div className="pb-6 border-b border-gray-200">
                  <h3 className="text-sm font-medium text-gray-500 mb-3">Bot Team ({selectedBots.length})</h3>
                  <div className="flex flex-wrap gap-2">
                    {bots.filter(bot => selectedBots.includes(bot.id)).slice(0, 10).map(bot => (
                      <span key={bot.id} className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                        {bot.name}
                      </span>
                    ))}
                    {selectedBots.length > 10 && (
                      <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">
                        +{selectedBots.length - 10} more
                      </span>
                    )}
                  </div>
                </div>

                {/* Settings */}
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-3">Settings</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600">Batch Size</p>
                      <p className="text-lg font-semibold text-gray-900">{batchSize} bots</p>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600">Cooldown</p>
                      <p className="text-lg font-semibold text-gray-900">{cooldownMs}ms</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={prevStep}
              disabled={currentStep === 1}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => navigate('/tasks')}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              
              {currentStep < TOTAL_STEPS ? (
                <button
                  type="button"
                  onClick={nextStep}
                  disabled={!canProceedToNextStep()}
                  className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading || selectedBots.length === 0}
                  className="flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      Creating...
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5" />
                      Create Task
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Bot Selection Modal */}
          <BotSelectionModal
            isOpen={showBotModal}
            onClose={() => setShowBotModal(false)}
            bots={bots}
            selectedBots={selectedBots}
            onSelectionChange={setSelectedBots}
          />

          {/* Task Type Modal */}
          <TaskTypeModal
            isOpen={showTaskTypeModal}
            onClose={() => setShowTaskTypeModal(false)}
            onSelectTaskType={setTaskType}
            currentTaskType={taskType}
          />
        </form>
      </div>
    </div>
  );
}
