import {readFileSync} from 'node:fs';
import { satteri } from '@astrojs/markdown-satteri';
import sourceLinks from './src/book/source-links.mjs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  output: 'static',
  markdown: { processor: satteri({hastPlugins: [sourceLinks]}), shikiConfig: { theme: 'github-light' } },
  trailingSlash: 'always',
  integrations: [react()],
  devToolbar: { enabled: false },
  vite: {
    plugins: [{
      name: 'python-as-text',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const path = req.url?.split('?')[0] ?? '';
          if (!/^\/(s\d{2}\/code|lab\/s\d{2})\.py$/.test(path)) return next();
          try {
            const code = readFileSync(new URL('./.tmp/public' + path, import.meta.url));
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(code);
          } catch { next(); }
        });
      }
    }]
  },
  publicDir: './.tmp/public',
});
