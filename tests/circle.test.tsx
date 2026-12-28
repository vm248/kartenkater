import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as A from '../src/circleActions';
import { generateCardAngles } from '../src/circleLogic';
import CircleGame from '../src/pages/CircleGame';
import { read, reset } from './fakeFirestore';
import { expectPlayersConsistent, int, pick, seedRandom } from './helpers';

async function started(players: number) {
  const id = await A.createCircleRoom('p0', 'P0');
  for (let i = 1; i < players; i++) await A.joinCircleRoom(id, `p${i}`, `P${i}`);
  await A.startCircleGame(read('circle', id));
  return id;
}
beforeEach(reset);

describe('Circle', () => {
  it('endet immer nach genau 52 Karten, auch wenn Spieler gehen', async () => {
    for (let seed = 1; seed <= 120; seed++) {
      seedRandom(seed); reset();
      const id = await started(int(2, 15));
      const leaveChance = pick([0, 0.05]);
      let draws = 0;
      let r = read('circle', id);
      for (let step = 0; r.status !== 'finished'; step++) {
        expect(step, `Seed ${seed} hängt`).toBeLessThan(1000);
        expectPlayersConsistent(r);
        if (r.daumenKingId) expect(r.playerOrder).toContain(r.daumenKingId);
        if (step % 10 === 0) for (const p of r.playerOrder) renderToStaticMarkup(<CircleGame room={r} playerId={p} />);

        if (r.playerOrder.length > 2 && Math.random() < leaveChance) await A.kickCirclePlayer(r, pick(r.playerOrder));
        else if (r.pendingAction) await A.confirmAction(r);
        else {
          const open = r.cards.flatMap((c: any, i: number) => (c.drawn ? [] : [i]));
          await A.drawCard(r, pick(open) as number, r.playerOrder[r.currentPlayerIndex]);
          draws++;
        }
        r = read('circle', id);
      }
      expect(draws).toBe(52);
    }
  });

  it('hält den Kreis immer geschlossen', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      seedRandom(seed);
      const angles = generateCardAngles();
      expect(angles).toHaveLength(52);
      const gaps = angles.map((a, i) => (angles[(i + 1) % 52] - a + 360) % 360);
      expect(Math.max(...gaps)).toBeLessThanOrEqual(13.5001);
      expect(gaps.reduce((s, g) => s + g, 0)).toBeCloseTo(360, 5);
    }
  });

  it('zählt einen Doppeltipp auf "Daumen benutzt" nur einmal', async () => {
    const id = await started(2);
    for (let r = read('circle', id); !r.daumenKingId; r = read('circle', id)) {
      const jack = r.cards.findIndex((c: any) => c.value === 'B');
      await A.drawCard(r, jack, r.playerOrder[r.currentPlayerIndex]);
    }
    const stale = read('circle', id);
    await A.useDaumen(stale, stale.daumenKingId);
    await A.useDaumen(stale, stale.daumenKingId);
    expect(read('circle', id).daumenKingUses).toBe(2);
  });

  it('überspringt nach dem Verlassen niemanden als Startspieler', async () => {
    const id = await started(4);
    const order = read('circle', id).playerOrder;
    await A.kickCirclePlayer(read('circle', id), order[0]); // the one who started this round
    await A.restartCircleGame(read('circle', id));
    await A.startCircleGame(read('circle', id));
    const r = read('circle', id);
    expect(r.playerOrder[r.currentPlayerIndex]).toBe(order[1]);
  });
});
