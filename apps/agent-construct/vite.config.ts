import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { constructNotices } from './static-assets';
import { localAgentBridge } from './local-agent-bridge.mjs';

export default defineConfig({
  base: './',
  plugins: [react(), constructNotices(), localAgentBridge()],
  build: { outDir: '../../dist/construct', emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5238, strictPort: true },
  preview: { host: '127.0.0.1', port: 5238, strictPort: true },
});
