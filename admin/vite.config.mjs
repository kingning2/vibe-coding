import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { dashboardPlugin } from './server/dashboard-plugin.mjs';

export default defineConfig({
  plugins: [react(), dashboardPlugin()],
  server: { host: '127.0.0.1', port: 5178, strictPort: true },
  preview: { host: '127.0.0.1', port: 5178, strictPort: true },
});
