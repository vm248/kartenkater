import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as A from '../src/quadratActions';
import { evaluateQuadratGuess, getQuadratGuessOptions, impossibleQuadratOptions, isAvailable } from '../src/quadratLogic';
import QuadratGame from '../src/pages/QuadratGame';
import { read, reset } from './fakeFirestore';
import { expectPlayersConsistent, int, pick, seedRandom } from './helpers';

async function started(players: number) {
  const id = await A.createQuadratRoom('p0', 'P0');
  for (let i = 1; i < players; i++) await A.joinQuadratRoom(id, `p${i}`, `P${i}`);
  await A.startQuadratGame(read('quadrat', id));
  return id;
}
beforeEach(reset);

describe('Das Fenster', () => {
  it('spielt zufällige Partien zu Ende und verliert nie eine Karte', async () => {
    for (let seed = 1; seed <= 120; seed++) {
      seedRandom(seed); reset();
      const id = await started(int(2, 15));
      const leaveChance = pick([0, 0.02]);
      let r = read('quadrat', id);
      for (let step = 0; r.status !== 'finished'; step++) {
        expect(step, `Seed ${seed} hängt in ${r.status}`).toBeLessThan(5000);
        expectPlayersConsistent(r);
        const cards = [...r.grid.map((c: any) => c.card).filter(Boolean), ...r.deck, ...r.discard].map((c: any) => c.value + c.suit);
        expect(cards).toHaveLength(52);
        expect(new Set(cards).size).toBe(52);
        if (step % 10 === 0) for (const p of r.playerOrder) renderToStaticMarkup(<QuadratGame room={r} playerId={p} />);

        const current = r.playerOrder[r.currentPlayerIndex];
        if (r.playerOrder.length > 2 && Math.random() < leaveChance) await A.kickQuadratPlayer(r, pick(r.playerOrder));
        else if (r.status === 'distributing') {
          if (r.sipsRemaining) await A.giveSip(r, pick(r.playerOrder.filter((p: string) => p !== r.winnerId)));
          else await A.finishSipDistribution(r);
        } else if (r.awaitingDrinkConfirm) await A.confirmQuadratDrink(r, current);
        else if (r.streak && Math.random() < 0.03) await A.passQuadratTurn(r, current);
        else {
          const cell = pick(r.grid.filter((c: any) => isAvailable(c.index, r.grid))) as any;
          const options = getQuadratGuessOptions(cell);
          const right = options.filter(o => evaluateQuadratGuess(o, cell.index, r.grid));
          expect(right).toHaveLength(1);
          expect(impossibleQuadratOptions(cell.index, r.grid)).not.toContain(right[0]);
          await A.makeQuadratGuess(r, cell.index, Math.random() < 0.93 ? right[0] : pick(options), current);
        }
        r = read('quadrat', id);
      }
    }
  });

  it('zeigt Tiefer links und Höher rechts', () => {
    expect(getQuadratGuessOptions({ type: 'S' } as any)).toEqual(['Tiefer', 'Gleich', 'Höher']);
    expect(getQuadratGuessOptions({ type: 'M' } as any)).toEqual(['Innerhalb', 'Auf der Grenze', 'Außerhalb']);
  });

  it('lässt ein entferntes Handy nicht den Zug des Nächsten beenden', async () => {
    const id = await started(3);
    const stale = read('quadrat', id);
    const gone = stale.playerOrder[0];
    await A.kickQuadratPlayer(stale, gone);
    const before = read('quadrat', id);
    await A.passQuadratTurn(stale, gone);
    expect(read('quadrat', id)).toEqual(before);
  });
});
