export type Spot = { x: number; y: number; label?: string; id?: string; top?: number };
export type Island = { x: number; y: number; r: number; h: number };
export type Scene = (w: number, h: number, k: number) => unknown;
export const still: MediaQueryList;
export function engraving(canvas: HTMLCanvasElement, scene: Scene, options?: { onLight?: (k: number, spot?: Spot) => void; follow?: HTMLElement; moves?: unknown }): { stop(): void } | null;
export function terrain(canvas: HTMLCanvasElement, islands: Island[], options?: { onPick?: (k: number) => void }): { stop(): void; set(heights: number[]): void; hot(k: number): void };
