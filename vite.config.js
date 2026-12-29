import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The live site opens /bio without a slash too. This makes `npm run dev` and `npm run preview` do the same.
const openBio = ({ middlewares }) => {
  middlewares.use((request, _response, next) => {
    request.url = request.url.replace(/^\/bio(?=$|\?)/, '/bio/');
    next();
  });
};

export default defineConfig({
  plugins: [react(), { name: 'open-bio', configureServer: openBio, configurePreviewServer: openBio }],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      // Two pages: the tables at / and the microscope at /bio.
      input: ['index.html', 'bio/index.html'],
      output: {
        manualChunks: {
          'three-core': ['three'],
        },
      },
    },
  },
});
