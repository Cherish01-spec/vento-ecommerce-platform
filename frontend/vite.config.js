import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import compression from 'compression';
import { basename } from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'lean-dev-responses',
      apply: 'serve',
      // Vite already serves optimized dependencies' .map files on request.
      // Reference those files instead of embedding the same sources as base64.
      transform(code, id) {
        const file = id.split('?')[0];
        if (!file.endsWith('.js') || !this.environment.depsOptimizer?.isOptimizedDepFile(file)) return;
        return { code: `${code}\n//# sourceMappingURL=${basename(file)}.map`, map: { mappings: '' } };
      },
      configureServer({ middlewares }) {
        // Keep the API proxy and its own content negotiation untouched.
        const compress = compression();
        middlewares.use((req, res, next) =>
          req.url.startsWith('/api/') ? next() : compress(req, res, next));
      },
    },
  ],
  optimizeDeps: {
    include: ['vento-frontend/icons'],
    // Compact vendor code only. App modules still use React Fast Refresh.
    rolldownOptions: { output: { minify: true } },
  },
  publicDir: 'src/assets/studio',
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return;
          if (/\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (/\/react-router(-dom)?\//.test(id)) return 'router';
          if (id.includes('/maplibre-gl/')) return 'maplibre';
          if (id.includes('/three/')) return 'three';
        },
      },
    },
  },
  server: { proxy: { '/api': 'http://localhost:5000' } },
});
