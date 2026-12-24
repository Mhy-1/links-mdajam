/** Tells the stylesheet how large one pixel of this screen is. Zooming and moving to another screen change it. */
export function followPixels() {
  document.documentElement.style.setProperty('--pixel', `${1 / devicePixelRatio}px`);
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', followPixels, { once: true });
}
