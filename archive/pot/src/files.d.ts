/** Packed numbers, built into the script by vite.config.ts. */
declare module '*.bin' {
  const bytes: Uint8Array;
  export default bytes;
}
