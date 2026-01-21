import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    port: 5173,
    allowedHosts: [
      '9daa928a82b9.ngrok-free.app',
      '1c0cd10334de.ngrok-free.app',
      'architects-walker-penetration-learners.trycloudflare.com'
    ]
  },
  plugins: [react()]
});
