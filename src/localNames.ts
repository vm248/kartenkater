import { MAX_PLAYERS } from './roomUtils';

// Names of the last local game, so the table doesn't have to be typed in again
const KEY = 'kartenkater_local_names';

/** Always returns at least two entries (empty ones if nothing is stored). */
export function loadLocalNames(): string[] {
  let names: string[] = [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (Array.isArray(raw)) names = raw.filter((n): n is string => typeof n === 'string' && !!n.trim()).slice(0, MAX_PLAYERS);
  } catch { /* unreadable: start empty */ }
  if (names.length === 0) names = [localStorage.getItem('busfahren_name') ?? ''];
  while (names.length < 2) names.push('');
  return names;
}

export function saveLocalNames(names: string[]): void {
  localStorage.setItem(KEY, JSON.stringify(names));
}

export function hasDuplicateName(names: string[]): boolean {
  return new Set(names.map(n => n.trim().toLowerCase())).size < names.length;
}
