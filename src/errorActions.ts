import { collection, addDoc } from 'firebase/firestore';
import { db } from './firebase';

/** Commit the running build was made from ('lokal' outside of a build). Shows whether a report is about an old version. */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'lokal';

export async function submitErrorReport(params: {
  message: string;
  playerId: string;
  gameType?: string;
  roomId?: string;
}): Promise<void> {
  const data: Record<string, unknown> = {
    message: params.message,
    playerId: params.playerId,
    timestamp: Date.now(),
    userAgent: navigator.userAgent,
    version: APP_VERSION,
  };
  if (params.gameType !== undefined) data.gameType = params.gameType;
  if (params.roomId !== undefined) data.roomId = params.roomId;
  await addDoc(collection(db, 'errors'), data);
}
