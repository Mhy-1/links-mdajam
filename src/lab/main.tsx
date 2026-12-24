import '@fontsource-variable/el-messiri/wght.css';
import '@fontsource-variable/readex-pro/wght.css';
import '../styles/base.css';
import '../styles/lab.css';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';
import { Lab } from './Lab.tsx';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Lab />
  </ErrorBoundary>,
);
