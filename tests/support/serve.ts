import { build } from 'vite';
import { PORT } from './ports.ts';
import { createStaticSite } from './static-site.ts';

await build({ mode: 'e2e', logLevel: 'warn' });
createStaticSite('dist-e2e').listen(PORT, '127.0.0.1');
