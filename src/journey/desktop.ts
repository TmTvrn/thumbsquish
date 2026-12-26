/** What the game can ask of its window when it is installed as a program (desktop/preload.cjs). In a browser: null. */
export interface Desktop {
  quit(): void;
  full(on: boolean): void;
  isFull(): boolean;
  /** Something the shop keeps a list of was done. Safe to say again. */ achieved(id: string): void;
}
export const desktop = ((globalThis as { desktop?: Desktop }).desktop ?? null) as Desktop | null;
