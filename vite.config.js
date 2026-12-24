import { defineConfig } from 'vite';
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = import.meta.dirname;

// Terminal home folder listing: dot-names skipped, folders end in /
function listTerminal(dir) {
  const out = [];
  const walk = (sub) => {
    for (const name of readdirSync(sub ? resolve(dir, sub) : dir)) {
      if (name.startsWith('.')) continue;
      const rel = sub ? `${sub}/${name}` : name;
      const st = statSync(resolve(dir, rel));
      if (st.isDirectory()) {
        out.push({ path: `${rel}/`, size: 0 });
        walk(rel);
      } else out.push({ path: rel, size: st.size });
    }
  };
  if (existsSync(dir)) walk('');
  return out.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

// Serves Assets/Terminal.json in dev and writes it into dist at build
function terminalListing() {
  const dir = resolve(root, 'Assets/Terminal');
  let build = false;
  return {
    name: 'terminal-listing',
    configResolved(c) {
      build = c.command === 'build';
    },
    configureServer(server) {
      server.middlewares.use('/Assets/Terminal.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(listTerminal(dir)));
      });
    },
    closeBundle() {
      if (!build) return;
      mkdirSync(resolve(root, 'dist/Assets'), { recursive: true });
      writeFileSync(resolve(root, 'dist/Assets/Terminal.json'), JSON.stringify(listTerminal(dir)));
    },
  };
}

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
  plugins: [copyAssets(), terminalListing()],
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
        terminal: resolve(root, 'Terminal.html'),
      },
    },
  },
});
