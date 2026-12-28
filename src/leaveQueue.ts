/**
 * Remembers rooms this device wants to leave until the server has confirmed it.
 * Without this, leaving with bad reception keeps a ghost player in the room who blocks the game.
 */
const KEY = 'kartenkater_pending_leaves';
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // rooms (and their codes) don't live longer

export interface PendingLeave { col: string; roomId: string; local: boolean; at: number }

function load(): PendingLeave[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter(e => e?.roomId && Date.now() - e.at < MAX_AGE_MS) : [];
  } catch {
    return [];
  }
}

function save(list: PendingLeave[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage full */ }
}

/** Also called when (re)joining a room, so an old leave can't remove the player again. */
export function forgetLeave(col: string, roomId: string): void {
  save(load().filter(e => e.col !== col || e.roomId !== roomId));
}

export function addLeave(col: string, roomId: string, local: boolean): void {
  forgetLeave(col, roomId);
  save([...load(), { col, roomId, local, at: Date.now() }]);
}

export function flushLeaves(perform: (leave: PendingLeave) => Promise<unknown>): void {
  for (const leave of load()) {
    perform(leave)
      .then(() => forgetLeave(leave.col, leave.roomId))
      .catch(() => { /* stays queued: retried when back online or on the next start */ });
  }
}
