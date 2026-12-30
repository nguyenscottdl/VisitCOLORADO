import { defineConfig } from 'vite';
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = import.meta.dirname;

// Assets/ stays at the project root so both pages keep working with plain relative paths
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
        rocky: resolve(root, 'RockyMountains.html'),
        springs: resolve(root, 'ColoradoSprings.html'),
        aspen: resolve(root, 'Aspen.html'),
        denver: resolve(root, 'Denver.html'),
        pikes: resolve(root, 'PikesPeak.html'),
        redrocks: resolve(root, 'RedRocks.html'),
      },
    },
  },
});
