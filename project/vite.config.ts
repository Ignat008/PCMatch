import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  base: '/PCMatch/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    proxy: {
      '/rozetka': {
        target: 'https://hard.rozetka.com.ua',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rozetka/, '/ua'),
        configure: (proxy) => {
          proxy.on('proxyReq', (request) => {
            request.setHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36');
            request.setHeader('Referer', 'https://rozetka.com.ua/');
            request.setHeader('Accept-Language', 'uk-UA,uk;q=0.9');
          });
        },
      },
    },
  },
  preview: {
    proxy: {
      '/rozetka': {
        target: 'https://hard.rozetka.com.ua',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rozetka/, '/ua'),
        configure: (proxy) => {
          proxy.on('proxyReq', (request) => {
            request.setHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36');
            request.setHeader('Referer', 'https://rozetka.com.ua/');
            request.setHeader('Accept-Language', 'uk-UA,uk;q=0.9');
          });
        },
      },
    },
  },
});
