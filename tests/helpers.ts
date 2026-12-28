import { expect } from 'vitest';

/** Repeatable randomness: a failing game can be replayed with its seed. */
export function seedRandom(seed: number): void {
  let a = seed * 0x9e3779b1;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const int = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
export const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)];

export function expectPlayersConsistent(room: any): void {
  expect(Object.keys(room.players).sort()).toEqual([...room.playerOrder].sort());
  expect(room.playerOrder).toContain(room.hostId);
}
/** True if the rendered screen offers at least one button that can be pressed. */
export const hasEnabledButton = (html: string) => /<button(?![^>]*\sdisabled)/.test(html);
