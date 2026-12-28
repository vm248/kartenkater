import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as A from '../src/gameActions';
import { dealTiebreakCards, evaluateGuess, impossibleHigherLower, impossibleInsideOutside, valueToNum } from '../src/gameLogic';
import Game from '../src/pages/Game';
import { read, reset } from './fakeFirestore';
import { expectPlayersConsistent, hasEnabledButton, int, pick, seedRandom } from './helpers';

const OPTIONS = [['Rot', 'Schwarz'], ['Tiefer', 'Gleich', 'Höher'], ['Innerhalb', 'Auf der Grenze', 'Außerhalb'], ['Habe ich schon', 'Habe ich noch nicht']];

async function room(players: number, settings: object = {}) {
  const id = await A.createRoom('p0', 'P0');
  for (let i = 1; i < players; i++) await A.joinRoom(id, `p${i}`, `P${i}`);
  await A.updateSettings(id, { ...read('rooms', id).settings, ...settings });
  return id;
}
const start = (id: string) => A.startGame(read('rooms', id), read('rooms', id).settings);

beforeEach(reset);

describe('Busfahren', () => {
  it('spielt zufällige Partien ohne Hänger zu Ende, auch wenn Spieler gehen', async () => {
    for (let seed = 1; seed <= 120; seed++) {
      seedRandom(seed); reset();
      const id = await room(int(2, 15), {
        deckType: 'full', guessDeckCount: 3, cardsPerRound: int(1, 4), pyramidRows: int(3, 6),
        busDifficulty: pick(['easy', 'normal', 'schwer']),
      });
      await start(id);
      const leaveChance = pick([0, 0.01, 0.04]);
      let r = read('rooms', id);
      for (let step = 0; r.status !== 'finished'; step++) {
        expect(step, `Seed ${seed} hängt in ${r.status}`).toBeLessThan(20000);
        expectPlayersConsistent(r);
        if (r.playerOrder.length > 2 && Math.random() < leaveChance) {
          await A.kickPlayer(r, pick(r.playerOrder));
          r = read('rooms', id);
          continue;
        }
        if (step % 10 === 0) {
          const screens = r.playerOrder.map((p: string) => renderToStaticMarkup(<Game room={r} playerId={p} />));
          expect(screens.some(hasEnabledButton), `Seed ${seed}: niemand hat einen Knopf in ${r.status}`).toBe(true);
        }
        if (r.status === 'phase1') await A.makeGuess(r, r.playerOrder[r.currentPlayerIndex], pick(OPTIONS[r.currentStep]));
        else if (r.status === 'phase2start') await A.startPyramid(r, pick(['top', 'bottom'] as const));
        else if (r.status === 'phase2') await A.revealNextPyramidCard(r);
        else if (r.status === 'results') {
          const open = r.tiebreakCandidates?.find((c: string) => r.tiebreakPicks && !r.tiebreakPicks[c]);
          if (!r.tiebreakCandidates?.length) await A.startBusfahren(r);
          else if (!r.tiebreakOffered) await A.initTiebreak(r);
          else if (open) await A.pickTiebreakCard(r, open, pick(r.tiebreakOffered[open]));
          else await A.resolveTiebreak(r);
        } else if (r.deck.length === 0) await A.reshuffleBusDeck(r);
        else if (r.awaitingContinue) await A.continueAfterBusFail(r);
        else {
          // Mostly right answers, otherwise a ride takes very long
          const card = r.deck[r.deck.length - 1], prev = r.previousBusCards[r.busIndex];
          const right = r.useHigherLower && prev
            ? OPTIONS[1][Math.sign(valueToNum(card.value) - valueToNum(prev.value)) + 1]
            : '♥♦'.includes(card.suit) ? 'Rot' : 'Schwarz';
          await A.makeBusAnswer(r, Math.random() < 0.8 ? right : 'falsch');
        }
        r = read('rooms', id);
      }
      await A.restartGame(r);
      expect(read('rooms', id).status).toBe('lobby');
    }
  });

  it('hat beim Raten immer genau eine richtige Antwort, die nie ausgegraut ist', () => {
    const values = [2, 3, 4, 5, 6, 7, 8, 9, 10, 'B', 'D', 'K', 'A'] as const;
    const c = (value: any) => ({ value, suit: '♥' as const });
    for (const a of values) for (const b of values) {
      const hl = OPTIONS[1].filter(o => evaluateGuess(o, 1, c(b), [c(a)]));
      expect(hl).toHaveLength(1);
      expect(impossibleHigherLower(valueToNum(a), 2)).not.toContain(hl[0]);
      for (const x of values) {
        const io = OPTIONS[2].filter(o => evaluateGuess(o, 2, c(x), [c(a), c(b)]));
        expect(io).toHaveLength(1);
        expect(impossibleInsideOutside(valueToNum(a), valueToNum(b), 2)).not.toContain(io[0]);
      }
    }
  });

  it('hat beim Stechen auch für 15 Spieler genug Karten, passend zum Deck', async () => {
    const { settings } = read('rooms', await room(2, { deckType: 'skat' }));
    const ids = Array.from({ length: 15 }, (_, i) => `p${i}`);
    const { offered } = dealTiebreakCards(ids, [], settings);
    for (const id of ids) {
      expect(offered[id]).toHaveLength(5);
      for (const card of offered[id]) expect(valueToNum(card.value)).toBeGreaterThanOrEqual(7);
    }
  });

  it('startet nicht mit zu wenigen Karten', async () => {
    const id = await room(15, { deckType: 'skat', guessDeckCount: 1, cardsPerRound: 4 });
    await start(id);
    expect(read('rooms', id).status).toBe('lobby');
  });

  it('ignoriert Einstellungen, die erst nach dem Start ankommen', async () => {
    const id = await room(8);
    await start(id);
    const before = read('rooms', id);
    await A.updateSettings(id, { ...before.settings, pyramidRows: 6 });
    expect(read('rooms', id).settings).toEqual(before.settings);
  });

  it('zählt einen Doppeltipp nur einmal', async () => {
    const id = await room(3);
    await start(id);
    const stale = read('rooms', id);
    await Promise.all([A.makeGuess(stale, 'p0', 'Rot'), A.makeGuess(stale, 'p0', 'Rot')]);
    await A.makeGuess(stale, 'p0', 'Rot');
    expect(read('rooms', id).players.p0.hand).toHaveLength(1);
  });
});
