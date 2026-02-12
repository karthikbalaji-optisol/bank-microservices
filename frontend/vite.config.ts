import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    port: 3000,
    proxy: {
      '/graphql': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/ws-account': {
        target: 'ws://localhost:8081',
        ws: true,
        rewrite: (path) => path.replace(/^\/ws-account/, '/graphql'),
      },
      '/ws-loan': {
        target: 'ws://localhost:8082',
        ws: true,
        rewrite: (path) => path.replace(/^\/ws-loan/, '/graphql'),
      },
      '/ws-card': {
        target: 'ws://localhost:8083',
        ws: true,
        rewrite: (path) => path.replace(/^\/ws-card/, '/graphql'),
      },
    },
  },
});
