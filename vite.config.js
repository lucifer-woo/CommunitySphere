import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';
  return {
    plugins: [react()],
    build: {
      // Disables source maps in production to prevent exposing source code and env references in DevTools
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/firebase')) {
              return 'firebase';
            }
          }
        }
      }
    },
    oxc: {
      // Drops all console outputs and debugger statements in production build to prevent memory/log inspection
      drop: isProd ? ['console', 'debugger'] : []
    }
  };
});


