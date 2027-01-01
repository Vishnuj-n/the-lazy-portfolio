import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateRedirectsFiles } from './scripts/generate-redirects.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function portfolioRedirectsPlugin() {
  return {
    name: 'portfolio-redirects',
    apply: 'build',
    async closeBundle() {
      await generateRedirectsFiles({
        projectsPath: path.resolve(__dirname, './src/data/projects.json'),
        outDir: path.resolve(__dirname, './dist'),
        vercelConfigPath: path.resolve(__dirname, './vercel.json'),
      });
    },
  };
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), portfolioRedirectsPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
    exclude: ['tests/e2e/**'],
  },
});
