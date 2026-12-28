// Must be the first import in main.tsx.
// With site data blocked, every localStorage access throws and the app wouldn't start.
// Fall back to memory: everything works, it just isn't remembered after closing.
try {
  localStorage.setItem('kartenkater_test', '1');
  localStorage.removeItem('kartenkater_test');
} catch {
  const data = new Map<string, string>();
  const memory: Storage = {
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: k => { data.delete(k); },
    clear: () => data.clear(),
  };
  try {
    Object.defineProperty(window, 'localStorage', { value: memory, configurable: true });
  } catch { /* nothing more we can do */ }
}

export {};
