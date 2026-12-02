import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { mapTunerPlugin } from './tools/vite-map-tuner.js';
import { historicalDataPlugin } from './tools/vite-historical-data.js';
import { sprayPrerenderPlugin } from './tools/vite-spray-prerender.js';

export default defineConfig({
  // mmdb-lib (offline GeoIP, lazy-loaded in the vault) imports Node's `net` for IP validation; pointed at a tiny browser shim.
  resolve: {
    alias: {
      net: fileURLToPath(new URL('./src/vault/lib/net-shim.js', import.meta.url)),
    },
  },
  plugins: [
    {
      // Bundle large imported JSON as JSON.parse("...") to increase parsing speed.
      // >10kB only (Vite's old 'auto' threshold): small JSONs keep named exports.
      name: 'json-stringify-large',
      apply: 'build',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('.json') || code.length < 10240) return null;
        const text = JSON.stringify(JSON.stringify(JSON.parse(code)));
        return { code: `export default JSON.parse(${text});`, moduleType: 'js', map: null };
      },
    },
    react(),
    mapTunerPlugin(),
    historicalDataPlugin({ skipPreloadOn: ['/gdpr-vault', '/overlay'], preconnect: ['https://thefinals-api.s4nt0s.eu'] }),
    {
      // Preloads the vault chunks from the HTML on /gdpr-vault, instead of waiting for the app entry to run.
      name: 'vault-modulepreload',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html, { bundle }) {
          const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
          const chunkOf = (moduleSuffix) => {
            const hit = chunks.find((chunk) => chunk.facadeModuleId?.replaceAll('\\', '/').endsWith(moduleSuffix));
            if (!hit) throw new Error(`vault-modulepreload: no chunk for ${moduleSuffix}`);
            return hit;
          };
          const withImports = (chunk, seen = new Set()) => {
            if (seen.has(chunk.fileName)) return seen;
            seen.add(chunk.fileName);
            for (const name of chunk.imports) if (bundle[name]?.type === 'chunk') withImports(bundle[name], seen);
            return seen;
          };
          const loaded = withImports(chunks.find((chunk) => chunk.isEntry));
          const landing = [...withImports(chunkOf('/src/vault/VaultRoot.jsx'))].filter((name) => !loaded.has(name));
          const rest = [...withImports(chunkOf('/src/vault/core.js'))].filter((name) => !loaded.has(name) && !landing.includes(name));
          const script = `<script>(() => {
        const path = location.pathname.toLowerCase();
        if (path !== '/gdpr-vault' && !path.startsWith('/gdpr-vault/')) return;
        const preload = (name, priority) => {
          const l = document.createElement('link');
          l.rel = 'modulepreload'; l.href = '/' + name; l.crossOrigin = '';
          l.setAttribute('fetchpriority', priority);
          document.head.appendChild(l);
        };
        for (const name of ${JSON.stringify(landing)}) preload(name, 'high');
        for (const name of ${JSON.stringify(rest)}) preload(name, 'low');
      })();</script>`;
          // Has to sit before the stylesheet, an inline script after it waits for the CSS.
          const placed = html.replace(/<meta charset=[^>]*>/i, (meta) => `${meta}\n    ${script}`);
          if (placed === html) throw new Error('vault-modulepreload: no <meta charset> to place the script after');
          return placed;
        },
      },
    },
    sprayPrerenderPlugin(),
    {
      name: 'strip-private-fixtures',
      apply: 'build',
      closeBundle() {
        const dir = fileURLToPath(new URL('./dist/__verify', import.meta.url));
        if (!fs.existsSync(dir)) return;
        fs.rmSync(dir, { recursive: true, force: true });
        this.warn('stripped dist/__verify from the build output');
      },
    },
    {
      name: 'generate-version-json',
      // This hook runs during the build process not dev
      // Version = hash of the emitted file names, so it only changes when the output does.
      // order 'post' so the season blob is already in the bundle.
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          const names = Object.keys(bundle).filter((name) => name !== 'version.json').sort();
          const version = createHash('sha256').update(names.join('|')).digest('hex').slice(0, 12);

          // Emit the file directly into the dist folder
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify({ version })
          });
        },
      },
    }
  ],
});