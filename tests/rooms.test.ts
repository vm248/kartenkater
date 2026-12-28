import { beforeEach, describe, expect, it } from 'vitest';
import * as A from '../src/gameActions';
import { claimHost, MAX_PLAYERS } from '../src/roomUtils';
import { PLAYER_COLORS } from '../src/playerColors';
import { addLeave, flushLeaves, forgetLeave } from '../src/leaveQueue';
import { hasDuplicateName, loadLocalNames, saveLocalNames } from '../src/localNames';
import { read, reset } from './fakeFirestore';

const storage = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => { storage.set(k, v); },
};
const settle = () => new Promise(r => setTimeout(r));

beforeEach(() => { reset(); storage.clear(); });

describe('Räume', () => {
  it('lässt höchstens 15 Spieler rein und niemanden in ein laufendes Spiel', async () => {
    const id = await A.createRoom('p0', 'P0');
    for (let i = 1; i < MAX_PLAYERS; i++) expect((await A.joinRoom(id, `p${i}`, 'X')).ok).toBe(true);
    expect((await A.joinRoom(id, 'zuviel', 'X')).ok).toBe(false);
    await A.kickPlayer(read('rooms', id), 'p14');
    await A.startGame(read('rooms', id), { ...read('rooms', id).settings, deckType: 'full' });
    expect(read('rooms', id).status).toBe('phase1');
    expect((await A.joinRoom(id, 'spät', 'X')).ok).toBe(false);
  });

  it('gibt den Host nur weiter, wenn er sich nicht schon geändert hat', async () => {
    const id = await A.createRoom('p0', 'P0');
    await A.joinRoom(id, 'p1', 'P1');
    await A.joinRoom(id, 'p2', 'P2');
    await claimHost('rooms', id, 'p1', 'p0');
    await claimHost('rooms', id, 'p2', 'p0');
    await claimHost('rooms', id, 'fremd', 'p1');
    expect(read('rooms', id).hostId).toBe('p1');
  });

  it('hat für jeden Platz eine eigene Farbe', () => {
    expect(new Set(PLAYER_COLORS).size).toBeGreaterThanOrEqual(MAX_PLAYERS);
  });

  it('holt fehlgeschlagenes Verlassen nach, aber nicht nach erneutem Beitritt', async () => {
    const seen: string[] = [];
    const flush = async (online: boolean) => {
      flushLeaves(async l => { seen.push(l.roomId); if (!online) throw new Error('offline'); });
      await settle();
    };
    addLeave('rooms', 'AAAA', false);
    await flush(false); await flush(true); await flush(true);
    expect(seen).toEqual(['AAAA', 'AAAA']);
    addLeave('rooms', 'BBBB', false);
    forgetLeave('rooms', 'BBBB');
    await flush(true);
    expect(seen).toHaveLength(2);
  });

  it('merkt sich die Namen der Lokal-Runde und verkraftet kaputte Daten', () => {
    expect(loadLocalNames()).toEqual(['', '']);
    storage.set('busfahren_name', 'Anna');
    expect(loadLocalNames()).toEqual(['Anna', '']);
    saveLocalNames(['Anna', 'Ben', 'Clara']);
    expect(loadLocalNames()).toEqual(['Anna', 'Ben', 'Clara']);
    for (const broken of ['{', 'null', '{"a":1}', '[1,null,"  "]']) {
      storage.set('kartenkater_local_names', broken);
      expect(loadLocalNames()).toEqual(['Anna', '']);
    }
    expect(hasDuplicateName(['Anna', ' anna'])).toBe(true);
    expect(hasDuplicateName(['Anna', 'Ben'])).toBe(false);
  });
});
