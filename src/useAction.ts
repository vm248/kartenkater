import { useRef, useState } from 'react';

const ERROR_EVENT = 'kartenkater-action-error';

/**
 * Runs player actions one at a time (double taps are ignored) and reports
 * failed writes to the toast in App instead of failing silently.
 */
export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      console.warn('Action failed', err);
      window.dispatchEvent(new Event(ERROR_EVENT));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}

export function onActionError(handler: () => void): () => void {
  window.addEventListener(ERROR_EVENT, handler);
  return () => window.removeEventListener(ERROR_EVENT, handler);
}
