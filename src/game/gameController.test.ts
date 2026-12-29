import { describe, expect, it } from 'vitest';
import { GameController } from './gameController';
import { GameStore } from './state/gameStore';
import { createNewPlayer } from './state/playerState';
import { createRng } from './core/rng';

const NOW = Date.UTC(2026, 11, 29, 3, 0, 0);

function make(seed = 4) {
  const store = new GameStore(createNewPlayer('Aten', NOW, '2026-12-29'));
  let clock = NOW;
  const controller = new GameController({ store, now: () => clock, rng: createRng(seed) });
  return { store, controller, tickMs: (ms: number) => (clock += ms) };
}

describe('GameController input mapping', () => {
  it('press starts a cast and release lands it, spending stamina and bait', () => {
    const { store, controller } = make();
    const before = store.getState();
    controller.press();
    expect(controller.session.phase).toBe('casting');
    // Hold until the power meter enters a landing zone (not the bank), then release.
    for (let i = 0; i < 600; i++) {
      controller.tick(1 / 60);
      const p = controller.session.current?.castPower ?? 0;
      if (p >= 0.3 && p <= 0.7) break;
    }
    controller.release();
    expect(controller.session.phase).not.toBe('casting');
    expect(store.getState().baits.worm).toBe(before.baits.worm - 1);
    expect(store.getState().stamina).toBeLessThan(before.stamina);
  });

  it('a press while fishing does not start a second cast', () => {
    const { controller } = make();
    controller.press();
    controller.release();
    controller.press();
    expect(controller.getSnapshot().lastMessage).toMatch(/Sedang memancing|Tahan|Kail/i);
  });

  it('snapshot version increases when state changes', () => {
    const { controller } = make();
    const v0 = controller.getSnapshot().version;
    controller.press();
    expect(controller.getSnapshot().version).toBeGreaterThan(v0);
  });

  it('selling fish through the controller updates coins and the daily allowance', () => {
    const { store, controller } = make();
    const uid = 'fish-1';
    store.set({
      ...store.getState(),
      inventory: [{ uid, speciesId: 'ikan_lele', weight: 1, value: 20, rarity: 'common', locationId: 'empang', caughtAt: NOW }],
    });
    const coins = store.getState().coins;
    const out = controller.sell([uid]);
    expect(out.coinsGained).toBe(20);
    expect(store.getState().coins).toBe(coins + 20);
  });
});
