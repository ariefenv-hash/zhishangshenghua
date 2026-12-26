import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** base './' — GitHub Pages 子路径 / file:// 直开均可用 */
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
