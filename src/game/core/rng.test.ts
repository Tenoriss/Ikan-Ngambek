import { describe, expect, it } from 'vitest';
import { createRng, weightedPick } from './rng';

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('returns values in [0, 1)', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('weightedPick respects weights and skips zero weights', () => {
    const r = createRng(1);
    const counts: Record<string, number> = { a: 0, b: 0, z: 0 };
    const items = [
      { id: 'a', w: 3 },
      { id: 'b', w: 1 },
      { id: 'z', w: 0 },
    ];
    for (let i = 0; i < 8000; i++) counts[weightedPick(r, items, (x) => x.w).id]++;
    expect(counts.z).toBe(0);
    expect(counts.a / counts.b).toBeGreaterThan(2.5);
    expect(counts.a / counts.b).toBeLessThan(3.5);
  });

  it('weightedPick throws when nothing is selectable', () => {
    expect(() => weightedPick(createRng(1), [{ w: 0 }], (x) => x.w)).toThrow();
  });
});
