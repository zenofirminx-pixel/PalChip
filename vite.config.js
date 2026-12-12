import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], server: { host: '0.0.0.0', proxy: { '/api': { target: 'https://backend-two-teal-20.vercel.app', changeOrigin: true, secure: true } } } });
