/// <reference types="vite/client" />

declare module 'virtual:share-code' {
  const code: { size: number; path: string };
  export default code;
}

declare module 'virtual:engraving' {
  type Engraving = import('../build/engraving.ts').Engraving;
  export const wide: Engraving;
  export const small: Engraving;
}
