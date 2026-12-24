import '@fontsource/alyamama/arabic-400.css';
import '@fontsource/cormorant/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '../styles/base.css';
import '../styles/page.css';
import { createRoot } from 'react-dom/client';
import { loadLinks } from '../data/load-links.ts';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';
import { followPixels } from '../ui/pixels.ts';
import { LinkPage } from './LinkPage.tsx';
import { openBrowserVisit } from './session.ts';

followPixels();
const visit = openBrowserVisit(loadLinks);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LinkPage visit={visit} />
  </ErrorBoundary>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Without the worker the page still works, just not offline.
    });
  });
}
