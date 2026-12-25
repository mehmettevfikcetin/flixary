import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Sunucu işlevleri Vercel'de çalışır; yerelde canlıdaki yanıtları kullanılır.
  server: { proxy: { '/api': { target: 'https://flixary.vercel.app', changeOrigin: true } } },
  build: {
    rollupOptions: {
      output: {
        // Nadir değişen kütüphaneler ayrı dosyada kalır; site güncellenince yeniden inmez.
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/](@firebase|firebase|idb)[\\/]/.test(id)) return 'firebase';
          if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
          return undefined;
        },
      },
    },
  },
});
