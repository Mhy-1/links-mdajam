import { useSyncExternalStore } from 'react';

type Light = 'day' | 'night';

const KEY = 'links:light';
const dark = matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

const systemLight = (): Light => (dark.matches ? 'night' : 'day');
const currentLight = (): Light => (document.documentElement.dataset.light as Light | undefined) ?? systemLight();

function subscribe(listener: () => void) {
  listeners.add(listener);
  dark.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    dark.removeEventListener('change', listener);
  };
}

/** Choosing what the system already prefers hands control back to the system. */
function choose(light: Light) {
  const root = document.documentElement;
  const follow = light === systemLight();
  if (follow) delete root.dataset.light;
  else root.dataset.light = light;
  try {
    if (follow) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, light);
  } catch {
    // The choice lasts for this visit.
  }
  listeners.forEach((listener) => listener());
}

export function useLight() {
  const light = useSyncExternalStore(subscribe, currentLight);
  return { light, toggle: () => choose(light === 'day' ? 'night' : 'day') };
}
