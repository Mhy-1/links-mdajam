import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { checkLinks } from './build/check-links.ts';
import { engraving } from './build/engraving.ts';
import { letterhead } from './build/letterhead.ts';
import { serviceWorker } from './build/service-worker.ts';
import { shareCode } from './build/share-code.ts';
import type { LinksFile } from './src/data/content.ts';
import { site } from './src/site.ts';

const here = (path: string) => resolve(import.meta.dirname, path);

export default defineConfig(({ command, mode }) => {
  const file: LinksFile = JSON.parse(readFileSync(here('public/links.json'), 'utf8'));
  if (command === 'build') checkLinks(file);

  return {
    plugins: [
      react(),
      letterhead(file.profile),
      engraving(here('build/mark.svg')),
      shareCode(site.publicUrl),
      serviceWorker(here('src/service-worker.js')),
    ],
    build: {
      // Only a production build may land in `dist`, the folder that gets deployed.
      outDir: mode === 'production' ? 'dist' : `dist-${mode}`,
      emptyOutDir: true,
      // The Content-Security-Policy does not allow fonts inside the stylesheet.
      assetsInlineLimit: 0,
    },
  };
});
