import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { leanCatalogPlugin } from '../../tools/build/lean-catalog.mjs';
import { godotWebPlugin } from '../../tools/build/godot-web.mjs';
import { retryChunks } from '../../tools/build/retry-chunks.mjs';

import defaultServicePort from '../../packages/protocol/src/default-service-port.json';
export default defineConfig(({ command }) => {
  const port = Number(process.env.TABLEMAX_PORT ?? defaultServicePort);
  if (
    command === 'serve' &&
    (!Number.isInteger(port) || port < 1 || port > 65535)
  )
    throw new Error(
      'The Vite proxy needs the listening service port (1–65535) in TABLEMAX_PORT.',
    );
  const target = `http://127.0.0.1:${port}`;
  return {
    root: fileURLToPath(new URL('.', import.meta.url)),
    plugins: [
      leanCatalogPlugin(fileURLToPath(new URL('../..', import.meta.url))),
      godotWebPlugin(),
      retryChunks(),
      react(),
    ],
    resolve: { dedupe: ['react', 'react-dom'] },
    build: {
      outDir: '../../build/desktop/web',
      emptyOutDir: true,
      target: ['chrome110', 'safari16'],
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': target,
        '/socket.io': { target, ws: true },
      },
    },
  };
});
