import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// build เป็นไฟล์ HTML ไฟล์เดียว เพื่อวางใน Apps Script เป็นไฟล์ index.html
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  base: './',
  build: { outDir: 'dist' },
  server: { port: 5178 },
});
