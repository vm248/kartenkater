import { useState } from 'react';
import { useBackButton } from '../useBackButton';
import { X } from 'lucide-react';
import { useAction } from '../useAction';
import { playerColor } from '../playerColors';

interface Props {
  players: Record<string, { name: string }>;
  playerOrder: string[];
  hostId: string;
  /** This device's player: can't be removed here (that's what leaving is for). */
  ownId: string;
  canRemove: boolean;
  isLocal: boolean;
  onRemove: (id: string) => Promise<void>;
  onClaimHost: () => Promise<void>;
  onClose: () => void;
}

/** Keeps a room playable when someone is gone: the host removes players, others can take over as host. */
export default function PlayersDialog({ players, playerOrder, hostId, ownId, canRemove, isLocal, onRemove, onClaimHost, onClose }: Props) {
  const { busy, run } = useAction();
  const [confirm, setConfirm] = useState<string | null>(null);
  useBackButton(!!confirm, () => setConfirm(null));
  const confirmId = confirm !== null && playerOrder.includes(confirm) ? confirm : null;
  const claiming = confirmId !== null && !canRemove;
  const confirmName = confirmId ? players[confirmId]?.name ?? '?' : '';

  return (
    <div
      className="overlay" style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 300, padding: '1rem',
      }}
      onClick={() => { if (!busy) onClose(); }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="Spieler verwalten"
        style={{
          background: 'var(--card)', borderRadius: 24, padding: '22px 20px 20px',
          maxWidth: 360, width: '100%', boxShadow: 'var(--shadow)',
          maxHeight: 'calc(100dvh - 2rem)', overflowY: 'auto',
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span style={{ fontWeight: 800, fontSize: 17, letterSpacing: '-0.02em' }}>Spieler</span>
          <button className="icon-btn icon-btn-ghost" onClick={onClose} disabled={busy} aria-label="Schließen">
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        {confirmId ? (
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: 17, fontWeight: 700, margin: '0 0 6px' }}>
              {claiming ? 'Host übernehmen?' : `${confirmName} entfernen?`}
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '0 0 16px', lineHeight: 1.5 }}>
              {claiming
                ? `Nur nötig, wenn ${confirmName} nicht mehr reagiert. Danach steuerst du das Spiel.`
                : playerOrder.length <= 2
                  ? 'Danach seid ihr zu wenige und die Runde endet.'
                  : 'Die Runde läuft ohne diese Person weiter. Mitspielen geht erst wieder in der Lobby.'}
            </p>
            <button
              className={claiming ? undefined : 'danger'}
              disabled={busy}
              onClick={() => run(async () => {
                await (claiming ? onClaimHost() : onRemove(confirmId));
                setConfirm(null);
              })}
            >
              {claiming ? 'Übernehmen' : 'Entfernen'}
            </button>
            <button className="secondary" disabled={busy} onClick={() => setConfirm(null)}>Abbrechen</button>
          </div>
        ) : (
          <>
            <ul className="player-list">
              {playerOrder.map(id => (
                <li key={id}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                    <span className="player-dot" style={{ background: playerColor(playerOrder, id) }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{players[id]?.name}</span>
                    {id === hostId && !isLocal && <span className="badge">Host</span>}
                  </span>
                  {canRemove && id !== ownId && (
                    <button
                      className="danger"
                      style={{ width: 'auto', padding: '8px 14px', fontSize: 13, margin: 0, flexShrink: 0 }}
                      onClick={() => setConfirm(id)}
                      aria-label={`${players[id]?.name} entfernen`}
                    >
                      Entfernen
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {!canRemove && (
              <button className="secondary" onClick={() => setConfirm(hostId)}>Host reagiert nicht? Übernehmen</button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
