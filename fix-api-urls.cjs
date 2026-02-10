const fs = require('fs');
const path = require('path');

// Files to update
const files = [
  'src/pages/Analytics.jsx',
  'src/pages/Tasks.jsx',
  'src/pages/History.jsx',
  'src/pages/CreateTask.jsx',
  'src/pages/CreateBots.jsx',
  'src/pages/EditBot.jsx',
  'src/pages/BotCategories.jsx',
  'src/pages/TaskTypes.jsx',
  'src/pages/TrainingLab.jsx',
  'src/pages/WhatsAppConnect.jsx',
  'src/components/TaskTypeSettings.jsx',
  'src/components/TaskTypeModal.jsx'
];

files.forEach(file => {
  const filePath = path.join(__dirname, file);
  
  if (!fs.existsSync(filePath)) {
    console.log(`❌ File not found: ${file}`);
    return;
  }
  
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Check if already imports API_BASE_URL
  if (content.includes("from '../config'")) {
    console.log(`✅ ${file} already imports config`);
  } else {
    // Add import after Sidebar import or after last import
    if (content.includes("import Sidebar from '../components/Sidebar';")) {
      content = content.replace(
        "import Sidebar from '../components/Sidebar';",
        "import Sidebar from '../components/Sidebar';\nimport { API_BASE_URL } from '../config';"
      );
    } else {
      // Find last import and add after it
      const lines = content.split('\n');
      let lastImportIndex = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('import ')) {
          lastImportIndex = i;
        }
      }
      if (lastImportIndex !== -1) {
        lines.splice(lastImportIndex + 1, 0, "import { API_BASE_URL } from '../config';");
        content = lines.join('\n');
      }
    }
  }
  
  // Replace all http://localhost:3001 with ${API_BASE_URL}
  const originalContent = content;
  content = content.replace(/http:\/\/localhost:3001/g, '${API_BASE_URL}');
  
  // Fix template literals
  content = content.replace(/fetch\('(\$\{API_BASE_URL\}[^']+)'/g, 'fetch(`$1`');
  content = content.replace(/fetch\("(\$\{API_BASE_URL\}[^"]+)"/g, 'fetch(`$1`');
  
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ Updated: ${file}`);
  } else {
    console.log(`⏭️  No changes needed: ${file}`);
  }
});

console.log('\n✅ All files updated!');
