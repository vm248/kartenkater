import { useEffect, useRef } from 'react';

// The app has no URLs per screen, so the back button (Android button, swipe gesture) would close it
// even in the middle of a game. While something can be closed, one extra history entry catches the button.
type Entry = { run: () => void };
const open: Entry[] = [];

const isGuard = (state: unknown) => !!(state as { backGuard?: boolean } | null)?.backGuard;
// (no window when the tests render pages without a browser)
let guard = typeof window !== 'undefined' && isGuard(window.history.state);
/** We are removing our own entry; that popstate is not the user. */
let removing = false;
let removingTimer: ReturnType<typeof setTimeout> | undefined;
let syncTimer: ReturnType<typeof setTimeout> | undefined;

// Delayed, so switching from one screen to the next doesn't touch the history at all
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 0);
}

function sync() {
  if (removing) return;
  if (open.length && !guard) {
    guard = true;
    window.history.pushState({ backGuard: true }, '');
  } else if (!open.length && guard) {
    removing = true;
    window.history.back();
    // Safety net if the browser doesn't answer
    removingTimer = setTimeout(finishRemoving, 1000);
  }
}

function finishRemoving() {
  clearTimeout(removingTimer);
  removing = false;
  guard = isGuard(window.history.state);
  scheduleSync();
}

if (typeof window !== 'undefined') window.addEventListener('popstate', e => {
  if (removing) { finishRemoving(); return; }
  const wasGuarded = guard;
  guard = isGuard(e.state);
  // Forward button into our entry: nothing to close
  if (wasGuarded && !guard) open[open.length - 1]?.run();
  scheduleSync();
});

/** While `active`, the back button calls `onBack` instead of closing the app. What was opened last goes first. */
export function useBackButton(active: boolean, onBack: () => void): void {
  const handler = useRef(onBack);
  handler.current = onBack;
  useEffect(() => {
    scheduleSync();
    if (!active) return;
    const entry: Entry = { run: () => handler.current() };
    open.push(entry);
    return () => {
      open.splice(open.indexOf(entry), 1);
      scheduleSync();
    };
  }, [active]);
}
