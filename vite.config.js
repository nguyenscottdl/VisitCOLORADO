import { defineConfig } from 'vite';
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = import.meta.dirname;

/**
 * Assets/ stays at the project root so both pages keep working with plain
 * relative paths (WebStorm's built-in server, file previews, Vite dev).
 * On build we copy it verbatim into dist/Assets so runtime fetches
 * (JSON data, music, sounds, textures) resolve in production too.
 */
function copyAssets() {
  return {
    name: 'copy-assets-folder',
    apply: 'build',
    closeBundle() {
      const src = resolve(root, 'Assets');
      if (existsSync(src)) cpSync(src, resolve(root, 'dist/Assets'), { recursive: true });
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [copyAssets()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        springs: resolve(root, 'ColoradoSprings.html'),
        aspen: resolve(root, 'Aspen.html'),
        denver: resolve(root, 'Denver.html'),
        pikes: resolve(root, 'PikesPeak.html'),
      },
    },
  },
});
