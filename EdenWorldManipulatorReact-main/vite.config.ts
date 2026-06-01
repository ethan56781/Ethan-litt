import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Dev proxy to avoid CORS on the Eden endpoints
      // IMPORTANT: /eden-files must come BEFORE /eden to avoid matching conflicts
      '/eden-files': {
        // use http to match known working endpoint (curl works with files2.edengame.net)
        target: 'http://files2.edengame.net',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => {
          // Path will be like /eden-files/1765540952.eden
          // Remove /eden-files prefix to get /1765540952.eden
          return path.replace(/^\/eden-files/, '');
        }
      },
      '/eden': {
        // Use app2.edengame.net endpoint
        target: 'http://app2.edengame.net',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/eden/, '')
      }
    }
  }
});

