import { useLayoutEffect, useRef, useState } from 'react';

/** True while the whole screen is turned by 180° (see html.flipped in index.css). */
export const isScreenFlipped = () => document.documentElement.classList.contains('flipped');

/**
 * Turns the whole app upside down for players sitting opposite each other.
 * In local mode every player keeps their own direction: when the device goes from
 * `activeId` to `nextId`, the screen turns the way `nextId` last used it.
 */
export function useFlip(activeId: string, nextId: string | null) {
  const [flipped, setFlipped] = useState(false);
  const seats = useRef<Record<string, boolean>>({});

  useLayoutEffect(() => {
    if (!nextId) return;
    seats.current[activeId] = flipped;
    setFlipped(seats.current[nextId] ?? flipped);
  }, [nextId]);

  useLayoutEffect(() => {
    if (isScreenFlipped() === flipped) return;
    const root = document.getElementById('root')!;
    // Upright the page scrolls, flipped #root does: carry the position over
    const y = isScreenFlipped() ? root.scrollTop : window.scrollY;
    document.documentElement.classList.toggle('flipped', flipped);
    if (flipped) root.scrollTop = y; else window.scrollTo(0, y);
  }, [flipped]);

  return { flipped, toggleFlip: () => setFlipped(f => !f) };
}
