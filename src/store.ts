import type { HarvestedDraw } from './types.js';

export const PrizeBondStore: {
  draws: HarvestedDraw[];
  numberToDraws: Map<string, number[]>;
  latestLabel: string | null;
} = {
  draws: [],
  numberToDraws: new Map(),
  latestLabel: null
};

export function rebuildIndex(): void {
  PrizeBondStore.numberToDraws = new Map();
  PrizeBondStore.draws.forEach((d, idx) => {
    for (const n of d.numbers) {
      const arr = PrizeBondStore.numberToDraws.get(n) ?? [];
      arr.push(idx);
      PrizeBondStore.numberToDraws.set(n, arr);
    }
  });
}
