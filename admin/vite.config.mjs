import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { dashboardPlugin } from './server/dashboard-plugin.mjs';

const host = process.env.ADMIN_HOST || '127.0.0.1';
const port = Number(process.env.ADMIN_PORT || 5178);

export default defineConfig({
  plugins: [react(), dashboardPlugin()],
  server: { host, port, strictPort: true },
  preview: { host, port, strictPort: true },
});
