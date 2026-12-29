import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

interface Handlers<T> {
  isMember: (playerOrder: string[]) => boolean;
  onData: (room: T) => void;
  /** true = what is shown comes from the cache, the server hasn't answered (yet) */
  onCached: (cached: boolean) => void;
  /** The room is gone or the player is no longer in it */
  onGone: (message: string) => void;
}

/** Keeps one room in sync and remembers it in localStorage. Subscribes again if the listener dies. */
export function useRoomSubscription<T extends { playerOrder: string[] }>(
  col: 'rooms' | 'quadrat' | 'circle', storageKey: string, roomId: string | null, handlers: Handlers<T>,
): void {
  const [syncNonce, setSyncNonce] = useState(0);
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    if (!roomId) return;
    localStorage.setItem(storageKey, roomId);
    let retry: ReturnType<typeof setTimeout> | undefined;
    const unsub = onSnapshot(doc(db, col, roomId), { includeMetadataChanges: true }, snap => {
      const { isMember, onData, onCached, onGone } = latest.current;
      const cached = snap.metadata.fromCache;
      onCached(cached);
      if (snap.exists()) {
        const data = snap.data() as T;
        // Only trust server data for "you're no longer in this room"
        if (!cached && !isMember(data.playerOrder)) onGone('Du bist nicht mehr in diesem Raum.');
        else onData(data);
      } else if (!cached) {
        onGone('Diesen Raum gibt es nicht mehr.');
      }
    }, err => {
      // Listener died (e.g. network / quota) → show it and subscribe again
      console.warn('Firestore listener error', err);
      latest.current.onCached(true);
      retry = setTimeout(() => setSyncNonce(n => n + 1), 2000);
    });
    return () => { unsub(); if (retry) clearTimeout(retry); };
  }, [col, storageKey, roomId, syncNonce]);
}
