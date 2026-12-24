import '@fontsource-variable/el-messiri/wght.css';
import '@fontsource-variable/readex-pro/wght.css';
import '../styles/base.css';
import '../styles/page.css';
import { createRoot } from 'react-dom/client';
import { loadLinks } from '../data/load-links.ts';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';
import { LinkPage } from './LinkPage.tsx';
import { openBrowserVisit } from './session.ts';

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
