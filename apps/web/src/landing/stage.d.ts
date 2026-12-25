export type Stage = {
  state: {
    a: number; b: number; mix: number; objA: number[]; objB: number[]; cut: number; calm: number;
    lines: number[]; linesOn: number; level: (x: number, h: number, w: number) => number;
  };
  resize(): void; frame(now: number): void; kick(x: number, force: number): void; size(): { W: number; H: number; dots: number };
  surfaceAt(x: number): number; pointer(x: number, y: number, on: boolean): void; leave(): void; splash(x: number, y: number): void;
  ground(hex: string, x?: number, y?: number): void; quality(step: number): void; destroy(): void; still: boolean;
};
export function createStage(canvas: HTMLCanvasElement, opts: { still: boolean; dot: number }): Stage | null;
