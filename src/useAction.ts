import { useRef, useState } from 'react';

const NOTICE_EVENT = 'kartenkater-notice';
const ACTION_FAILED = 'Das hat nicht geklappt. Prüfe deine Verbindung und versuch es nochmal.';

/** Shows a short message in the toast at the bottom of the app. */
export function showNotice(message: string): void {
  window.dispatchEvent(new CustomEvent<string>(NOTICE_EVENT, { detail: message }));
}

export function reportFailure(err: unknown): void {
  console.warn('Action failed', err);
  showNotice(ACTION_FAILED);
}

export function onNotice(handler: (message: string) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<string>).detail);
  window.addEventListener(NOTICE_EVENT, listener);
  return () => window.removeEventListener(NOTICE_EVENT, listener);
}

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
      reportFailure(err);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}
