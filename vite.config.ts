import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { resolve } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';

/** Bundles only the Lucide icons that session files use (keeps the host small). */
function sessionIcons(): Plugin {
  const id = 'virtual:session-icons';
  const pascal = (s: string) => s.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : '')).join('');
  return {
    name: 'session-icons',
    resolveId: (s) => (s === id ? '\0' + id : undefined),
    load(s) {
      if (s !== '\0' + id) return;
      const dir = resolve(import.meta.dirname, 'sessions');
      const names = new Set<string>(['circle']);
      for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
        this.addWatchFile(resolve(dir, f));
        JSON.stringify(JSON.parse(readFileSync(resolve(dir, f), 'utf8')), (k, v) => {
          if (k === 'icon' && typeof v === 'string') names.add(v);
          return v;
        });
      }
      const list = [...names].map((n) => [n, pascal(n)]);
      return `import { ${list.map(([, p]) => p).join(', ')} } from 'lucide-preact';\n` +
        `export default { ${list.map(([n, p]) => `${JSON.stringify(n)}: ${p}`).join(', ')} };`;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [preact(), sessionIcons()],
  build: {
    rollupOptions: {
      input: {
        play: resolve(import.meta.dirname, 'index.html'),
        host: resolve(import.meta.dirname, 'host/index.html'),
        builder: resolve(import.meta.dirname, 'builder/index.html'),
      },
    },
  },
});
