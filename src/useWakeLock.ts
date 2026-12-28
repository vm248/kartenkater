import { useEffect, useRef } from 'react';

/** Without any tap or move for this long the screen may turn off again (forgotten phone). */
const IDLE_MS = 10 * 60 * 1000;

/**
 * Keeps the screen on while `active`. Every change of `activity` (the room) and every tap
 * restarts the idle timer. Does nothing where the browser has no Wake Lock API.
 */
export function useWakeLock(active: boolean, activity: unknown): void {
  const touch = useRef<() => void>(() => {});

  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let requesting = false;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const release = () => { lock?.release().catch(() => {}); lock = null; };
    async function wake() {
      clearTimeout(timer);
      timer = setTimeout(release, IDLE_MS);
      // The browser drops the lock by itself when the app goes to the background
      if (requesting || (lock && !lock.released) || document.visibilityState !== 'visible') return;
      requesting = true;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (stopped) got.release().catch(() => {}); else lock = got;
      } catch { /* refused, e.g. in battery saver mode */ }
      requesting = false;
    }

    touch.current = wake;
    wake();
    document.addEventListener('visibilitychange', wake);
    document.addEventListener('pointerdown', wake);
    return () => {
      stopped = true;
      touch.current = () => {};
      clearTimeout(timer);
      release();
      document.removeEventListener('visibilitychange', wake);
      document.removeEventListener('pointerdown', wake);
    };
  }, [active]);

  useEffect(() => { touch.current(); }, [activity]);
}
