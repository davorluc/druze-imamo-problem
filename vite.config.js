import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.GAME_SERVER || 'http://localhost:3001';
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/socket.io': { target, ws: true, xfwd: true }, '/api': target } },
});
