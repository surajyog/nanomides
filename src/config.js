// API Configuration
// In production (Docker): use relative URLs (same origin)
// In development: use localhost:3001

// Check if we're in production build (Docker)
const isProduction = import.meta.env.PROD;

// In Docker, the frontend and backend run on the same port (3000)
// So we use empty string for relative URLs
export const API_BASE_URL = isProduction 
  ? '' // Production/Docker: relative URLs (e.g., /api/bots)
  : 'http://localhost:3001'; // Development: explicit backend URL

console.log('🔧 API Config:', { isProduction, API_BASE_URL: API_BASE_URL || '(relative URLs)' });

