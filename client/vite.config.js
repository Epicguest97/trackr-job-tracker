import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 5050, not 5000: macOS AirPlay Receiver occupies 5000.
// In development, /api requests are proxied to the Express server so the
// browser sees a single origin (no CORS juggling, no hard-coded API URL).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': process.env.VITE_API_PROXY || 'http://localhost:5050',
    },
  },
});
