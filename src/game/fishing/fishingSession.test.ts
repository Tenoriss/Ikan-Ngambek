import { describe, expect, it } from 'vitest';
import { createNewPlayer, type PlayerState } from '../state/playerState';
import { GameStore } from '../state/gameStore';
import { createRng } from '../core/rng';
import { FishingSession, type SessionEvent } from './fishingSession';
import { TUNING } from './fishingMachine';

const NOW = Date.UTC(2026, 11, 29, 3, 0, 0);

function setup(seed: number, patch: Partial<PlayerState> = {}) {
  const store = new GameStore({ ...createNewPlayer('Aten', NOW, '2026-12-29'), ...patch });
  const events: SessionEvent[] = [];
  let clock = NOW;
  let id = 0;
  const session = new FishingSession('empang', {
    store,
    rng: createRng(seed),
    now: () => clock,
    newId: () => `id${++id}`,
    onEvent: (e) => events.push(e),
  });
  return { store, events, session, tick: (ms: number) => (clock += ms) };
}

/** Reads the phase through a function so TypeScript does not narrow it across mutating calls. */
const phaseOf = (s: FishingSession) => s.phase;

function runUntil(session: FishingSession, pred: () => boolean, input: () => { holding: boolean; tap: boolean }, maxSteps = 60 * 600) {
  for (let i = 0; i < maxSteps && !pred(); i++) session.step(1 / 60, input());
}

describe('FishingSession integration', () => {
  it('rejects casting when stamina is too low', () => {
    const { session, events } = setup(1, { stamina: 0 });
    expect(session.beginCast()).toBe(false);
    expect(events.at(-1)).toMatchObject({ type: 'cast_rejected' });
  });

  it('rejects casting without bait', () => {
    const { session } = setup(1, { baits: { worm: 0 } });
    expect(session.castBlocker(createNewPlayer('a', NOW, 'x'))).toBeNull();
    expect(session.beginCast()).toBe(false);
  });

  it('a bank cast costs nothing', () => {
    const { store, session } = setup(2);
    const before = store.getState();
    session.beginCast();
    session.current!.castPower = 0.02;
    session.releaseCast();
    expect(session.phase).toBe('idle');
    expect(store.getState().baits.worm).toBe(before.baits.worm);
    expect(store.getState().stamina).toBeCloseTo(before.stamina, 0);
  });

  it('a landed cast spends stamina and one bait', () => {
    const { store, session } = setup(3);
    const before = store.getState();
    session.beginCast();
    session.current!.castPower = 0.5;
    session.releaseCast();
    const after = store.getState();
    expect(after.baits.worm).toBe(before.baits.worm - 1);
    expect(after.stamina).toBeLessThan(before.stamina);
  });

  it('plays a full trip: cast → bite → hook → reel → caught, with a single reward', () => {
    let played = false;
    for (let seed = 1; seed < 200 && !played; seed++) {
      const { store, session, events } = setup(seed);
      session.beginCast();
      session.current!.castPower = 0.5;
      session.releaseCast();
      runUntil(session, () => session.phase !== 'waiting', () => ({ holding: false, tap: false }), 60 * 60);
      if (session.phase !== 'bite') continue;
      session.step(0.01, { holding: false, tap: true });
      runUntil(
        session,
        () => session.phase !== 'reeling',
        () => ({ holding: (session.current?.tension ?? 0) < 40, tap: false }),
        60 * 300,
      );
      if (phaseOf(session) !== 'caught') continue;
      const caught = events.filter((e) => e.type === 'caught');
      expect(caught).toHaveLength(1);
      expect(store.getState().inventory).toHaveLength(1);
      expect(Object.keys(store.getState().fishdex)).toHaveLength(1);
      session.acknowledge();
      expect(phaseOf(session)).toBe('idle');
      played = true;
    }
    expect(played).toBe(true);
  });

  it('cannot cast while a fish is on the line', () => {
    const { session } = setup(7);
    session.beginCast();
    session.current!.castPower = 0.5;
    session.releaseCast();
    expect(session.castBlocker(createNewPlayer('a', NOW, 'x'))).toMatch(/Sedang memancing/);
  });

  it('tuning constants stay sane', () => {
    expect(TUNING.safeTensionMin).toBeLessThan(70);
  });
});
