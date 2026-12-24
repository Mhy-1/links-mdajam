/// <reference types="vite/client" />

declare module 'virtual:share-code' {
  const code: { size: number; path: string };
  export default code;
}
