import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

/** What a page needs to open offline. Fonts for other scripts and share images are not. */
const isShellFile = (file: string) =>
  /^(index|lab)\.html$/.test(file) ||
  /^assets\/.+\.(js|css)$/.test(file) ||
  /^assets\/.+-latin-wght-normal-.+\.woff2$/.test(file) ||
  /^icons\/.+\.svg$/.test(file);

/**
 * Writes sw.js after a build, with the exact list of files that build produced.
 * The cache is named after their contents, so every release gets its own cache
 * and an unchanged release keeps the one it has.
 */
export function serviceWorker(template: string): Plugin {
  let outDir = '';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, encoding: 'utf8' }).filter(isShellFile).sort();
      const source = readFileSync(template, 'utf8');
      const hash = createHash('sha256').update(source);
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));

      writeFileSync(
        join(outDir, 'sw.js'),
        source
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace("'__FILES__'", JSON.stringify(files.map((file) => `/${file}`))),
      );
    },
  };
}
