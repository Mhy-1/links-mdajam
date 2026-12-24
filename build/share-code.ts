import { encode } from 'uqr';
import type { Plugin } from 'vite';

const ID = 'virtual:share-code';

/**
 * Draws the QR code while building. The address never changes at run time, so
 * no visitor has to download an encoder or ask an outside service for a picture.
 */
export function shareCode(address: string): Plugin {
  return {
    name: 'share-code',
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return undefined;
      const { data, size } = encode(address, { ecc: 'M', border: 4 });
      const path = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : []))).join('');
      return `export default ${JSON.stringify({ size, path })}`;
    },
  };
}
