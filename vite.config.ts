import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Keep the Vite 5 browser baseline during the tooling security upgrade.
    target: ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14'],
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
