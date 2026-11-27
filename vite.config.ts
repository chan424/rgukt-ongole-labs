import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base ("./") + hash routes (/#/...) => the same build works at
// https://chan424.github.io/rgukt-ongole-labs/ and on any future custom domain.
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          mui: ['@mui/material', '@emotion/react', '@emotion/styled'],
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as any);
